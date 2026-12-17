// 2.5D anime shots: far/mid/near depth layers move at different speeds (camera moves through the picture) + effects.
import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, interpolate, Easing, random, staticFile, useCurrentFrame} from 'remotion';

export const DFPS = 30;
export const depthFrames = (shots) => shots.reduce((a, s) => a + Math.round(s.dur * DFPS), 0);
const ease = Easing.bezier(0.33, 0, 0.2, 1);

export function Layer({src, k, p, dir, f}) {
  const scale = 1.06 + k * 0.16 * p;
  const x = dir * k * 55 * p + Math.sin(f / 40) * 4 * k;
  const y = -k * 25 * p;
  return (
    <Img src={staticFile(src)} style={{position: 'absolute', width: 1080, height: 1920, objectFit: 'cover',
      transform: `translate(${x}px, ${y}px) scale(${scale})`}}/>
  );
}

export const Rain = ({f}) => (
  <svg width={1080} height={1920} style={{position: 'absolute'}}>
    {Array.from({length: 140}, (_, i) => {
      const sp = 50 + random(`r${i}`) * 40, len = 40 + random(`l${i}`) * 50;
      const y = ((random(`y${i}`) * 2100 + f * sp) % 2100) - 150, x = random(`x${i}`) * 1200 - f * 4 % 1200;
      return <line key={i} x1={x} y1={y} x2={x - 10} y2={y + len} stroke="#cfe0ff" strokeWidth={random(`w${i}`) * 2 + 1} opacity={0.4}/>;
    })}
  </svg>
);
export const Embers = ({f, color = '#ffb347'}) => (
  <svg width={1080} height={1920} style={{position: 'absolute', mixBlendMode: 'screen'}}>
    {Array.from({length: 60}, (_, i) => {
      const y = 1950 - ((random(`ey${i}`) * 2000 + f * (3 + random(`ev${i}`) * 5)) % 2000);
      const x = random(`ex${i}`) * 1080 + Math.sin(f / 18 + i) * 40, r = 2 + random(`er${i}`) * 5;
      return (
        <g key={i} opacity={0.5 + 0.5 * Math.abs(Math.sin(f / 7 + i))}>
          <circle cx={x} cy={y} r={r * 4} fill={color} opacity={0.15}/>
          <circle cx={x} cy={y} r={r} fill="#fff2c8"/>
        </g>
      );
    })}
  </svg>
);
export const Rays = ({f}) => (
  <AbsoluteFill style={{mixBlendMode: 'screen', opacity: 0.35,
    background: `repeating-conic-gradient(from ${f * 0.25}deg at 50% 62%, rgba(255,226,160,.55) 0deg 3deg, transparent 3deg 11deg)`,
    maskImage: 'radial-gradient(circle at 50% 62%, black 0%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle at 50% 62%, black 0%, transparent 70%)'}}/>
);
export const Dust = ({f}) => (
  <svg width={1080} height={1920} style={{position: 'absolute'}}>
    {Array.from({length: 70}, (_, i) => {
      const x = ((random(`dx${i}`) * 1300 - f * (5 + random(`dv${i}`) * 9)) % 1300 + 1300) % 1300 - 100;
      return <circle key={i} cx={x} cy={900 + random(`dy${i}`) * 1000} r={2 + random(`dr${i}`) * 7} fill="#ffdcaa" opacity={0.3}/>;
    })}
  </svg>
);

function Shot({s, n}) {
  const f = useCurrentFrame();
  const total = Math.round(s.dur * DFPS);
  const p = ease(Math.min(1, f / total));
  const dir = n % 2 ? -1 : 1;
  const punch = interpolate(f, [0, 10], [1.08, 1], {extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic)});
  const lightning = s.fx === 'rain' && random(`lt${Math.floor(f / 3)}`) > 0.965;
  return (
    <AbsoluteFill style={{overflow: 'hidden', background: '#000'}}>
      <AbsoluteFill style={{transform: `scale(${punch})`}}>
        <Layer src={`${s.prefix}_far.png`} k={0.15} p={p} dir={dir} f={f}/>
        <Layer src={`${s.prefix}_mid.png`} k={0.55} p={p} dir={dir} f={f}/>
        <Layer src={`${s.prefix}_near.png`} k={1} p={p} dir={dir} f={f}/>
        <AbsoluteFill style={{filter: 'blur(28px) brightness(1.3)', opacity: 0.32, mixBlendMode: 'screen'}}>
          <Layer src={`${s.prefix}_far.png`} k={0.15} p={p} dir={dir} f={f}/>
        </AbsoluteFill>
      </AbsoluteFill>
      {s.fx === 'rain' && <Rain f={f}/>}
      {s.fx === 'embers' && <Embers f={f}/>}
      {s.fx === 'dust' && <><Rays f={f}/><Dust f={f}/><Embers f={f} color="#ffcf7a"/></>}
      <AbsoluteFill style={{mixBlendMode: 'screen', opacity: 0.35,
        background: `radial-gradient(circle at ${30 + 40 * Math.sin(f / 50)}% ${20 + 10 * Math.cos(f / 40)}%, rgba(255,200,140,.6), transparent 45%)`}}/>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, transparent 50%, rgba(0,0,0,.65) 100%)'}}/>
      {lightning && <AbsoluteFill style={{background: '#dfe9ff', opacity: 0.35}}/>}
      <AbsoluteFill style={{background: '#fff8e6', opacity: interpolate(f, [0, 6], [0.9, 0], {extrapolateRight: 'clamp'})}}/>
    </AbsoluteFill>
  );
}

export const Depth = ({shots, music}) => {
  let from = 0;
  return (
    <AbsoluteFill style={{background: '#000'}}>
      {music && <Audio src={staticFile(music)} volume={0.2}/>}
      {shots.map((s, i) => {
        const d = Math.round(s.dur * DFPS);
        const at = from;
        from += d;
        return <Sequence key={i} from={at} durationInFrames={d}><Shot s={s} n={i}/></Sequence>;
      })}
    </AbsoluteFill>
  );
};
