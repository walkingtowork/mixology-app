import { useState } from 'react';
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';

/**
 * A list's search and filters, kept in the address so Back, a reload or a shared link
 * returns to the same list.
 *
 * The search box keeps its own text: the address updates a moment behind each keystroke,
 * and a box that read from it would drop letters typed in between. The box takes the
 * address's text only on a navigation the list didn't make itself (Back, a link, the nav).
 * The list's own updates are replaces marked fromList; Back to an entry that still carries
 * the mark is a POP, so it counts.
 *
 * Returns the filters, a way to change some of them, and the query string (`?…` or '') to
 * carry to pages opened from the list and back again.
 */
export function useListParams<F extends { q: string }>(
  read: (params: URLSearchParams) => F,
  write: (filters: F) => URLSearchParams,
) {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();

  const [draft, setDraft] = useState(() => read(params).q);
  const [seenKey, setSeenKey] = useState(location.key);
  if (location.key !== seenKey) {
    setSeenKey(location.key);
    const ownUpdate = navigationType === 'REPLACE' && (location.state as { fromList?: boolean } | null)?.fromList;
    if (!ownUpdate) setDraft(read(params).q);
  }
  const filters: F = { ...read(params), q: draft };

  const update = (patch: Partial<F>) => {
    if (patch.q !== undefined) setDraft(patch.q);
    setParams(write({ ...filters, ...patch }), { replace: true, state: { fromList: true } });
  };

  const query = write(filters).toString();
  return { filters, update, search: query ? `?${query}` : '' };
}
