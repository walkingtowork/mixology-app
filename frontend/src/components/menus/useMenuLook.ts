import { useCallback, useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { updateMenu } from '../../services/cocktailsApi';
import type { Menu } from '../../types/cocktails';
import type { Corners } from './menuPalettes';

/**
 * Changes a menu's look: shown at once, then saved. One save runs at a time, and only the
 * latest choice waits behind it, so arrowing quickly through the looks can't leave the server
 * on an older one. If the last save fails, the look goes back to the one the server has.
 */
export function useMenuLook(
  menuId: number,
  setMenu: Dispatch<SetStateAction<Menu | null>>,
  setError: (error: string | null) => void,
) {
  const waiting = useRef<Corners | null>(null);
  const saving = useRef(false);

  return useCallback(async (look: Corners, current: Corners) => {
    const show = ({ top_decoration, bottom_decoration }: Corners) =>
      setMenu(m => (m ? { ...m, top_decoration, bottom_decoration } : m));

    show(look);
    setError(null);
    waiting.current = look;
    if (saving.current) return;

    saving.current = true;
    let saved = current;
    while (waiting.current) {
      const { top_decoration, bottom_decoration } = waiting.current;
      waiting.current = null;
      try {
        await updateMenu(menuId, { top_decoration, bottom_decoration });
        saved = { top_decoration, bottom_decoration };
      } catch {
        if (!waiting.current) {
          show(saved);
          setError("The new look didn't save. Try again.");
        }
      }
    }
    saving.current = false;
  }, [menuId, setMenu, setError]);
}
