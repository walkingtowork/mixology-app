import { useCallback, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useBlocker, type BlockerFunction } from 'react-router-dom';
import ConfirmModal from '../ui/ConfirmModal';

/**
 * Asks before anything in the app leaves this page with changes unsaved: a link, the nav, Cancel, or
 * the browser's Back. (Closing the tab is the browser's own question, `beforeunload`.) React Router
 * allows one of these at a time.
 */
export default function LeaveGuard({ unsaved, saved }: {
  unsaved: boolean;
  /** Set once it's saved, so going on to the saved recipe in the same moment isn't stopped. */
  saved: RefObject<boolean>;
}) {
  const blocker = useBlocker(useCallback<BlockerFunction>(
    ({ currentLocation, nextLocation }) =>
      unsaved && !saved.current && currentLocation.pathname !== nextLocation.pathname,
    [unsaved, saved],
  ));
  if (blocker.state !== 'blocked') return null;
  // In the body: the menu planner's drawer would hold it otherwise.
  return createPortal(<LeaveQuestion onLeave={() => blocker.proceed()} onStay={() => blocker.reset()} />, document.body);
}

/** What losing a recipe's changes asks first, here and when the drawer is closed (menus/RecipeSheet). */
export function LeaveQuestion({ onLeave, onStay }: { onLeave: () => void; onStay: () => void }) {
  return (
    <ConfirmModal
      title="Leave without saving?"
      message="What you've changed in this recipe will be lost."
      confirmLabel="Leave"
      cancelLabel="Keep editing"
      danger
      onConfirm={onLeave}
      onCancel={onStay}
    />
  );
}
