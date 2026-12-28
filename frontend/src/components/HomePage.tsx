import { PHONE_QUERY, useMediaQuery } from '../hooks/useMediaQuery';
import type { GlassType } from '../types/cocktails';
import ActiveMenu, { MAX_DRINKS, MAX_DRINKS_PHONE } from './ActiveMenu';
import GlassIcon from './ui/GlassIcon';
import './HomePage.css';

/** Decoration only: the glasses beside the greeting, and the row at the bottom. */
const HERO_GLASSES: [GlassType, GlassType] = ['martini', 'coupe'];
const FOOTER_GLASSES: GlassType[] = ['rocks', 'collins', 'champagne_flute', 'hurricane', 'old_fashioned'];

/** The active menu, one tap from each drink. On a phone it fits the screen, without scrolling. */
export default function HomePage() {
  const phone = useMediaQuery(PHONE_QUERY);
  return (
    <div className="home-page">
      <div className="home-hero">
        <div className="home-title-row">
          <span className="home-halo"><GlassIcon glass={HERO_GLASSES[0]} size={48} tooltip={false} /></span>
          <h1 className="home-title">What are we making tonight?</h1>
          <span className="home-halo"><GlassIcon glass={HERO_GLASSES[1]} size={48} tooltip={false} /></span>
        </div>
      </div>

      <ActiveMenu max={phone ? MAX_DRINKS_PHONE : MAX_DRINKS} />

      <div className="home-glasses" aria-hidden="true">
        {FOOTER_GLASSES.map(g => (
          <GlassIcon key={g} glass={g} size={44} tooltip={false} />
        ))}
      </div>
    </div>
  );
}
