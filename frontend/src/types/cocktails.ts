/** 'whole' is something counted, not measured ("1 egg"): a word that's stored but never shown. */
export type Unit = 'oz' | 'ml' | 'tsp' | 'tbsp' | 'barspoon' | 'dash' | 'drops' | 'spritz' | 'rinse' | 'pinch' | 'whole';

/** Every glass the app knows, in display order. The one place a glass is named. */
export const GLASSES = [
  { value: 'rocks', label: 'Rocks' },
  { value: 'old_fashioned', label: 'Old Fashioned' },
  { value: 'martini', label: 'Martini' },
  { value: 'coupe', label: 'Coupe' },
  { value: 'nick_nora', label: 'Nick & Nora' },
  { value: 'champagne_flute', label: 'Champagne Flute' },
  { value: 'collins', label: 'Collins' },
  { value: 'shot', label: 'Shot' },
  { value: 'glencairn', label: 'Glencairn' },
  { value: 'hurricane', label: 'Hurricane' },
  { value: 'tiki_mug', label: 'Tiki Mug' },
  { value: 'irish_coffee', label: 'Irish Coffee' },
] as const;

export type GlassType = (typeof GLASSES)[number]['value'];

export const GLASS_LABELS = Object.fromEntries(GLASSES.map(g => [g.value, g.label])) as Record<GlassType, string>;

/** What a drink's garnish can be drawn as (ui/garnishArt.tsx). The backend's list is GARNISH_CHOICES
 *  (cocktails/models.py). */
export const GARNISHES = [
  { value: 'orange_peel', label: 'Orange peel' },
  { value: 'lemon_peel', label: 'Lemon peel' },
  { value: 'orange_wheel', label: 'Orange wheel' },
  { value: 'lemon_wheel', label: 'Lemon wheel' },
  { value: 'lime_wheel', label: 'Lime wheel' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'berry', label: 'Berry' },
  { value: 'olive', label: 'Olive' },
  { value: 'pineapple', label: 'Pineapple' },
  { value: 'herb', label: 'Herb sprig' },
  { value: 'cinnamon', label: 'Cinnamon stick' },
  { value: 'spice', label: 'Grated spice' },
  { value: 'coffee_beans', label: 'Coffee beans' },
  { value: 'cream', label: 'Cream' },
  { value: 'rim', label: 'Salt or sugar rim' },
  { value: 'none', label: 'None' },
] as const;

export type GarnishType = (typeof GARNISHES)[number]['value'];

export const GARNISH_LABELS = Object.fromEntries(GARNISHES.map(g => [g.value, g.label])) as Record<GarnishType, string>;

/** What an account picture can be besides a glass. Drawn by ui/PictureIcon; the backend's list is
 *  AVATAR_CHOICES (accounts/models.py). */
export const CARTS = [
  { value: 'cart_trolley', label: 'Bar Cart' },
  { value: 'cart_round', label: 'Round Cart' },
  { value: 'cart_push', label: 'Pushcart' },
  { value: 'shaker', label: 'Shaker' },
] as const;

export type CartType = (typeof CARTS)[number]['value'];
export type PictureType = GlassType | CartType;

/** Every account picture, in display order. */
export const PICTURES: readonly { value: PictureType; label: string }[] = [...GLASSES, ...CARTS];

/** What a drink can look like in its glass. The backend's list is DRINK_COLOR_CHOICES
 *  (cocktails/models.py); the colours themselves are --drink-* in styles/theme.css. */
export const DRINK_COLORS = [
  { value: 'clear', label: 'Clear' },
  { value: 'cream', label: 'Cream' },
  { value: 'lemon', label: 'Lemon' },
  { value: 'lime', label: 'Lime' },
  { value: 'honey', label: 'Honey' },
  { value: 'orange', label: 'Orange' },
  { value: 'whiskey', label: 'Whiskey' },
  { value: 'red', label: 'Red' },
  { value: 'pink', label: 'Pink' },
  { value: 'berry', label: 'Berry' },
  { value: 'blue', label: 'Blue' },
  { value: 'green', label: 'Green' },
  { value: 'coffee', label: 'Coffee' },
] as const;

export type DrinkColor = (typeof DRINK_COLORS)[number]['value'];

export const DRINK_COLOR_LABELS = Object.fromEntries(DRINK_COLORS.map(c => [c.value, c.label])) as Record<DrinkColor, string>;

export type StockLevel = 0 | 25 | 50 | 75 | 100;

export interface IngredientCategory {
  id: number;
  name: string;
  notes: string | null;
  ingredients?: Ingredient[];
  generic_ingredient?: Ingredient | null;
}

export interface Ingredient {
  id: number;
  name: string;
  category: IngredientCategory | null;
  is_generic: boolean;
  stock_level: StockLevel;
  /** The color chosen for it. Blank means it's guessed (utils/drinkColors.ts). */
  color: DrinkColor | '';
  /** How many recipes use it. Only from the ingredient endpoints, not nested in a recipe. */
  recipe_count?: number;
}

export interface RecipeIngredient {
  id: number;
  ingredient: Ingredient;
  amount: number;
  unit: Unit;
}

export interface Recipe {
  id: number;
  name: string;
  description: string | null;
  notes: string | null;
  garnish: string | null;
  /** The picture chosen for it. Blank means it's read from the garnish (utils/drinkGarnish.ts). */
  garnish_art: GarnishType | '';
  /** The glass chosen for it. Blank means it's worked out (utils/drinkGlass.ts). */
  glass: GlassType | '' | null;
  /** The color chosen for it. Blank means it's worked out from the ingredients. */
  color: DrinkColor | '';
  source_url: string | null;
  ingredients: RecipeIngredient[];
}

/** A recipe as it comes from your own library (/api/recipes/), with the menus it is on.
 *  Recipes embedded in a menu or an order don't carry `menus`. */
export interface LibraryRecipe extends Recipe {
  menus: { id: number; name: string }[];
}

export interface MenuItem {
  id: number;
  recipe: Recipe;
  order: number;
}

export type DecorationKey =
  | 'none'
  | 'ume'
  | 'taco'
  | 'maple'
  | 'acorn'
  | 'pumpkin'
  | 'wheat'
  | 'ghost'
  | 'black_cat'
  | 'cobweb'
  | 'bats'
  | 'hibiscus'
  | 'pineapple'
  | 'lemon_branch'
  | 'citrus'
  | 'disco_ball'
  | 'champagne'
  | 'pine_lights'
  | 'snowman';

export interface Menu {
  id: number;
  name: string;
  is_active: boolean;
  is_published: boolean;
  share_token: string;
  theme_notes: string;
  notes: string;
  top_decoration: DecorationKey;
  bottom_decoration: DecorationKey;
  created_at: string;
  updated_at: string;
  items: MenuItem[];
  item_count: number;
}

export interface Order {
  id: number;
  recipe: Recipe;
  menu_id: number;
  guest_name: string;
  is_fulfilled: boolean;
  created_at: string;
}

/** A recipe, menu and order as a guest's phone gets them, without what only the host should see
 *  (the Guest* serializers in cocktails/serializers.py). */
export type GuestRecipe = Omit<Recipe, 'source_url' | 'ingredients'> & {
  ingredients: (Omit<RecipeIngredient, 'ingredient'> & {
    ingredient: Pick<Ingredient, 'id' | 'name' | 'color'> & { category: Pick<IngredientCategory, 'id' | 'name'> | null };
  })[];
};
export type GuestMenu = Omit<Menu, 'theme_notes' | 'items'> & { items: (Omit<MenuItem, 'recipe'> & { recipe: GuestRecipe })[] };
export type GuestOrder = Omit<Order, 'recipe'> & { recipe: GuestRecipe };

/** Fields the Personal Info page can change. A new email needs the current password. */
export interface ProfileChanges {
  fullname?: string;
  email?: string;
  avatar_glass?: PictureType | '';
  avatar_color?: DrinkColor | '';
  current_password?: string;
}

export interface User {
  id: number;
  username: string;
  email: string;
  fullname: string;
  /** The glass shown as their picture in the account chip; '' shows their initial. */
  avatar_glass: PictureType | '';
  /** The colour of the drink in the picture. Blank keeps the picture's own colours. */
  avatar_color: DrinkColor | '';
  /** Granted "Can add invite" in Django admin, so the account menu offers invites. */
  can_invite: boolean;
  /** A new account that hasn't answered yet: Home offers it the starter bar. */
  offer_starter_bar: boolean;
}

/** Part of the starter bar: not in anyone's bar yet, so it has no ids. */
export interface StarterIngredient {
  name: string;
  category: { name: string };
}

export interface StarterDrink {
  name: string;
  glass: GlassType;
  garnish: string;
  ingredients: { ingredient: StarterIngredient; amount: number; unit: Unit }[];
}

/** The drinks offered to a new account (backend: cocktails/starter_bar.py). */
/** What a YouTube video says about itself, for reading the recipes in it. */
export interface VideoText {
  /** Its plain address, without the playlist or tracking a copied link carries. */
  url: string;
  title: string;
  description: string;
}

export interface StarterBar {
  /** False once it's added or turned down, or there are recipes already. */
  offered: boolean;
  ingredients: StarterIngredient[];
  drinks: StarterDrink[];
}

/** A single-use signup link made from the account menu. */
export interface Invite {
  id: number;
  url: string;
  expires_at: string;
  /** Username of whoever signed up with it, or null while unused. */
  used_by: string | null;
}

export interface SignupDetails {
  username: string;
  email: string;
  password: string;
}

export interface BuyListItem {
  id: number;
  ingredient: Ingredient;
  notes: string;
  added_at: string;
}

export interface DrinkStat {
  recipe_id: number;
  name: string;
  /** With the rest down to its ingredients, what it's drawn from, as on a Recipe. */
  notes: string | null;
  garnish: string;
  garnish_art: GarnishType | '';
  glass: GlassType | '';
  color: DrinkColor | '';
  ingredients: RecipeIngredient[];
  count: number;
  /** False for orders whose drink was removed from the menu after the fact. */
  on_menu: boolean;
}

export interface GuestStat {
  name: string;
  count: number;
  drinks: { name: string; count: number }[];
}

export interface MenuStats {
  menu_id: number;
  menu_name: string;
  total_orders: number;
  unique_guests: number;
  first_order_at: string | null;
  last_order_at: string | null;
  drinks: DrinkStat[];
  guests: GuestStat[];
}
