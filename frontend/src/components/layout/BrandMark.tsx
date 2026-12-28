import { Link } from 'react-router-dom';
import PictureIcon from '../ui/PictureIcon';
import './BrandMark.css';

/** The logo and wordmark. A link home in the app; not on the signed-out pages, which have no home yet. */
export default function BrandMark({ linked = true }: { linked?: boolean }) {
  const mark = (
    <>
      <PictureIcon picture="cart_trolley" size={38} />
      <span className="brand-wordmark">The Bar Cart</span>
    </>
  );
  return linked ? <Link to="/" className="brand">{mark}</Link> : <div className="brand">{mark}</div>;
}
