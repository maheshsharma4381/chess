// The coach's face under the board (PRD 6.3). Drawn for this app; the ring around it shows what the coach is doing.
export type FaceState = '' | 'talk' | 'think' | 'hear';

export function CoachFace({ state, label }: { state: FaceState; label: string }) {
  return (
    <span className="face" data-s={state}>
      <svg viewBox="0 0 48 48" role="img" aria-label={label}>
        <circle cx="24" cy="24" r="22" fill="#f1c79b" />
        <path d="M3 23C3 9 13 2 24 2s21 7 21 21c-4-8-12-11-21-11S7 15 3 23z" fill="#3b2a20" />
        <g fill="none" stroke="#3b2a20" strokeWidth="1.6">
          <circle cx="16.5" cy="25" r="5" /><circle cx="31.5" cy="25" r="5" /><path d="M21.5 25h5" />
        </g>
        <circle cx="16.5" cy="25" r="1.7" fill="#3b2a20" /><circle cx="31.5" cy="25" r="1.7" fill="#3b2a20" />
        <path className="mouth" d="M18 34q6 5 12 0" fill="none" stroke="#7a3b2a" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
