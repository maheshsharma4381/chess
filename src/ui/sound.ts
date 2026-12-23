// Move sounds, synthesized with the Web Audio API: no sound files.
export type SoundKind = 'move' | 'capture' | 'check';

/** Wave, start and end pitch in Hz, length in seconds, loudness. */
const TONES: Record<SoundKind, [OscillatorType, number, number, number, number]> = {
  move: ['triangle', 320, 180, 0.08, 0.25], capture: ['square', 220, 70, 0.14, 0.15], check: ['sine', 660, 880, 0.2, 0.2]
};

const browser = () => typeof AudioContext === 'undefined' ? null : new AudioContext();

export function makeSounds(make: () => AudioContext | null = browser) {
  let ctx: AudioContext | null = null;
  return {
    play(kind: SoundKind) {
      try {
        ctx ??= make(); // made on the first play, after the child has touched the screen
        if (!ctx) return;
        if (ctx.state === 'suspended') void ctx.resume();
        const [wave, from, to, len, vol] = TONES[kind], t = ctx.currentTime;
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(from, t); osc.frequency.exponentialRampToValueAtTime(to, t + len);
        gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(0.001, t + len);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t); osc.stop(t + len);
      } catch { /* no sound on this device */ }
    }
  };
}
