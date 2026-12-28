/**
 * Which page an address is, for scrolling. Beside a list, or in a drawer over it, an open recipe or
 * ingredient is still the list's page, which stays where it is. On a phone it's a page of its own.
 */
export function pageOf(pathname: string, phone: boolean): string {
  if (phone) return pathname;
  if (/^\/recipes\/\d+$/.test(pathname)) return '/recipes';
  if (pathname.startsWith('/ingredients/')) return '/ingredients';
  return pathname;
}
