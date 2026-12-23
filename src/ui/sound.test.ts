import { describe, expect, it, vi } from 'vitest';
import { makeSounds } from './sound.ts';

function fakeContext() {
  const node = () => ({ connect: vi.fn((to: unknown) => to), gain: param(), frequency: param(), type: '', start: vi.fn(), stop: vi.fn() });
  const param = () => ({ setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
  const sources: ReturnType<typeof node>[] = [];
  const ctx = {
    currentTime: 0, state: 'running', destination: {}, resume: vi.fn(),
    createOscillator: () => { const n = node(); sources.push(n); return n; },
    createGain: node
  };
  return { ctx: ctx as unknown as AudioContext, sources };
}

describe('makeSounds', () => {
  it('makes no context until the first play, then starts one source', () => {
    const f = fakeContext(), make = vi.fn(() => f.ctx);
    const s = makeSounds(make);
    expect(make).not.toHaveBeenCalled();
    s.play('capture');
    expect(f.sources).toHaveLength(1);
    expect(f.sources[0]!.start).toHaveBeenCalledOnce();
    s.play('move'); s.play('check');
    expect(make).toHaveBeenCalledOnce();
    expect(f.sources).toHaveLength(3);
  });

  it('does nothing when no context can be made', () => {
    expect(() => makeSounds(() => null).play('move')).not.toThrow();
    expect(() => makeSounds(() => { throw new Error('blocked'); }).play('check')).not.toThrow();
  });
});
