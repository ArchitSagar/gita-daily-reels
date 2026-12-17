import {AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';

export const FPS = 30;
const PAUSE = 6; // frames of breathing room after each section's voice
const framesOf = (s) => Math.round(s.dur * FPS) + PAUSE;
export const totalFrames = (sections) => sections.reduce((a, s) => a + framesOf(s), 0);

const FONT = '"Noto Sans Devanagari", "Nirmala UI", sans-serif';
const GOLD = '#ffd36b';
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};

// ---------- shared pieces ----------
const Particles = ({n = 40, seed = 'p'}) => {
  const f = useCurrentFrame();
  return [...Array(n)].map((_, i) => {
    const speed = 0.6 + random(seed + 'v' + i) * 1.6;
    const y = 1920 - ((f * speed + random(seed + 'y' + i) * 1920) % 1920);
    const s = 3 + random(seed + 's' + i) * 7;
    return <div key={i} style={{position: 'absolute', left: random(seed + i) * 1080 + Math.sin(f / 20 + i) * 20, top: y,
      width: s, height: s, borderRadius: '50%', background: 'rgba(255,220,150,0.8)', filter: 'blur(1px)',
      opacity: 0.3 + 0.7 * Math.abs(Math.sin(f / 15 + i))}} />;
  });
};

const Karaoke = ({words, from = 0, top = 1430}) => {
  const t = useCurrentFrame() / FPS;
  const live = words.slice(from);
  if (!live.length || t < live[0][0]) return null;
  const next = live.findIndex((w) => w[0] > t);
  const idx = next === -1 ? live.length - 1 : Math.max(0, next - 1); // -1 = all spoken: keep the last line
  const start = Math.floor(idx / 3) * 3;
  return (
    <div style={{position: 'absolute', top, width: '100%', textAlign: 'center', fontFamily: FONT, fontSize: 80, fontWeight: 800}}>
      {live.slice(start, start + 3).map((w, i) => {
        const on = t >= w[0];
        return <span key={start + i} style={{margin: '0 14px', display: 'inline-block', color: on ? GOLD : 'white',
          textShadow: '0 4px 18px rgba(0,0,0,.95), 0 0 5px #000', transform: `scale(${on && t < w[1] ? 1.12 : 1})`}}>{w[2]}</span>;
      })}
    </div>
  );
};

const Flash = ({dur, last}) => {
  const f = useCurrentFrame();
  const inOp = interpolate(f, [0, 10], [0.9, 0], clamp);
  const outOp = last ? 0 : interpolate(f, [dur - 9, dur], [0, 0.95], clamp);
  return <AbsoluteFill style={{background: 'radial-gradient(circle, rgba(255,232,170,1), rgba(255,180,80,0) 72%)',
    opacity: Math.max(inOp, outOp), pointerEvents: 'none'}} />;
};

// ---------- Madhav scenes: AI motion clip if we have one, else the pose in a 3D-tilting room ----------
const CharacterScene = ({s, i, dur, last}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const dir = i % 2 ? 1 : -1;
  const bg = s.clip
    ? <OffthreadVideo src={staticFile(s.clip)} muted style={{width: '100%', height: '100%', objectFit: 'cover',
        transform: `scale(${interpolate(f, [0, dur], [1.02, 1.1])})`}} />
    : <AbsoluteFill style={{transform: `rotateY(${interpolate(f, [0, dur], [9 * dir, -7 * dir])}deg) rotateX(${interpolate(f, [0, dur], [4, -2])}deg) scale(${interpolate(f, [0, dur], [1.18, 1.32])})`}}>
        <Img src={staticFile(s.pose)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
      </AbsoluteFill>;
  const hook = s.id === 'hook';
  const title = s.show && spring({frame: f - 4, fps, config: {damping: 12}});
  return (
    <AbsoluteFill style={{background: '#120a1e', perspective: 1400, overflow: 'hidden'}}>
      {bg}
      <AbsoluteFill style={{background: `conic-gradient(from ${f * 0.4}deg at 0% 30%, transparent 0deg, rgba(255,210,140,.25) 8deg, transparent 16deg, rgba(255,210,140,.18) 26deg, transparent 34deg)`, mixBlendMode: 'screen'}} />
      <Particles n={40} seed={'d' + i} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(10,5,20,.78) 0%, transparent 28%, transparent 62%, rgba(10,5,20,.8) 100%)'}} />
      {hook ? <KineticTitle words={s.words} /> : s.show && (
        <div style={{position: 'absolute', top: 170, width: '100%', padding: '0 60px', textAlign: 'center', fontFamily: FONT,
          fontSize: 76, fontWeight: 900, color: GOLD, opacity: title, transform: `translateY(${(1 - title) * -40}px) scale(${0.8 + 0.2 * title})`,
          textShadow: '0 0 28px rgba(255,180,70,.75), 0 6px 20px rgba(0,0,0,.9)'}}>{s.show}</div>
      )}
      {!hook && <Karaoke words={s.words} />}
      <Flash dur={dur} last={last} />
      <Audio src={staticFile(s.audio)} />
    </AbsoluteFill>
  );
};

const KineticTitle = ({words}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <div style={{position: 'absolute', top: 150, width: '100%', padding: '0 60px', textAlign: 'center', fontFamily: FONT,
      fontSize: 84, fontWeight: 900, lineHeight: 1.25, color: 'white'}}>
      {words.map((w, i) => {
        const s = spring({frame: f - Math.round(w[0] * fps), fps, config: {damping: 11, mass: 0.6}});
        const hot = /tension|stress|result|डर|चिंता|गुस्सा|problem/i.test(w[2]);
        return <span key={i} style={{display: 'inline-block', margin: '0 11px', opacity: s,
          transform: `translateY(${(1 - s) * 60}px) scale(${0.6 + 0.4 * s})`, color: hot ? '#ff8a5b' : 'white',
          textShadow: hot ? '0 0 30px rgba(255,100,60,.85)' : '0 6px 24px rgba(0,0,0,.85)'}}>{w[2]}</span>;
      })}
    </div>
  );
};

// ---------- shloka scene: night sky, mandala, diyas, petals ----------
const Mandala = () => {
  const f = useCurrentFrame();
  return (
    <svg viewBox="-200 -200 400 400" style={{position: 'absolute', left: 90, top: 260, width: 900, height: 900,
      transform: `rotate(${f * 0.25}deg) scale(${1 + Math.sin(f / 30) * 0.03})`, opacity: 0.38}}>
      {[...Array(24)].map((_, i) => <ellipse key={i} cx="0" cy="-120" rx="22" ry="70" fill="none" stroke={GOLD} strokeWidth="1.6" transform={`rotate(${i * 15})`} />)}
      {[...Array(12)].map((_, i) => <ellipse key={'b' + i} cx="0" cy="-60" rx="14" ry="40" fill="none" stroke="#ffb347" strokeWidth="1.4" transform={`rotate(${i * 30 + 15})`} />)}
      <circle r="185" fill="none" stroke={GOLD} strokeWidth="1" strokeDasharray="4 8" />
      <circle r="30" fill="none" stroke={GOLD} strokeWidth="2" />
    </svg>
  );
};

const Diya = ({x, i}) => {
  const f = useCurrentFrame();
  const flick = 1 + 0.12 * Math.sin(f * 0.9 + i * 1.7) + 0.06 * Math.sin(f * 2.1 + i);
  return (
    <svg viewBox="0 0 120 140" style={{position: 'absolute', left: x, top: 1650, width: 130, height: 150}}>
      <ellipse cx="60" cy="40" rx={34 * flick} ry={46 * flick} fill="rgba(255,170,60,.25)" />
      <path d="M60 10 C72 32 74 48 60 62 C46 48 48 32 60 10Z" fill="#ffcf5a" transform={`translate(60 62) scale(${1 / flick} ${flick}) translate(-60 -62)`} />
      <path d="M60 30 C66 42 66 52 60 60 C54 52 54 42 60 30Z" fill="#fff4c2" />
      <path d="M15 70 Q60 120 105 70 Z" fill="#b5532b" />
      <path d="M15 70 Q60 82 105 70" fill="none" stroke="#e08a4a" strokeWidth="4" />
    </svg>
  );
};

const Petals = () => {
  const f = useCurrentFrame();
  return [...Array(22)].map((_, i) => {
    const y = ((f * (2 + random('pv' + i) * 3) + random('py' + i) * 2200) % 2200) - 150;
    return <div key={i} style={{position: 'absolute', left: random('px' + i) * 1080 + Math.sin(f / 25 + i) * 60, top: y,
      width: 26, height: 14, borderRadius: '50%', background: i % 3 ? '#ff9f1c' : '#ffd23f',
      transform: `rotate(${f * (2 + i % 4) + i * 40}deg)`, opacity: 0.85}} />;
  });
};

const ShlokaScene = ({s, dur, last}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = f / fps;
  const found = s.words.findIndex((w) => w[2].startsWith('मतलब'));
  const meaningIdx = found >= 0 ? found : Math.floor(s.words.length / 2);
  const meaningAt = s.words[meaningIdx]?.[0] ?? s.dur / 2;
  const lines = s.show.split('\n').filter(Boolean);
  const reveal = (at) => ({opacity: interpolate(t, [at, at + 0.8], [0, 1], clamp),
    filter: `blur(${interpolate(t, [at, at + 0.8], [14, 0], clamp)}px)`});
  const open = interpolate(f, [0, 18], [0, 150], clamp);
  const madhav = spring({frame: f - Math.round(meaningAt * fps) + 6, fps, config: {damping: 14}});
  return (
    <AbsoluteFill style={{clipPath: `circle(${open}% at 50% 45%)`, overflow: 'hidden',
      background: 'linear-gradient(180deg, #070418 0%, #1d0f45 45%, #4a1f55 80%, #6b2d3f 100%)'}}>
      {[...Array(90)].map((_, i) => <div key={i} style={{position: 'absolute', left: random('sx' + i) * 1080, top: random('sy' + i) * 1100,
        width: 3, height: 3, borderRadius: '50%', background: 'white', opacity: 0.2 + 0.8 * Math.abs(Math.sin(f / (8 + i % 7) + i))}} />)}
      <div style={{position: 'absolute', right: 110, top: 140, width: 150, height: 150, borderRadius: '50%', background: '#fff6d8',
        boxShadow: '0 0 90px 40px rgba(255,240,200,.35)'}} />
      <Mandala />
      <div style={{position: 'absolute', top: 440 + interpolate(madhav, [0, 1], [0, -120]), width: '100%', textAlign: 'center',
        fontFamily: FONT, color: GOLD, fontWeight: 800, fontSize: 54, lineHeight: 1.6, whiteSpace: 'nowrap',
        textShadow: '0 0 30px rgba(255,190,80,.9), 0 0 6px #000'}}>
        {lines.map((l, k) => {
          const ref = l.trim().startsWith('—');
          return <div key={k} style={{...reveal(0.1 + (meaningAt * 0.85 * k) / Math.max(1, lines.length - 1)),
            ...(ref ? {fontSize: 44, color: '#ffe9b5', marginTop: 8} : {})}}>{l}</div>;
        })}
      </div>
      <div style={{position: 'absolute', left: 290, top: 900, width: 500, height: 500, borderRadius: '50%', overflow: 'hidden',
        opacity: madhav, transform: `scale(${0.7 + 0.3 * madhav})`, border: `8px solid ${GOLD}`,
        boxShadow: `0 0 ${60 + Math.sin(f / 6) * 20}px rgba(255,200,90,.85)`}}>
        <Img src={staticFile(s.pose)} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%',
          transform: `scale(${1.6 + f * 0.0012})`}} />
      </div>
      <Petals />
      {[40, 190, 340, 470, 600, 750, 900].map((x, i) => <Diya key={i} x={x} i={i} />)}
      <Karaoke words={s.words} from={meaningIdx} top={1470} />
      <Flash dur={dur} last={last} />
      <Audio src={staticFile(s.audio)} />
    </AbsoluteFill>
  );
};

export const Reel = ({sections}) => {
  let from = 0;
  return (
    <AbsoluteFill style={{background: 'black'}}>
      {sections.map((s, i) => {
        const dur = framesOf(s);
        const Scene = s.id === 'shloka' ? ShlokaScene : CharacterScene;
        const el = (
          <Sequence key={i} from={from} durationInFrames={dur}>
            <Scene s={s} i={i} dur={dur} last={i === sections.length - 1} />
          </Sequence>
        );
        from += dur;
        return el;
      })}
    </AbsoluteFill>
  );
};
