import { useState } from 'react';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import DrinkTile from '../menus/DrinkTile';
import Button from '../ui/Button';
import LoadingSpinner from '../ui/LoadingSpinner';
import DrinkOrders from './DrinkOrders';
import { useOrders } from './ordersContext';
import { openOrder, sameDrink, type Opened } from './queue';
import ServedOrders from './ServedOrders';
import WaitTag from './WaitTag';
import './OrdersPage.css';

/**
 * The bar's queue: every order, longest waiting first, with the open one's drink beside it (in
 * the queue itself on a phone). The drink lists everyone who ordered it, to make them together.
 */
export default function OrdersPage() {
  const { waiting, failed, check } = useOrders();
  const phone = useMediaQuery(PHONE_QUERY);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [folded, setFolded] = useState(false);   // a phone can close every drink

  // Whatever is showing is held on to, picked or not: orders coming and going around it must
  // never swap the drink being made. It lets go only when nobody is left waiting for it.
  const open = waiting ? openOrder(waiting, opened) : undefined;
  if (open && open.id !== opened?.orderId) setOpened({ orderId: open.id, recipeId: open.recipe.id });

  if (!waiting) {
    return (
      <div className="orders-page">
        <h1 className="page-title">Orders</h1>
        {failed ? (
          <div className="orders-failed" role="alert">
            <p>Couldn't load your orders.</p>
            <Button onClick={check}>Try again</Button>
          </div>
        ) : <LoadingSpinner label="Loading orders…" />}
      </div>
    );
  }

  const drink = open && sameDrink(waiting, open);

  return (
    <div className="orders-page">
      <header className="orders-head">
        <h1 className="page-title">Orders</h1>
        <p className="muted" role="status">
          {waiting.length > 0 && `${waiting.length} waiting · `}updates by itself
        </p>
      </header>
      {failed && (
        <p className="orders-failed" role="alert">Couldn't check for new orders just now. Still trying.</p>
      )}

      <div className="orders-columns">
        <div className="orders-side">
          {waiting.length === 0 ? (
            <div className="card orders-none">
              <h2 className="section-title">Nothing waiting</h2>
              <p className="muted">New orders show up here by themselves.</p>
            </div>
          ) : (
            <ul className="orders-queue" aria-label="Waiting orders">
              {waiting.map(order => {
                const isOpen = order.id === open?.id && !(phone && folded);
                const alongside = !isOpen && order.recipe.id === open?.recipe.id && !(phone && folded);
                return (
                  <li key={order.id} className={`order${isOpen ? ' is-open' : ''}${alongside ? ' is-alongside' : ''}`}>
                    <button
                      type="button"
                      className="order-row"
                      aria-expanded={isOpen}
                      onClick={() => {
                        setFolded(phone && isOpen);
                        setOpened({ orderId: order.id, recipeId: order.recipe.id });
                      }}
                    >
                      <DrinkTile recipe={order.recipe} size={38} />
                      <span className="order-text">
                        <span className="order-drink">{order.recipe.name}</span>
                        <span className="muted">{order.guest_name}</span>
                      </span>
                      <WaitTag order={order} />
                    </button>
                    {phone && isOpen && drink && <DrinkOrders key={order.recipe.id} orders={drink} inRow />}
                  </li>
                );
              })}
            </ul>
          )}
          <ServedOrders queue={waiting.map(o => o.id).join()} />
        </div>

        {!phone && drink && (
          <section className="card orders-open" aria-label="Open drink">
            <DrinkOrders key={open.recipe.id} orders={drink} />
          </section>
        )}
      </div>
    </div>
  );
}
