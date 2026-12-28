import type { User } from '../../types/cocktails';
import GlassIcon from '../ui/GlassIcon';
import './UserAvatar.css';

/** The user's picture: their chosen glass on a soft green disc, or their initial. Decorative. */
export default function UserAvatar({ user, size = 36 }: { user: Pick<User, 'username' | 'avatar_glass'>; size?: number }) {
  return (
    <span className="user-avatar" aria-hidden="true" style={{ width: size, height: size }}>
      {user.avatar_glass
        ? <GlassIcon glass={user.avatar_glass} size={Math.round(size * 0.72)} tooltip={false} />
        : user.username.charAt(0).toUpperCase()}
    </span>
  );
}
