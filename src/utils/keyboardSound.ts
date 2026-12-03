// Web Audio API mechanical keyboard switch sound synthesizer (zero external files, works 100% offline)

export type KeySoundVariant = 'standard' | 'modifier' | 'arrow';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.06);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    // Exponentially shaped noise for crisp tactile click transient
    const env = Math.exp((-i / length) * 6.5);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBuffer = buf;
  return buf;
}

/**
 * Plays a realistic lubed tactile mechanical keycap press ("click + PBT thock").
 */
export function playMechanicalKeyDown(
  variant: KeySoundVariant = 'standard',
  volume = 1
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const jitter = 0.94 + Math.random() * 0.12;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.42 * volume, now);
  master.connect(ctx.destination);

  // 1. Tactile leaf snap (filtered noise burst)
  const clickSrc = ctx.createBufferSource();
  clickSrc.buffer = getNoiseBuffer(ctx);
  const clickFilter = ctx.createBiquadFilter();
  clickFilter.type = 'bandpass';
  const baseClickFreq =
    variant === 'modifier' ? 2250 : variant === 'arrow' ? 3150 : 2750;
  clickFilter.frequency.setValueAtTime(baseClickFreq * jitter, now);
  clickFilter.Q.setValueAtTime(2.4, now);

  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(0.85, now);
  clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

  clickSrc.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(master);
  clickSrc.start(now);
  clickSrc.stop(now + 0.02);

  // 2. PBT keycap bottom-out housing resonance ("thock")
  const thockOsc = ctx.createOscillator();
  thockOsc.type = 'triangle';
  const startHz =
    variant === 'modifier' ? 155 : variant === 'arrow' ? 205 : 185;
  const endHz = variant === 'modifier' ? 52 : variant === 'arrow' ? 76 : 64;
  thockOsc.frequency.setValueAtTime(startHz * jitter, now);
  thockOsc.frequency.exponentialRampToValueAtTime(endHz * jitter, now + 0.036);

  const thockFilter = ctx.createBiquadFilter();
  thockFilter.type = 'lowpass';
  thockFilter.frequency.setValueAtTime(920, now);

  const thockGain = ctx.createGain();
  thockGain.gain.setValueAtTime(0.9, now);
  thockGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

  thockOsc.connect(thockFilter);
  thockFilter.connect(thockGain);
  thockGain.connect(master);
  thockOsc.start(now);
  thockOsc.stop(now + 0.048);

  // 3. Subtle plate knock harmonic
  const plateOsc = ctx.createOscillator();
  plateOsc.type = 'sine';
  plateOsc.frequency.setValueAtTime(520 * jitter, now);
  plateOsc.frequency.exponentialRampToValueAtTime(190 * jitter, now + 0.014);

  const plateGain = ctx.createGain();
  plateGain.gain.setValueAtTime(0.28, now);
  plateGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

  plateOsc.connect(plateGain);
  plateGain.connect(master);
  plateOsc.start(now);
  plateOsc.stop(now + 0.018);
}

/**
 * Plays a lighter mechanical keycap release top-out ("clack").
 */
export function playMechanicalKeyUp(
  variant: KeySoundVariant = 'standard',
  volume = 0.65
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const jitter = 0.95 + Math.random() * 0.1;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.24 * volume, now);
  master.connect(ctx.destination);

  const upSrc = ctx.createBufferSource();
  upSrc.buffer = getNoiseBuffer(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.setValueAtTime(
    (variant === 'modifier' ? 3100 : 3800) * jitter,
    now
  );
  hp.Q.setValueAtTime(2.0, now);

  const upGain = ctx.createGain();
  upGain.gain.setValueAtTime(0.7, now);
  upGain.gain.exponentialRampToValueAtTime(0.001, now + 0.011);

  upSrc.connect(hp);
  hp.connect(upGain);
  upGain.connect(master);
  upSrc.start(now);
  upSrc.stop(now + 0.014);

  const tapOsc = ctx.createOscillator();
  tapOsc.type = 'sine';
  tapOsc.frequency.setValueAtTime(260 * jitter, now);
  tapOsc.frequency.exponentialRampToValueAtTime(115 * jitter, now + 0.016);

  const tapGain = ctx.createGain();
  tapGain.gain.setValueAtTime(0.35, now);
  tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

  tapOsc.connect(tapGain);
  tapGain.connect(master);
  tapOsc.start(now);
  tapOsc.stop(now + 0.02);
}
