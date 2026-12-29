import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import { drinkVar } from '../../utils/drinkColors';
import { PAGE_SCROLLER_ID } from '../../utils/pageScroll';
import Bottle from '../ingredients/Bottle';
import GuestPage from '../menus/GuestPage';
import GlassIcon from '../ui/GlassIcon';
import FrontTop from './FrontTop';
import { SAMPLE_MENUS } from './sampleMenus';
import './FrontPage.css';

const FEATURES: { title: string; text: string; picture: ReactNode }[] = [
  {
    title: 'Recipes that read what you type',
    text: 'Write “¾ oz lime juice” or paste a whole recipe, and it fills in the parts.',
    picture: <>
      <GlassIcon glass="coupe" size={64} tooltip={false} liquid={drinkVar('pink')} />
      <GlassIcon glass="collins" size={64} tooltip={false} liquid={drinkVar('green')} />
    </>,
  },
  {
    title: 'Know what’s in the bar',
    text: 'Mark how full each bottle is, and see which drinks you can make now.',
    picture: <>
      <Bottle level={75} color="red" size={74} />
      <Bottle level={50} color="whiskey" size={74} />
      <Bottle level={25} color="blue" size={74} />
    </>,
  },
  {
    title: 'A menu for the party',
    text: 'Choose the drinks and a style, then share a link or QR code. Guests need no account.',
    picture: <>
      <GlassIcon glass="tiki_mug" size={64} tooltip={false} />
      <GlassIcon glass="martini" size={64} tooltip={false} liquid={drinkVar('clear')} />
    </>,
  },
];

/** What a signed-out visitor sees at `/` (auth/RequireAuth). */
export default function FrontPage() {
  const phone = useMediaQuery(PHONE_QUERY);
  return (
    <div className="front" id={phone ? PAGE_SCROLLER_ID : undefined}>
      <FrontTop />
      <main>
        <section className="front-hero">
          <div className="front-pitch">
            <h1>Your guests order. You make the drinks.</h1>
            <p>Plan a menu from your own recipes, share it with a QR code, and orders arrive as guests tap them.</p>
            <Link to="/look-inside" className="btn btn-primary btn-lg">Take a look inside</Link>
          </div>
          <div
            className="front-phones" role="img"
            aria-label={`Three phones, each showing a menu: ${SAMPLE_MENUS.map(m => m.name).join(', ')}`}
          >
            {SAMPLE_MENUS.map(menu => (
              <div key={menu.id} className="front-phone" inert>
                <div className="front-screen">
                  <GuestPage menu={menu} action={() => <span className="guest-order">Order</span>} />
                </div>
              </div>
            ))}
          </div>
        </section>
        <ul className="front-features">
          {FEATURES.map(({ title, text, picture }) => (
            <li key={title}>
              <div className="front-picture" aria-hidden="true">{picture}</div>
              <h2>{title}</h2>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
