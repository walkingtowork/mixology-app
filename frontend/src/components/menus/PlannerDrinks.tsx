import { useState } from 'react';
import {
  DndContext, KeyboardSensor, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { MenuItem, Recipe } from '../../types/cocktails';
import Button from '../ui/Button';
import { formatMeasure } from '../recipes/library';
import DrinkTile from './DrinkTile';
import { drinkStock } from './planner';

interface Props {
  items: MenuItem[];
  onReorder: (items: MenuItem[]) => void;
  onRemove: (item: MenuItem) => void;
  onEdit: (recipe: Recipe) => void;
}

/** The drinks on the menu, in the order guests see them. A name opens the recipe in place. */
export default function PlannerDrinks({ items, onReorder, onRemove, onEdit }: Props) {
  const [openId, setOpenId] = useState<number | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const at = (id: unknown) => items.findIndex(i => i.id === id);
    onReorder(arrayMove(items, at(active.id), at(over.id)));
  };

  if (!items.length) {
    return (
      <div className="planner-empty">
        <h2 className="section-title">No drinks yet</h2>
        <p className="muted">Add some from your recipes and they show up here.</p>
      </div>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map(i => i.id)} strategy={verticalListSortingStrategy}>
        <ul className="planner-drinks" aria-label="Drinks on this menu">
          {items.map(item => (
            <Drink
              key={item.id}
              item={item}
              open={openId === item.id}
              onToggle={() => setOpenId(id => (id === item.id ? null : item.id))}
              onRemove={() => onRemove(item)}
              onEdit={() => onEdit(item.recipe)}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Drink({ item, open, onToggle, onRemove, onEdit }: {
  item: MenuItem; open: boolean; onToggle: () => void; onRemove: () => void; onEdit: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: item.id });
  const { recipe } = item;
  const stock = drinkStock(recipe);
  const detailsId = `drink-${item.id}`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`planner-drink${isDragging ? ' is-dragging' : ''}`}
    >
      <div className="planner-drink-row">
        <button type="button" ref={setActivatorNodeRef} className="planner-grip" {...attributes} {...listeners} aria-label={`Move ${recipe.name}`}>
          <svg width="12" height="18" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
            {[2, 8, 14].map(y => [2, 7].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
          </svg>
        </button>
        <button type="button" className="planner-drink-main" onClick={onToggle} aria-expanded={open} aria-controls={open ? detailsId : undefined}>
          <DrinkTile recipe={recipe} />
          <span className="library-row-text">
            <span className="planner-drink-name">{recipe.name}</span>
            <span className="library-row-summary">{recipe.ingredients.map(ri => ri.ingredient.name).join(', ')}</span>
          </span>
          {stock && (
            <span className={`tag planner-stock planner-stock--${stock.kind} ${stock.kind === 'ready' ? 'tag--ok' : 'tag--danger'}`}>{stock.label}</span>
          )}
        </button>
        <button type="button" className="planner-remove" onClick={onRemove} aria-label={`Remove ${recipe.name} from the menu`} title="Remove from the menu">×</button>
      </div>
      {open && (
        <div className="planner-details" id={detailsId}>
          {recipe.description && <p>{recipe.description}</p>}
          <ul className="planner-measures">
            {recipe.ingredients.map(ri => (
              <li key={ri.id}><b>{formatMeasure(ri.amount, ri.unit)}</b> {ri.ingredient.name}</li>
            ))}
          </ul>
          {recipe.garnish && <p><b>Garnish</b> {recipe.garnish}</p>}
          {recipe.notes && <p className="planner-drink-notes">{recipe.notes}</p>}
          <Button size="sm" onClick={onEdit}>Edit recipe</Button>
        </div>
      )}
    </li>
  );
}
