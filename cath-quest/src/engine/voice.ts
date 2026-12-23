import type { CharacterDef } from './types';

let voices: SpeechSynthesisVoice[] = [];
const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
const load = () => { voices = synth?.getVoices() ?? []; };
load();
synth?.addEventListener?.('voiceschanged', load);

const FEMALE = /female|zira|samantha|susan|karen|moira|tessa|victoria|hazel|jenny|aria|sonia|fiona|google us english/i;
const MALE = /\bmale|david|daniel|alex|mark|george|fred|guy|ryan|james|oliver|thomas|rishi|google uk english male/i;

function pickVoice(gender: 'male' | 'female') {
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const match = en.filter((v) => (gender === 'male' ? MALE.test(v.name) && !/female/i.test(v.name) : FEMALE.test(v.name)));
  return match[0] ?? en[0];
}

export const voiceAvailable = () => voices.some((v) => v.lang.toLowerCase().startsWith('en'));

interface Opts { voice: boolean; audio?: string; onWord: (index: number) => void; onEnd: () => void }

/**
 * Speaks one line and reports which word is being said, so subtitles stay in step.
 * Order of preference: recorded audio file, browser speech, silent timed subtitles.
 * Returns a cancel function. onEnd fires at most once and never after cancel.
 */
export function speakLine(text: string, who: CharacterDef | undefined, o: Opts): () => void {
  const words = text.split(/\s+/);
  const perWord = 330;
  let over = false;
  let ticker: number | undefined;
  let guard: number | undefined;
  let audio: HTMLAudioElement | undefined;
  let utterance: SpeechSynthesisUtterance | undefined;
  const finish = () => {
    if (over) return;
    over = true; window.clearInterval(ticker); window.clearTimeout(guard);
    o.onWord(words.length); o.onEnd();
  };
  const timed = () => {
    window.clearInterval(ticker); window.clearTimeout(guard);
    let i = 0; o.onWord(0);
    ticker = window.setInterval(() => { i += 1; if (i >= words.length) finish(); else o.onWord(i); }, perWord);
  };
  const browser = () => {
    if (!synth || !voiceAvailable()) return timed();
    utterance = new SpeechSynthesisUtterance(text);
    const v = pickVoice(who?.voice.gender ?? 'male');
    if (v) { utterance.voice = v; utterance.lang = v.lang; }
    utterance.pitch = who?.voice.pitch ?? 1;
    utterance.rate = who?.voice.rate ?? 1;
    utterance.onboundary = (e) => { if (!over) o.onWord(text.slice(0, e.charIndex).split(/\s+/).length - 1); };
    utterance.onend = finish;
    utterance.onerror = () => { if (!over) timed(); };
    synth.cancel(); synth.speak(utterance);
    // Some browsers drop onend; never leave the story stuck.
    guard = window.setTimeout(finish, words.length * perWord * 2.4 + 5000);
  };
  if (!o.voice) timed();
  else if (o.audio) {
    audio = new Audio(o.audio);
    audio.ontimeupdate = () => { if (!over && audio?.duration) o.onWord(Math.floor((audio.currentTime / audio.duration) * words.length)); };
    audio.onended = finish;
    let fell = false;
    const fallback = () => { if (!over && !fell) { fell = true; browser(); } };
    audio.onerror = fallback;
    audio.play().catch(fallback);
  } else browser();
  return () => {
    over = true; window.clearInterval(ticker); window.clearTimeout(guard);
    audio?.pause(); if (utterance) synth?.cancel();
  };
}
