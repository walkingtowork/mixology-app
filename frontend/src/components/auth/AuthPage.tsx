import type { FormEvent, ReactNode } from 'react';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import type { GarnishType, GlassType } from '../../types/cocktails';
import BrandMark from '../layout/BrandMark';
import GlassIcon from '../ui/GlassIcon';
import './AuthPage.css';

/** The back bar, one row per shelf, each glass with its drink. A phone has room for the first. */
const SHELVES: { glass: GlassType; drink?: string; garnish: GarnishType }[][] = [
  [
    { glass: 'martini', drink: 'var(--drink-clear)', garnish: 'olive' },
    { glass: 'coupe', drink: 'var(--drink-pink)', garnish: 'cherry' },
    { glass: 'rocks', drink: 'var(--drink-whiskey)', garnish: 'orange_peel' },
    { glass: 'hurricane', drink: 'var(--drink-blue)', garnish: 'pineapple' },
  ],
  [
    { glass: 'collins', drink: 'var(--drink-green)', garnish: 'lime_wheel' },
    { glass: 'champagne_flute', drink: 'var(--drink-lemon)', garnish: 'lemon_peel' },
    { glass: 'old_fashioned', drink: 'var(--drink-red)', garnish: 'orange_wheel' },
    { glass: 'tiki_mug', garnish: 'herb' },   // ceramic: no drink to see
  ],
];

interface AuthPageProps {
  /** The page's heading, over the form. */
  title: string;
  /** The big line on the green. */
  greeting?: string;
  /** Makes the content a form. Leave it out for a page that only says something. */
  onSubmit?: (e: FormEvent) => void;
  children: ReactNode;
}

/** Every signed-out page: the form on a card beside a back bar of glasses, or under it on a phone. */
export default function AuthPage({ title, greeting = 'What are we making tonight?', onSubmit, children }: AuthPageProps) {
  const phone = useMediaQuery(PHONE_QUERY);
  const content = <><h1 className="auth-title">{title}</h1>{children}</>;
  return (
    <div className="auth-page">
      <header className="auth-top"><BrandMark /></header>
      <div className="auth-bar">
        <p className="auth-greeting">{greeting}</p>
        <div className="auth-shelves" aria-hidden="true">
          {(phone ? SHELVES.slice(0, 1) : SHELVES).map(shelf => (
            <div key={shelf[0].glass} className="auth-shelf">
              {shelf.map(({ glass, drink, garnish }) => (
                <GlassIcon key={glass} glass={glass} liquid={drink} garnish={garnish} size={phone ? 54 : 88} tooltip={false} />
              ))}
            </div>
          ))}
        </div>
        <main className="card auth-main">
          {onSubmit
            ? <form className="auth-form" onSubmit={onSubmit}>{content}</form>
            : <div className="auth-form">{content}</div>}
        </main>
      </div>
    </div>
  );
}
