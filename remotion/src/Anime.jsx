// 30s anime-style reel: every line is a moving scene (camera, weather, light) with Meera/Madhav acting.
import React from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Toon} from './Toon';
import {Layer, Rain, Embers, Rays, Dust} from './Depth';

export const AFPS = 30;
const PAUSE = 8;
const MIN = {kurukshetra: 90, shloka: 140}; // epic + verse shots need room even when the line is short
const FONT = '"Noto Sans Devanagari", "Nirmala UI", sans-serif';
const GOLD = '#ffd36b';
const lin = (f, a, b, x, y) => interpolate(f, [a, b], [x, y], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
const frames = (l) => Math.max(MIN[l.scene] || 0, Math.ceil(l.dur * AFPS) + PAUSE);
export const animeFrames = (lines) => lines.reduce((a, l) => a + frames(l), 0);

// mouth opening 0..1 while a word is being spoken
const mouthAt = (words, t) => {
  const w = words.find((x) => t >= x[0] && t <= x[1] + 0.04);
  return w ? 0.25 + 0.65 * Math.abs(Math.sin((t - w[0]) * 24)) : 0;
};

// which mouth shape the current letter needs: o (round), e (wide), m (closed), else a (open)
const VIS = [[/[ोौूुउऊओऔoOuU]/, 'o'], [/[ीिेैइईएऐeEiIyY]/, 'e'], [/[मपबभmpbMPB]/, 'm']];
const visemeAt = (words, t) => {
  const w = words.find((x) => t >= x[0] && t <= x[1] + 0.04);
  if (!w) return 'a';
  const ch = Array.from(w[2]);
  const c = ch[Math.min(ch.length - 1, Math.floor(((t - w[0]) / Math.max(0.05, w[1] - w[0])) * ch.length))];
  return (VIS.find(([r]) => r.test(c)) || [0, 'a'])[1];
};

const Full = ({children, style}) => (
  <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0, ...style}}>{children}</svg>
);
const Place = ({x, y, children, style}) => <div style={{position: 'absolute', left: x, top: y, ...style}}>{children}</div>;
const Vignette = ({o = 0.6}) => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, transparent 45%, rgba(0,0,0,${o}) 100%)`}}/>
);
const Stars = ({f, n = 90, h = 1100, seed = 's'}) => Array.from({length: n}, (_, i) => {
  const r = 1 + random(`${seed}r${i}`) * 2.2;
  const tw = 0.3 + 0.7 * Math.abs(Math.sin(f / (10 + random(`${seed}t${i}`) * 25) + i));
  return <circle key={i} cx={random(`${seed}x${i}`) * 1080} cy={random(`${seed}y${i}`) * h} r={r} fill="#fff" opacity={tw}/>;
});

// ---------- 1. office at 11 PM: rain, city, ticking clock, laptop glow ----------
function Office({f, dur, line, t}) {
  const mouth = mouthAt(line.words, t);
  const up = f > dur * 0.5; // looks at laptop, then up at us when the result hits
  const hit = spring({frame: f - dur * 0.45, fps: AFPS, config: {damping: 9}});
  const glow = 0.5 + 0.08 * Math.sin(f / 5) + (random(`fl${Math.floor(f / 5)}`) > 0.88 ? 0.18 : 0);
  return (
    <AbsoluteFill style={{background: '#10162c', transform: `scale(${lin(f, 0, dur, 1, 1.13)}) translate(${Math.sin(f / 7) * 2}px, ${Math.cos(f / 9) * 2}px)`}}>
      <Full>
        <defs>
          <linearGradient id="o-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2344"/><stop offset="1" stopColor="#0c1022"/></linearGradient>
          <linearGradient id="o-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a0f26"/><stop offset="1" stopColor="#3b2a5c"/></linearGradient>
          <clipPath id="o-win"><rect x={70} y={240} width={560} height={760}/></clipPath>
        </defs>
        <rect width={1080} height={1920} fill="url(#o-wall)"/>
        <rect x={70} y={240} width={560} height={760} fill="url(#o-sky)"/>
        <g clipPath="url(#o-win)">
          {Array.from({length: 11}, (_, i) => {
            const h = 220 + random(`bh${i}`) * 420, x = 60 + i * 56;
            return (
              <g key={i}>
                <rect x={x} y={1000 - h} width={52} height={h} fill={i % 2 ? '#141a38' : '#1a2146'}/>
                {Array.from({length: 18}, (_, j) => {
                  const on = random(`w${i}-${j}`) > 0.45 && !(random(`w${i}-${j}-${Math.floor(f / 40)}`) > 0.93);
                  return on ? <rect key={j} x={x + 8 + (j % 3) * 14} y={1000 - h + 14 + Math.floor(j / 3) * 34} width={8} height={14} fill="#ffcf7a" opacity={0.8}/> : null;
                })}
              </g>
            );
          })}
          {Array.from({length: 110}, (_, i) => {
            const sp = 34 + random(`rs${i}`) * 26;
            const y = ((random(`ry${i}`) * 900 + f * sp) % 900) + 200;
            const x = 70 + ((random(`rx${i}`) * 600 - f * 3) % 600 + 600) % 600;
            return <line key={i} x1={x} y1={y} x2={x - 6} y2={y + 34} stroke="#a9c3ff" strokeWidth={2} opacity={0.35}/>;
          })}
        </g>
        <rect x={70} y={240} width={560} height={760} fill="none" stroke="#070a16" strokeWidth={22}/>
        <path d="M350,240 V1000 M70,620 H630" stroke="#070a16" strokeWidth={12}/>
        <g transform="translate(880 430)">
          <circle r={98} fill="#e9e4d8" stroke="#22252f" strokeWidth={12}/>
          {Array.from({length: 12}, (_, i) => <rect key={i} x={-3} y={-86} width={6} height={16} fill="#333" transform={`rotate(${i * 30})`}/>)}
          <rect x={-5} y={-52} width={10} height={56} rx={4} fill="#222" transform="rotate(-30)"/>
          <rect x={-4} y={-74} width={8} height={78} rx={4} fill="#222" transform={`rotate(${f * 0.1})`}/>
          <rect x={-1.5} y={-80} width={3} height={92} fill="#d22" transform={`rotate(${f * 6})`}/>
          <circle r={7} fill="#d22"/>
        </g>
      </Full>
      <Place x={90} y={400}><Toon who="madhav" expr="worried" f={f} mouth={mouth} lookY={up ? 0 : 0.7} look={up ? 0 : -0.2} tilt={up ? 0 : 4} width={900}/></Place>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 520px 420px at 540px 1080px, rgba(110,200,255,${glow * 0.45}), transparent 70%)`, mixBlendMode: 'screen'}}/>
      <Full>
        <defs>
          <linearGradient id="o-desk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a3226"/><stop offset="1" stopColor="#24160f"/></linearGradient>
          <linearGradient id="o-lap" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9dde6"/><stop offset="1" stopColor="#8e94a3"/></linearGradient>
        </defs>
        <rect x={0} y={1560} width={1080} height={360} fill="url(#o-desk)"/>
        <rect x={0} y={1560} width={1080} height={10} fill="#6b4a37"/>
        <path d="M320,1270 L760,1270 L790,1565 L290,1565Z" fill="url(#o-lap)"/>
        <circle cx={540} cy={1410} r={22} fill="#eef8ff" opacity={0.6 + glow * 0.4}/>
        <rect x={150} y={1470} width={90} height={110} rx={12} fill="#e8e2d6"/>
        <path d="M240,1495 C275,1495 275,1550 240,1550" stroke="#e8e2d6" strokeWidth={12} fill="none"/>
        {[0, 1, 2].map((i) => {
          const p = ((f + i * 20) % 60) / 60;
          return <path key={i} d={`M${180 + i * 15},${1460 - p * 140} c-14,-20 14,-30 0,-50`} stroke="#fff" strokeWidth={5} fill="none" opacity={(1 - p) * 0.45} strokeLinecap="round"/>;
        })}
      </Full>
      {line.show && (
        <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 130,
          color: '#ff4d4d', textShadow: '0 0 30px rgba(255,60,60,.8), 0 8px 0 #4a0000', opacity: f > dur * 0.45 ? 1 : 0,
          transform: `scale(${0.4 + hit * 0.6}) translateX(${Math.sin(f * 2.3) * 6 * (1 - hit * 0.6)}px) rotate(-4deg)`}}>{line.show}</div>
      )}
      <Vignette o={0.75}/>
    </AbsoluteFill>
  );
}

// ---------- 2. Meera at the ghat at dusk: river, floating diyas, temple, birds ----------
function Ghat({f, dur, line, t}) {
  const mouth = mouthAt(line.words, t);
  const p = lin(f, 0, dur, 0, 1);
  return (
    <AbsoluteFill style={{transform: `scale(${lin(f, 0, dur, 1.06, 1.14)})`}}>
      <Full style={{transform: `translateX(${-p * 30}px)`}}>
        <defs>
          <linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3d2a6b"/><stop offset="0.45" stopColor="#d2587a"/><stop offset="0.62" stopColor="#ffa35c"/>
          </linearGradient>
          <linearGradient id="g-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c0607a"/><stop offset="1" stopColor="#2a1a46"/></linearGradient>
          <radialGradient id="g-sun"><stop offset="0" stopColor="#fff1c2"/><stop offset="0.35" stopColor="#ffd27a" stopOpacity="0.8"/><stop offset="1" stopColor="#ff9a5a" stopOpacity="0"/></radialGradient>
        </defs>
        <rect width={1100} height={1200} fill="url(#g-sky)"/>
        <circle cx={560} cy={1160} r={420} fill="url(#g-sun)"/>
        <circle cx={560} cy={1160} r={130} fill="#ffe6ae"/>
        {[0, 1, 2].map((i) => (
          <ellipse key={i} cx={((i * 420 + f * (0.6 + i * 0.25)) % 1400) - 200} cy={330 + i * 160} rx={180} ry={34} fill="#ffd0b0" opacity={0.28}/>
        ))}
        {Array.from({length: 5}, (_, i) => {
          const x = ((i * 230 + f * 4.5) % 1400) - 150, y = 420 + i * 60 + Math.sin(f / 9 + i) * 10, w = Math.sin(f / 4 + i) * 10;
          return <path key={i} d={`M${x - 22},${y + w} Q${x - 10},${y - 6} ${x},${y} Q${x + 10},${y - 6} ${x + 22},${y + w}`} stroke="#2a1530" strokeWidth={4} fill="none"/>;
        })}
        <path d="M720,1185 L720,980 L760,980 L780,860 L800,800 L812,720 L822,800 L842,860 L862,980 L900,980 L900,1185Z M940,1185 L940,1040 L1000,1040 L1020,960 L1040,1040 L1100,1040 L1100,1185Z" fill="#2a1638"/>
        <path d="M0,1185 L0,1120 Q80,1080 160,1120 Q240,1090 320,1130 L320,1185Z" fill="#2a1638"/>
        <rect y={1180} width={1100} height={740} fill="url(#g-river)"/>
        {Array.from({length: 26}, (_, i) => {
          const y = 1195 + i * 20, w = (40 + 160 * (1 - i / 26)) * (0.75 + 0.25 * Math.sin(f / 5 + i * 1.7));
          return <rect key={i} x={560 - w / 2 + Math.sin(f / 7 + i) * 12} y={y} width={w} height={5} rx={3} fill="#ffe3a8" opacity={0.55 - i * 0.015}/>;
        })}
        {Array.from({length: 9}, (_, i) => {
          const y = 1280 + random(`dy${i}`) * 560, s = 0.5 + (y - 1280) / 700;
          const x = ((random(`dx${i}`) * 1300 + f * (0.7 + random(`dv${i}`))) % 1300) - 100;
          const fl = 1 + Math.sin(f / 2 + i * 3) * 0.15;
          return (
            <g key={i} transform={`translate(${x} ${y + Math.sin(f / 12 + i) * 4}) scale(${s})`}>
              <circle r={60} fill="#ffb347" opacity={0.18}/>
              <path d="M-26,0 Q0,22 26,0Z" fill="#8a4a24"/>
              <ellipse cx={0} cy={-14} rx={7 * fl} ry={15 * fl} fill="#ffd24a"/>
              <ellipse cx={0} cy={-11} rx={3} ry={7} fill="#fff6c8"/>
            </g>
          );
        })}
      </Full>
      <Place x={40} y={540} style={{transform: `translateX(${-p * 70}px)`}}>
        <Toon who="meera" expr="smile" f={f} mouth={mouth} look={0.15} tilt={-2} width={1000}/>
      </Place>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(255,140,90,.18), transparent 40%, rgba(80,20,80,.25))', mixBlendMode: 'screen'}}/>
      <Full>
        {Array.from({length: 22}, (_, i) => {
          const x = (random(`ffx${i}`) * 1080 + Math.sin(f / 20 + i) * 40), y = 300 + random(`ffy${i}`) * 1300 - (f * 0.6) % 200;
          return <circle key={i} cx={x} cy={y} r={4} fill="#fff3a0" opacity={0.3 + 0.7 * Math.abs(Math.sin(f / 8 + i))}/>;
        })}
      </Full>
      <Vignette o={0.55}/>
    </AbsoluteFill>
  );
}

// ---------- 3. Kurukshetra at sunrise: chariot silhouette (no faces), rays, armies, dust ----------
const HORSE = 'M40,60 C50,30 80,20 95,35 L110,60 C130,55 200,55 240,70 C265,80 275,105 270,130 L262,200 L250,200 L252,140 C240,145 220,150 200,150 L195,205 L183,205 L182,150 C160,150 140,148 125,142 L118,205 L106,205 L108,135 C95,120 90,100 85,85 C75,95 55,95 42,88Z M268,95 C300,110 305,150 292,175 C290,140 282,120 268,110Z';
function Kurukshetra({f, dur}) {
  const s = lin(f, 0, dur, 0.95, 1.2);
  const bob = Math.sin(f / 3) * 4;
  const flag = (k) => Math.sin(f / 4 + k) * 14;
  const sil = '#1a0a12';
  return (
    <AbsoluteFill style={{transform: `scale(${lin(f, 0, dur, 1.12, 1.02)})`}}>
      <Full>
        <defs>
          <linearGradient id="k-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2b1538"/><stop offset="0.4" stopColor="#a8352c"/><stop offset="0.66" stopColor="#ffb043"/>
          </linearGradient>
          <radialGradient id="k-sun" cx="540" cy="1180" r="900" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fff4cf"/><stop offset="0.18" stopColor="#ffd480" stopOpacity="0.9"/><stop offset="1" stopColor="#ff8a3a" stopOpacity="0"/>
          </radialGradient>
          <linearGradient id="k-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6a2e20"/><stop offset="1" stopColor="#1a0a0e"/></linearGradient>
        </defs>
        <rect width={1080} height={1300} fill="url(#k-sky)"/>
        <g transform={`rotate(${f * 0.12} 540 1180)`} opacity={0.22}>
          {Array.from({length: 18}, (_, i) => (
            <path key={i} d="M540,1180 L520,-400 L560,-400Z" fill="url(#k-sun)" transform={`rotate(${i * 20} 540 1180)`}/>
          ))}
        </g>
        <circle cx={540} cy={1180} r={900} fill="url(#k-sun)"/>
        <circle cx={540} cy={1180} r={230} fill="#fff1c4"/>
        {[0, 1].map((row) => Array.from({length: 70}, (_, i) => {
          const x = ((i * 18 + random(`ax${row}${i}`) * 10 - f * (0.4 + row * 0.5)) % 1260 + 1260) % 1260 - 90;
          const h = (40 + random(`ah${row}${i}`) * 60) * (1 + row * 0.6), y = 1265 + row * 30;
          return (
            <g key={`${row}-${i}`} opacity={0.55 + row * 0.3}>
              <line x1={x} y1={y} x2={x} y2={y - h} stroke={sil} strokeWidth={2 + row}/>
              {i % 5 === 0 && <path d={`M${x},${y - h} L${x + 22 + row * 10},${y - h + 8 + Math.sin(f / 5 + i) * 3} L${x},${y - h + 16}Z`} fill="#3a0e12"/>}
            </g>
          );
        }))}
        <rect y={1265} width={1080} height={660} fill="url(#k-ground)"/>
        <g transform={`translate(${640 - f * 0.6} ${1330 + bob}) scale(${s})`} fill={sil}>
          <g transform={`translate(-660 -250) translate(0 ${Math.sin(f / 3 + 1) * 6})`}><path d={HORSE}/></g>
          <g transform={`translate(-560 -215) translate(0 ${Math.sin(f / 3 + 2.4) * 6})`}><path d={HORSE} opacity={0.85}/></g>
          <path d="M-340,-120 L-150,-70" stroke={sil} strokeWidth={10}/>
          <path d="M-170,-30 L210,-30 L240,-170 L-140,-170Z"/>
          <path d="M-130,-170 L-60,-170 L-72,-330 L-118,-330Z"/>
          <circle cx={-95} cy={-358} r={26}/>
          <path d="M-118,-372 L-95,-418 L-72,-372Z"/>
          <path d="M-95,-416 C-70,-470 -38,-468 -28,-436 C-55,-448 -74,-438 -95,-416Z"/>
          <path d="M-118,-290 L-330,-170" stroke={sil} strokeWidth={7}/>
          <path d="M40,-170 L130,-170 L120,-360 L56,-360Z"/>
          <circle cx={88} cy={-390} r={28}/>
          <path d="M150,-470 Q215,-355 150,-235" stroke={sil} strokeWidth={9} fill="none"/>
          <path d="M150,-470 L150,-235" stroke={sil} strokeWidth={2}/>
          <rect x={190} y={-560} width={14} height={400}/>
          <path d={`M204,-560 Q290,${-560 + flag(0)} 400,${-520 + flag(1)} Q290,${-480 + flag(2)} 204,-480Z`} fill="#4a0d10"/>
          <g transform={`translate(80 0) rotate(${-f * 4})`}>
            <circle r={120} fill="none" stroke={sil} strokeWidth={18}/>
            {Array.from({length: 12}, (_, i) => <rect key={i} x={-4} y={-118} width={8} height={118} transform={`rotate(${i * 30})`}/>)}
            <circle r={20}/>
          </g>
        </g>
        {Array.from({length: 45}, (_, i) => {
          const x = ((random(`dsx${i}`) * 1300 - f * (6 + random(`dsv${i}`) * 10)) % 1300 + 1300) % 1300 - 100;
          return <circle key={i} cx={x} cy={1250 + random(`dsy${i}`) * 600} r={2 + random(`dsr${i}`) * 6} fill="#ffd9a0" opacity={0.35}/>;
        })}
      </Full>
      <AbsoluteFill style={{background: 'linear-gradient(0deg, rgba(40,10,10,.35), transparent 40%)'}}/>
      <AbsoluteFill style={{background: '#fff3d0', opacity: lin(f, dur - 10, dur, 0, 0.9)}}/>
      <Vignette o={0.5}/>
    </AbsoluteFill>
  );
}

// ---------- 4. the verse: cosmic night, rotating chakra, golden lines revealed ----------
function Shloka({f, dur, line}) {
  const rows = (line.show || '').split('\n');
  return (
    <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 42%, #2a1650 0%, #0a0620 70%)'}}>
      <Full>
        <Stars f={f} n={130} h={1920} seed="sh"/>
        <g transform={`translate(540 760) rotate(${f * 0.35})`} opacity={0.5}>
          <circle r={330} fill="none" stroke={GOLD} strokeWidth={3}/>
          <circle r={290} fill="none" stroke={GOLD} strokeWidth={1.5} strokeDasharray="6 10"/>
          {Array.from({length: 24}, (_, i) => (
            <g key={i} transform={`rotate(${i * 15})`}>
              <line x1={0} y1={-90} x2={0} y2={-290} stroke={GOLD} strokeWidth={2}/>
              <path d="M0,-330 C14,-300 14,-280 0,-262 C-14,-280 -14,-300 0,-330Z" fill={GOLD} opacity={0.7}/>
            </g>
          ))}
          <circle r={90} fill="none" stroke={GOLD} strokeWidth={4}/>
        </g>
        {Array.from({length: 40}, (_, i) => {
          const y = 1900 - ((random(`py${i}`) * 1900 + f * (2 + random(`pv${i}`) * 3)) % 1900);
          return <circle key={i} cx={random(`px${i}`) * 1080 + Math.sin(f / 15 + i) * 20} cy={y} r={2 + random(`pr${i}`) * 3} fill={GOLD} opacity={0.6}/>;
        })}
      </Full>
      <AbsoluteFill style={{justifyContent: 'center', alignItems: 'center', flexDirection: 'column', fontFamily: FONT, paddingBottom: 260}}>
        {rows.map((r, i) => {
          const ref = r.startsWith('—');
          const a = lin(f, 10 + i * 34, 34 + i * 34, 0, 1);
          return (
            <div key={i} style={{fontSize: ref ? 42 : 84, fontWeight: 800, color: ref ? '#f3e6c4' : GOLD, whiteSpace: 'nowrap',
              marginTop: ref ? 40 : 14, opacity: a, filter: `blur(${(1 - a) * 12}px)`, transform: `translateY(${(1 - a) * 30}px)`,
              textShadow: '0 0 28px rgba(255,200,90,.75)'}}>{r}</div>
          );
        })}
      </AbsoluteFill>
      <Vignette o={0.6}/>
    </AbsoluteFill>
  );
}

// ---------- 5. rooftop at night, both of them talking: camera favours the speaker ----------
const Sky = ({f, top, mid, id}) => (
  <>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={top}/><stop offset="1" stopColor={mid}/></linearGradient></defs>
    <rect width={1200} height={1920} x={-60} fill={`url(#${id})`}/>
  </>
);
function Duo({f, dur, line, t, night}) {
  const mouth = mouthAt(line.words, t);
  const meeraTalks = line.who === 'meera';
  const pan = lin(f, 0, 24, 0, meeraTalks ? 70 : -70);
  const zoom = night ? lin(f, 0, dur, 1.06, 1.14) : lin(f, 0, dur, 1.02, 1.1);
  const sunY = lin(f, 0, dur, 1250, 1020);
  const hit = spring({frame: f - dur * 0.4, fps: AFPS, config: {damping: 12}});
  return (
    <AbsoluteFill style={{transform: `scale(${zoom}) translateX(${pan}px)`}}>
      <Full style={{transform: `translateX(${pan * 0.6}px)`}}>
        {night ? (
          <>
            <Sky f={f} top="#070a24" mid="#2c2558" id="d-night"/>
            <Stars f={f} n={110} h={1000} seed="dn"/>
            <circle cx={860} cy={330} r={170} fill="#fff6d8" opacity={0.12}/>
            <circle cx={860} cy={330} r={72} fill="#fff6d8"/>
            <circle cx={838} cy={312} r={12} fill="#e8dfc2"/>
            <circle cx={878} cy={352} r={8} fill="#e8dfc2"/>
          </>
        ) : (
          <>
            <Sky f={f} top="#8fb6e8" mid="#ffc18a" id="d-day"/>
            <circle cx={540} cy={sunY} r={300} fill="#ffe7a8" opacity={0.35}/>
            <circle cx={540} cy={sunY} r={120} fill="#fff3cf"/>
            {[0, 1, 2, 3].map((i) => (
              <ellipse key={i} cx={((i * 380 + f * (0.8 + i * 0.3)) % 1500) - 200} cy={260 + i * 150} rx={200} ry={40} fill="#fff" opacity={0.55}/>
            ))}
            {Array.from({length: 6}, (_, i) => {
              const x = ((i * 190 + f * 5) % 1400) - 150, y = 520 + i * 45 + Math.sin(f / 9 + i) * 12, w = Math.sin(f / 3.5 + i) * 12;
              return <path key={i} d={`M${x - 20},${y + w} Q${x - 9},${y - 6} ${x},${y} Q${x + 9},${y - 6} ${x + 20},${y + w}`} stroke="#3a2a40" strokeWidth={4} fill="none"/>;
            })}
          </>
        )}
        {Array.from({length: 14}, (_, i) => {
          const h = 180 + random(`sb${i}`) * 360, x = -60 + i * 86;
          return (
            <g key={i}>
              <rect x={x} y={1260 - h} width={80} height={h + 500} fill={night ? '#12132e' : '#c98a8a'} opacity={night ? 1 : 0.55}/>
              {night && Array.from({length: 14}, (_, j) => (random(`sw${i}-${j}`) > 0.5 && !(random(`sw${i}-${j}-${Math.floor(f / 45)}`) > 0.9))
                ? <rect key={j} x={x + 10 + (j % 4) * 17} y={1260 - h + 16 + Math.floor(j / 4) * 40} width={9} height={16} fill="#ffd88a" opacity={0.75}/> : null)}
            </g>
          );
        })}
        {night && Array.from({length: 24}, (_, i) => {
          const x = -40 + i * 50, y = 470 + 130 * (1 - ((x - 540) / 600) ** 2);
          const on = 0.55 + 0.45 * Math.abs(Math.sin(f / 9 + i * 0.8));
          return (
            <g key={i}>
              <circle cx={x} cy={y + 14} r={26} fill="#ffcf6a" opacity={0.16 * on}/>
              <circle cx={x} cy={y + 14} r={9} fill="#ffe2a0" opacity={on}/>
            </g>
          );
        })}
        {night && <path d={Array.from({length: 25}, (_, i) => { const x = -40 + i * 50; return `${i ? 'L' : 'M'}${x},${470 + 130 * (1 - ((x - 540) / 600) ** 2)}`; }).join(' ')} stroke="#1a1a2a" strokeWidth={3} fill="none"/>}
      </Full>
      <Place x={10} y={night ? 770 : 720}>
        <Toon who="meera" expr={line.expr === 'worried' ? 'calm' : meeraTalks ? line.expr : 'smile'} f={f} mouth={meeraTalks ? mouth : 0}
              look={meeraTalks ? 0.35 : 0.9} tilt={meeraTalks ? -1 : -4} width={night ? 640 : 680}/>
      </Place>
      <Place x={night ? 440 : 400} y={night ? 790 : 740}>
        <Toon who="madhav" expr={meeraTalks ? (night ? 'calm' : 'smile') : line.expr} f={f + 17} mouth={meeraTalks ? 0 : mouth}
              look={meeraTalks ? -0.9 : -0.35} tilt={meeraTalks ? 3 + Math.sin(f / 9) * 2 : 1} width={night ? 640 : 680}/>
      </Place>
      <Full>
        <rect x={-60} y={1700} width={1200} height={260} fill={night ? '#2e2843' : '#a86a52'}/>
        <rect x={-60} y={1700} width={1200} height={12} fill={night ? '#4a4266' : '#c98a6a'}/>
        <path d="M920,1700 L900,1600 L1000,1600 L980,1700Z" fill="#9a5a34"/>
        {Array.from({length: 9}, (_, i) => (
          <ellipse key={i} cx={950 + Math.sin(i * 1.7) * 40} cy={1590 - i * 14 + Math.sin(f / 14 + i) * 3} rx={16} ry={9} fill="#3e7a3a"
                   transform={`rotate(${i * 40} ${950 + Math.sin(i * 1.7) * 40} ${1590 - i * 14})`}/>
        ))}
      </Full>
      {!night && line.show && (
        <div style={{position: 'absolute', top: 230, left: 60, right: 60, textAlign: 'center', fontFamily: FONT, fontWeight: 900, fontSize: 78,
          color: '#fff', textShadow: '0 6px 24px rgba(120,40,0,.7)', opacity: f > dur * 0.4 ? 1 : 0, transform: `scale(${0.5 + hit * 0.5})`}}>{line.show}</div>
      )}
      <AbsoluteFill style={{background: night ? 'linear-gradient(180deg, rgba(60,40,140,.2), transparent)' : 'linear-gradient(180deg, rgba(255,200,120,.25), transparent 50%)', mixBlendMode: 'screen'}}/>
      <Vignette o={night ? 0.6 : 0.35}/>
    </AbsoluteFill>
  );
}

// ---------- painted anime background (depth layers) + acting characters + film shots ----------
function Painted({f, dur, line, t}) {
  const p = Easing.bezier(0.33, 0, 0.2, 1)(Math.min(1, f / dur));
  const meeraTalks = line.who === 'meera';
  const rim = line.rim || '#ffd9a0';
  const close = line.shot === 'duo' && dur > 70 && f > dur * 0.45; // cut from two-shot to over-the-shoulder close-up
  const speak = {mouth: mouthAt(line.words, t), viseme: visemeAt(line.words, t), expr: line.expr, gesture: line.gesture};
  const C = (who, props) => <Toon who={who} f={who === 'madhav' ? f + 17 : f} rim={rim} wind={line.wind || 0} {...props}/>;
  const listen = (who) => ({expr: who === 'meera' ? 'smile' : 'calm', look: who === 'meera' ? 0.9 : -0.9, nod: 1,
    gesture: who === 'meera' ? line.listen : undefined});
  const hit = spring({frame: f - dur * 0.35, fps: AFPS, config: {damping: 10}});
  const dir = meeraTalks ? -1 : 1;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <AbsoluteFill style={{filter: close ? 'blur(4px)' : 'none'}}>
        <Layer src={`${line.bg}_far.png`} k={0.15} p={p} dir={dir} f={f}/>
        <Layer src={`${line.bg}_mid.png`} k={0.55} p={p} dir={dir} f={f}/>
        <Layer src={`${line.bg}_near.png`} k={1} p={p} dir={dir} f={f}/>
      </AbsoluteFill>
      {line.fx === 'rain' && <Rain f={f}/>}
      <AbsoluteFill style={{filter: `drop-shadow(0 0 16px ${rim}99) saturate(1.05)`,
        transform: `scale(${close ? lin(f, dur * 0.45, dur, 1.02, 1.08) : lin(f, 0, dur, 1, 1.05)})`}}>
        {line.shot === 'solo' && <Place x={40} y={560}>{C(line.who, {...speak, look: 0.15, width: 1000})}</Place>}
        {line.shot === 'duo' && !close && (
          <>
            <Place x={10} y={780}>{C('meera', meeraTalks ? {...speak, look: 0.35, width: 640} : {...listen('meera'), width: 640})}</Place>
            <Place x={440} y={800}>{C('madhav', meeraTalks ? {...listen('madhav'), width: 640} : {...speak, look: -0.35, width: 640})}</Place>
          </>
        )}
        {close && (
          <>
            <Place x={90} y={520}>{C(line.who, {...speak, look: meeraTalks ? 0.3 : -0.3, width: 900})}</Place>
            <Place x={meeraTalks ? 600 : -560} y={880} style={{filter: 'blur(10px) brightness(0.3)'}}>
              {C(meeraTalks ? 'madhav' : 'meera', {...listen(meeraTalks ? 'madhav' : 'meera'), gesture: undefined, width: 1100})}
            </Place>
          </>
        )}
      </AbsoluteFill>
      {line.fx === 'embers' && <Embers f={f}/>}
      {line.fx === 'dust' && <><Rays f={f}/><Dust f={f}/><Embers f={f} color="#ffcf7a"/></>}
      {line.show && line.scene !== 'shloka' && (
        <div style={{position: 'absolute', top: 230, left: 60, right: 60, textAlign: 'center', fontFamily: FONT, fontWeight: 900,
          fontSize: line.expr === 'worried' ? 130 : 78, color: line.expr === 'worried' ? '#ff4d4d' : '#fff',
          textShadow: line.expr === 'worried' ? '0 0 30px rgba(255,60,60,.8), 0 8px 0 #4a0000' : '0 6px 24px rgba(120,40,0,.7)',
          opacity: f > dur * 0.35 ? 1 : 0, transform: `scale(${0.4 + hit * 0.6}) rotate(${line.expr === 'worried' ? -4 : 0}deg)`}}>{line.show}</div>
      )}
      <AbsoluteFill style={{mixBlendMode: 'screen', opacity: 0.3,
        background: `radial-gradient(circle at ${30 + 40 * Math.sin(f / 50)}% ${20 + 10 * Math.cos(f / 40)}%, ${rim}, transparent 45%)`}}/>
      <Vignette o={0.6}/>
    </AbsoluteFill>
  );
}

const SCENES = {
  office: Office, ghat: Ghat, kurukshetra: Kurukshetra, shloka: Shloka,
  terrace: (p) => <Duo {...p} night/>, sunrise: (p) => <Duo {...p} night={false}/>,
};

function Caption({line, t}) {
  const w = line.words;
  if (!w.length) return null;
  let cur = w.findIndex((x) => t < x[1]);
  if (cur === -1) cur = w.length - 1;
  const start = Math.floor(cur / 3) * 3;
  const meera = line.who === 'meera';
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 1500, textAlign: 'center', fontFamily: FONT}}>
      <div style={{display: 'inline-block', padding: '6px 24px', borderRadius: 30, background: meera ? '#5fd3c9' : '#ffc04d',
        color: '#111', fontSize: 34, fontWeight: 800, marginBottom: 16}}>{meera ? 'Meera' : 'Madhav'}</div>
      <div style={{fontSize: 70, fontWeight: 800, color: '#fff', padding: '0 50px', lineHeight: 1.25,
        textShadow: '0 4px 14px rgba(0,0,0,.85), 0 0 4px #000'}}>
        {w.slice(start, start + 3).map((x, i) => (
          <span key={i} style={{color: start + i === cur && t >= x[0] ? GOLD : '#fff', margin: '0 10px'}}>{x[2]}</span>
        ))}
      </div>
    </div>
  );
}

function Scene({line, dur}) {
  const f = useCurrentFrame();
  const t = f / AFPS;
  const S = line.bg ? Painted : SCENES[line.scene];
  return (
    <AbsoluteFill style={{overflow: 'hidden'}}>
      <S f={f} dur={dur} line={line} t={t}/>
      {line.scene !== 'shloka' && line.scene !== 'kurukshetra' && <Caption line={line} t={t}/>}
      {line.scene === 'kurukshetra' && (
        <div style={{position: 'absolute', top: 1560, width: '100%', textAlign: 'center', fontFamily: FONT, fontSize: 76, fontWeight: 800,
          color: '#fff3d0', textShadow: '0 4px 18px rgba(0,0,0,.8)', opacity: lin(f, 8, 22, 0, 1)}}>{line.say}</div>
      )}
      <AbsoluteFill style={{background: '#fff6dc', opacity: lin(f, 0, 7, 0.8, 0)}}/>
    </AbsoluteFill>
  );
}

export const Anime = ({lines}) => {
  const {durationInFrames} = useVideoConfig();
  let from = 0;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      <Audio src={staticFile('anime/drone.mp3')} volume={(fr) => 0.16 * lin(fr, 0, 30, 0, 1) * lin(fr, durationInFrames - 40, durationInFrames, 1, 0)}/>
      {lines.map((l, i) => {
        const d = frames(l);
        const s = from;
        from += d;
        return (
          <Sequence key={i} from={s} durationInFrames={d}>
            <Scene line={l} dur={d}/>
            <Audio src={staticFile(l.audio)}/>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
