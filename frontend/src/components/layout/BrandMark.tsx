import { Link } from 'react-router-dom';

/** The logo and wordmark, linking home. Used at the top of the sidebar and the phone top bar. */
export default function BrandMark() {
  return (
    <Link to="/" className="brand">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false">
        <rect x="5" y="10" width="24" height="12" rx="4" fill="var(--accent-butter)" stroke="var(--glass-ink)" strokeWidth="2" />
        <path d="M9 22v4M25 22v4" stroke="var(--glass-ink)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="9" cy="28" r="2.6" fill="var(--primary)" />
        <circle cx="25" cy="28" r="2.6" fill="var(--primary)" />
        <path d="M12 10V6.5M17 10V4.5M22 10V6.5" stroke="var(--danger)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="brand-wordmark">The Bar Cart</span>
    </Link>
  );
}
