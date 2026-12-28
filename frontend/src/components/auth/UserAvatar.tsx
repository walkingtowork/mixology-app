import type { User } from '../../types/cocktails';
import { drinkVar } from '../../utils/drinkColors';
import PictureIcon from '../ui/PictureIcon';
import './UserAvatar.css';

/** The user's picture: their glass or bar cart, in their colour, on a soft green disc. With no
 *  picture it's their initial, and the colour is the disc's. Decorative. */
export default function UserAvatar({ user, size = 36 }: {
  user: Pick<User, 'username' | 'avatar_glass' | 'avatar_color'>;
  size?: number;
}) {
  const { avatar_glass: picture, avatar_color: color } = user;
  const disc = !picture && color
    ? { background: `color-mix(in srgb, ${drinkVar(color)} 55%, var(--surface-raised))`, color: 'var(--glass-ink)' }
    : null;
  return (
    <span className="user-avatar" aria-hidden="true" style={{ width: size, height: size, ...disc }}>
      {picture
        ? <PictureIcon picture={picture} size={Math.round(size * 0.72)} color={color} />
        : user.username.charAt(0).toUpperCase()}
    </span>
  );
}
