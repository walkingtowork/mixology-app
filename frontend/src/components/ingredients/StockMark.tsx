import type { StockLevel } from '../../types/cocktails';
import { stockLabel } from './ingredients';

/**
 * How much is left, at a glance: four dots for half, most or full, and a tag when it's low
 * or out, which is what needs noticing. The level is also given in words for screen readers.
 */
export default function StockMark({ level }: { level: StockLevel }) {
  if (level === 0) return <span className="tag tag--danger">Out</span>;
  if (level === 25) return <span className="tag tag--warm">Low</span>;
  return (
    <span className="stock-dots">
      {[25, 50, 75, 100].map(step => (
        <span key={step} className="stock-dot" data-filled={level >= step || undefined} aria-hidden="true" />
      ))}
      <span className="visually-hidden">{stockLabel(level)}</span>
    </span>
  );
}
