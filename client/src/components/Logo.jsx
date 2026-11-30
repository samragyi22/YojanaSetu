import { Link } from 'react-router-dom';

/** YojnaSetu mark: a bridge arc (Setu) rising to a rising sun dot. */
export function LogoMark({ size = 36, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="#0E2A47" />
      <path d="M9 31c6-10 24-10 30 0" stroke="#E98A15" strokeWidth="3.2" fill="none" strokeLinecap="round" />
      <path d="M14 31v-4M20 31v-6.5M28 31v-6.5M34 31v-4" stroke="#F6B65A" strokeWidth="2" strokeLinecap="round" />
      <path d="M9 31h30" stroke="#EADFCB" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="14" r="3.4" fill="#FDFBF7" />
    </svg>
  );
}

export default function Logo({ size = 36, withText = true, to = '/', className = '' }) {
  const content = (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      {withText && (
        <span className="flex flex-col gap-1 leading-tight">
          <span className="font-display text-[1.35rem] font-bold leading-none text-ink">YojnaSetu</span>
          <span className="text-[0.68rem] font-medium uppercase leading-none tracking-[0.14em] text-saffron-600">Aapki Awaaz, Aapka Haq</span>
        </span>
      )}
    </span>
  );
  return to ? <Link to={to} aria-label="YojnaSetu home">{content}</Link> : content;
}
