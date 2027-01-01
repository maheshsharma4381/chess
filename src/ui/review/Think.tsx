// The answers to "what were you thinking?": five to tap, or the learner's own words, typed or spoken (core/own-words.ts).
import { useEffect, useRef, useState } from 'react';
import { THOUGHTS } from '../../core/think.ts';
import type { Thought } from '../../core/types.ts';
import { useApp } from '../ctx.tsx';

interface Props {
  onPick(x: Thought): void;
  /** Words typed or heard; the empty text when the microphone heard nothing. */
  onWords(text: string): void;
  onSkip(): void;
  /** The coach stops speaking before the microphone opens. */
  onListen(): void;
}

export function Think({ onPick, onWords, onSkip, onListen }: Props) {
  const { tr, lang, listener, micOk } = useApp();
  const [text, setText] = useState(''), [on, setOn] = useState(false), [refused, setRefused] = useState(false);
  const box = useRef<HTMLInputElement>(null), live = useRef(false), root = useRef<HTMLDivElement>(null);
  // Leaving the question ends the listening, and what is heard after that is dropped.
  useEffect(() => () => { if (live.current) { live.current = false; listener.stop(); } }, [listener]);
  // The whole question comes into view above the tab bar, and the box stays in view when the phone's keyboard opens.
  useEffect(() => {
    root.current?.scrollIntoView({ block: 'nearest' });
    const fit = () => { if (document.activeElement === box.current) box.current?.scrollIntoView({ block: 'nearest' }); };
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);
  const mic = () => {
    if (on) return listener.stop();
    onListen();
    live.current = true; setOn(true);
    const ended = () => { const was = live.current; live.current = false; if (was) setOn(false); return was; };
    void listener.listen({ lang }).then(said => { if (ended()) onWords(said.trim()); }, () => { if (ended()) { setRefused(true); box.current?.focus(); } });
  };
  return (
    <div className="think" ref={root} role="group" aria-label={tr('ui.think.q')}>
      {THOUGHTS.map(x => <button key={x} onClick={() => onPick(x)}>{tr('ui.think.opts.' + x)}</button>)}
      <button className="link" onClick={onSkip}>{tr('ui.think.skip')}</button>
      <form onSubmit={e => { e.preventDefault(); const v = text.trim(); if (v) { box.current?.blur(); onWords(v); } }}>
        <input ref={box} type="text" autoComplete="off" enterKeyHint="send" maxLength={120} value={text} onChange={e => setText(e.target.value)}
          aria-label={tr('ui.think.own')} placeholder={tr('ui.think.own')} />
        {text.trim() || !micOk || refused
          ? <button className="main" aria-label={tr('ui.think.ownSend')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12 6l6 6-6 6" /></svg></button>
          : <button type="button" aria-pressed={on} aria-label={tr(on ? 'ui.think.ownStop' : 'ui.think.ownMic')} onClick={mic}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3" /></svg>
          </button>}
      </form>
    </div>
  );
}
