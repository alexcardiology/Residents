import { Character } from './Character';
import type { Emotion } from '../../engine/types';

/** Mr. Ahmed on the transfer trolley, pushed by Sister Mona. Used by the "gurney" prop. */
export function Gurney({ speaker, emotion }: { speaker?: string; emotion?: Emotion }) {
  return (
    <div className="cq-roll relative h-full w-full">
      <div className="absolute bottom-[23%] right-[1%] h-[86%]"><Character id="nurse" className="h-full w-auto" emotion={speaker === 'nurse' ? emotion : 'neutral'} speaking={speaker === 'nurse'} /></div>
      <svg viewBox="0 0 900 560" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs><linearGradient id="gnB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a6dcea" /><stop offset="1" stopColor="#3b7f98" /></linearGradient><linearGradient id="gnG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#cfe5ed" /><stop offset="1" stopColor="#7ea3b4" /></linearGradient></defs>
        <ellipse cx="430" cy="536" rx="360" ry="18" fill="#000" opacity=".45" />
        <path d="M150 412H730" stroke="#8fa6b7" strokeWidth="16" /><path d="M210 412L330 506M650 412L530 506M330 506H530" stroke="#6d8699" strokeWidth="12" /><path d="M210 412V506M650 412V506" stroke="#8fa6b7" strokeWidth="10" />
        {[210, 650].map((x) => <g key={x}><circle cx={x} cy="516" r="20" fill="#0a121e" /><circle cx={x} cy="516" r="7" fill="#8fa6b7" /></g>)}
        <path d="M730 412q36 0 40-46" stroke="#8fa6b7" strokeWidth="12" fill="none" strokeLinecap="round" />
        {/* raised backrest, mattress, body */}
        <path d="M120 200q-20-26 14-36l40-6L330 380H200Z" fill="#dce9f1" /><path d="M176 372H730v34H176Z" fill="#eaf3f8" />
        <path d="M206 206L262 196L284 250L222 262Z" fill="#8f5b3c" /><path d="M186 262Q196 232 222 234Q244 250 268 226Q306 236 330 288L384 372H250Z" fill="url(#gnG)" />
        <path d="M300 372Q330 306 420 306Q520 310 570 326Q650 322 720 372V394H290Z" fill="url(#gnB)" /><path d="M300 372Q330 306 420 306L434 322Q350 326 322 380Z" fill="#dff3f8" />
        <path d="M262 288Q330 360 416 326" stroke="#a6c6d2" strokeWidth="30" strokeLinecap="round" fill="none" /><ellipse cx="424" cy="322" rx="18" ry="15" fill="#c08a62" />
      </svg>
      <div className="absolute left-[15%] top-[7%] w-[19%] -rotate-[16deg]"><Character id="ahmed" headOnly className="w-full" emotion={speaker === 'ahmed' ? emotion : 'worried'} speaking={speaker === 'ahmed'} /></div>
    </div>
  );
}
