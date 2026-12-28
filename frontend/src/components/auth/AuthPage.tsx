import type { FormEvent, ReactNode } from 'react';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import type { GlassType } from '../../types/cocktails';
import BrandMark from '../layout/BrandMark';
import GlassIcon from '../ui/GlassIcon';
import './AuthPage.css';

/** The back bar, one row per shelf. A phone has room for the first. */
const SHELVES: GlassType[][] = [
  ['martini', 'coupe', 'rocks', 'collins', 'hurricane'],
  ['champagne_flute', 'old_fashioned', 'tiki_mug', 'glencairn', 'shot'],
];

interface AuthPageProps {
  /** The page's heading, over the form. */
  title: string;
  /** The big line over the back bar. */
  greeting?: string;
  /** Makes the content a form. Leave it out for a page that only says something. */
  onSubmit?: (e: FormEvent) => void;
  children: ReactNode;
}

/** Every signed-out page: a back bar of glasses beside the content, or above it on a phone. */
export default function AuthPage({ title, greeting = 'What are we making tonight?', onSubmit, children }: AuthPageProps) {
  const phone = useMediaQuery(PHONE_QUERY);
  const content = <><h1 className="auth-title">{title}</h1>{children}</>;
  return (
    <div className="auth-page">
      <div className="auth-bar">
        {phone && <BrandMark linked={false} />}
        <p className="auth-greeting">{greeting}</p>
        <div className="auth-shelves" aria-hidden="true">
          {(phone ? SHELVES.slice(0, 1) : SHELVES).map(shelf => (
            <div key={shelf[0]} className="auth-shelf">
              {shelf.map(glass => <GlassIcon key={glass} glass={glass} size={phone ? 54 : 72} tooltip={false} />)}
            </div>
          ))}
        </div>
      </div>
      <main className="auth-main">
        {!phone && <BrandMark linked={false} />}
        {onSubmit
          ? <form className="auth-form" onSubmit={onSubmit}>{content}</form>
          : <div className="auth-form">{content}</div>}
      </main>
    </div>
  );
}
