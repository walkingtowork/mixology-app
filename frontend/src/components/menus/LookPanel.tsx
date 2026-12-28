import { Link } from 'react-router-dom';
import type { Menu } from '../../types/cocktails';
import MenuCover from './MenuCover';
import { DECORATIONS } from './decorationRegistry';

/** The menu's art and colours. For now the corners are changed on their own page; the picker
 *  with a live guest preview comes in step 6b (design/redesign-spec.md). */
export default function LookPanel({ menu }: { menu: Menu }) {
  const corner = (key: Menu['top_decoration']) => DECORATIONS[key]?.label ?? 'None';
  return (
    <>
      <MenuCover menu={menu} className="planner-look-cover" />
      <dl className="planner-corners">
        <div><dt>Top left</dt><dd>{corner(menu.top_decoration)}</dd></div>
        <div><dt>Bottom right</dt><dd>{corner(menu.bottom_decoration)}</dd></div>
      </dl>
      <Link to={`/menus/${menu.id}/edit`} className="btn btn-secondary">Change decorations</Link>
    </>
  );
}
