import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { updateMenu } from '../../services/cocktailsApi';
import type { DecorationKey, Menu } from '../../types/cocktails';
import Button from '../ui/Button';
import ConfirmModal from '../ui/ConfirmModal';
import { DECORATIONS, selectableDecorations } from './decorationRegistry';
import GuestPage from './GuestPage';
import { LOOK_GROUPS, isOwnMix, sameCorners } from './looks';
import MenuCover from './MenuCover';
import { paletteStyle, type Corners } from './menuPalettes';
import './LookPanel.css';

interface Props {
  menu: Menu;
  /** The look being tried out, or null. The planner keeps it, so changing tabs doesn't lose it. */
  draft: Corners | null;
  onDraft: (look: Corners | null) => void;
  onSaved: (look: Corners) => void;
}

/** How the menu looks to guests: ready-made looks, or your own pair of corners, beside a live
 *  preview of the guest page. Nothing changes for guests until it's saved, and the saved look stays
 *  marked while others are tried. */
export default function LookPanel({ menu, draft, onDraft, onSaved }: Props) {
  const { top_decoration, bottom_decoration } = draft ?? menu;
  const shown: Corners = { top_decoration, bottom_decoration };
  const unsaved = !sameCorners(shown, menu);
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A menu whose corners were mixed by hand opens on them: no look would show as chosen.
  const [mixing, setMixing] = useState(() => isOwnMix(shown));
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

  const choose = (look: Corners) => { setError(null); onDraft(look); };

  const undo = () => {
    choose(menu);
    if (isOwnMix(menu)) setMixing(true);   // where the saved look shows as chosen
  };

  const save = async () => {
    setAsking(false);
    setSaving(true);
    setError(null);
    try {
      await updateMenu(menu.id, shown);
      onSaved(shown);
    } catch {
      setError("The look didn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="look">
        <div className="look-layout">
          <div className="look-choose">
            <button type="button" className="link-button look-mix" onClick={() => setMixing(m => !m)}>
              {mixing ? '‹ Ready-made looks' : 'Mix your own corners'}
            </button>
            {mixing ? (
              <div className="look-picks look-picks--mix" ref={picks}>
                <CornerPicker corner="top" shown={shown} saved={menu} onChange={choose} />
                <CornerPicker corner="bottom" shown={shown} saved={menu} onChange={choose} />
              </div>
            ) : (
              <div className="look-picks" role="radiogroup" aria-label="Looks" ref={picks}>
                {LOOK_GROUPS.map(group => (
                  <div key={group.name} className="look-group" role="group" aria-label={group.name}>
                    <h2 className="look-group-name">{group.name}</h2>
                    <div className="look-tiles">
                      {group.looks.map(look => (
                        <Tile
                          key={look.name}
                          name="look"
                          label={look.name}
                          chosen={sameCorners(look, shown)}
                          saved={unsaved && sameCorners(look, menu)}
                          onChoose={() => choose({ top_decoration: look.top_decoration, bottom_decoration: look.bottom_decoration })}
                        >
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
            <div className="look-save">
              <p className="look-caption muted" role="status">
                {unsaved ? 'Not saved yet' : menu.is_active ? 'What guests see now' : 'What guests will see'}
              </p>
              {unsaved && <Button size="sm" variant="ghost" onClick={undo} disabled={saving}>Undo</Button>}
              <Button size="sm" variant="primary" disabled={!unsaved || saving} onClick={() => (menu.is_active ? setAsking(true) : void save())}>
                {saving ? 'Saving…' : 'Save look'}
              </Button>
            </div>
            {error && <p role="alert" className="form-error">{error}</p>}
            {/* The page inside is a picture: inert, so only its frame takes focus (to scroll it). */}
            <div className="look-frame" role="img" aria-label="Preview of the guest page" tabIndex={0}>
              <div className="look-page" inert>
                <GuestPage
                  menu={{ ...menu, ...shown }}
                  guest={<span className="guest-who">Ordering as Maya · change</span>}
                  action={() => <span className="guest-order">Order</span>}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      {asking && (
        <ConfirmModal
          title="Change the look of a live menu?"
          message={`${menu.name} is live. Guests will get the new look the next time they open or reload it.`}
          confirmLabel="Change look"
          onConfirm={save}
          onCancel={() => setAsking(false)}
        />
      )}
    </>
  );
}

const CORNERS = {
  top: { field: 'top_decoration', label: 'Top left' },
  bottom: { field: 'bottom_decoration', label: 'Bottom right' },
} as const;

/** The art for one corner: what was drawn for it first, then the rest, which say so. */
function CornerPicker({ corner, shown, saved, onChange }: {
  corner: 'top' | 'bottom'; shown: Corners; saved: Corners; onChange: (look: Corners) => void;
}) {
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
          const corners: Corners = { ...shown, [field]: key };
          return (
            <Tile
              key={key}
              name={`corner-${corner}`}
              label={art}
              hint={drawnFor(key) ? undefined : `for ${corner === 'top' ? 'bottom' : 'top'}`}
              chosen={shown[field] === key}
              saved={saved[field] === key && shown[field] !== key}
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

function Tile({ name, label, hint, chosen, saved, onChoose, children }: {
  name: string; label: string; hint?: string; chosen: boolean;
  /** Marks the saved choice while another is being tried. */
  saved: boolean; onChoose: () => void; children: ReactNode;
}) {
  return (
    <label className={`look-tile${chosen ? ' is-chosen' : ''}`}>
      <input type="radio" className="visually-hidden" name={name} checked={chosen} onChange={onChoose} />
      {children}
      <span className="look-tile-name">{label}</span>
      {/* The spaces keep these words apart when read out as the radio's name. */}
      {saved && <>{' '}<span className="look-tile-saved">Saved</span></>}
      {hint && <>{' '}<span className="look-tile-hint muted">{hint}</span></>}
    </label>
  );
}
