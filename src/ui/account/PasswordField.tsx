// A password box with its label, and an eye button that shows or hides it (spec 2026-12-29 login first).
import { useApp } from '../ctx.tsx';

interface Props {
  id: string;
  label: string;
  value: string;
  onChange(v: string): void;
  autoComplete: 'current-password' | 'new-password';
  show: boolean;
  /** Only the first box of a form has the eye; it shows every box of that form. */
  onShow?(show: boolean): void;
}

export function PasswordField({ id, label, value, onChange, autoComplete, show, onShow }: Props) {
  const { tr } = useApp();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <span className="pw-box">
        <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={e => onChange(e.target.value)} />
        {onShow && (
          <button type="button" className="pw-eye" aria-label={tr('ui.account.showPw')} aria-pressed={show} onClick={() => onShow(!show)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
              {show && <path d="M4 4l16 16" />}
            </svg>
          </button>
        )}
      </span>
    </>
  );
}
