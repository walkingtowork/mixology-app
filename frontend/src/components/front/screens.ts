import desktopLooks from '../../assets/look-inside/desktop-looks.webp';
import desktopOrders from '../../assets/look-inside/desktop-orders.webp';
import desktopRecipe from '../../assets/look-inside/desktop-recipe.webp';
import desktopShelves from '../../assets/look-inside/desktop-shelves.webp';
import phoneGuest from '../../assets/look-inside/phone-guest.webp';
import phoneLooks from '../../assets/look-inside/phone-looks.webp';
import phoneOrders from '../../assets/look-inside/phone-orders.webp';
import phoneRecipe from '../../assets/look-inside/phone-recipe.webp';
import phoneShelves from '../../assets/look-inside/phone-shelves.webp';

/** One of the app's screens on the "Take a look inside" page. */
export interface Screen {
  id: string;
  /** Its tab, on a phone. */
  label: string;
  title: string;
  text: string;
  /** What the picture shows. */
  alt: string;
  desktop?: string;
  phone: string;
}

const recipe: Screen = {
  id: 'recipes',
  label: 'Recipes',
  title: 'All your recipes in one place',
  text: 'What goes in, which glass to grab, and whether you’ve got everything to make it.',
  alt: 'A recipe for a Hibiscus Sour, with every ingredient in stock',
  desktop: desktopRecipe,
  phone: phoneRecipe,
};

const guest: Screen = {
  id: 'guests',
  label: 'Guests',
  title: 'A menu for your guests',
  text: 'They scan a code, pick a drink and tap Order. No app, no account.',
  alt: 'A menu called Patio Season, with an Order button beside each drink',
  phone: phoneGuest,
};

const orders: Screen = {
  id: 'orders',
  label: 'Orders',
  title: 'Let the orders come to you',
  text: 'See who’s waiting and what they’re having, with the recipe right there while you mix.',
  alt: 'Five drink orders waiting, with the recipe for the first one open',
  desktop: desktopOrders,
  phone: phoneOrders,
};

const shelves: Screen = {
  id: 'shelves',
  label: 'Shelves',
  title: 'Know what you’ve got',
  text: 'See what’s full, what’s running low, and what you can make tonight.',
  alt: 'Shelves of bottles sorted by kind, each drawn as full as it is',
  desktop: desktopShelves,
  phone: phoneShelves,
};

const looks: Screen = {
  id: 'looks',
  label: 'Looks',
  title: 'Set the mood',
  text: 'Pick your drinks, then give the menu a look to match the night.',
  alt: 'The Patio Season menu and the looks to choose from, with Citrus picked',
  desktop: desktopLooks,
  phone: phoneLooks,
};

export const DESKTOP_SCREENS = [recipe, shelves, looks, orders];

/** The ones a host or guest uses on a phone come first. */
export const PHONE_SCREENS = [recipe, guest, orders, shelves, looks];
