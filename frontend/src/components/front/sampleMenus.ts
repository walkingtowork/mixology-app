import type { DecorationKey, DrinkColor, GlassType, Menu } from '../../types/cocktails';

/* The made-up menus on the front page's phones. */

type Drink = [name: string, glass: GlassType, color: DrinkColor, ingredients: string[]];

/** A whole Menu, as GuestPage draws one, from the parts of it that show. */
function sample(id: number, name: string, top: DecorationKey, bottom: DecorationKey, drinks: Drink[]): Menu {
  return {
    id, name, top_decoration: top, bottom_decoration: bottom,
    is_active: true, is_published: true, share_token: '', theme_notes: '', notes: '', created_at: '', updated_at: '',
    item_count: drinks.length,
    items: drinks.map(([drink, glass, color, ingredients], i) => ({
      id: i,
      order: i,
      recipe: {
        id: i, name: drink, glass, color, description: null, notes: null, garnish_art: '', source_url: null,
        // Only the coupes have one, as GlassIcon draws them on their own
        garnish: glass === 'coupe' ? 'Cherry' : null,
        ingredients: ingredients.map((ingredient, n) => ({
          id: n, amount: 1, unit: 'oz',
          ingredient: { id: n, name: ingredient, category: null, is_generic: false, stock_level: 100, color: '' },
        })),
      },
    })),
  };
}

/** Left to right, as they stand on the page. */
export const SAMPLE_MENUS: Menu[] = [
  sample(1, 'Patio Season', 'lemon_branch', 'citrus', [
    ['Limoncello Spritz', 'champagne_flute', 'lemon', ['Limoncello', 'prosecco', 'soda water']],
    ['Tom Collins', 'collins', 'clear', ['Gin', 'lemon juice', 'simple syrup', 'soda water']],
    ['Hibiscus Sour', 'coupe', 'pink', ['Gin', 'hibiscus syrup', 'lime juice', 'egg white']],
    ['Paloma', 'collins', 'orange', ['Tequila', 'grapefruit juice', 'lime juice', 'soda water']],
  ]),
  sample(2, 'Taco Tuesday', 'ume', 'taco', [
    ['Umeshu Soda', 'collins', 'honey', ['Umeshu', 'soda water']],
    ['Margarita', 'rocks', 'lime', ['Tequila', 'orange liqueur', 'lime juice']],
    ['Hibiscus Sour', 'coupe', 'pink', ['Gin', 'hibiscus syrup', 'lime juice', 'egg white']],
    ['Paloma', 'collins', 'orange', ['Tequila', 'grapefruit juice', 'lime juice', 'soda water']],
  ]),
  sample(3, 'Snowed In', 'pine_lights', 'snowman', [
    ['Grasshopper', 'coupe', 'green', ['Crème de menthe', 'crème de cacao', 'cream']],
    ['White Russian', 'old_fashioned', 'cream', ['Vodka', 'coffee liqueur', 'cream']],
    ['Hot Toddy', 'tiki_mug', 'whiskey', ['Bourbon', 'honey', 'lemon juice', 'hot water']],
    ['Cranberry Fizz', 'champagne_flute', 'red', ['Gin', 'cranberry juice', 'prosecco']],
  ]),
];
