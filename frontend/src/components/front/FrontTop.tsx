import { Link } from 'react-router-dom';
import BrandMark from '../layout/BrandMark';
import './FrontTop.css';

/** The top of the pages for visitors: the logo, and the way in. */
export default function FrontTop() {
  return (
    <header className="front-top">
      <BrandMark />
      <Link to="/login" className="btn btn-secondary">Sign in</Link>
    </header>
  );
}
