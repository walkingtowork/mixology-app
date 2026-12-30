# The Bar Cart redesign: direction A, "Island cozy"

Decided 2026-12-26, from three rendered directions (A island cozy, B last call, C card catalog).
This is the spec to build from. The brief and the old screenshots are in `redesign-handoff/`.
B and C are recorded at the end, because a theme switcher may bring them back.

## Decisions

- **Direction A.** Cozy and homey, warm like a favourite life-sim game, but entirely original:
  no game fonts, art or characters.
- **Desktop first for the host.** Recipes, ingredients and menus are mostly edited on a
  computer. Phones are for jotting down a recipe at a bar, for orders mid-party, and for
  guests.
- **Ingredient entry: measure first** ("¼ oz chai"), Option 2 on the canvas. One line per
  ingredient: amount and unit are read from the start of the line, and the rest is matched
  against the user's bar as they type. Enter adds a line. To revisit later: a fallback that
  lets you edit a line as separate fields.
- **Paste to import, with a built-in reader only.** No AI service and no per-use cost. The
  same line reader serves both import and ingredient entry. Text comes first; reading a link
  (from the structured recipe data many sites publish) comes later.
- **Full-background menu theming.** A guest menu takes its colours from its decorations (ume:
  blossom pinks; maple: warm oranges), within direction A. This is the theming deferred in
  October, now in scope.
- **Themes later.** Build every colour, font, radius and shadow as a semantic CSS custom
  property under `[data-theme="cozy"]`, so B or C can be added as another attribute value
  without touching components. Nothing user-facing for this yet.

## Layout

- **Desktop (≥ 1100px):** three columns: nav `232px`, list `440px`, detail `1fr`. Choosing a
  recipe opens it in the detail column. The list stays mounted, so scroll position, search
  and filters survive (this replaces "Back loses my place"). The URL still changes
  (`/recipes/:id`), so links and Back work.
- **Tablet (768–1099px):** the nav collapses to an icon rail, and list and detail stay
  side by side.
- **Phone (< 768px):** one column, with a bottom tab bar. Opening a recipe pushes a page.
  Coming back restores the list's scroll position.
- **Page containers have a definite width** (`width: 100%` plus `max-width`, or a grid
  track). Content never sets the width, which fixes brief item 7.
- **Long lists:** instant search (names, ingredients, garnish; `/` focuses it), filter chips
  (category, "Creamy", "On a menu", "Can make now"), sort, letter headings, and an A–Z jump
  rail on desktop.

## Tokens (`[data-theme="cozy"]`)

### Colour

| Token | Value | Role |
|---|---|---|
| `--bg` | `#FBF6E9` | page ground (cream paper) |
| `--surface` | `#FFFDF7` | cards, inputs, popovers |
| `--surface-sunken` | `#F6EFDD` | side panels, segmented-control track |
| `--line` | `#E9DFC7` | borders, dashed column dividers |
| `--line-strong` | `#E3D5B5` | secondary-button border and lip |
| `--line-dotted` | `#EFE6D2` | dotted row dividers |
| `--text` | `#4A3A2A` | body text and glass outlines (10.1:1 on bg) |
| `--text-muted` | `#7A6650` | secondary text (5.1:1 on bg, 4.8 on sunken) |
| `--text-placeholder` | `#857257` | placeholders, on `--surface` only (4.55:1) |
| `--primary` | `#2F7D4F` | leaf green: primary button, active nav, links (white 5.0:1; as text on bg 4.7:1) |
| `--primary-lip` | `#1F5C38` | the 3px "pressable" lip under green buttons |
| `--primary-soft` | `#DCEFD9` | selected rows, "in stock", focus halo |
| `--on-primary-soft` | `#225C3A` | text on primary-soft (6.5:1) |
| `--info-soft` / `--on-info-soft` | `#E4F1F4` / `#235E6C` | parsed tokens, "matched" (6.3:1) |
| `--warm-soft` / `--on-warm-soft` | `#FCEBD7` / `#8A4A17` | notices, "on 2 menus" (5.9:1) |
| `--danger` | `#B9472A` | Orders badge, remove (white 5.3:1) |
| `--danger-soft` / `--on-danger-soft` | `#FCE3D9` / `#9A3A1E` | "running low", "new ingredient" (5.7:1) |
| Accents | butter `#F5DE8A`, peach `#F6C9A0`, blossom `#F4B6C6` | illustration and liquid fills only, never text |

**Active vs badge:** the current page is a filled `--primary` pill with white text. The
Orders count is a separate `--danger` circle. They no longer share a colour pair.

### Type

- **Display:** Fredoka 500/600 (Google Fonts), for page titles, card titles and drink names.
- **UI and body:** Nunito 400/600/700/800. Labels and buttons use 800.
- **Scale (px):** 12 · 13 · 14 · 15 · 16 · 17 · 18 · 20 · 22 · 28 · 34 · 40. Body text is 16.
  Guest drink names are 19.

### Shape and depth

- **Radius:** chip 10–14 · input 14–16 · small card 18 · button = height ÷ 2 (pill) ·
  card 28 · hero tile 40.
- **Lip shadow** (cards, buttons): `0 3px 0 var(--line-strong)`. Green buttons use
  `--primary-lip`, and cards use 4px.
- **Popover:** `0 10px 30px rgba(74,58,42,.18), 0 3px 0 var(--line-strong)`.
- **Focus:** a 2px `--primary` border plus a 4px `--primary-soft` halo. Never remove the
  outline without this replacement.
- **Spacing:** 4px base (4 8 12 16 20 24 28 32 40 48 56).
- **Touch targets:** 44px minimum (buttons are 44–46 tall).

## Components

- **Button:** primary (green, lip), secondary (surface, `--line-strong` border and lip),
  ghost, danger (text-only ×, or red for confirmations). Pill shaped, 44–46px tall, label in
  800. Pressing it moves it down 2px and shrinks the lip.
- **Input:** 44–48px, `--surface`, a 2px `--line` border, radius 14–16, and the focus ring
  above.
- **Combobox / select (replaces every native `<select>`):** a styled listbox in a popover,
  with grouped options ("In your bar"), a stock dot, a category on the right, and a final
  "+ Add 'x' as a new ingredient". Fully keyboard operable (arrows, Enter, Esc) with
  `role="combobox"`/`listbox`/`option`.
- **Ingredient line (measure first):** a read-only row shows amount (green, 800), unit
  (muted), ingredient (700), and an "in bar" or "low" chip. (No drag handle yet: the
  backend doesn't store ingredient order.) The line being edited is a text field. Under it,
  chips show what was read (`¼` `oz` `Chai syrup ↵`), plus the other matches, chosen with
  ↑↓ or a click. A name the bar doesn't have becomes a new ingredient, created on save.
  Built in step 3: `recipes/IngredientLines.tsx`, reading with `recipes/lineReader.ts`.
- **Glass picker:** a radio group of glass tiles (picture + label). On a recipe the first is
  "Auto", showing the glass it works out to (`utils/drinkGlass.ts`); there is no "None".
  Selected is green with a lip. `ui/GlassPicker.tsx`, on the tiles it shares with the garnish
  picture (`ui/TilePicker.tsx`). An account's pictures take two rows on a
  desktop, Initial comes last, and `ui/ColorPicker.tsx` colours the drink.
- **Color picker:** the thirteen drink colours as inked dots, with a dashed first dot for none. On a
  recipe and an ingredient that one is "Auto", filled with the colour it works out to.
- **Chip:** filter chips (pill, 34px; selected = dark `--text` fill with cream text) and
  status chips (soft fill + matching dark text, 12px/800). When there are too many choices
  for chips, one chip opens a list (`Select variant="chip"`): the recipe library's
  "Ingredient" filter, which replaced a sideways-scrolling chip per category.
- **Card:** `--surface`, radius 28, 4px lip.
- **Nav item:** a 46px pill. Active = primary fill. A badge sits at the right.
- **Bottom tab bar (phone):** the same items as icons with labels, the active one filled.
- **List row:** glass icon + name (800) + one-line summary (muted, ellipsis). Selected =
  surface + lip + a 2px primary outline.
- **A–Z rail:** 11px/800 letters, the current letter in a green rounded square.

## Glasses

A single 40×40 grid. Outline in `--text`, 2–2.2px, round caps and joins. A flat liquid fill
in a per-drink colour (amber for whiskey, cream for creamy drinks, pink for hibiscus…), worked
out in `utils/drinkColors.ts`; bottles take their ingredient's colour, and a drink with
no glass chosen is drawn in the automatic one (`utils/drinkGlass.ts`). No
gradients or drop shadows; on the detail page the glass sits on a soft green tile instead.
Every glass, including the old CSS-box ones, gets redrawn as SVG in this style. The
Glencairn, Hurricane and tiki mug shapes in `GlassIcon.tsx` are a good starting point.

## Guest menu

- A phone-only page in the same language: cream ground, drink cards with a glass tile, and
  a pill "Order" button that turns into "Ordered".
- A persistent bottom bar shows your order status ("Kabosu Drop · making it").
- **Full-background theming:** each decoration set supplies a small palette (ground, card,
  accent) applied as `--menu-*` overrides on the page. The corner art stays composed per
  corner, and is never mirrored.

## Paste to import

1. Tabs: Paste text · Paste a link (YouTube) · Start blank.
2. The reader finds the name (first line or heading), then ingredient lines (amount + unit +
   name, including fractions like "3/4" and "¾"), and everything else becomes notes. The
   glass is read from the method ("chilled coupe"), and so is shaken or stirred.
3. Each ingredient is marked *In your bar*, *Matched "Lemon juice"* (a close match), or *New
   ingredient*. New ones are created when saving, out of stock, with an optional category.
4. "Save" or "Edit before saving". Nothing is written until then.

Built in step 4 (`recipes/RecipeImport.tsx`, `recipes/recipeReader.ts`). As built: a close
match or a changed row offers a dropdown to pick another ingredient (rows already in the bar
don't, to keep it calm); a line with an amount but no unit is flagged "Check this line" and
fixed in the editor; new ingredient names take a capital like the rest of the bar. "Paste a
link" reads YouTube videos since 2026-12-30: the description fills the text box, under a bar naming the
video, and on a narrow screen what was read comes before that long text.

Several recipes in one paste (2026-12-30, `recipes/ImportSeveral.tsx`) open as cards, three across on a
desktop, two on a tablet and one on a phone, with a Save bar held at the bottom. A card shows every
ingredient, marks new ones, and says what was pasted where it matched something looser ("Scotch for
“blended scotch”"). Edit opens the recipe form's own ingredient lines inside the card.
One you already have starts unticked with a solid `--warn` tag; ticking it turns its border the same
colour instead of green, and the Save bar says it will add a second copy.

## New recipe screen

Reworked 2026-12-30 (the user chose option B of three), once a drink's glass and color were picked
automatically. You write on the left: name, ingredients, method, garnish, then "More", which folds the
description and source and starts open when the recipe has either. On the right the drink takes shape
as you write (`recipes/DrinkPreview.tsx`), staying in view, with a button each for its glass and color.
A picker opens in place of the ingredient list, one at a time.

Under 760px of width (a phone, an upright tablet, the menu planner's drawer) the drink is a solid bar
held at the top, edge to edge: a small glass, the name and the two buttons. Its picker opens over the
form rather than pushing it down, and closes when you go back to the form.

## Garnishes

Built 2026-12-30. A drink is drawn with its garnish: fifteen pictures (`ui/garnishArt.tsx`), one to a
drink, each placed by a few measurements of the glass (`SEATS`). A tall one makes the whole drink a
little smaller, so it never leaves the picture. "Auto" reads the garnish as written
(`utils/drinkGarnish.ts`): the first thing it names that there is a picture of. With nothing written,
or nothing there is a picture of, the glass is plain. A glass that isn't a drink (the logo, an account
picture, the back bar) keeps the garnish it always had.

The picture is chosen beside the words: a button at the end of the Garnish field shows the drink and
opens the tiles under it, drawn on the drink's own glass, Auto first and None last.

The user's choices for the drawings: a twist is one broad, short strip of peel, from just under the
surface to a little over the rim (shortened 2026-12-30: the first one felt too bold); cream is
a flat layer of pure white with no line over it; a salt or sugar rim is white dots that stop at the rim;
grated spice is separate dots in one flat row.

## Build order (each a PR, tested, as with the earlier work)

1. Theme tokens and fonts, app shell (nav, layout grid, tab bar), and the core components
   (button, input, combobox, chip, card).
2. Recipe library: list + detail on desktop, search, filters, sort, A–Z, and scroll
   restoration on phone.
3. Recipe editor with measure-first ingredient lines and the glass picker (and the shared
   line reader).
4. Paste to import.
5. Ingredients and categories: one page, three views of the same bar sharing search,
   filters and data, the view in the address. **5a**: List (A–Z, the open ingredient beside
   it, like recipes) and Table (desktop and tablet: category and stock set in the row, sort
   by column, tick rows and set category or stock or add to the buy list together; panels
   open in a drawer over it). Categories fold into the page (`/ingredients/categories`;
   the old page redirects), and "+ Add ingredient". **5b**: Shelves, ingredients grouped by
   category, moved with a tick-and-move bar rather than drag; on phones too, which have
   List and Shelves but no Table. As built: a bottle ticks and its name opens it, every row
   of bottles gets its own plank instead of "+76 more", and the mockup's "Running low" shelf
   is the filter chip, so no bottle appears twice. The mockup's "85 aren't in
   a category" banner became a "No category N" filter chip. **5c**: the recipe library's
   category chips became one "Ingredient" dropdown, and Home shows the active menu's drinks
   as cards, each opening its recipe (chosen over a calmer single card with only a link).
6. Menus. **6a**: the planner (`/menus/:id`): the drinks, with a panel beside them whose tabs
   are Add (your recipes, those you can make now first), Look and Share (link, QR code). On a
   phone the drinks are a tab too. Each menu reopens on the tab it was last left on, in that
   browser; a new one starts on Add. The pencil by the name renames or deletes the menu. A menu
   that isn't live says so and has "Go live". Recipes are written and edited in a drawer, with
   the same form as `/recipes/new`. "All menus" is a card per menu in its own colours. **6b**:
   the Look tab: looks in groups (corner art plus colours, one entry each, built to grow) beside
   a large live preview of the guest page, and "Mix your own" corners. Colours follow the top
   art, or the bottom art when the top is empty (`menus/menuPalettes.ts`), so they need no new
   field. Black art (bats, cat, cobweb) gets the lighter dusk palette, as it vanishes on night.
   As built: looks are tried out in the preview and kept with "Save look", which asks first when
   the menu is live; the saved look stays marked meanwhile; a narrow panel (small laptops, tablets,
   phones) puts the looks in rows above the preview; `/menus/new` asks only for a name. The
   preview is its own component (`menus/GuestPage.tsx`) for step 7 to put on the real page.
7. The rest of the pages. **7a**: the guest menu, with full-background theming. As built: the
   status bar appears with the first order and opens "Your orders" (cancel, change name); it
   checks for served drinks by itself; "Ordered" turns back into "Order" after 3 seconds, its border draining away to the card's colour meanwhile, as a
   second of the same drink is allowed; the name sheet sits near the top, clear of the keyboard;
   a menu that isn't live says "Not taking orders right now"; every ingredient shows, and the
   description if there is one; on a computer the art goes out to the window's corners. **7b-1**:
   orders and stats. Orders is the queue (every order, longest wait first) beside the open
   drink, which lists everyone waiting for it, so a round is made and served together; on a
   phone the drink opens inside the queue. As built: orders for the open drink have a dashed
   outline in the queue; "2×" doubles the amounts, and then the button serves the first two; it
   goes back to single amounts once they are served; the open drink never changes under you while
   someone waits for it; waits of 10 minutes or more are red; cancelling asks first. The whole app
   checks for orders every 15 seconds while on screen, so the nav's count is live too. Stats opens
   with the favorite, then draws a glass per drink ordered, or bars for every drink when
   one of them has more glasses than fit on one line, on any screen (`menus/stats.ts`).
   **7b-2**: account as a tidy list whose rows open to change, and the signed-out pages (sign in,
   invite, forgot and reset password) with a back bar of glasses beside the form (above it, one
   shelf, on a phone). As built: rows open on their own, so a half-typed one is never lost to
   another; saving closes the row and says so; the invite page greets with "Welcome to The Bar
   Cart"; sign in gained a Show button. The old `--color-*` style names are gone.
   Changed 2026-12-28: the signed-out pages are green throughout, with the form on a card and
   coloured drinks on two shelves of four beside it (one shelf above the form on a phone).
   Added 2026-12-28: a front page at `/` for signed-out visitors (`components/front/`). "Your guests
   order. You make the drinks." beside three phones of sample menus, over three features. Under 1100px
   the phones go below the words; on a phone the outer two run off the screen's edges.
   It scrolls inside the screen there, like the app, or Firefox's toolbar makes it jump.
   Added 2026-12-29: "Take a look inside" (`/look-inside`), screenshots of a made-up bar. Wide: recipe, shelves,
   menu looks and orders in rows, words beside the picture (above it under 1100px). On a phone: five tabs (recipes,
   guests, orders, shelves, looks) with the picture running off the bottom, so nothing scrolls.
8. **Glasses, then mobile polish** (its own PR, below). The glasses, all in `ui/GlassIcon.tsx`:
   - **Rocks:** one large cube, flat on the bottom of the glass.
   - **Old Fashioned:** no ice.
   - **Hurricane:** filled to just below the rim, with a pineapple wedge on it. The glass is drawn
     a little shorter (rim at y=10 of 40) to make room. The umbrella was the runner-up: liked, but
     perhaps too busy.
   - **Coupe:** a cherry in the drink.
   - **Hurricane** takes its drink's colour, like every glass (added after this step).
   - **Collins:** keeps its three small cubes for now.

   Mobile polish, the rules the user set, to hold for new screens too:
   - **Nothing scrolls sideways.** Filter chips and the Look tab's choices wrap onto more rows.
     `html` and `body` clip what's too wide, so a page that doesn't scroll sideways may still be
     cut off: measure the elements, not the page.
   - **A bar fixed to an edge is solid and reaches that edge**, so what scrolled behind it never
     shows again on the far side: the bar of ticked actions rests on the tab bar, the guest's order
     bar stands on a solid strip.
   - **The phone app is locked to the screen**, and only its middle scrolls, between the bars. When
     the page itself scrolled, Safari hid its toolbar, which left the tab bar floating above the
     bottom and stretched the top. The cost: Safari's toolbar stays on screen, and there's no
     pull-to-refresh. The guest page works the same way.
     In their place: a "Back to top" arrow in the top bar once you're a screen down, and a
     refresh button beside the Orders heading.
   - **Home has no counts**, at any width: the nav goes to the same places. On a phone it fits the
     screen: at most 8 drinks, and the row of glasses only if there's room.
   - **A new account's Home offers the starter bar** (added 2026-12-28): the eight drinks on a shelf,
     "See what's in it" and "No thanks". The next page is bottles to tick on shelves, beside what each
     drink still needs (`components/starter/`).
   - **The recipe form on a phone** ends with Save, and Cancel is small, beside the title.
   - **An order opened by hand on a phone** glides up to sit just under the top bar.
     Closing it, or serving everyone waiting for it, goes back to the start of the queue.
   - **A new page starts at its top**; Back, and a list's own "← Recipes" link, return to where
     you were (`layout/PageScroll.tsx`).
   - **Text inputs are at least 1rem.** iOS zooms the page in on smaller ones, which then pans
     sideways.

---

## Alternate themes, for a future theme switcher

Both came out well on the canvas. Keeping their tokens here means a switcher only has to
add a `[data-theme]` block, plus a few component-level touches (noted per theme).

### B, "Last call": the sleek cocktail bar

A dim, elegant bar: near-black ground, brass accents, a refined serif, hairline rules, almost
no rounding. Best on a guest's phone in a dark room. It's tiring for long editing sessions,
which is why it lost to A for daily use.

| Token | Value | Notes |
|---|---|---|
| `--bg` | `#14161A` | detail panel adds a faint radial glow `#1F2329` |
| `--surface` | `#1C1F24` / `#1F2329` | active nav and selected row |
| `--line` | `#2A2E35` (rules `#22262C`, inputs `#3A3F47`) | 1px hairlines everywhere |
| `--text` | `#EDE6D6` | 14.6:1 |
| `--text-muted` | `#9A917F` | 5.8:1. Use `#8C8473` or lighter for tiny labels (the canvas's `#7D7565` fails) |
| `--primary` | brass `#C9A25B` (fills); `#D9B36C` text and links | dark text on brass 7.6:1; brass on bg 9.2:1 |
| `--danger` | `#B84A3E` | badge, white 5.1:1 |
| low stock | `#E08A7E` | small caps |

- **Type:** Cormorant Garamond 500/600 (display, amounts) + Inter 400/500/600. Labels are
  11–12px uppercase, letter-spaced .12–.24em.
- **Shape:** radius 4. Buttons: brass fill, or a 1px brass outline with uppercase labels.
  The active nav is an inset 2px brass bar on the left, not a pill. Lists are separated by
  rules, not cards.
- **Glasses:** fine 1.4px brass outlines, no fill (a faint 25% brass liquid on the detail
  page).
- **Guest menu:** centred serif title, a thin brass divider, "ORDER" outline buttons, and an
  order bar outlined in brass. Decorations are drawn as outlines at about 35% opacity.

### C, "Card catalog": the recipe box

Recipes as index cards in a box: kraft-paper ground, ruled cream cards with a red margin
line, typewriter-style mono for amounts, and rubber stamps. The A–Z divider tabs are the
navigation. It strains on pages that aren't about recipes (orders, account).

| Token | Value | Notes |
|---|---|---|
| `--bg` | kraft `#E6D8BC`; nav `#D9C7A4`; tab idle `#F1E6CF` | |
| `--surface` | card `#FFFDF6`; selected row `#FFF3C4` | ruled lines `#C9D6E3` every 34px, margin line `#E3A6A0` |
| `--line` | ink `#2B2A33` (2px borders), dashed `#B9A57F`, row rules `#E5DCC8` | |
| `--text` | `#2B2A33` | 13.9:1 on card |
| `--text-muted` | `#6B5E48` on cards (6.2:1); `#5F5340` on kraft (the canvas's `#6B5E48` is 4.49:1 there, just failing) | |
| `--primary` | ink `#2B2A33` (filled buttons); links and amounts blue-ink `#1F4E79` (8.5:1) | |
| `--danger` | stamp red `#B23A2E` (5.8:1) | stamps, letter dividers, low stock (wavy underline) |

- **Type:** Fraunces 500/700 (titles, drink names) + IBM Plex Sans 400–600 (UI) + IBM Plex
  Mono 500/600 (amounts, card numbers, labels).
- **Shape:** radius 6, 2px ink borders, and a hard offset shadow `3px 3px 0 #2B2A33` on
  secondary buttons and the active nav. Cards get `6px 8px 0 rgba(43,42,51,.18)`.
- **Signature pieces:** A–Z divider tabs (the active one taller), "No. 003" card numbers,
  rotated stamps ("ON 2 MENUS", a circled Orders count), and a stamped order bar on the guest
  menu.
- **Glasses:** blue-ink 2px outlines with a pale blue wash (`#9CC1DE` at 55%).
