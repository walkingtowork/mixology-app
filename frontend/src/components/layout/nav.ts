export type NavItem = {
  to: string;
  label: string;
  /** A shorter label for the phone tab bar. Leave out to use `label`. */
  short?: string;
  /** A 20×20 stroke path, drawn by NavIcon. */
  icon: string;
  /** Only current on an exact match (Home would otherwise match every page). */
  end?: boolean;
  /** Left out of the phone tab bar, which the brand already covers. */
  desktopOnly?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', icon: 'M3 9.5L10 3.5L17 9.5V17H3Z', end: true, desktopOnly: true },
  { to: '/recipes', label: 'Recipes', icon: 'M5 3H15V17H5ZM8 7H12M8 10H12' },
  { to: '/ingredients', label: 'Ingredients', short: 'Ingred.', icon: 'M8 2H12V5L14 8V17H6V8L8 5Z' },
  { to: '/categories', label: 'Categories', short: 'Categs.', icon: 'M3 4H9V10H3ZM11 4H17V10H11ZM3 12H9V17H3ZM11 12H17V17H11Z' },
  { to: '/menus', label: 'Menus', icon: 'M4 3H16V17H4ZM7 7H13M7 10H13M7 13H11' },
];

export const ORDERS_ICON = 'M4 5H16L15 17H5ZM7 5V3.5H13V5';
