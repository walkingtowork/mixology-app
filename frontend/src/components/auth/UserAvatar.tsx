import type { User } from '../../types/cocktails';
import PictureIcon from '../ui/PictureIcon';
import './UserAvatar.css';

/** The user's picture: their chosen glass or bar cart on a soft green disc, or their initial. Decorative. */
export default function UserAvatar({ user, size = 36 }: { user: Pick<User, 'username' | 'avatar_glass'>; size?: number }) {
  return (
    <span className="user-avatar" aria-hidden="true" style={{ width: size, height: size }}>
      {user.avatar_glass
        ? <PictureIcon picture={user.avatar_glass} size={Math.round(size * 0.72)} />
        : user.username.charAt(0).toUpperCase()}
    </span>
  );
}
