import { useCallback, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { PHONE_QUERY, useMediaQuery } from '../hooks/useMediaQuery';
import type { GlassType } from '../types/cocktails';
import ActiveMenu, { MAX_DRINKS, MAX_DRINKS_PHONE } from './ActiveMenu';
import StarterOffer from './starter/StarterOffer';
import GlassIcon from './ui/GlassIcon';
import './HomePage.css';

/** Decoration only: the glasses beside the greeting, and the row at the bottom. */
const HERO_GLASSES: [GlassType, GlassType] = ['martini', 'coupe'];
const FOOTER_GLASSES: GlassType[] = ['rocks', 'collins', 'champagne_flute', 'hurricane', 'old_fashioned'];

/**
 * The active menu, one tap from each drink, or the starter bar for a new account. On a phone it
 * fits the screen, without scrolling.
 */
export default function HomePage() {
  const phone = useMediaQuery(PHONE_QUERY);
  const { user } = useAuth();
  const [offer, setOffer] = useState(user?.offer_starter_bar ?? false);
  const hideOffer = useCallback(() => setOffer(false), []);
  return (
    <div className="home-page">
      <div className="home-hero">
        <div className="home-title-row">
          <span className="home-halo"><GlassIcon glass={HERO_GLASSES[0]} size={48} tooltip={false} /></span>
          <h1 className="home-title">What are we making tonight?</h1>
          <span className="home-halo"><GlassIcon glass={HERO_GLASSES[1]} size={48} tooltip={false} /></span>
        </div>
      </div>

      {offer
        ? <StarterOffer onGone={hideOffer} />
        : <ActiveMenu max={phone ? MAX_DRINKS_PHONE : MAX_DRINKS} />}

      <div className="home-glasses" aria-hidden="true">
        {FOOTER_GLASSES.map(g => (
          <GlassIcon key={g} glass={g} size={44} tooltip={false} />
        ))}
      </div>
    </div>
  );
}
