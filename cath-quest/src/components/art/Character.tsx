import { memo, useId } from 'react';
import { motion } from 'framer-motion';
import type { Emotion, Pose } from '../../engine/types';
import { assetOverrides } from '../../assets';

/** One look per character, used in every scene, so nobody changes appearance between shots. */
interface Look {
  skin: [string, string]; hair: string; hairStyle: 'receding' | 'swept' | 'hijab' | 'cap' | 'short';
  brow: string; moustache?: string; glasses?: boolean; aged?: boolean; iris: string; soft?: boolean;
  outfit: string; accent?: string;
}
const LOOKS: Record<string, Look> = {
  ahmed: { skin: ['#c99068', '#8f5b3c'], hair: '#b9bcc0', hairStyle: 'receding', brow: '#8d8f92', moustache: '#c3c5c8', aged: true, iris: '#4a2f1d', outfit: 'cardigan' },
  mentor: { skin: ['#d2a07a', '#96664a'], hair: '#3b3e46', hairStyle: 'swept', brow: '#2c2e35', glasses: true, iris: '#3a2a1e', outfit: 'coat' },
  nurse: { skin: ['#dcae8a', '#a87556'], hair: '#1f5c78', hairStyle: 'hijab', brow: '#4a3226', iris: '#4b301f', soft: true, outfit: 'scrubs', accent: '#1f7f97' },
  tech: { skin: ['#b97f58', '#7d4f33'], hair: '#2b63a0', hairStyle: 'cap', brow: '#231a15', iris: '#2f1f15', outfit: 'lead', accent: '#2b63a0' },
  assistant: { skin: ['#d8a581', '#a06f51'], hair: '#7a4b6a', hairStyle: 'hijab', brow: '#3f2a20', iris: '#3f2819', soft: true, outfit: 'coat' },
};

const BROWS: Record<Emotion, [string, string]> = {
  neutral: ['M154 121Q168 113 184 119', 'M216 119Q232 113 246 121'],
  happy: ['M154 117Q168 107 184 115', 'M216 115Q232 107 246 117'],
  worried: ['M154 124Q168 114 184 110', 'M216 110Q232 114 246 124'],
  pain: ['M155 120Q169 117 186 125', 'M214 125Q231 117 245 120'],
  surprised: ['M154 111Q168 99 184 107', 'M216 107Q232 99 246 111'],
  thinking: ['M154 121Q168 115 184 121', 'M216 112Q232 102 246 111'],
  stern: ['M155 115Q169 113 186 123', 'M214 123Q231 113 245 115'],
  relieved: ['M154 119Q168 109 184 114', 'M216 114Q232 109 246 119'],
};
const MOUTHS: Record<Emotion, string> = {
  neutral: 'M180 191Q200 194 220 191', happy: 'M175 187Q200 205 225 187', worried: 'M181 195Q200 187 219 195',
  pain: 'M179 193Q200 184 221 195', surprised: 'M186 192Q200 198 214 192', thinking: 'M184 193Q202 190 219 188',
  stern: 'M181 193Q200 190 219 193', relieved: 'M178 189Q200 201 222 189',
};
const LID: Record<Emotion, number> = { neutral: 0.9, happy: 0.76, worried: 0.95, pain: 0.42, surprised: 1.18, thinking: 0.82, stern: 0.74, relieved: 0.7 };
/** Arms are strokes: shoulder, elbow, wrist. Same path shape for every pose, so they animate smoothly. */
const ARMS: Record<Pose, { l: string; r: string; lh: [number, number]; rh: [number, number] }> = {
  rest: { l: 'M96 318Q66 430 98 540', r: 'M304 318Q334 430 302 540', lh: [98, 556], rh: [302, 556] },
  open: { l: 'M96 318Q48 420 92 452', r: 'M304 318Q352 420 308 452', lh: [100, 446], rh: [300, 446] },
  chest: { l: 'M96 318Q66 430 98 540', r: 'M304 318Q356 432 238 372', lh: [98, 556], rh: [226, 366] },
  point: { l: 'M96 318Q66 430 98 540', r: 'M304 318Q372 392 334 292', lh: [98, 556], rh: [331, 276] },
  chin: { l: 'M96 318Q66 430 98 540', r: 'M304 318Q352 440 238 262', lh: [98, 556], rh: [226, 246] },
  hold: { l: 'M96 318Q56 446 150 432', r: 'M304 318Q344 446 250 432', lh: [162, 430], rh: [238, 430] },
};

export interface CharacterProps { id: string; emotion?: Emotion; pose?: Pose; outfit?: string; speaking?: boolean; headOnly?: boolean; className?: string }

export const Character = memo(function Character({ id, emotion = 'neutral', pose = 'rest', outfit, speaking = false, headOnly = false, className }: CharacterProps) {
  const uid = useId().replace(/:/g, '');
  const img = assetOverrides.characters[id];
  if (img) return <img src={img[emotion] ?? img.default} alt="" className={className} draggable={false} />;
  const look = LOOKS[id] ?? LOOKS.assistant;
  const wear = outfit ?? look.outfit;
  const arm = ARMS[pose];
  const g = (n: string) => `url(#${uid}${n})`;
  const sleeve = wear === 'coat' ? ['#e9eff5', '#a9b8c8'] : wear === 'cardigan' ? ['#46586b', '#263442'] : wear === 'gown' ? ['#bcd8e2', '#7ea3b4'] : wear === 'lead' ? ['#2f77a8', '#1b4b70'] : ['#2590aa', '#12586d'];
  const ease = { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const };

  const head = (
    <motion.g style={{ originX: '200px', originY: '230px', transformBox: 'view-box' }}
      animate={speaking ? { rotate: [0, 1.4, -0.8, 1, 0], y: [0, 1.5, 0, 2, 0] } : { rotate: emotion === 'thinking' ? 4 : emotion === 'worried' ? -2 : 0, y: emotion === 'pain' ? 5 : 0 }}
      transition={speaking ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.8 }}>
      {look.hairStyle === 'hijab' && <path d="M200 38C132 36 116 92 119 150C121 204 134 236 116 274L284 274C266 236 279 204 281 150C284 92 268 36 200 38Z" fill={g('hair')} />}
      {look.hairStyle !== 'hijab' && <>
        <path d="M170 190h60v66q-30 26-60 0Z" fill={look.skin[1]} />
        <path d="M170 206q30 32 60 0v22q-30 22-60 0Z" fill="#000" opacity=".2" />
        <ellipse cx="138" cy="146" rx="11" ry="19" fill={look.skin[1]} /><ellipse cx="262" cy="146" rx="11" ry="19" fill={look.skin[1]} />
      </>}
      {/* face */}
      <path d={look.soft ? 'M200 58C158 58 142 90 143 134C144 182 168 224 200 224C232 224 256 182 257 134C258 90 242 58 200 58Z'
        : 'M200 54C156 54 138 88 139 132C139 164 146 190 162 208C174 221 187 227 200 227C213 227 226 221 238 208C254 190 261 164 261 132C262 88 244 54 200 54Z'} fill={g('skin')} />
      <path d="M200 54C244 54 262 88 261 132C261 164 254 190 238 208C226 221 213 227 200 227C222 208 236 176 236 132C236 92 224 62 200 54Z" fill="#1a0c06" opacity=".2" />
      <ellipse cx="164" cy="166" rx="15" ry="10" fill="#e08a6a" opacity=".18" /><ellipse cx="236" cy="166" rx="13" ry="10" fill="#d07858" opacity=".14" />
      {/* hair */}
      {look.hairStyle === 'receding' && <><path d="M139 150C130 108 136 82 156 66C150 88 150 104 148 118Q146 134 143 152Z" fill={g('hair')} /><path d="M261 150C270 108 264 82 244 66C250 88 250 104 252 118Q254 134 257 152Z" fill={g('hair')} /><path d="M154 70C168 44 232 44 246 70C232 57 216 54 200 55C184 54 168 57 154 70Z" fill={g('hair')} opacity=".92" /></>}
      {look.hairStyle === 'swept' && <><path d="M138 144C128 82 150 34 204 34C254 34 272 80 262 144Q258 116 250 100C228 100 196 94 178 76C172 92 156 102 148 110Q143 124 138 144Z" fill={g('hair')} /><path d="M140 136q3-26 10-30l-2 34ZM260 136q-3-26-10-30l2 34Z" fill="#9aa2ad" opacity=".75" /></>}
      {look.hairStyle === 'cap' && <><path d="M134 108C130 54 160 30 200 30C240 30 270 54 266 108C240 92 160 92 134 108Z" fill={g('hair')} /><path d="M134 108C160 92 240 92 266 108L265 117C238 101 162 101 135 117Z" fill="#17406b" /></>}
      {look.hairStyle === 'hijab' && <><path d="M200 38C132 36 116 92 119 150C120 180 126 204 128 222C140 236 160 240 178 238C152 218 146 176 147 132C148 96 164 72 200 70C236 72 252 96 253 132C254 176 248 218 222 238C240 240 260 236 272 222C274 204 280 180 281 150C284 92 268 36 200 38Z" fill={g('hair')} /><path d="M152 92Q200 52 248 92" fill="none" stroke="#fff" strokeOpacity=".13" strokeWidth="5" /></>}
      {/* age lines */}
      {look.aged && <g stroke={look.skin[1]} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".7"><path d="M168 82q32-7 64 0M172 93q28-5 56 0" /><path d="M142 134l-1-1M150 158q10 7 24 5M226 163q14 2 24-5M160 176q-3 11 2 20M240 176q3 11-2 20" /></g>}
      {/* eyes */}
      {[170, 230].map((x) => (
        <g key={x} style={{ transformOrigin: `${x}px 141px` }}>
          <motion.g style={{ originX: `${x}px`, originY: '141px', transformBox: 'view-box' }} animate={{ scaleY: LID[emotion] }} transition={{ duration: 0.3 }}>
            <g className="cq-blink" style={{ transformOrigin: `${x}px 141px` }}>
              <path d={`M${x - 13} 142Q${x} 129 ${x + 13} 142Q${x} 151 ${x - 13} 142Z`} fill="#f1ece6" />
              <circle cx={x + (emotion === 'thinking' ? 3 : 0)} cy={emotion === 'thinking' ? 138 : 141} r="6.4" fill={look.iris} /><circle cx={x + (emotion === 'thinking' ? 3 : 0)} cy={emotion === 'thinking' ? 138 : 141} r="3" fill="#0d0705" />
              <circle cx={x + 2.4} cy="138" r="1.7" fill="#fff" />
              <path d={`M${x - 14} 142Q${x} 128 ${x + 14} 142`} fill="none" stroke="#2a170e" strokeWidth={look.soft ? 3 : 2.2} strokeLinecap="round" />
            </g>
          </motion.g>
        </g>))}
      {BROWS[emotion].map((d, i) => <motion.path key={i} initial={false} animate={{ d }} transition={{ duration: 0.35 }} fill="none" stroke={look.brow} strokeWidth={look.soft ? 4.5 : 7} strokeLinecap="round" />)}
      {look.glasses && <g fill="#bfe9ff" fillOpacity=".08" stroke="#20242c" strokeWidth="3"><rect x="150" y="127" width="42" height="29" rx="9" /><rect x="208" y="127" width="42" height="29" rx="9" /><path d="M192 138q8-5 16 0M150 138l-10-3M250 138l10-3" fill="none" /></g>}
      {/* nose */}
      <path d="M203 134Q208 156 211 166Q206 175 196 172" fill="none" stroke={look.skin[1]} strokeWidth="3" strokeLinecap="round" opacity=".85" />
      <path d="M189 168q4 5 11 5q8 0 12-6" fill="none" stroke="#5b321f" strokeWidth="2" strokeLinecap="round" opacity=".45" />
      {/* mouth */}
      {speaking ? <motion.g style={{ originX: '200px', originY: '191px', transformBox: 'view-box' }} animate={{ scaleY: [0.3, 1, 0.45, 0.9, 0.25, 0.75, 0.3], scaleX: [1, 0.9, 1.04, 0.92, 1, 0.94, 1] }} transition={{ duration: 0.92, repeat: Infinity }}>
        <ellipse cx="200" cy="192" rx="16" ry="9.5" fill="#4a1712" /><path d="M187 187q13-5 26 0l-2 3q-11-3-22 0Z" fill="#f3ebe4" /><path d="M190 198q10-5 20 0q-10 6-20 0Z" fill="#b5564c" />
      </motion.g> : <motion.path initial={false} animate={{ d: MOUTHS[emotion] }} transition={{ duration: 0.35 }} fill="none" stroke={look.soft ? '#a24b45' : '#6d3527'} strokeWidth={look.soft ? 4.5 : 3.6} strokeLinecap="round" />}
      {look.moustache && <path d="M200 174C190 172 174 176 169 187C180 189 192 186 200 184C208 186 220 189 231 187C226 176 210 172 200 174Z" fill={look.moustache} />}
      {/* rim light */}
      <path d="M143 104C137 140 142 184 164 210" fill="none" stroke="#8fe4ff" strokeWidth="3" opacity=".28" strokeLinecap="round" />
    </motion.g>);

  const defs = (
    <defs>
      <linearGradient id={`${uid}skin`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={look.skin[0]} /><stop offset="1" stopColor={look.skin[1]} /></linearGradient>
      <linearGradient id={`${uid}hair`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={look.hair} /><stop offset="1" stopColor={look.hair} stopOpacity=".72" /></linearGradient>
      <linearGradient id={`${uid}cloth`} x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stopColor={sleeve[0]} /><stop offset="1" stopColor={sleeve[1]} /></linearGradient>
      <linearGradient id={`${uid}hand`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={look.skin[0]} /><stop offset="1" stopColor={look.skin[1]} /></linearGradient>
    </defs>);

  if (headOnly) return <svg viewBox="110 24 180 212" className={className} aria-hidden>{defs}{head}</svg>;

  const torso = 'M200 240C174 240 160 252 136 262C98 277 84 296 80 340L74 580H326L320 340C316 296 302 277 264 262C240 252 226 240 200 240Z';
  const hand = (p: [number, number], k: string, point = false) => (
    <motion.g key={k} initial={false} animate={{ x: p[0], y: p[1] }} transition={ease}>
      <ellipse rx="19" ry="21" fill={g('hand')} />
      {point ? <path d="M-3 -12L-7 -44" stroke={look.skin[0]} strokeWidth="11" strokeLinecap="round" /> : <path d="M-10 -9q3 9 1 17M0 -11q3 10 1 19M9 -8q2 8-1 15" stroke={look.skin[1]} strokeWidth="2" fill="none" strokeLinecap="round" opacity=".7" />}
    </motion.g>);

  return (
    <svg viewBox="0 0 400 560" className={className} style={{ overflow: 'visible' }} aria-hidden>
      {defs}
      <motion.g animate={{ y: [0, 2.6, 0] }} transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}>
        {wear === 'cardigan' && <g><rect x="62" y="286" width="276" height="300" rx="44" fill="#1b4a5e" /><rect x="62" y="286" width="276" height="300" rx="44" fill="none" stroke="#2f7189" strokeWidth="6" /></g>}
        <path d={torso} fill={g('cloth')} />
        {wear === 'cardigan' && <>
          <path d="M168 250L200 330L232 250L240 580H160Z" fill="#cfd8df" /><path d="M172 250l28 34l28-34l12 14l-26 50l-14-22l-14 22l-26-50Z" fill="#eef2f5" />
          <path d="M200 296V580" stroke="#9fb0bd" strokeWidth="2" /><g fill="#8a9aa8"><circle cx="200" cy="350" r="3.4" /><circle cx="200" cy="400" r="3.4" /><circle cx="200" cy="450" r="3.4" /></g>
          <path d="M168 252Q152 400 160 580M232 252Q248 400 240 580" stroke="#18232e" strokeWidth="5" fill="none" />
        </>}
        {wear === 'gown' && <><path d="M160 254Q200 306 240 254L232 248Q200 284 168 248Z" fill="#e4f1f5" /><g fill="#5f8ea3" opacity=".5">{[...Array(36)].map((_, i) => <circle key={i} cx={104 + (i % 6) * 38 + (Math.floor(i / 6) % 2) * 16} cy={322 + Math.floor(i / 6) * 42} r="3" />)}</g><path d="M92 540h22" stroke="#fff" strokeWidth="9" /></>}
        {(wear === 'scrubs' || wear === 'lead') && <path d="M166 250L200 316L234 250L222 244L200 278L178 244Z" fill={look.hairStyle === 'hijab' ? look.hair : '#123c55'} />}
        {wear === 'scrubs' && <><rect x="226" y="350" width="52" height="58" rx="5" fill="#000" opacity=".13" /><path d="M240 340v28M250 340v28" stroke="#e8f3f8" strokeWidth="4" strokeLinecap="round" /><rect x="118" y="336" width="46" height="60" rx="5" fill="#f3f7fa" /><rect x="126" y="344" width="30" height="24" fill="#9fc6d6" /><path d="M126 376h30M126 384h20" stroke="#7e97a6" strokeWidth="3" /></>}
        {wear === 'lead' && <><path d="M128 266L160 252Q200 330 240 252L272 266L292 580H108Z" fill="#16324c" /><path d="M160 252Q200 330 240 252" fill="none" stroke="#3fd5f0" strokeWidth="3" opacity=".6" /><path d="M118 440H284" stroke="#0c2033" strokeWidth="24" /><rect x="188" y="428" width="26" height="24" rx="4" fill="#5f7a92" /><rect x="166" y="246" width="68" height="20" rx="9" fill="#1d4263" /></>}
        {wear === 'coat' && <>
          <path d="M168 250L200 340L232 250L226 580H174Z" fill="#7fa3c7" /><path d="M172 248l28 34l28-34l8 14l-26 38l-10-14l-10 14l-26-38Z" fill="#a9c4de" />
          {look.hairStyle !== 'hijab' && <path d="M194 288h12l6 96l-12 22l-12-22Z" fill="#1c3a63" />}
          <path d="M168 248C146 262 138 280 144 330L172 360L160 580M232 248C254 262 262 280 256 330L228 360L240 580" fill="none" stroke="#8fa2b5" strokeWidth="3" /><path d="M168 250L176 356L144 326Q138 280 168 250ZM232 250L224 356L256 326Q262 280 232 250Z" fill="#f5f8fb" />
          <path d="M154 262C142 330 160 366 176 380M246 262C258 330 246 352 238 372" fill="none" stroke="#161d28" strokeWidth="6" strokeLinecap="round" /><circle cx="180" cy="388" r="13" fill="#9fb0c0" stroke="#161d28" strokeWidth="4" />
          <rect x="246" y="372" width="48" height="4" fill="#8fa2b5" /><path d="M262 360v26" stroke="#2c6fb5" strokeWidth="5" />
        </>}
        <path d="M80 340L74 580H112L104 330Q100 300 128 268Q88 284 80 340Z" fill="#8fe4ff" opacity=".1" />
        <g transform="translate(-4 21) scale(1.02)">{head}</g>
        {pose === 'hold' && <g><rect x="140" y="372" width="120" height="86" rx="7" fill="#101c2c" stroke="#35506a" strokeWidth="3" /><rect x="149" y="381" width="102" height="68" rx="3" fill="#173a50" /><path d="M156 420h18l6-16l9 28l7-12h46" stroke="#3fd5f0" strokeWidth="2.5" fill="none" /></g>}
        {(['l', 'r'] as const).map((s) => <motion.path key={s} initial={false} animate={{ d: arm[s] }} transition={ease} fill="none" stroke={g('cloth')} strokeWidth="50" strokeLinecap="round" />)}
        {(['l', 'r'] as const).map((s) => <motion.path key={`${s}s`} initial={false} animate={{ d: arm[s] }} transition={ease} fill="none" stroke="#04101c" strokeOpacity=".12" strokeWidth="50" strokeLinecap="round" />)}
        {hand(arm.lh, 'l')}{hand(arm.rh, 'r', pose === 'point')}
      </motion.g>
    </svg>
  );
});
