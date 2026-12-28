import { Link } from 'react-router-dom';
import './BrandMark.css';

/** The logo and wordmark. A link home in the app; not on the signed-out pages, which have no home yet. */
export default function BrandMark({ linked = true }: { linked?: boolean }) {
  const mark = (
    <>
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" focusable="false">
        <rect x="5" y="10" width="24" height="12" rx="4" fill="var(--accent-butter)" stroke="var(--glass-ink)" strokeWidth="2" />
        <path d="M9 22v4M25 22v4" stroke="var(--glass-ink)" strokeWidth="2" strokeLinecap="round" />
        <circle cx="9" cy="28" r="2.6" fill="var(--primary)" />
        <circle cx="25" cy="28" r="2.6" fill="var(--primary)" />
        <path d="M12 10V6.5M17 10V4.5M22 10V6.5" stroke="var(--danger)" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      <span className="brand-wordmark">The Bar Cart</span>
    </>
  );
  return linked ? <Link to="/" className="brand">{mark}</Link> : <div className="brand">{mark}</div>;
}
