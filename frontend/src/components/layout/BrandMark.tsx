import { Link } from 'react-router-dom';
import PictureIcon from '../ui/PictureIcon';
import './BrandMark.css';

/** The logo and wordmark, a link home: to the app, or to the front page when signed out. */
export default function BrandMark() {
  return (
    <Link to="/" className="brand">
      <PictureIcon picture="cart_trolley" size={38} />
      <span className="brand-wordmark">The Bar Cart</span>
    </Link>
  );
}
