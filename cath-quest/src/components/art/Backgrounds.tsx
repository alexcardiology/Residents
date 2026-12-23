import { memo, type ComponentType, type ReactNode } from 'react';
import { assetOverrides } from '../../assets';

/* Every environment is a 1600 x 900 scene with real light sources. Swap any of them in src/assets.ts. */
const Svg = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 1600 900" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>{children}</svg>;
const Grad = ({ id, stops, h }: { id: string; stops: [number, string, number?][]; h?: boolean }) => (
  <linearGradient id={id} x1="0" y1="0" x2={h ? 1 : 0} y2={h ? 0 : 1}>{stops.map(([o, c, a], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />)}</linearGradient>);
const Glow = ({ id, color }: { id: string; color: string }) => <radialGradient id={id}><stop offset="0" stopColor={color} stopOpacity=".85" /><stop offset="1" stopColor={color} stopOpacity="0" /></radialGradient>;
const Trace = ({ x, y, w, c = '#48e0a4' }: { x: number; y: number; w: number; c?: string }) => {
  const u = w / 4; const d = [0, 1, 2, 3].map((i) => `${i ? 'L' : 'M'}${x + i * u} ${y}h${u * 0.3}l${u * 0.06} -6l${u * 0.06} 6h${u * 0.05}l${u * 0.05} 6l${u * 0.06} -34l${u * 0.06} 36l${u * 0.05} -8h${u * 0.08}q${u * 0.08} -14 ${u * 0.14} 0`).join(' ') + `L${x + w} ${y}`;
  return <path d={d} fill="none" stroke={c} strokeWidth="2.6" strokeLinejoin="round" pathLength={1} className="cq-trace" />;
};

const Exterior = () => {
  const lit = [1, 4, 5, 9, 12, 14, 18, 21, 22, 27, 31, 33, 36, 40, 43, 44];
  return <Svg>
    <defs><Grad id="exSky" stops={[[0, '#071331'], [0.45, '#1f3a68'], [0.72, '#b36a5c'], [0.86, '#f3b27a']]} /><Grad id="exWall" h stops={[[0, '#1a2c48'], [0.5, '#2b4568'], [1, '#14233c']]} /><Grad id="exGlass" stops={[[0, '#7fd8ff'], [1, '#205c88']]} /><Grad id="exRoad" stops={[[0, '#1c2a40'], [1, '#070d18']]} /><Glow id="exSun" color="#ffd19a" /><Glow id="exLamp" color="#ffe3b0" /><Glow id="exCyan" color="#4fdcff" /></defs>
    <rect width="1600" height="900" fill="url(#exSky)" /><circle cx="1290" cy="600" r="330" fill="url(#exSun)" />
    <g fill="#dfe9ff">{[...Array(38)].map((_, i) => <circle key={i} cx={(i * 397) % 1600} cy={(i * 83) % 260} r={i % 4 ? 1.1 : 2} opacity=".7" />)}</g>
    <g fill="#fff" opacity=".12" className="cq-drift"><ellipse cx="320" cy="250" rx="250" ry="20" /><ellipse cx="500" cy="282" rx="170" ry="13" /><ellipse cx="1220" cy="330" rx="280" ry="16" /></g>
    {/* sea and skyline */}
    <rect y="620" width="1600" height="90" fill="#24466e" /><path d="M1100 640h400M1160 655h300M1210 670h210" stroke="#ffd9ad" strokeWidth="3" opacity=".6" />
    <path d="M0 640V560h70v-34h60v50h70v-90h54v70h80v84ZM1240 640v-60h70v-40h56v60h80v-90h64v50h90v80Z" fill="#12233f" />
    <path d="M1370 540v-70h10v-26h8v26h10v70Z" fill="#12233f" />
    {/* hospital */}
    <path d="M390 700V270h250V200h320v70h250v430Z" fill="url(#exWall)" /><path d="M640 200h320v500H640Z" fill="#2f4d74" /><path d="M690 260h220v440H690Z" fill="url(#exGlass)" opacity=".62" />
    <g stroke="#17365a" strokeWidth="4" opacity=".8">{[0, 1, 2, 3].map((i) => <path key={i} d={`M${734 + i * 44} 260V700`} />)}{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M690 ${330 + i * 70}H910`} />)}</g>
    {[...Array(48)].map((_, i) => { const right = i >= 24; const k = i % 24; const on = lit.includes(i); return <rect key={i} x={(right ? 980 : 412) + (k % 4) * 56} y={305 + Math.floor(k / 4) * 62} width="38" height="38" rx="2" fill={on ? '#ffdca3' : '#0f2038'} opacity={on ? 0.92 : 0.9} className={i % 11 === 0 ? 'cq-flicker' : undefined} />; })}
    <circle cx="800" cy="232" r="120" fill="url(#exCyan)" opacity=".5" />
    <g transform="translate(800 230)"><path d="M0 18C-30 -4 -20 -26 -4 -18L0 -13L4 -18C20 -26 30 -4 0 18Z" fill="none" stroke="#d8f7ff" strokeWidth="5" /><path d="M-20 -2h11l5 -9l7 17l5 -8h12" fill="none" stroke="#3fd5f0" strokeWidth="4" strokeLinejoin="round" /></g>
    <rect x="622" y="640" width="356" height="16" fill="#0f2038" /><text x="800" y="632" textAnchor="middle" fontFamily="Saira Variable, sans-serif" fontSize="30" fontWeight="600" letterSpacing="8" fill="#e6f8ff">HEART CENTRE</text>
    <path d="M740 656h120v90H740Z" fill="#ffe9c4" opacity=".9" /><path d="M800 656v90" stroke="#51657c" strokeWidth="4" /><ellipse cx="800" cy="750" rx="280" ry="50" fill="url(#exLamp)" opacity=".5" />
    <path d="M0 700H1600V900H0Z" fill="url(#exRoad)" /><path d="M0 806H1600" stroke="#c9d6e6" strokeWidth="5" strokeDasharray="70 56" opacity=".35" />
    {/* palms */}
    {[[210, 1], [1420, 1.1], [330, 0.7]].map(([x, s], i) => <g key={i} transform={`translate(${x} 720) scale(${s})`} fill="none" stroke="#0a1626" strokeLinecap="round"><path d="M0 0Q-10 -110 6 -220" strokeWidth="13" /><g strokeWidth="9" className="cq-sway">{['-92 -200', '-72 -262', '-10 -294', '66 -276', '96 -210', '58 -178'].map((e) => { const [a, b] = e.split(' ').map(Number); return <path key={e} d={`M6 -220Q${a * 0.55} ${b - 34} ${a} ${b + 22}`} />; })}</g></g>)}
    {/* ambulance */}
    <g className="cq-ambulance"><ellipse cx="0" cy="838" rx="150" ry="13" fill="#000" opacity=".45" /><path d="M-130 830V734h170l54 42l28 10v44Z" fill="#e9f1f7" /><path d="M46 744h22l28 32h-50Z" fill="#26496b" /><path d="M-130 784h252v12h-252Z" fill="#2aa9cf" /><path d="M-58 748v28M-72 762h28" stroke="#e25563" strokeWidth="9" /><rect x="-20" y="722" width="40" height="12" rx="4" fill="#4fb8ff" className="cq-beacon" /><circle cx="-84" cy="832" r="20" fill="#0a121e" /><circle cx="72" cy="832" r="20" fill="#0a121e" /><circle cx="-84" cy="832" r="8" fill="#7d90a4" /><circle cx="72" cy="832" r="8" fill="#7d90a4" /></g>
  </Svg>;
};

const Ward = ({ dim = false }: { dim?: boolean }) => <Svg>
  <defs><Grad id="wdWallL" h stops={[[0, '#16283f'], [1, '#3a5c7c']]} /><Grad id="wdWallR" h stops={[[0, '#33536f'], [1, '#13233a']]} /><Grad id="wdFloor" stops={[[0, '#496b86'], [1, '#0b1626']]} /><Grad id="wdCeil" stops={[[0, '#0d1a2b'], [1, '#456480']]} /><Glow id="wdGlow" color="#cdf2ff" /><Grad id="wdRef" stops={[[0, '#d9f6ff', 0.35], [1, '#d9f6ff', 0]]} /></defs>
  <path d="M0 0H1600L980 330H620Z" fill="url(#wdCeil)" /><path d="M0 900H1600L980 560H620Z" fill="url(#wdFloor)" /><path d="M0 0L620 330V560L0 900Z" fill="url(#wdWallL)" /><path d="M1600 0L980 330V560L1600 900Z" fill="url(#wdWallR)" />
  <rect x="620" y="330" width="360" height="230" fill="#5a7e9b" /><rect x="690" y="372" width="220" height="188" fill="#89aac2" /><path d="M800 372V560" stroke="#3a5871" strokeWidth="4" /><rect x="722" y="400" width="54" height="70" fill="#dff7ff" /><rect x="824" y="400" width="54" height="70" fill="#dff7ff" />
  <rect x="725" y="342" width="150" height="22" rx="3" fill="#0b1c30" /><text x="800" y="358" textAnchor="middle" fontSize="15" letterSpacing="3" fontFamily="Saira Variable, sans-serif" fill="#3fd5f0">CATH LAB</text>
  {[[800, 40, 420, 26], [800, 140, 270, 17], [800, 212, 180, 12], [800, 264, 120, 8]].map(([x, y, w, h], i) => <g key={i}><rect x={x - w / 2} y={y} width={w} height={h} fill="#effcff" className={i === 1 ? 'cq-flicker' : undefined} /><ellipse cx={x} cy={y + h} rx={w * 0.85} ry={h * 6} fill="url(#wdGlow)" opacity=".34" /></g>)}
  <path d="M640 560H960L1130 900H470Z" fill="url(#wdRef)" />
  <path d="M0 690L620 470M1600 690L980 470" stroke="#7fb4cf" strokeWidth="9" opacity=".4" /><path d="M0 720L620 480M1600 720L980 480" stroke="#071220" strokeWidth="4" opacity=".6" />
  {/* left doors */}
  <path d="M470 250L590 314V576L470 642Z" fill="#6d90ab" /><path d="M492 288L568 326V420L492 398Z" fill="#c9eefd" opacity=".85" /><circle cx="574" cy="462" r="6" fill="#e9f5fb" /><path d="M596 330l22 11v26l-22 -9Z" fill="#3fd5f0" opacity=".7" />
  {/* procedure board */}
  <path d="M268 196L424 272V424L268 392Z" fill="#071323" stroke="#6fb8d4" strokeWidth="5" /><g stroke="#3fd5f0" strokeWidth="5" opacity=".9"><path d="M288 236l70 32M288 268l118 44M288 300l96 32M288 332l110 32" /></g><path d="M372 356l34 9" stroke="#ff5d6c" strokeWidth="9" className="cq-beacon" />
  <path d="M40 60L200 146V772L40 860Z" fill="#547691" /><path d="M66 140L172 192V360L66 330Z" fill="#a5cfe2" opacity=".55" />
  {/* nurses' station */}
  <path d="M1030 530L1420 600V850L1030 650Z" fill="#c6d6e2" /><path d="M1030 530L1420 600L1500 566L1090 512Z" fill="#eef6fb" /><path d="M1420 600L1500 566V800L1420 850Z" fill="#7f9bb0" /><path d="M1030 566L1420 648" stroke="#3fd5f0" strokeWidth="7" opacity=".9" />
  <path d="M1130 440l96 12v78l-96 -12Z" fill="#081626" stroke="#4b6d88" strokeWidth="4" /><path d="M1142 486l18 2l6 -18l9 32l7 -12l34 5" stroke="#48e0a4" strokeWidth="3" fill="none" className="cq-trace" pathLength={1} /><path d="M1262 456l92 12v80l-92 -12Z" fill="#081626" stroke="#4b6d88" strokeWidth="4" /><path d="M1276 484l60 8M1276 502l44 6M1276 520l54 7" stroke="#3fd5f0" strokeWidth="4" />
  {/* plant and chairs */}
  <g stroke="#2f6d5b" strokeWidth="9" strokeLinecap="round" fill="none"><path d="M1540 720Q1500 640 1520 580M1544 720Q1550 630 1590 590M1542 720Q1530 620 1550 540" /></g><path d="M1512 720h64l-10 80h-44Z" fill="#23394f" />
  {dim && <rect width="1600" height="900" fill="#040a18" opacity=".45" />}
</Svg>;

const Consult = () => <Svg>
  <defs><Grad id="csWall" h stops={[[0, '#3a5672'], [0.42, '#5e7f99'], [1, '#1c3048']]} /><Grad id="csWin" stops={[[0, '#a5dcff'], [0.6, '#fbe3c0'], [1, '#f7c795']]} /><Grad id="csFloor" stops={[[0, '#2a3f56'], [1, '#0a1424']]} /><Grad id="csDesk" stops={[[0, '#8b6a4f'], [1, '#3d2b20']]} /><Glow id="csSun" color="#ffe8c4" /></defs>
  <rect width="1600" height="900" fill="url(#csWall)" /><rect y="700" width="1600" height="200" fill="url(#csFloor)" /><rect y="690" width="1600" height="14" fill="#16283b" />
  {/* window */}
  <rect x="130" y="110" width="420" height="390" fill="#e8f3fa" /><rect x="148" y="128" width="384" height="354" fill="url(#csWin)" /><path d="M148 482V400h50v-44h40v60h70v-90h44v70h60v-30h50v50h70v66Z" fill="#7ba2bd" opacity=".75" /><path d="M148 440Q340 426 532 440V482H148Z" fill="#5b93b8" opacity=".6" />
  <g stroke="#f5fbff" strokeWidth="7" opacity=".7">{[...Array(9)].map((_, i) => <path key={i} d={`M148 ${146 + i * 22}H532`} />)}</g><path d="M340 128V482" stroke="#e8f3fa" strokeWidth="9" />
  <ellipse cx="430" cy="420" rx="620" ry="430" fill="url(#csSun)" opacity=".3" /><path d="M150 700L560 700L920 900H260Z" fill="#ffe6bf" opacity=".1" />
  {/* heart poster */}
  <rect x="690" y="130" width="210" height="280" rx="4" fill="#edf4f8" /><rect x="690" y="130" width="210" height="34" rx="4" fill="#21577a" /><text x="795" y="153" textAnchor="middle" fontSize="16" fontFamily="Saira Variable, sans-serif" letterSpacing="2" fill="#fff">CORONARY ARTERIES</text>
  <path d="M795 376C730 330 726 256 762 236C780 226 792 238 796 250C802 234 826 224 846 242C876 270 850 340 795 376Z" fill="#d8877d" /><path d="M796 250C800 280 806 320 798 366M799 268C824 270 842 290 836 322M790 252C766 256 752 280 762 320" fill="none" stroke="#a62b38" strokeWidth="6" strokeLinecap="round" /><path d="M786 238v-26M806 234v-30" stroke="#c46a62" strokeWidth="13" strokeLinecap="round" />
  {/* shelves, monitor, exam lamp */}
  <rect x="1040" y="170" width="330" height="12" fill="#e2edf4" /><rect x="1040" y="300" width="330" height="12" fill="#e2edf4" />{[['#2aa9cf', 58], ['#d9e6ee', 74], ['#e2a05a', 50], ['#35597a', 80], ['#d9e6ee', 62], ['#3f8f7f', 70]].map(([c, h], i) => <rect key={i} x={1058 + i * 36} y={170 - Number(h)} width="28" height={Number(h)} fill={String(c)} />)}{[62, 48, 74, 56].map((h, i) => <rect key={i} x={1190 + i * 38} y={300 - h} width="30" height={h} fill={['#cfdde6', '#2a6f8f', '#8fb3c6', '#dfe8ee'][i]} />)}
  <circle cx="1100" cy="266" r="30" fill="#efe6d6" /><path d="M1100 296v-6M1082 266a18 18 0 0 1 36 0" stroke="#b9a98c" strokeWidth="4" fill="none" />
  <path d="M1480 900V330q0-60-60-60" stroke="#9db4c4" strokeWidth="11" fill="none" /><path d="M1430 246l-60 44l34 44l62 -46Z" fill="#dbe9f1" /><path d="M1380 300l26 32l-150 230h-120Z" fill="#fff6dc" opacity=".08" />
  {/* desk edge in the foreground gives the first-person seat */}
  <path d="M1060 640h540v52h-540Z" fill="url(#csDesk)" /><rect x="1090" y="692" width="24" height="210" fill="#2b1e17" /><rect x="1190" y="484" width="220" height="136" rx="6" fill="#0a1626" stroke="#5a7389" strokeWidth="5" /><rect x="1204" y="498" width="192" height="108" fill="#0f3146" /><Trace x={1214} y={556} w={172} /><path d="M1290 620h20v20h-20Z" fill="#5a7389" /><rect x="1450" y="618" width="110" height="16" rx="2" fill="#dfe8ee" /><rect x="1456" y="604" width="100" height="14" rx="2" fill="#2aa9cf" />
</Svg>;

const Office = () => <Svg>
  <defs><Grad id="ofWall" stops={[[0, '#0a1424'], [1, '#1b3049']]} /><Grad id="ofLb" stops={[[0, '#eefbff'], [1, '#a9d9ec']]} /><Glow id="ofGlow" color="#7fe0ff" /><Grad id="ofDesk" stops={[[0, '#2e4a63'], [1, '#0c1726']]} /></defs>
  <rect width="1600" height="900" fill="url(#ofWall)" /><g stroke="#25405c" strokeWidth="3" opacity=".7">{[260, 560, 1040, 1340].map((x) => <path key={x} d={`M${x} 0V720`} />)}</g>
  <ellipse cx="350" cy="320" rx="560" ry="420" fill="url(#ofGlow)" opacity=".32" /><ellipse cx="1260" cy="320" rx="520" ry="400" fill="url(#ofGlow)" opacity=".26" />
  {/* lightbox with ECG sheets */}
  <rect x="100" y="140" width="500" height="350" rx="6" fill="#0d1c2c" /><rect x="116" y="156" width="468" height="318" fill="url(#ofLb)" />
  <g>{[0, 1].map((k) => <g key={k} transform={`translate(${136 + k * 226} 180)`}><rect width="204" height="270" fill="#fff5f3" /><g stroke="#f0b9b2" strokeWidth="1">{[...Array(13)].map((_, i) => <path key={i} d={`M0 ${i * 21}H204`} />)}{[...Array(10)].map((_, i) => <path key={i} d={`M${i * 21} 0V270`} />)}</g>{[56, 126, 196].map((y) => <path key={y} d={[0, 1, 2].map((i) => `${i ? 'L' : 'M'}${10 + i * 62} ${y}h16q5 -8 10 0h5l3 5l4 -34l5 38l3 -9h6q7 -12 12 0`).join(' ')} fill="none" stroke="#18222e" strokeWidth="2.4" />)}</g>)}</g>
  {/* angiography screen */}
  <rect x="1010" y="130" width="500" height="370" rx="8" fill="#050b14" stroke="#33506b" strokeWidth="6" /><rect x="1026" y="146" width="468" height="338" fill="#93a4ae" /><ellipse cx="1260" cy="320" rx="230" ry="160" fill="#b8c5cc" /><g fill="none" stroke="#2a343c" strokeLinecap="round"><path d="M1130 190Q1170 214 1204 220" strokeWidth="12" /><path d="M1204 220Q1290 230 1330 290T1392 440" strokeWidth="10" /><path d="M1204 220Q1220 300 1196 360T1240 450" strokeWidth="9" /><path d="M1318 270Q1380 282 1420 330M1346 330Q1300 360 1300 410M1210 300Q1270 330 1282 390" strokeWidth="5" /></g><path d="M1100 156Q1086 190 1130 190" stroke="#1d252c" strokeWidth="9" fill="none" />
  <rect x="690" y="150" width="230" height="150" rx="5" fill="#081626" stroke="#33506b" strokeWidth="5" /><Trace x={704} y={210} w={200} /><Trace x={704} y={262} w={200} c="#3fd5f0" />
  <path d="M0 720H1600V900H0Z" fill="url(#ofDesk)" /><path d="M0 720H1600" stroke="#5fc8e6" strokeWidth="4" opacity=".55" /><path d="M150 760l240 -10l26 90l-280 14Z" fill="#e8d3a8" /><path d="M172 750l220 -8l20 78l-250 12Z" fill="#fbfdff" /><path d="M200 770l150 -5M206 788l170 -6M210 806l120 -4" stroke="#8ea3b5" strokeWidth="4" />
</Svg>;

const Bedside = () => <Svg>
  <defs><Grad id="bdWall" h stops={[[0, '#23405a'], [0.5, '#44657f'], [1, '#182b41']]} /><Grad id="bdFloor" stops={[[0, '#2b435b'], [1, '#0a1423']]} /><Grad id="bdDawn" stops={[[0, '#5f8fc4'], [1, '#ffc896']]} /><Glow id="bdLamp" color="#fff0cf" /><Grad id="bdCurt" h stops={[[0, '#2c7f95'], [0.5, '#1f5e73'], [1, '#2c7f95']]} /></defs>
  <rect width="1600" height="900" fill="url(#bdWall)" /><rect y="690" width="1600" height="210" fill="url(#bdFloor)" />
  <rect x="1130" y="110" width="330" height="330" fill="#e2edf4" /><rect x="1146" y="126" width="298" height="298" fill="url(#bdDawn)" /><path d="M1146 424v-60h60v-40h46v50h70v-70h44v60h78v60Z" fill="#2c4a6b" opacity=".85" /><path d="M1295 126V424" stroke="#e2edf4" strokeWidth="8" />
  {/* bed-head service panel */}
  <rect x="300" y="226" width="640" height="54" rx="6" fill="#d5e3ec" /><rect x="300" y="222" width="640" height="8" fill="#fffbe9" /><ellipse cx="620" cy="230" rx="470" ry="200" fill="url(#bdLamp)" opacity=".5" /><g fill="#496a82"><circle cx="350" cy="254" r="12" /><circle cx="392" cy="254" r="12" /><rect x="800" y="242" width="28" height="24" rx="3" /><rect x="842" y="242" width="28" height="24" rx="3" /></g>
  {/* monitor */}
  <path d="M980 170v90h-40" stroke="#93abbc" strokeWidth="10" fill="none" /><rect x="880" y="60" width="230" height="160" rx="9" fill="#0a1626" stroke="#6b8499" strokeWidth="5" /><Trace x={896} y={112} w={150} /><Trace x={896} y={164} w={150} c="#3fd5f0" /><g fontFamily="Saira Variable, sans-serif" fontSize="30" fontWeight="600"><text x="1058" y="118" fill="#48e0a4">64</text><text x="1058" y="170" fill="#3fd5f0">97</text></g>
  {/* bed */}
  <path d="M250 480q0-46 50-46h560q50 0 50 46v210H250Z" fill="#dce9f1" /><path d="M320 470q0-28 40-28h200q40 0 40 28v70H320Z" fill="#fff" /><path d="M250 560H910V700H250Z" fill="#7fb6c9" /><path d="M250 560H910V588H250Z" fill="#a9d4e2" /><path d="M230 420v340M930 460v300" stroke="#8fa6b7" strokeWidth="15" strokeLinecap="round" /><path d="M250 700H920V728H250Z" fill="#607b90" />
  {/* IV pole */}
  <path d="M196 250V800M196 256q-34-20-38 6M196 256q34-20 38 6" stroke="#a9bccb" strokeWidth="8" fill="none" strokeLinecap="round" /><path d="M140 266h38v92q-19 22-38 0Z" fill="#c8ecf8" opacity=".85" /><path d="M140 310h38v48q-19 22-38 0Z" fill="#7fcde8" opacity=".7" /><path d="M159 372Q168 520 300 560" stroke="#c8ecf8" strokeWidth="4" fill="none" />
  {/* curtain */}
  <path d="M0 40H130V800Q100 780 90 806Q70 780 48 806Q28 784 0 806Z" fill="url(#bdCurt)" /><g stroke="#123f50" strokeWidth="5" opacity=".6"><path d="M34 40V800M70 40V800M104 40V796" /></g><path d="M1500 40H1600V806Q1570 784 1548 806Q1526 784 1500 800Z" fill="url(#bdCurt)" />
</Svg>;

const CathLab = () => <Svg>
  <defs><Grad id="clWall" stops={[[0, '#071224'], [1, '#17304b']]} /><Grad id="clFloor" stops={[[0, '#1d3a56'], [1, '#060d18']]} /><Glow id="clLamp" color="#e6f9ff" /><Glow id="clCy" color="#3fc5f0" /><Grad id="clArm" stops={[[0, '#f4f9fc'], [1, '#8da5b8']]} /><Grad id="clArm2" h stops={[[0, '#8da5b8'], [0.5, '#f4f9fc'], [1, '#8da5b8']]} /></defs>
  <rect width="1600" height="900" fill="url(#clWall)" /><g stroke="#1f3f5e" strokeWidth="3">{[200, 460, 1140, 1400].map((x) => <path key={x} d={`M${x} 0V640`} />)}<path d="M0 320H1600" opacity=".5" /></g><path d="M0 640H1600V900H0Z" fill="url(#clFloor)" /><path d="M0 640H1600" stroke="#3fc5f0" strokeWidth="4" opacity=".6" />
  {/* control room window */}
  <rect x="70" y="170" width="350" height="220" rx="6" fill="#0a2036" stroke="#5a7a95" strokeWidth="8" /><rect x="82" y="182" width="326" height="196" fill="#1d4d6c" opacity=".75" /><path d="M150 378v-60a30 30 0 0 1 60 0v60ZM270 378v-50a27 27 0 0 1 54 0v50Z" fill="#0a1a2c" /><path d="M82 378L250 182h70L150 378Z" fill="#fff" opacity=".07" />
  {/* ceiling lamp */}
  <path d="M800 0v60" stroke="#8da5b8" strokeWidth="14" /><ellipse cx="800" cy="84" rx="140" ry="32" fill="#cfdfe9" /><ellipse cx="800" cy="94" rx="112" ry="20" fill="#fff" /><path d="M690 96L380 660H1220L910 96Z" fill="#dff7ff" opacity=".09" /><ellipse cx="800" cy="600" rx="560" ry="230" fill="url(#clLamp)" opacity=".28" />
  {/* monitor bank */}
  <path d="M1220 0v90" stroke="#5a7a95" strokeWidth="13" /><rect x="1030" y="90" width="430" height="270" rx="8" fill="#050b14" stroke="#4b6a85" strokeWidth="6" /><ellipse cx="1245" cy="230" rx="380" ry="260" fill="url(#clCy)" opacity=".25" /><rect x="1044" y="104" width="232" height="242" fill="#9babb4" /><g fill="none" stroke="#27313a" strokeLinecap="round"><path d="M1080 140Q1120 158 1146 160Q1200 170 1220 220T1246 326" strokeWidth="9" /><path d="M1146 160Q1160 220 1142 260T1170 330M1212 200Q1246 212 1264 240" strokeWidth="6" /></g>
  <Trace x={1290} y={156} w={156} /><Trace x={1290} y={226} w={156} c="#ff7a86" /><Trace x={1290} y={296} w={156} c="#3fd5f0" />
  {/* C-arm */}
  <g><path d="M560 200C420 260 380 420 440 560C470 630 540 676 620 690L634 642C570 630 516 594 492 540C446 432 480 306 586 252Z" fill="url(#clArm)" /><rect x="560" y="178" width="190" height="96" rx="16" fill="url(#clArm2)" /><rect x="590" y="272" width="130" height="24" rx="4" fill="#4b6478" /><rect x="600" y="636" width="140" height="74" rx="14" fill="url(#clArm2)" /><path d="M632 636l10 -26h56l10 26Z" fill="#5d778c" /><path d="M424 470h-120v320h-90v36h250v-36h-90V500h50Z" fill="#a9bdcc" /><path d="M578 226h70" stroke="#3fd5f0" strokeWidth="6" /></g>
  {/* table */}
  <path d="M520 520H1330q26 0 26 22v16H520Z" fill="#26455f" /><path d="M540 486H1320q18 0 18 34H540Z" fill="#5fa7bf" /><path d="M560 486q10-34 60-34h70q30 0 40 34Z" fill="#eaf5fa" /><path d="M1040 558h110v230h70v26H970v-26h70Z" fill="#8ba2b4" />
  {/* contrast injector and lead shield */}
  <path d="M1440 420v390M1400 816h80" stroke="#8ba2b4" strokeWidth="12" strokeLinecap="round" /><rect x="1396" y="380" width="92" height="70" rx="9" fill="#dbe8f0" /><rect x="1356" y="398" width="44" height="26" rx="8" fill="#9bdcf2" /><rect x="1410" y="394" width="60" height="30" rx="3" fill="#0f3146" />
  <path d="M905 0v210" stroke="#5a7a95" strokeWidth="8" /><path d="M850 210h112q14 0 14 14v130q0 60-60 60h-66Z" fill="#a9e4f7" opacity=".17" stroke="#a9e4f7" strokeWidth="3" />
</Svg>;

const SCENES: Record<string, ComponentType> = {
  exterior: Exterior, ward: () => <Ward />, consult: Consult, office: Office, bedside: Bedside, cathlab: CathLab, corridor: () => <Ward dim />,
};
export const BACKGROUND_IDS = Object.keys(SCENES);

export const Background = memo(function Background({ id }: { id: string }) {
  const o = assetOverrides.backgrounds[id];
  if (o?.kind === 'video') return <video src={o.src} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />;
  if (o) return <img src={o.src} alt="" className="absolute inset-0 h-full w-full object-cover" />;
  const Scene = SCENES[id] ?? Ward;
  return <Scene />;
});
