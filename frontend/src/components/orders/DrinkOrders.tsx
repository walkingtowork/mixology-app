import { useState } from 'react';
import { GLASS_LABELS, type Order } from '../../types/cocktails';
import { drinkGlass } from '../../utils/drinkGlass';
import DrinkTile from '../menus/DrinkTile';
import { formatMeasure } from '../recipes/library';
import Button from '../ui/Button';
import { useOrders } from './ordersContext';
import { batch } from './queue';
import WaitTag from './WaitTag';

/**
 * One drink: how to make it, and everyone waiting for it. "2×" doubles the amounts, to make two
 * in one go. `inRow` is on a phone, where the queue's row above already names the drink.
 */
export default function DrinkOrders({ orders, inRow = false }: { orders: Order[]; inRow?: boolean }) {
  const { serve, cancel } = useOrders();
  const [doubled, setDoubled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<number | null>(null);

  const { recipe } = orders[0];
  const glass = `${GLASS_LABELS[drinkGlass(recipe)]} glass`;
  const together = batch(orders, doubled);

  const change = async (run: () => Promise<boolean>) => {
    setBusy(true);
    setError(null);
    const ok = await run();
    if (!ok) setError("That didn't go through. The guest may have cancelled first; if the order is still here, try again.");
    setCancelling(null);
    setBusy(false);
    return ok;
  };

  const handleServe = async (served: Order[]) => {
    // The next one starts from single amounts: a forgotten "2×" would pour a double.
    if (await change(() => serve(served.map(o => o.id)))) setDoubled(false);
  };

  return (
    <div className="drink-orders">
      <div className="drink-orders-head">
        {!inRow && (
          <>
            <DrinkTile recipe={recipe} size={62} />
            <div className="drink-orders-title">
              <h2>{recipe.name}</h2>
              <p className="muted">{glass}</p>
            </div>
          </>
        )}
        {inRow && <p className="drink-orders-title muted">{glass}</p>}
        <button type="button" className="chip double-chip" aria-pressed={doubled} aria-label="Double the amounts" onClick={() => setDoubled(d => !d)}>
          2×
        </button>
      </div>

      <ul className="drink-measures" aria-label={doubled ? 'Ingredients for two' : 'Ingredients'}>
        {recipe.ingredients.map(ri => (
          <li key={ri.id}>
            <b>{formatMeasure(Number(ri.amount) * (doubled ? 2 : 1), ri.unit)}</b>
            <span>{ri.ingredient.name}</span>
          </li>
        ))}
      </ul>
      {doubled && <p className="drink-doubled">Amounts for two drinks</p>}
      {recipe.garnish && <p className="drink-note"><b>Garnish:</b> {recipe.garnish}</p>}
      {recipe.notes && <p className="drink-note"><b>Notes:</b> {recipe.notes}</p>}

      <ul className="drink-guests" aria-label={`Waiting for ${recipe.name}`}>
        {orders.map(order => (
          <li key={order.id}>
            <span className="drink-guest">{order.guest_name}</span>
            {cancelling === order.id ? (
              <>
                <Button key="cancel" variant="danger" size="sm" disabled={busy} onClick={() => change(() => cancel(order.id))}>Cancel order</Button>
                <Button key="keep" variant="ghost" size="sm" disabled={busy} onClick={() => setCancelling(null)}>Keep</Button>
              </>
            ) : (
              <>
                <WaitTag order={order} />
                <Button key="serve" variant="primary" size="sm" disabled={busy} onClick={() => handleServe([order])} aria-label={`Served, ${order.guest_name}`}>Served</Button>
                <button type="button" className="drink-cancel" disabled={busy} onClick={() => setCancelling(order.id)} aria-label={`Cancel ${order.guest_name}'s order`}>✕</button>
              </>
            )}
          </li>
        ))}
      </ul>
      {together && (
        <Button className="drink-batch" disabled={busy} onClick={() => handleServe(together.orders)}>{together.label}</Button>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
}
