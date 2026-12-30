import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { DRINK_COLOR_LABELS, GLASS_LABELS, GLASSES } from '../../types/cocktails';
import { drinkVar, mixedColor, type Measured } from '../../utils/drinkColors';
import { drinkGarnish } from '../../utils/drinkGarnish';
import { autoGlass } from '../../utils/drinkGlass';
import Button from '../ui/Button';
import ColorPicker from '../ui/ColorPicker';
import GlassIcon from '../ui/GlassIcon';
import GlassPicker from '../ui/GlassPicker';
import { formatMeasure } from './library';
import type { RecipeFields } from './recipeDraft';

type Look = Pick<RecipeFields, 'glass' | 'color'>;

/**
 * The drink being written, as it will look, with buttons to change its glass and color. A card
 * beside the form when there's room, and a bar held at the top when there isn't (RecipeEditor.css).
 */
export default function DrinkPreview({ fields, poured, onChange }: {
  fields: RecipeFields;
  /** The ingredients read so far. */
  poured: Measured[];
  onChange: (look: Partial<Look>) => void;
}) {
  const [open, setOpen] = useState<keyof Look | null>(null);
  const box = useRef<HTMLElement>(null);

  const autoColor = mixedColor(poured);
  const color = fields.color || autoColor;
  const guess = autoGlass({ name: fields.name, notes: fields.notes, ingredients: poured });
  const glass = fields.glass || guess;
  const garnish = drinkGarnish({ garnish: fields.garnish, garnish_art: fields.garnishArt });

  // Going back to the form closes the picker, which on a narrow screen lies over it.
  useEffect(() => {
    if (!open) return;
    const onLeave = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    document.addEventListener('pointerdown', onLeave);
    document.addEventListener('focusin', onLeave);
    return () => {
      document.removeEventListener('pointerdown', onLeave);
      document.removeEventListener('focusin', onLeave);
    };
  }, [open]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    e.preventDefault();   // or it would close the menu planner's drawer too
    box.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();   // the button that opened it
    setOpen(null);
  };

  const glassLabel = GLASS_LABELS[glass];
  const colorLabel = color ? DRINK_COLOR_LABELS[color] : 'Auto';

  const toggle = (which: keyof Look, label: string) => ({
    type: 'button',
    size: 'sm',
    className: 'preview-change',
    'aria-label': label,
    'aria-expanded': open === which,
    onClick: () => setOpen(open === which ? null : which),
  } as const);

  return (
    <section className="preview" aria-label="Your drink" ref={box} onKeyDown={onKeyDown}>
      <div className="preview-art"><GlassIcon glass={glass} size="100%" tooltip={false} liquid={drinkVar(color)} garnish={garnish} /></div>
      {/* The name and ingredients repeat what's in the form, so they aren't read out twice. */}
      <p className={`preview-name${fields.name.trim() ? '' : ' preview-name--blank'}`} aria-hidden="true">
        {fields.name.trim() || 'Your drink'}
      </p>
      <div className="preview-changes">
        <Button {...toggle('glass', `Glass: ${glassLabel}`)}>
          <span><span className="preview-what">Glass: </span>{glassLabel}</span>
          <span aria-hidden="true">▾</span>
        </Button>
        <Button {...toggle('color', `Color: ${colorLabel}`)}>
          <span className="preview-dot" style={{ background: drinkVar(color) }} aria-hidden="true" />
          <span><span className="preview-what">Color: </span>{colorLabel}</span>
          <span aria-hidden="true">▾</span>
        </Button>
      </div>
      {open === 'glass' && (
        <div className="preview-picker">
          <GlassPicker
            label="Glass" options={GLASSES} value={fields.glass} onChange={g => onChange({ glass: g })} color={color} garnish={garnish}
            none={{ label: 'Auto', art: <GlassIcon glass={guess} size={40} tooltip={false} liquid={drinkVar(color)} garnish={garnish} /> }}
          />
          <p className="editor-hint">Auto goes by the name, method and ingredients: {GLASS_LABELS[guess]}.</p>
        </div>
      )}
      {open === 'color' && (
        <div className="preview-picker">
          <ColorPicker label="Color" none="Auto" noneColor={autoColor} value={fields.color} onChange={c => onChange({ color: c })} />
          <p className="editor-hint">
            {autoColor
              ? `Auto goes by the ingredients: ${DRINK_COLOR_LABELS[autoColor].toLowerCase()}.`
              : 'Auto goes by the ingredients, once there are some.'}
          </p>
        </div>
      )}
      {!open && (
        <div className="preview-lines" aria-hidden="true">
          {poured.length > 0 ? (
            <ul>
              {poured.map(({ ingredient, amount, unit }, i) => (
                <li key={i}><span className="preview-measure">{formatMeasure(amount, unit)}</span>{ingredient.name}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">It takes shape here as you write.</p>
          )}
        </div>
      )}
    </section>
  );
}
