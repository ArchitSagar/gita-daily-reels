// Meera and Madhav as code-drawn anime characters: same face every frame, they blink, talk, breathe, tilt.
import React from 'react';

const LOOKS = {
  madhav: {skin: '#cf926a', shade: '#a8704e', cloth: '#e6ad3f', clothShade: '#b9852a', iris: '#7a4a26'},
  meera: {skin: '#dca37c', shade: '#b77c5a', cloth: '#1f838b', clothShade: '#135c63', iris: '#8a5a2b'},
};
const HAIR = '#18131f';
const FACE = 'M192,300 C190,205 410,205 408,300 C410,340 406,372 398,400 C384,446 344,486 300,492 C256,486 216,446 202,400 C194,372 190,340 192,300Z';
const TORSO = 'M88,1000 L104,720 C110,622 168,584 242,566 L300,604 L358,566 C432,584 490,622 496,720 L512,1000Z';
const EYE = 'M-38,4 C-30,-24 30,-26 38,-2 C28,20 -28,22 -38,4Z';

// beads along a quadratic curve a -> b with control c
const beads = (a, c, b, n, r, fill) => Array.from({length: n}, (_, i) => {
  const t = i / (n - 1), u = 1 - t;
  const x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0];
  const y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1];
  return <circle key={i} cx={x} cy={y} r={r} fill={fill} stroke="#3a2010" strokeWidth={1}/>;
});

const Jasmine = ({x, y, s = 1}) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[0, 72, 144, 216, 288].map((a) => (
      <ellipse key={a} cx={0} cy={-8} rx={5} ry={8} fill="#fffdf4" transform={`rotate(${a})`}/>
    ))}
    <circle r={3.5} fill="#f2d36b"/>
  </g>
);

function Eye({x, y, open, look, lookY, side, meera, uid}) {
  const cid = `${uid}-eye${side}`;
  const ix = look * 9 * side;
  return (
    <g transform={`translate(${x} ${y}) scale(${side} ${open})`}>
      <defs><clipPath id={cid}><path d={EYE}/></clipPath></defs>
      <path d={EYE} fill="#fbf6f0"/>
      <g clipPath={`url(#${cid})`}>
        <circle cx={ix} cy={2 + lookY * 6} r={22} fill={`url(#${uid}-iris)`}/>
        <circle cx={ix} cy={3 + lookY * 6} r={10} fill="#140a06"/>
        <circle cx={ix - 7 * side} cy={-6 + lookY * 6} r={6.5} fill="#fff"/>
        <circle cx={ix + 6 * side} cy={9 + lookY * 6} r={3} fill="#fff" opacity={0.75}/>
        <path d="M-44,-30 H44 V-6 C20,-18 -20,-18 -44,-4Z" fill="#3b1d12" opacity={0.2}/>
      </g>
      <path d="M-43,6 C-35,-29 33,-31 45,-5" fill="none" stroke="#1c100c" strokeWidth={meera ? 7.5 : 6} strokeLinecap="round"/>
      {meera && <path d="M42,-6 L57,-17" stroke="#1c100c" strokeWidth={5} strokeLinecap="round"/>}
      <path d="M-28,17 C-8,23 12,22 30,13" stroke="#8a5a48" strokeWidth={2.2} fill="none" opacity={0.55}/>
    </g>
  );
}

const Brow = ({x, y, side, tilt, lift, meera}) => (
  <g transform={`translate(${x} ${y + lift}) scale(${side} 1) rotate(${tilt})`}>
    <path d="M-34,6 C-18,-6 14,-8 36,0" fill="none" stroke="#1c120e" strokeWidth={meera ? 6 : 9} strokeLinecap="round"/>
  </g>
);

function Mouth({o, expr, shape = 'a'}) {
  const curve = expr === 'smile' ? 9 : expr === 'worried' ? -6 : 3;
  if (o < 0.05 || shape === 'm') {
    return <path d={`M-24,0 Q0,${curve} 24,0`} stroke="#6b2a22" strokeWidth={4.5} fill="none" strokeLinecap="round"/>;
  }
  if (shape === 'o') {
    return (
      <g>
        <ellipse cx={0} cy={6} rx={10 + 5 * o} ry={6 + 15 * o} fill="#4a1414"/>
        <ellipse cx={0} cy={11 + 7 * o} rx={6} ry={2 + 4 * o} fill="#c45c5c"/>
      </g>
    );
  }
  const d = shape === 'e' ? 4 + 11 * o : 6 + 26 * o, w = shape === 'e' ? 27 + 6 * o : 21 + 6 * o;
  return (
    <g>
      <path d={`M${-w},0 Q0,${curve - 5} ${w},0 Q0,${d + curve} ${-w},0Z`} fill="#4a1414"/>
      {o > 0.25 && <path d={`M${-w * 0.7},1 Q0,${curve - 4} ${w * 0.7},1 L${w * 0.6},6 Q0,${curve} ${-w * 0.6},6Z`} fill="#fff" opacity={0.92}/>}
      <ellipse cx={0} cy={d * 0.62 + curve * 0.5} rx={w * 0.5} ry={d * 0.22} fill="#c45c5c"/>
    </g>
  );
}

const SHOULDER = {l: [168, 632], r: [432, 632]};
const GESTURES = {
  head: () => ({side: 'l', to: [252, 300], bend: -1}),
  think: () => ({side: 'l', to: [300, 505], bend: 1}),
  explain: (f) => ({side: 'r', to: [545 + Math.sin(f / 9) * 18, 690 + Math.sin(f / 6) * 14], bend: 1}),
  shoulder: (f) => ({side: 'r', to: [640, 680 + Math.sin(f / 20) * 4], bend: 1}),
};
function Arm({side, to, bend, L, id}) {
  const [sx, sy] = SHOULDER[side], a = 200, b = 185;
  let dx = to[0] - sx, dy = to[1] - sy;
  const k = Math.min(Math.hypot(dx, dy), a + b - 2) / Math.hypot(dx, dy);
  dx *= k; dy *= k;
  const d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
  const al = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d))));
  const ex = sx + a * Math.cos(th + bend * al), ey = sy + a * Math.sin(th + bend * al), hx = sx + dx, hy = sy + dy;
  const ang = (Math.atan2(hy - ey, hx - ex) * 180) / Math.PI;
  const path = `M${sx},${sy} L${ex},${ey} L${hx},${hy}`;
  return (
    <g>
      <path d={path} stroke={L.clothShade} strokeWidth={76} fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <path d={path} stroke={`url(#${id}-cloth)`} strokeWidth={64} fill="none" strokeLinecap="round" strokeLinejoin="round"/>
      <g transform={`translate(${hx} ${hy}) rotate(${ang - 90})`}>
        <ellipse cx={0} cy={24} rx={25} ry={33} fill={L.skin} stroke={L.shade} strokeWidth={3}/>
        <ellipse cx={side === 'l' ? 22 : -22} cy={12} rx={9} ry={19} fill={L.skin} stroke={L.shade} strokeWidth={2.5}
                 transform={`rotate(${side === 'l' ? -25 : 25} ${side === 'l' ? 22 : -22} 12)`}/>
        {[-12, 0, 12].map((x) => <path key={x} d={`M${x},40 L${x},52`} stroke={L.shade} strokeWidth={2} opacity={0.6}/>)}
      </g>
    </g>
  );
}

export function Toon({who, expr = 'calm', f, mouth = 0, viseme = 'a', look = 0, lookY = 0, tilt = 0, width = 900,
                      gesture, rim, rimSide = 1, wind = 0, nod = 0}) {
  const m = who === 'meera';
  const L = LOOKS[who];
  const id = `${who}${width}`;
  const period = m ? 101 : 89;
  const ph = (f + (m ? 30 : 61)) % period;
  const blink = ph < 7 ? Math.sin((ph / 7) * Math.PI) : 0;
  const open = Math.max(0.07, (expr === 'smile' ? 0.86 : 1) * (1 - blink));
  const head = Math.sin(f / 41) * 1.8 + tilt + mouth * Math.sin(f / 3.3) * 1.6;
  const breathe = 1 + Math.sin(f / 23) * (expr === 'worried' ? 0.026 : 0.012); // worried = slow heavy sighs
  const brow = expr === 'worried' ? {tilt: 13, lift: -2} : expr === 'smile' ? {tilt: -3, lift: -9} : {tilt: 2, lift: -3};
  const swing = Math.sin(f / 15) * 7;
  const braid = Math.sin(f / 29) * 2.5 * (1 + wind * 2) + head * 0.5;
  const g = gesture && GESTURES[gesture](f);
  return (
    <svg viewBox="0 0 600 1000" width={width} height={(width * 1000) / 600} style={{overflow: 'visible'}}>
      <defs>
        <radialGradient id={`${id}-iris`} cx="45%" cy="38%" r="62%">
          <stop offset="0%" stopColor={L.iris}/>
          <stop offset="70%" stopColor="#3a1f10"/>
          <stop offset="100%" stopColor="#1a0d07"/>
        </radialGradient>
        <linearGradient id={`${id}-face`} x1="0" x2="1">
          <stop offset="0%" stopColor={L.shade}/>
          <stop offset="24%" stopColor={L.skin}/>
          <stop offset="82%" stopColor={L.skin}/>
          <stop offset="100%" stopColor={L.shade}/>
        </linearGradient>
        <clipPath id={`${id}-fc`}><path d={FACE}/></clipPath>
        <clipPath id={`${id}-rc`}><rect x={rimSide > 0 ? 330 : -100} y={0} width={400} height={1000}/></clipPath>
        <filter id={`${id}-soft`}><feGaussianBlur stdDeviation={3}/></filter>
        <linearGradient id={`${id}-cloth`} x1="0" x2="0.3" y1="0" y2="1">
          <stop offset="0%" stopColor={L.cloth}/>
          <stop offset="100%" stopColor={L.clothShade}/>
        </linearGradient>
      </defs>

      {m && <path d="M178,330 C150,430 160,560 176,640 C200,700 260,690 300,690 C340,690 400,700 424,640 C440,560 450,430 422,330Z"
                  fill={HAIR} transform={`rotate(${head * 0.6} 300 470)`}/>}

      <g transform={`translate(300 1000) scale(1 ${breathe}) translate(-300 -1000)`}>
        <path d="M262,430 L262,580 Q300,606 338,580 L338,430Z" fill={L.skin}/>
        <ellipse cx={300} cy={500} rx={40} ry={22} fill={L.shade} opacity={0.7}/>
        <path d={TORSO} fill={`url(#${id}-cloth)`}/>
        {rim && <path d={TORSO} fill="none" stroke={rim} strokeWidth={12} clipPath={`url(#${id}-rc)`} filter={`url(#${id}-soft)`} opacity={0.85}/>}
        <path d="M150,640 C130,720 118,820 112,1000 M450,640 C470,720 482,820 488,1000" stroke={L.clothShade} strokeWidth={5} fill="none" opacity={0.55}/>
        {m ? (
          <g>
            <path d="M250,568 L300,646 L350,568Z" fill={L.skin}/>
            <path d="M246,566 L300,658 L354,566" stroke="#d6aa4a" strokeWidth={8} fill="none" strokeLinejoin="round"/>
            {beads([258, 572], [300, 690], [342, 572], 26, 4.2, '#7a4b2a')}
            <path d="M95,700 C110,620 170,585 238,568 C262,640 330,760 470,860 L505,1000 L380,1000 C330,880 250,760 190,700 C160,690 120,700 95,700Z" fill="#efe4cd"/>
            <path d="M238,568 C262,640 330,760 470,860 L505,1000" stroke="#d6aa4a" strokeWidth={7} fill="none"/>
            <path d="M210,660 C250,730 300,800 350,900 M170,700 C220,770 270,850 300,960" stroke="#cbbd9f" strokeWidth={3} fill="none"/>
          </g>
        ) : (
          <g>
            <path d="M246,566 Q300,596 354,566 L350,588 Q300,616 250,588Z" fill={L.clothShade}/>
            <path d="M293,598 L307,598 L307,820 L293,820Z" fill={L.clothShade} opacity={0.6}/>
            {[630, 680, 730].map((y) => <circle key={y} cx={300} cy={y} r={5} fill="#8a6420"/>)}
            {beads([256, 580], [300, 712], [344, 580], 22, 5.5, '#7a4b2a')}
            <path d="M200,760 C230,800 250,860 255,940 M390,770 C370,830 365,880 368,960" stroke={L.clothShade} strokeWidth={3} fill="none" opacity={0.6}/>
          </g>
        )}
      </g>

      <g transform={`translate(0 ${nod * Math.max(0, Math.sin(f / 9)) * 8}) rotate(${head} 300 470)`}>
        {m ? <path d="M184,332 C166,190 236,136 300,136 C364,136 434,190 416,332Z" fill={HAIR}/>
           : <path d="M182,330 C160,190 235,140 302,140 C372,140 448,190 420,330Z" fill={HAIR}/>}
        {[196, 404].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={352} rx={18} ry={30} fill={L.skin}/>
            <ellipse cx={x} cy={352} rx={8} ry={16} fill={L.shade} opacity={0.6}/>
          </g>
        ))}
        {m && [196, 404].map((x) => (
          <g key={x} transform={`rotate(${swing} ${x} 378)`}>
            <circle cx={x} cy={384} r={6} fill="#e0b44c"/>
            <path d={`M${x - 14},${410} Q${x},${386} ${x + 14},${410}Z`} fill="#e0b44c" stroke="#a8802c" strokeWidth={1.5}/>
            {[-9, 0, 9].map((d) => <circle key={d} cx={x + d} cy={414} r={2.6} fill="#f5d37a"/>)}
          </g>
        ))}
        <path d={FACE} fill={`url(#${id}-face)`}/>
        <ellipse cx={300} cy={258} rx={120} ry={36} fill={L.shade} opacity={0.5} clipPath={`url(#${id}-fc)`}/>
        {rim && <path d={FACE} fill="none" stroke={rim} strokeWidth={10} clipPath={`url(#${id}-rc)`} filter={`url(#${id}-soft)`}/>}
        <ellipse cx={232} cy={404} rx={26} ry={12} fill="#ee7f86" opacity={m ? 0.38 : 0.22}/>
        <ellipse cx={368} cy={404} rx={26} ry={12} fill="#ee7f86" opacity={m ? 0.38 : 0.22}/>
        <Eye x={245} y={355} open={open} look={look} lookY={lookY} side={-1} meera={m} uid={id}/>
        <Eye x={355} y={355} open={open} look={look} lookY={lookY} side={1} meera={m} uid={id}/>
        <Brow x={245} y={306} side={-1} meera={m} {...brow}/>
        <Brow x={355} y={306} side={1} meera={m} {...brow}/>
        <path d="M297,384 Q304,402 291,405" stroke={L.shade} strokeWidth={3} fill="none" strokeLinecap="round"/>
        <g transform="translate(300 443)"><Mouth o={mouth} expr={expr} shape={viseme}/></g>
        {m ? (
          <g>
            <path d="M300,262 L300,304" stroke="#f1dca6" strokeWidth={4} strokeLinecap="round"/>
            <circle cx={300} cy={318} r={6.5} fill="#c8102e"/>
            <path d="M190,300 C185,200 240,150 300,150 C360,150 415,200 410,300 C400,240 360,200 300,195 C240,200 200,240 190,300Z" fill={HAIR}/>
            <path d="M300,165 C250,165 205,200 196,260 C192,300 190,340 186,384 C202,330 224,280 300,192Z" fill={HAIR}/>
            <path d="M300,165 C350,165 395,200 404,260 C408,300 410,340 414,384 C398,330 376,280 300,192Z" fill={HAIR}/>
            <path d="M232,190 C258,172 290,168 300,170" stroke="#3a3350" strokeWidth={5} fill="none" strokeLinecap="round"/>
          </g>
        ) : (
          <g>
            <path d="M290,286 Q300,334 310,286" stroke="#f1dca6" strokeWidth={6} fill="none" strokeLinecap="round"/>
            <circle cx={300} cy={318} r={3.5} fill="#e2531f"/>
            <path d="M185,300 C180,210 240,165 305,168 C375,170 425,215 418,300 C405,262 392,250 380,246 C372,268 352,280 336,284 C342,262 338,250 330,244 C318,268 292,282 262,286 C276,266 276,254 270,246 C252,262 228,272 206,272 C214,258 214,250 212,244 C200,262 192,280 185,300Z" fill={HAIR}/>
            <path d="M240,200 C270,186 330,183 362,198" stroke="#3a3a55" strokeWidth={6} fill="none" strokeLinecap="round"/>
          </g>
        )}
        {wind > 0 && [-1, 1].map((sd) => {
          const w = Math.sin(f / 6 + sd) * wind * 16;
          return <path key={sd} d={`M${300 + sd * 96},236 Q${300 + sd * (142 + w)},330 ${300 + sd * (124 + w * 1.7)},${m ? 470 : 390}`}
                       stroke={HAIR} strokeWidth={m ? 9 : 13} fill="none" strokeLinecap="round"/>;
        })}
      </g>

      {m && (
        <g transform={`rotate(${braid} 400 420)`}>
          {Array.from({length: 9}, (_, i) => (
            <ellipse key={i} cx={406 + i * 3 + (i % 2 ? 7 : -7)} cy={468 + i * 50} rx={31 - i * 1.4} ry={36}
                     fill={HAIR} stroke="#2e2740" strokeWidth={3}/>
          ))}
          {[1, 3, 5].map((i) => <Jasmine key={i} x={392 + i * 3} y={468 + i * 50 - 10} s={0.95}/>)}
          <Jasmine x={428} y={520} s={0.8}/>
        </g>
      )}
      {g && <Arm {...g} L={L} id={id}/>}
    </svg>
  );
}
