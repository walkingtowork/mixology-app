import { Link, useSearchParams } from 'react-router-dom';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import Tabs from '../ui/Tabs';
import { tabPanel } from '../ui/tabPanel';
import FrontTop from './FrontTop';
import { DESKTOP_SCREENS, PHONE_SCREENS, type Screen } from './screens';
import './LookInside.css';

const Words = ({ title, text }: Screen) => (
  <div className="inside-words">
    <h2>{title}</h2>
    <p>{text}</p>
  </div>
);

/** On a phone: a tab for each screen, all of it fitting without scrolling. */
function ScreenTabs() {
  const [params, setParams] = useSearchParams();
  const selected = PHONE_SCREENS.find(s => s.id === params.get('screen')) ?? PHONE_SCREENS[0];
  return (
    <>
      <Tabs
        tabs={PHONE_SCREENS} selected={selected.id} label="Screens" name="look" size="sm"
        onSelect={screen => setParams({ screen }, { replace: true })}
      />
      <div className="inside-panel" {...tabPanel('look', selected.id)}>
        <Words {...selected} />
        <div className="inside-phone">
          {/* Every picture is on the page, so a tab's shows as soon as it's tapped. */}
          {PHONE_SCREENS.map(s => <img key={s.id} src={s.phone} alt={s.alt} hidden={s !== selected} />)}
        </div>
      </div>
    </>
  );
}

/** Anywhere wider: the screens one after another. */
function ScreenRows() {
  return (
    <>
      {DESKTOP_SCREENS.map((s, i) => (
        <section key={s.id} className="inside-row">
          <Words {...s} />
          <img src={s.desktop} alt={s.alt} width={1920} height={1200} loading={i === 0 ? 'eager' : 'lazy'} />
        </section>
      ))}
      <div className="inside-end">
        <p>Already have an account?</p>
        <Link to="/login" className="btn btn-primary">Sign in</Link>
        <p className="inside-soon muted">New here? Sign-up is coming soon.</p>
      </div>
    </>
  );
}

/** "Take a look inside": pictures of the app for someone without an account. The pictures are
 *  screenshots of a made-up bar, so they need taking again when those screens change. */
export default function LookInside() {
  const phone = useMediaQuery(PHONE_QUERY);
  return (
    <div className={phone ? 'inside inside--phone' : 'inside'}>
      <FrontTop />
      <main>
        <div className="inside-head">
          <h1>Take a look inside</h1>
          <p>A pretend bar, stocked and ready for company.</p>
        </div>
        {phone ? <ScreenTabs /> : <ScreenRows />}
      </main>
    </div>
  );
}
