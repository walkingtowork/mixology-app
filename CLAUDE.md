# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

### Frontend (run from `frontend/`)
```bash
npm run dev       # Start Vite dev server (http://localhost:5173)
npm run build     # TypeScript check + production build
npm run lint      # ESLint
npm test          # Vitest, once (npm run test:watch to re-run on change)
```

### Backend (run from `backend/` with venv activated)
```bash
source venv/bin/activate
python manage.py runserver        # Start Django on http://localhost:8000
python manage.py migrate          # Apply migrations
python manage.py makemigrations   # Generate new migrations
python manage.py createsuperuser  # Create admin user
python manage.py test             # Django tests (SQLite; CI runs the same on Python 3.12)
```

Both servers must run simultaneously for the app to work. The Vite dev server proxies `/api`, `/admin` and `/static` to `http://localhost:8000` (`vite.config.ts`), mirroring the Vercel rewrites in `frontend/vercel.json`, so the browser only ever talks to one origin.

## Architecture

### Data Model
The core domain lives in `backend/cocktails/models.py`:
- `IngredientCategory` → groups ingredients (e.g., "Whiskey", "Citrus")
- `Ingredient` → belongs to a category; has `is_generic` flag for auto-created category representatives, and an optional `color`
- `Recipe` → a cocktail with name, notes, garnish, optional `garnish_art`, `glass`, `color` and source URL
- `RecipeIngredient` — through model linking Recipe ↔ Ingredient with `amount` + `unit`

When a category is created, a generic ingredient is auto-created for it (e.g., category "Rum" → ingredient "Rum"). This allows recipes to reference a category generically.

### Backend API
- Django 5.2 LTS + Django REST Framework; SQLite in development, Postgres on Railway
- URL namespace: all API routes under `/api/` (`backend/backend/urls.py` includes `api.urls`, `cocktails.urls` and `accounts.urls`)
- ViewSets and serializers in `backend/cocktails/` handle CRUD for recipes, ingredients, categories, menus, orders and the buy list
- `backend/accounts/` holds the custom `User`, login/logout/session, invite-only signup and password reset
- **Default-deny**: `REST_FRAMEWORK` requires a session for every endpoint unless a view opts out (see below). Not signed in is a 401, not a 403
- `backend/api/` contains the legacy hello-world endpoint only

### Multi-user: every query is owner-scoped
**The core invariant: every queryset is scoped to the signed-in user unless it is deliberately public.** Several friends share one database; a single unscoped query shows or lets someone edit another person's bar. Breaking this is the most serious bug this app can have.

- Owned models carry `owner = owner_field(...)` (`cocktails/models.py`). Child rows (`RecipeIngredient`, `MenuItem`, `Order`) have no owner column; they belong to whoever owns their parent and are scoped through it (`menu__owner=request.user`)
- ViewSets use `OwnerScopedMixin`, which scopes `get_queryset()` and sets `owner` on create. It does **not** scope any other query you write inside an action, or ids arriving in a request body or query string. Those need `owner=request.user` by hand, and `OwnedPrimaryKeyRelatedField` in serializers
- Someone else's object is a **404**, never a 403. Someone else's id in a request body fails validation exactly like a nonexistent one
- The only deliberately public endpoints are keyed by a menu's unguessable `share_token` (`PublicMenuView`, the guest order views). They answer with the `Guest*` serializers, which leave out what only the host should see (stock, sources, planning notes): a field a guest needs is added there on purpose. Each sets both `permission_classes = [AllowAny]` and `authentication_classes = []`
- Never mark owner-scoped or per-guest responses `Cache-Control: public` (`PublicCacheMixin` is for the shared menu only): Vercel sits in front of the API, and a cached private response is served to the next person
- New names are unique per owner, not globally (`unique_name_per_owner`, `UniqueNamePerOwnerMixin`)

**Before opening or updating any PR, or calling a task done, run the `done-check` skill** and fix what it finds.

Use the `owner-scoping` skill whenever you add or change a model, endpoint, action or serializer field, and the `safe-migration` skill for any migration: Railway runs `migrate` in its start command, so a failed migration is an outage.

### Frontend
- React 19 + TypeScript + Vite; React Router v7 for navigation
- **The design** is direction A, "Island cozy": `design/redesign-spec.md` has the tokens, components, layout and what each step built (merged to `main` as one PR at the end of December 2026)
- **Theme tokens**: `src/styles/theme.css`, under `[data-theme="cozy"]`. Components use only these semantic names, never raw colours, so another theme is one more block. Shared classes (`card`, `chip`, `tag`, `page-title`) are in `src/styles/components.css`; form inputs take `form-input` and `form-label` (`index.css`). Every stylesheet applies to the whole app, so prefix a component's classes with its own name; `styles/classNames.test.ts` fails when two components style the same class
- **Core components** in `src/components/ui/`: `Button`, `Select` (use it instead of a native `<select>`), `GlassIcon` (every glass is SVG; the one list of glasses is `GLASSES` in `types/cocktails.ts`), `PictureIcon` (the logo and account pictures: a glass, or a bar cart or the shaker, listed in `CARTS`; the logo options are in `design/logo/`), `DrinkGlass` (a recipe in its glass, color and garnish, chosen or automatic), `GlassPicker` (choose a glass, or an account picture) on `TilePicker` (pictures with names, as a radio group), `ColorPicker` (choose one of `DRINK_COLORS`, the thirteen drink colours: named in `types/cocktails.ts` and `DRINK_COLOR_CHOICES`, coloured by `--drink-*` in `theme.css`), `Tabs` (a row of tabs over one panel, which spreads `tabPanel(…)`), `FormField` (a label, an input and what's wrong with it)
- **App shell** in `src/components/layout/`: a sidebar on desktop, an icon rail on tablets (768–1099px), a top bar and bottom tab bar on phones (`PHONE_QUERY` in `hooks/useMediaQuery.ts`; CSS breakpoints mark themselves with a `PHONE_QUERY` comment). Nav items are in `layout/nav.ts`. Page routes stay in `App.tsx`
- Single service module: `frontend/src/services/cocktailsApi.ts` — all fetch calls go here, typed against `frontend/src/types/cocktails.ts`
- Routes: `/` (home: the active menu's drinks, or the starter bar's offer; on a phone it fits the screen without scrolling), `/starter-bar` (tick what you have, then add it), `/recipes` and `/recipes/:id` (the library: list and open recipe side by side, list kept mounted), `/recipes/new`, `/recipes/import` (paste a recipe, a list of them, or a YouTube link), `/recipes/:id/edit`, `/ingredients` (List, Table or Shelves, `?view=table`) with `/ingredients/:id`, `/ingredients/new` and `/ingredients/categories` opening beside the list or in a drawer over the table or shelves (`/categories` redirects there), `/menus`, `/menus/new` (just a name, then the planner), `/menus/:id` (`/menus/:id/edit` redirects there), `/menus/:id/stats`, `/orders`, `/account`; signed out: `/` (the front page), `/look-inside` (pictures of the app), `/login`, `/invite/:token`, `/forgot-password`, `/reset-password/:uid/:token`; public: `/share/:shareToken`

### Key Patterns
- `recipes/RecipeForm` is the recipe form: write on the left (name, ingredients, method, garnish, then "More" folding the description and source) and `recipes/DrinkPreview` draws the drink on the right, with buttons that open its glass and color pickers. In a narrow column (a phone, a tablet, the planner's drawer) the drink is a bar held at the top and its picker opens over the form, so nothing moves; `RecipeEditor` puts it on `/recipes/new` and `/recipes/:id/edit`, and `menus/RecipeSheet` in a drawer over the menu planner. Ingredients are typed measure first, one per line ("¾ oz lime juice"); `recipes/lineReader.ts` reads them (pure, tested on its own). New ingredients typed there are created at save. Something counted (`1 egg`) is stored with the unit `whole`, which is never shown: print amounts with `formatMeasure` (`recipes/library.ts`). What a line says about preparing something ("4 lemon slices, cut in half") isn't stored with the ingredient: it moves to the recipe's notes (`splitPrep`, `prepNote`). So does the bottle when a broader ingredient stands in for it ("Bourbon: Elijah Craig…", `bottleNote`). A committed line keeps the words it came from (`Line.from`), so another match can still be chosen until the recipe is saved
- **Drink and bottle colours** are worked out in the browser, in `utils/drinkColors.ts` (pure, tested on its own): a bottle's from its name, then its category (`NAME_RULES`, first match wins); a drink's from the ingredient that tints it most. The database holds only what the user chose, in `Ingredient.color` and `Recipe.color`, where blank means automatic.
- **A drink's glass** works the same way, in `utils/drinkGlass.ts`: `Recipe.glass` holds only a chosen one, and blank is worked out from the glass the method names, then a short list of rules (`RULES`, first match wins). Draw a drink with `ui/DrinkGlass`, and name its glass with `drinkGlass(recipe)`, never `recipe.glass`. So any response that includes a drink needs its `name`, `notes`, `glass`, `color` and its ingredients with their categories. A new glass goes in `GLASSES`, `GLASS_CHOICES` (a migration in both apps), `SHAPES` (`GlassIcon`) and `GLASS_WORDS`
- **A drink's garnish** is the same again, in `utils/drinkGarnish.ts`: `Recipe.garnish` is what's written and `Recipe.garnish_art` holds only a chosen picture. Blank is read from the words (`RULES`, first match wins), and plain when they name nothing there is a picture of; `none` is plain by choice. So a response that includes a drink needs both. The pictures are in `ui/garnishArt.tsx`, placed by each glass's measurements (`SEATS`, which a new glass needs too), and chosen in `recipes/GarnishField`. `GlassIcon` without a `garnish` is a picture of the glass alone, with its `usual` one from the same pictures (an olive, a cherry, a pineapple wedge) or none. A new garnish goes in `GARNISHES`, `GARNISH_CHOICES` (a migration), `garnishLayers` and `RULES`
- **Leaving an unsaved recipe asks first**: `recipes/LeaveGuard`, in the form, for anything inside the app (a link, Cancel, the browser's Back), and `beforeunload` for closing the tab. It needs a data router, so `main.tsx` has `createBrowserRouter` with one catch-all route and the routes stay in `App.tsx`; `renderAt` uses the same kind. Only one such guard can be on screen at a time
- `recipes/RecipeImport` (`/recipes/import`) reads a pasted recipe with `recipes/recipeReader.ts` (name, lines, glass, garnish, notes; pure and tested) and either saves it or hands it to the editor as a `RecipeDraft` in navigation state. Both pages save through `saveRecipe` in `recipes/recipeDraft.ts`. A paste with several recipes (`readRecipes` splits it) opens as cards instead, `recipes/ImportSeveral`: tick the ones to keep, fix a line in place, save together. Its rules (what starts ticked, what's wrong with a card) are pure, in `recipes/importCards.ts`
- **A YouTube link** (`recipes/VideoLink`, the "Paste a link" tab) fills the same text box with the video's description, and the video becomes every recipe's source. `recipes/videoReader.ts` (pure, tested) finds the recipes and names a single one from the title. The backend (`cocktails/video_link.py`, `POST /api/video-link/`) asks YouTube's API with `YOUTUBE_API_KEY` and only ever uses the video's id, never fetching the pasted address. Don't store the title or description: YouTube's terms limit it
- **The starter bar** is eight classic drinks offered once to an account with no recipes. What's in it, the offer rule (`is_offered`) and adding it are in `backend/cocktails/starter_bar.py`; the answer is `User.starter_bar`, and the session's user carries `offer_starter_bar`. The frontend (`starter/`) draws only what `/api/starter-bar/` returns, so a drink is changed in that one file
- **Long lists share one layout** (`styles/library.css`: list and open item side by side, one column on a phone) and its pieces: `ui/SearchBox`, `ui/LetterRail`, `hooks/useListParams` (filters in the address, a search box that never drops letters), `hooks/useRememberedScroll`, `hooks/useCurrentLetter`, `hooks/useSlashToSearch`, and `utils/letters.ts` (accent-free matching, A–Z grouping). The recipe library and the Ingredients page both use them
- `ingredients/IngredientsPage` owns the bar's data (`ingredients/useIngredientsData.ts`) and hands its panels a context (`ingredientsContext.ts`), so a change in a panel shows in the view behind it at once. Ticking ingredients and changing them together (`useTickedIngredients.ts`, `TickedBar`) is shared by the table and the shelves. A phone has List and Shelves, not Table. Stock and category changes show immediately and are put back if the save fails; a late answer to an older save is ignored. The page's rules (filters, sort, counts, shelves) are pure, in `ingredients/ingredients.ts`
- `menus/MenuPlanner` (`/menus/:id`) owns the menu and hands it to its parts: the drinks, and a panel with the tabs Add, Look and Share (plus Drinks on a phone). Its rules (which tab opens, stock labels, merging an added drink) are pure, in `menus/planner.ts`. A menu's colours follow its art and live in `menus/menuPalettes.ts`, apart from the app theme; components read them as `--menu-*`
- The Look tab (`menus/LookPanel`) offers ready-made looks, one entry each in `menus/looks.ts`, or a pick for each corner. A choice is a draft, held by the planner and shown in the preview, until Save look (which asks first on a live menu). The preview is `menus/GuestPage`, the guest page as drawing only. The corner art is in `menus/MenuDecorations.tsx`, built from the shared pieces in `menus/decorationShapes.tsx` (ink outline, flat fills, one 220 grid)
- The real guest page (`menus/PublicMenu`, `/share/:shareToken`) is `GuestPage` plus ordering, all in `--menu-*` colours, never the app's tokens. `useGuestOrders` holds the guest's orders and checks for served drinks every 30s, only while one is being made and the page is visible (a party shares one IP and its rate limit). `GuestSheet` is the panel for their name and orders
- `orders/OrdersProvider` holds the orders waiting to be made for the whole app: it checks every 15s while the page is visible, and the nav's count and `orders/OrdersPage` both read it (`useOrders`). Which drink is open, and what the "served" button covers, are pure, in `orders/queue.ts`. `?today=true` on `/api/orders/` means the last 12 hours, not the date: the server's date is UTC and turns over mid-evening in the US
- **Keep the user's place.** The recipe library keeps its filters in the address (`?q=…&cat=…`) and its scroll in `sessionStorage`. Anything that leaves the list and comes back (open, edit, save, cancel) carries the query string and `state: { backToList: true }`
- `front/FrontPage` is what a signed-out visitor sees at `/`; `auth/RequireAuth` chooses it, and sends every other address to sign-in. Its phones are the real `menus/GuestPage`, inert, drawing the made-up menus in `front/sampleMenus.ts`
- `front/LookInside` (`/look-inside`) shows the screens listed in `front/screens.ts`: rows on a wide screen, and on a phone a tab each, fitting the screen without scrolling. The pictures (`assets/look-inside/`) are screenshots of a made-up bar, not the live app, so **a change to how recipes, shelves, the menu planner, orders or the guest page look means taking them again** (the redesign kit's `look-inside/app-shots.mjs`)
- `auth/AuthPage` is the layout of every other signed-out page: on green, the form on a card beside a back bar of glasses with coloured drinks (`--drink-*` in `theme.css`), or under one shelf of them on a phone. `auth/AccountPage` (`/account`) is a list of rows, each opening its own form; a row runs the save, so it can't be closed on a refusal nobody saw
- **Where a page is scrolled** is `layout/PageScroll`'s job, not each page's: a new page starts at its top, the browser's Back and Forward return to where you were, and a list then restores its own remembered place. On a phone the window never scrolls, only `.app-main` between the bars (`.guest-fit` on the guest page, `.front` on the front page), so the browser's toolbar stays put (a moving one left Safari's bars floating and made Firefox jump): read and set the position through `utils/pageScroll.ts`, never `window`, and use `dvh`, never `vh`. That loses pull-to-refresh and tapping the clock, so the top bar has `layout/ToTop` and Orders a refresh button
- **On a phone:** nothing scrolls sideways (wrap instead), a fixed bar is solid and reaches the edge it's fixed to, and text inputs are at least `1rem` or iOS zooms in. `html`/`body` clip overflow, so check elements' own widths (`design/redesign-spec.md`, step 8)
- A layout that depends on its column's width uses a container query, not a window media query (see `recipes/RecipeDetail.css`)
- API calls are same-origin by default (`VITE_API_BASE_URL` defaults to empty); set it only to bypass the proxy and call a backend directly

### Frontend tests
- Vitest + React Testing Library, in `*.test.ts(x)` files next to the code they cover
- Components never call `fetch`; they go through `services/cocktailsApi`. So a component test mocks that one module (`vi.mock('…/services/cocktailsApi')`) and gives each call it makes a return value. Only `cocktailsApi.test.ts` stubs `fetch`
- `src/test/render.tsx` has `renderAt(route, ui)` and the full convention; `src/test/fixtures.ts` has shared sample data
- Test globals are off: import `describe`, `it`, `expect`, `vi` from `vitest`
- `src/test/media.ts` has `asPhone()`, to lay a page out as on a phone
- Use the `frontend-test` skill when writing or changing frontend tests

## Project Context

`PROJECT_CONTEXT.md` records decisions, plans, and environment details that aren't
derivable from the code: deployment setup (Railway + Vercel), agreed Menus feature
decisions, the menu decoration plan, the color system cleanup, and the next features
to build. Read it before working on menus, theming, or deployment.
