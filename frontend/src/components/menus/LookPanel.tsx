import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { DecorationKey, Menu } from '../../types/cocktails';
import { DECORATIONS, selectableDecorations } from './decorationRegistry';
import GuestPage from './GuestPage';
import { LOOK_GROUPS, isOwnMix, sameCorners } from './looks';
import MenuCover from './MenuCover';
import { paletteStyle, type Corners } from './menuPalettes';
import './LookPanel.css';

interface Props {
  menu: Menu;
  onChange: (look: Corners) => void;
}

/** How the menu looks to guests: ready-made looks, or your own pair of corners, beside a live
 *  preview of the guest page. A choice shows and saves at once. */
export default function LookPanel({ menu, onChange }: Props) {
  // A menu whose corners were mixed by hand opens on them: no look would show as chosen.
  const [mixing, setMixing] = useState(() => isOwnMix(menu));
  const picks = useRef<HTMLDivElement>(null);

  // Bring what's chosen into view within its own scroller, never moving the page.
  useLayoutEffect(() => {
    picks.current?.querySelectorAll<HTMLElement>('.look-tile.is-chosen').forEach(tile => {
      const scroller = tile.closest<HTMLElement>(mixing ? '.look-tiles' : '.look-picks')!;
      const [t, s] = [tile.getBoundingClientRect(), scroller.getBoundingClientRect()];
      if (t.right > s.right) scroller.scrollLeft += t.right - s.right + 24;
      if (t.bottom > s.bottom) scroller.scrollTop += t.bottom - s.bottom + 24;
    });
  }, [mixing]);

  return (
    <div className="look">
      <div className="look-layout">
        <div className="look-choose">
          <button type="button" className="link-button look-mix" onClick={() => setMixing(m => !m)}>
            {mixing ? '‹ Ready-made looks' : 'Mix your own corners'}
          </button>
          {mixing ? (
            <div className="look-picks look-picks--mix" ref={picks}>
              <CornerPicker corner="top" menu={menu} onChange={onChange} />
              <CornerPicker corner="bottom" menu={menu} onChange={onChange} />
            </div>
          ) : (
            <div className="look-picks" role="radiogroup" aria-label="Looks" ref={picks}>
              {LOOK_GROUPS.map(group => (
                <div key={group.name} className="look-group" role="group" aria-label={group.name}>
                  <h2 className="look-group-name">{group.name}</h2>
                  <div className="look-tiles">
                    {group.looks.map(look => (
                      <Tile key={look.name} name="look" label={look.name} chosen={sameCorners(look, menu)} onChoose={() => onChange(look)}>
                        <MenuCover menu={look} className="look-tile-art" size={52} />
                      </Tile>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="look-preview">
          <p className="look-caption muted">
            {menu.is_active ? 'What guests see, as you change it' : 'What guests will see once it’s live'}
          </p>
          {/* The page inside is a picture: inert, so only its frame takes focus (to scroll it). */}
          <div className="look-frame" role="img" aria-label="Preview of the guest page" tabIndex={0}>
            <div className="look-page" inert>
              <GuestPage
                menu={menu}
                guest={<span className="guest-who">Ordering as Maya · change</span>}
                action={() => <span className="guest-order">Order</span>}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const CORNERS = {
  top: { field: 'top_decoration', label: 'Top left' },
  bottom: { field: 'bottom_decoration', label: 'Bottom right' },
} as const;

/** The art for one corner: what was drawn for it first, then the rest, which say so. */
function CornerPicker({ corner, menu, onChange }: Props & { corner: 'top' | 'bottom' }) {
  const { field, label } = CORNERS[corner];
  const drawnFor = (key: DecorationKey) => (DECORATIONS[key].composedFor ?? corner) === corner;
  const all = selectableDecorations();
  const keys = [...all.filter(drawnFor), ...all.filter(key => !drawnFor(key))];
  return (
    <div className="look-group" role="radiogroup" aria-label={label}>
      <h2 className="look-group-name">{label}</h2>
      <div className="look-tiles">
        {keys.map(key => {
          const { Art, label: art } = DECORATIONS[key];
          const corners: Corners = {
            top_decoration: menu.top_decoration, bottom_decoration: menu.bottom_decoration, [field]: key,
          };
          return (
            <Tile
              key={key}
              name={`corner-${corner}`}
              label={art}
              hint={drawnFor(key) ? undefined : `for ${corner === 'top' ? 'bottom' : 'top'}`}
              chosen={menu[field] === key}
              onChoose={() => onChange(corners)}
            >
              {/* On the colours the menu would have with it. */}
              <span className="look-tile-art look-tile-art--one" style={paletteStyle(corners)}>{Art && <Art size={52} />}</span>
            </Tile>
          );
        })}
      </div>
    </div>
  );
}

function Tile({ name, label, hint, chosen, onChoose, children }: {
  name: string; label: string; hint?: string; chosen: boolean; onChoose: () => void; children: ReactNode;
}) {
  return (
    <label className={`look-tile${chosen ? ' is-chosen' : ''}`}>
      <input type="radio" className="visually-hidden" name={name} checked={chosen} onChange={onChoose} />
      {children}
      <span className="look-tile-name">{label}</span>
      {hint && <span className="look-tile-hint muted">{hint}</span>}
    </label>
  );
}
