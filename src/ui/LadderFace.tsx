// The faces of the ladder's coaches, drawn for this app. The last one is the app's own coach.
type Hair = 'cap' | 'pony' | 'curl' | 'long' | 'beard' | 'bun' | 'side' | 'me';
const LOOK: [skin: string, hair: string, kind: Hair, shirt: string][] = [
  ['#f1c79b', '#2b1d14', 'cap', '#F5B83D'], ['#d9a273', '#1f1512', 'pony', '#c9788a'], ['#c68a5c', '#15100d', 'curl', '#54779c'],
  ['#e8b98a', '#3a2418', 'long', '#8468a8'], ['#b87a4e', '#17110e', 'beard', '#0F766E'], ['#dba679', '#2a1c18', 'bun', '#B3390C'],
  ['#a96c43', '#8d8d8d', 'side', '#1B2A41'], ['#f1c79b', '#3b2a20', 'me', '#0F766E']
];

/** Without a label it is decoration: the name is beside it. */
export function LadderFace({ n, label }: { n: number; label?: string }) {
  const [skin, hair, kind, shirt] = LOOK[n]!;
  return (
    <svg className="lface" viewBox="0 0 48 48" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d="M0 0h48v48H0z" fill={kind === 'me' ? '#FDF3DC' : '#E3F1EE'} />
      {kind === 'pony' && <path d="M36 14q11 3 8 19-7-2-9-12z" fill={hair} />}
      {kind === 'long' && <path d="M6 22C5 6 14 3 24 3s19 3 18 19l1 20H5z" fill={hair} />}
      {kind === 'bun' && <circle cx="24" cy="5" r="6" fill={hair} />}
      {kind === 'curl' && [[8, 16], [15, 9], [24, 7], [33, 9], [40, 16]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill={hair} />)}
      <path d="M4 50q3-10 20-10t20 10z" fill={shirt} />
      <path d="M19 36h10v7q-5 3-10 0z" fill={skin} />
      <path d="M19 38q5 4 10 0v2q-5 4-10 0z" fill="#0002" />
      <ellipse cx="24" cy="25" rx="16" ry="16.5" fill={skin} />
      {kind === 'cap' ? <><path d="M7 19C8 8 15 5 24 5s16 3 17 14z" fill={shirt} /><path d="M24 17h23q0 5-6 4H24z" fill="#B45309" /></>
        : <path fill={hair} d={kind === 'side' ? 'M6 27C3 9 13 4 26 4s18 9 16 22q-2-10-9-14Q20 18 9 17z'
          : kind === 'curl' ? 'M8 20Q14 11 24 12t16 8Q38 7 24 7T8 20z' : 'M6 23C6 10 13 5 24 5s18 5 18 18c-4-7-11-9-18-9S10 16 6 23z'} />}
      {kind === 'beard' && <path d="M8 27q2 17 16 17t16-17q-3 6-8 5-8-3-16 0-5 1-8-5z" fill={hair} />}
      {kind === 'side' && <path d="M15 34q9-7 18 0-9 1-18 0z" fill={hair} />}
      <circle cx="17" cy="25" r="1.9" fill="#1b1310" /><circle cx="31" cy="25" r="1.9" fill="#1b1310" />
      {(kind === 'me' || kind === 'bun') && <g fill="none" stroke="#3b2a20" strokeWidth="1.5"><circle cx="17" cy="25" r="5" /><circle cx="31" cy="25" r="5" /><path d="M22 25h4" /></g>}
      <path d="M19 34q5 4 10 0" fill="none" stroke={kind === 'beard' ? '#f3d9c4' : '#7a3b2a'} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
