# Product Backlog

Last reviewed: 2026-12-30. Reorganised with the user on 2026-10-15 into the agreed build order,
with story points on every item. Status verified against the code, not just memory.

See `PROJECT_CONTEXT.md` for the *why* behind agreed decisions, and `tasks/` for
per-feature task breakdowns.

## Story points

Fibonacci scale (1, 2, 3, 5, 8, 13), sizing effort, complexity and uncertainty relative to
other items, not hours.

- **1** — a setting or a one-file change
- **3** — a small feature across backend and frontend, with tests
- **8** — a multi-part feature on both ends
- **13** — too big or too vague; split it before starting

An **epic** is a total of its child tickets, never estimated as a single piece of work.

---

## 1. Now

- [ ] **Forgotten passwords: email the reset link** (5) — put first by the user 2026-12-30. Everything but the
      sending is built: asking for a link, the link itself, choosing a new password, the limits. For now the page says to ask your
      host, who makes a link in admin (Users → tick the account → "Make a password reset link").
      The plan was Gmail with four settings, but Railway is reported to block outgoing SMTP below its Pro plan, so
      first choose how to send: an email service with an HTTPS API (small code change; check it can send without a
      domain of our own), or Pro. Also decide what to do about signup emails nobody has verified: a mistyped one
      sends the link to a stranger ("Verify signup email addresses", section 10)
- [x] **Guest order limit** (5) — merged 2026-10-15 (PR #28), and tested by the user on a
      phone in production the same day. At most two unserved orders per guest name per menu;
      serving or cancelling frees a slot. The user may do a trial run with a friend or two
      before the party. Revisit the number once non-alcoholic or hot drinks are on menus.

## 2. Finish multi-user accounts

Auth, invite-only signup, per-user ownership, password reset, personal info. Phases 1.0–12.0
are live. → `tasks/tasks-multi-user-accounts.md`, decisions in `PROJECT_CONTEXT.md`

- [x] **13.0 Password reset** (8) — merged 2026-10-15 (PR #29). Manual testing is deferred
      to one pass over all the user-account work once 16.0 is done
- [x] **14.0 Personal Info screen** (5) — live (PRs #32 and #34)
- [x] **14.6 Glass-icon avatars** (2) — live with 14.0
- [x] **15.0 Rate limiting, Tier 1** (5) — live since 2026-10-20 (PR #31). `TRUSTED_PROXY_COUNT`
      checked in production 2026-12-30: it is 1
- [ ] **16.0 Documentation and skills** (3) — 16.1–16.4 done; left: `README.md` (16.5), the
      security review (16.6) and the last tidy of these files (16.7)

## 3. Housekeeping after multi-user ships

- [x] **Rebuild `backend/venv` on Python 3.12** (1) — done 2026-12-14: Python 3.12.16, all of
      `requirements.txt` installed, tests pass on SQLite and on local Postgres 18.
- [ ] **Signing in after a log out should land on the home page** (3) — it still returns to
      the page you were on. Reported in production 2026-10-14, after PR #26 shipped a fix
      (`returnAfterLogin` in the auth context) that passed the tests and a headless-Chrome
      check. The live bundle contains the fix, so it is not a stale deploy. Start by
      reproducing it in production with the user's exact steps (which page, phone or
      desktop, any reload or back button). Low impact: the API is scoped.

## 4. Quality and testing — before the redesign

A redesign rewrites every page; these are the safety net that catches it breaking things.

- [ ] **Quality checklist in the task workflow** (3) — started: the `done-check` skill
      (`.claude/commands/done-check.md`, 2026-12-26) covers bugs, UX, conventions, tests,
      docs and a browser pass before every PR. Still to do: an ISO 25010-based "done means…"
      checklist (functional suitability, reliability, usability, security, maintainability,
      performance, compatibility, portability) applied to every task, plus what
      "production-ready" means for this app. Kano belongs in backlog prioritisation rather
      than QA: classify features as basic / performance / delighter when ordering work.
- [ ] **First QA audit** (8) — walk the whole app against the checklist; findings become
      their own tickets
- [ ] **Playwright end-to-end tests** (5) — login, build a recipe, share a menu, guest orders
- [ ] **Frontend component coverage** (8) — routing and nav active states, RecipeList,
      RecipeDetail, RecipeForm, menus, orders. Vitest + Testing Library are in place (9.0);
      split per area when picked up
- [ ] **Coverage reporting in CI** (2)

## 5. Visual and UX redesign — epic (~39)

Full visual and UI/UX redesign and implementation. Absorbs the colour system cleanup
(`--color-primary` is an alias of `--color-accent`; see `PROJECT_CONTEXT.md`) and the
Orders nav badge collision (`.nav-orders` and `.nav-link.active` use the identical
`--color-accent` on `--color-accent-light` pair, `App.css:88` and `:62`, so a nav page looks
like it has two selected items). Both are fixed by step 1: semantic tokens in
`styles/theme.css`, and an Orders count badge distinct from the current-page pill. The old
`--color-*` aliases are gone (step 7b-2).

- [x] **Design direction** (5) — chose A "Island cozy" on 2026-12-26 over B "Last call" and
      C "Card catalog". Spec, build order and the B/C tokens (for a future theme switcher):
      `design/redesign-spec.md`. Also decided: measure-first ingredient lines, paste-to-import
      with a built-in reader (no paid AI), full-background menu theming
- [x] **Design tokens and core components** (8) — real primary colour, type, spacing,
      buttons, inputs, cards. Step 1, PR #45 (with the app shell and the SVG glass set)
- [x] **Recipes and ingredients** (8) — recipe library done (step 2, PRs #46 and the
      follow-up fixes); recipe editor done (step 3: measure-first lines, glass picker, the
      shared line reader in `recipes/lineReader.ts`). No drag-to-reorder: the backend
      doesn't store ingredient order. Ingredients and categories: step 5a (List and Table
      views, the tick-and-set bar, categories folded into the page) and step 5b (the
      Shelves view, on phones too) done. Step 5c: one ingredient dropdown on Recipes, and the
      active menu's drinks on Home
- [ ] **Merge duplicate ingredients from the app** (3) — a "Merge into…" action on an
      ingredient, moving its recipe lines and buy-list entry to another, as the one-off
      `tidy_ingredients` command does (stops if a recipe uses both). Paused 2026-12-27: the
      big tidy is done, so it isn't urgent. Mock it up first. Sketch: "Merge into…" near
      Delete, pick the one to keep, see how many recipes change, confirm
- [x] **Menus and the public menu** (8) — steps 6 and 7a
- [x] **Orders and account screens** (5) — orders and stats (step 7b-1), account and the
      signed-out pages (step 7b-2)
- [x] **A better logo** (3) — the two-shelf trolley, picked 2026-12-28 to try for a while, with a tab
      icon and a home screen icon. All five options, and how to switch, are in `design/logo/`
- [x] **Drinks in different colours** (5) — 2026-12-28. A bottle's colour is guessed from its name, then
      its category; a drink takes the colour of the ingredient that tints it most; either can be changed
      (a Color picker on the ingredient and on the recipe form). A drink with no glass keeps its letter on
      a tinted tile. The rule is in `frontend/src/utils/drinkColors.ts`. Grasshopper and 21st Century,
      wrong in the prototype, now come out green and pale
- [ ] **Change colours from the Shelves** (2) — raised by the user 2026-12-28 after correcting a few
      bottles one at a time: set an ingredient's colour without leaving the shelves. To decide: a colour
      choice in the bar that appears when bottles are ticked (`TickedBar`, which the table shares), so
      several change at once, or a picker on each bottle
- [ ] **More glasses, or variants of them** (not sized) — raised by the user 2026-12-28 while picking the
      starter bar's glasses. Nick & Nora and Irish Coffee came 2026-12-30; ask which others first
- [ ] **Choose the circle behind your picture** (2) — asked for by the user 2026-12-28 and paused: the
      picture's colour changes the drink; the circle behind it could be a second choice
- [x] **Revise a few glasses** (2) — step 8: one large cube in Rocks, no ice in Old Fashioned,
      Hurricane filled almost to the rim with a pineapple wedge
- [x] **Mobile polish** (5) — step 8: no sideways scrolling, solid bars that reach the edge, stats
      glasses that turn to bars when they'd wrap
- [x] **Paste a recipe to import** (5) — step 4: `/recipes/import`, read by
      `recipes/recipeReader.ts` on top of the line reader. Lines with no amount ("Absinthe,
      to rinse", "Top with soda") go to the notes rather than guessing an amount
- [ ] **Ingredients with their own recipe** (8) — asked for by the user 2026-12-28: recipes for
      things that aren't a cocktail. Two examples: a blend of several spirits that a drink calls
      for as one line, and a syrup made at home (pumpkin spice syrup). The cocktail formula doesn't
      fit them: they need a yield, batch amounts (cups, grams, parts) and steps, and no glass or
      garnish. To decide first: whether it hangs off the `Ingredient` (its line in a drink then
      links to how it's made) or is a kind of `Recipe`, and whether having everything to make it
      counts as having it in stock. Mock it up. (Was listed twice, also as "Recipes for home-made ingredients")
- [ ] **Where categories belong** (2) — asked for by the user 2026-12-28: a page they expect to visit
      very rarely, maybe better as a subpage of Ingredients. It already opens inside Ingredients
      (`/ingredients/categories`), and since the counts left Home, "Manage categories" there and in an
      ingredient's panel are the ways in. So the question is whether that button should be quieter,
      such as in a menu or at the end of the category filter
- [ ] **Import from a recipe site's link** (5) — the "Paste a link" tab reads YouTube only. Many recipe
      sites publish structured recipe data (schema.org `Recipe`); fetching a page needs the
      backend (the browser can't read other sites), so it's a small proxy endpoint plus
      mapping that data onto the same reader
- [ ] **Reorder a recipe's ingredients** (5) — the editor spec has a drag handle, left out
      of step 3 because the backend doesn't store ingredient order (rows come back in
      creation order). Needs a `position` on `RecipeIngredient` (additive migration, see
      `safe-migration`), the serializer to read and write it, then drag (and a keyboard
      alternative) in `IngredientLines`
- [ ] **Name the icon-only nav on tablets** (1) — at 768–1099px `AppShell.css` hides the nav labels with
      `display: none`, which hides them from screen readers too, so Home, Recipes, Ingredients, Menus,
      New recipe and the logo's link have no name (Orders has its own `aria-label`). Hide the labels
      visually instead, or give the links an `aria-label`, and add a `title` so hovering names them
- [x] **Warn before leaving the editor by an in-app link** (3) — built 2026-12-30 (`recipes/LeaveGuard.tsx`): a link,
      the nav, Cancel or the browser's Back asks "Leave without saving?", in the menu planner's drawer too
- [ ] **The same question for an unsaved menu look and the category forms** (2) — `LeaveGuard` can cover them, but
      React Router allows one at a time, so the planner and its recipe drawer would have to share one
- [x] **Menus** — the planner and All menus page (step 6a), and the Look tab with grouped
      looks and a live guest preview (step 6b)
- [x] **Full-background menu theming** (3) — palette per decoration set. The palettes are data
      (`menus/menuPalettes.ts`) and the Look tab previews them on `menus/GuestPage.tsx`; the real
      guest page (`menus/PublicMenu.tsx`) draws with both since step 7a
- [ ] **Theme switcher** (later) — add B or C as another `[data-theme]`

Notes for the redesign (from 14.6, 2026-10-16):
- **Consider moving every glass icon to SVG.** They are CSS boxes today (`GlassIcon.tsx`
  plus `App.css`), which can't make curved shapes, and render differently as the browser
  rounds their 1.5px borders (the rim fix in 14.6). The Glencairn, Hurricane and Tiki Mug
  are already SVGs drawn to match (PR #35, sharing `SvgGlass` in `GlassIcon.tsx`), so they
  are the template.
- **Revisit the account chip.** It shipped as "C1" (outline-free warm grey chip, white disc
  holding the glass avatar) as good enough for now, not a final look.

Note from the user, 2026-10-21 (after using Personal Info on desktop):
- **Use the width on desktop.** Pages are sized for a phone column (Personal Info is
  `max-width: 600px`), which is right on mobile but leaves a lot of empty side space on a
  desktop. The redesign should give desktop its own layout rather than a centred phone column.

Note from the user, 2026-12-17 (Orders page):
- **Pages shouldn't change width with their content.** "Show history" / "Hide history" on Orders
  resizes the page, and other pages do the same. `<main>` is a flex column and pages centre
  with `margin: 0 auto` + `max-width` but no `width`, so they shrink to fit their content.
  Give page containers a definite width. Also item 7 in `design/redesign-handoff/redesign-brief.md`.

## 6. Marketing homepage

- [x] **Public front page** (5) — built 2026-12-28 (`frontend/src/components/front/`). The "Take a look
      inside" button came with its page. What a signed-out visitor sees at `/`. Decided 2026-12-28: the
      "guest's phone" layout ("Your guests order. You make the drinks."), a "Sign in" button, a
      "Take a look inside" button, and three features underneath. Since 2026-12-30 it, the sign-in page and "Take a look
      inside" say sign-up is coming soon: take that out, or make it a link, when public signup is built. Three phones
      show sample menus, left to right: Patio Season (citrus), Taco Tuesday, Snowed In (winter). The third reads "Choose the drinks
      and a menu style, then share a link or QR code. Guests don't need an account."
- [x] **"Take a look inside" page** (3) — built 2026-12-29 at `/look-inside` (`frontend/src/components/front/LookInside.tsx`),
      with its button on the front page, under the headline. Four screens of a made-up bar one after another; on a phone,
      five tabs that fit one screen
- [ ] **"Take a look inside", after using it** (1) — polish the wording, and decide whether the phone keeps all five
      tabs or drops Shelves and Looks
- [ ] **Demo account** (8) — paused 2026-12-28 in favour of the page above. If it comes back: a private,
      temporary bar for each visitor rather than one shared login

## 7. Menus and drinks

- [ ] **Menu sections — event vs standard drinks** (8) — sections within one menu ("Tonight's
      specials" / "The usual" / "Zero-proof") rather than separate pages, so guests keep a
      single scroll. Brainstorm and decisions in `PROJECT_CONTEXT.md`, "Menu sections";
      the free-text notes block shipped first as a stand-in (2026-10-30)
- [ ] **Non-alcoholic drinks** (3) — mark a recipe non-alcoholic, label it on the menu and
      filter by it; a "Zero-proof" section comes free with menu sections. Includes a
      "make it N/A" order option, shown on Orders and on stats
- [ ] **Last call / ordering cutoff** (5) — the one piece of the original ordering plan never
      built
- [ ] **Guest name hint on the order form** (1) — nudge guests toward distinct names. Names
      are self-entered and not unique, so two "Sam"s merge into one row in menu stats, and
      share the order limit
- [x] **View recipes from the stats page** (2) — each drink's name links to its recipe
      (redesign step 7b-1)
- [ ] **Push notifications for new orders** (8) — asked for by the user 2026-12-28. The app
      checks for orders every 15 seconds while it is open and on screen; this would reach a
      locked phone. Possible from a website: a service worker, permission asked for from a
      button, a table of subscriptions (one per device, owner-scoped) and the server sending
      through the browsers' push services (free, with a key pair of our own). The catch: an iPhone
      only allows it once the site is added to the Home Screen, so it needs a web app manifest
      too. Sending should not hold up the guest's order. A smaller first step: a sound or
      buzz when an order arrives while the page is open
- [x] **More menu looks, and the old art redrawn** (5) — Tiki, Disco, Citrus, Winter and Acorns, with
      all the earlier art redrawn in the glasses' ink style at full strength (2026-12-28). New art
      takes a drawing in `menus/MenuDecorations.tsx`, an entry in `decorationRegistry.ts`, `looks.ts`
      and `PALETTE_FOR`, and a key in `DECORATION_CHOICES` (a migration, see `safe-migration`) and
      `DecorationKey`. Wheat is still reserved with no picture; New Year and spring are ideas
- [ ] **Revisit: should looks save as you pick them?** (1) — look again around March 2027, after
      a party or two. The Look tab first saved on click; the user liked the intent but chose a
      "Save look" button, and a question first on a live menu (2026-12-27), so that trying
      other combinations can't lose one they liked. If finding an earlier combination is still
      a problem once there are more looks, consider a short list of recent ones too
- [ ] **Background images for menu theming** (5 / 13) — 5 for curated images, 13 for user
      uploads, which need file storage. Revisit once the fall decorations have seen use

## 8. AI-assisted entry

Needs a model: bottles need vision. Pasted recipes don't, after all: the built-in reader
(`recipes/recipeReader.ts`) took that one's place.

- [ ] **AI foundation** (3) — a backend endpoint, the API key in Railway, per-user usage
      limits since every call costs money
- [ ] **Bottle recognition from photos** (8) — photograph several bottles, review the
      matches against existing ingredients and categories, add them in one go

## 9. Features

- [ ] **Scrollbars that match the design** (2) — the browser's own look out of place wherever part of a page
      scrolls: the menu planner's Look choices ("Mix your own corners"), the recipe and ingredient lists and the
      open item beside them, drawers, dropdowns. One style for all of them from the theme's tokens (thin, or shown
      only while scrolling), rather than one per component. Hidden outright, nothing says there's more below
- [ ] **Buy list page** (3) — the model, API and "add to buy list" (an ingredient's panel,
      the table) all exist, and the Ingredients page filters to "On buy list"; there is no
      page of its own, with notes, to shop from
- [x] **Standalone "add ingredient" on the Ingredients page** (2) — "+ Add ingredient",
      step 5a
- [x] **Starter bar** (5) — built 2026-12-28 (`backend/cocktails/starter_bar.py`); decided the same day, replacing the wizard idea. A new account is offered "Add a
      starter bar": it lists the drinks and ingredients about to be created, then asks to confirm. Added
      once, it's never offered again. Turned down, it asks "are you sure?", then never offers again. The
      answer is kept on the account, and accounts that already have recipes are never asked. Each
      ingredient has an "I have this" tick; unticked ones are added as empty, so "Can make now" is true.
      The drinks, chosen by the user (15 ingredients between them):
      - Old Fashioned: 2 oz bourbon, ¼ oz simple syrup, 2 dashes Angostura bitters
      - Whiskey Sour: 2 oz bourbon, ¾ oz lemon juice, ¾ oz simple syrup, ½ oz egg white
      - Manhattan: 2 oz bourbon, 1 oz sweet vermouth, 2 dashes Angostura bitters
      - Negroni: 1 oz gin, 1 oz Campari, 1 oz sweet vermouth
      - Gin Fizz: 2 oz gin, 1 oz lemon juice, ¾ oz simple syrup, ½ oz egg white, 1 oz soda water
      - Rum Espresso Martini: 2 oz light rum, 1 oz espresso, ½ oz coffee liqueur, ¼ oz simple syrup
      - Daiquiri: 2 oz light rum, 1 oz lime juice, ¾ oz simple syrup
      - Margarita: 2 oz tequila, 1 oz orange liqueur, 1 oz lime juice
- [x] **Demo account on production** (2) — the user has one, and called it good enough 2026-12-29. Asked for by the user 2026-12-28, to do with the starter bar: an
      account of their own for testing and showing the app, filled with a copy of their data. The
      `clone_user_data` command does the copying (guest orders aren't copied, menus get new share links).
      It copies every field, menu notes and drink colours included, and a test notices the next one
      someone forgets
- [x] **Import many recipes at once** (8) — built 2026-12-30 on `/recipes/import`: paste a list, and each
      drink is a card with every ingredient showing (`recipes/ImportSeveral.tsx`; the user chose cards over
      a list, since new drinks need reading). Ticked ones are saved, with their new ingredients (created
      once, even if drinks share them). Ones already in the library start unticked. Pasted text only: CSV
      once someone has a spreadsheet to import. `parsed_recipes/demo_import.txt` is a list to try it with
- [x] **A unit for counted things** (3) — built with the import: `1 egg` is stored as `whole`, a word nobody
      sees, and shown as "1 Egg" and "3 × Strawberry". Anything not known to be counted still asks for a unit
      ("2 lime juice"), or takes the word ("1 whole star fruit")
- [x] **Two more glasses** (2) — built 2026-12-30: Nick & Nora (the bell with a longer stem) and Irish Coffee (the
      curvy one, with a handle)
- [x] **Pick a glass automatically** (5) — built 2026-12-30 in `utils/drinkGlass.ts`: blank means Auto, which replaces
      "None" in the picker. It matches 10 of the 16 glasses the user had chosen, so it's a starting guess: don't pile
      on rules
- [x] **Choose a garnish for the glass** (5) — built 2026-12-30: fifteen pictures and None, chosen beside the Garnish
      field, automatic from what's written there (`utils/drinkGarnish.ts`), plain when nothing is. One garnish to a
      drink for now; no picture yet for a strawberry, a flower, ginger or a grapefruit
- [x] **Rework the New recipe screen** (5) — built 2026-12-30, option B: write on the left, watch the drink take
      shape on the right with buttons for its glass and color (`recipes/DrinkPreview.tsx`). On a phone the drink is
      a small bar held at the top, with every field below it. Also the edit screen and the menu planner's drawer
- [x] **Import from a YouTube link** (5) — built 2026-12-30: the "Paste a link" tab (`recipes/VideoLink.tsx`,
      `cocktails/video_link.py`). One drink opens in the preview, several in the cards with none ticked, each
      with the video as its source; no recipe in the description keeps the video and offers the text box.
      Needs `YOUTUBE_API_KEY` in Railway. The title and description are never stored: the API's terms
      limit keeping its data to 30 days, and ask for a privacy policy and a link to YouTube's terms (the tab
      has the link; the app has no privacy policy of its own). Recheck them before any public launch
- [ ] **A recipe library to browse** (unsized idea) — raised by the user 2026-12-29, still thinking: browse
      ready-made recipes and add several at once, probably better than importing for people who have
      none written down. Chosen by us is a step up from the starter bar; submitted by users needs
      moderation
- [ ] **Share a library or a menu with a friend** (8) — the user liked this 2026-12-28 and put it here for
      later: a friend picks some or all of your drinks and copies them into their own bar. The first
      feature where one account sees another's data, so it starts with the `owner-scoping` skill: an
      unguessable link the owner makes and can switch off, copies that never point back at the
      original's rows, and nothing shown but the recipes themselves. `clone_user_data` already
      copies a whole bar safely
- [ ] **Recipe tags** (8) — use `tasks/prd-tags.md`, but review it first
- [ ] **Ingredient substitutions** (8) — not yet defined; may be a 13
- [ ] **Sugar cube handling** (2, spike) — probably settled by the unit for counted things ("1 sugar
      cube"). Ask the user whether anything is left
- [ ] **Pieces of a fruit share its stock** (not sized) — "Lemon slice" is an ingredient of its own, apart
      from "Lemon", so having lemons doesn't make a drink with slices makeable

## 10. Security and operations

Raised during multi-user planning and paused, not dismissed. Revisit before any public
launch. **Agreed 2026-09-21:** rate limiting goes in at "Tier 1" (15.0); Redis-backed
throttling is deferred until there is a reason.

- [ ] **Branch protection on `main`** (1) — a repo setting: Settings → Branches → require
      "CI / Backend (Django)" and "CI / Frontend (Vite / TypeScript)". Verified 2026-09-21
      that a red check still offers a green merge button
- [ ] **Deploys wait for CI** (3) — Railway and Vercel both build from `main` on push,
      independently of the workflow, so a red build on `main` has already shipped
- [x] **Pin Python on Railway** (1) — `backend/.python-version`, which Railway's builder
      (Railpack) reads. Unpinned, production had drifted to 3.13, which Django 4.2 does not
      support. CI sets its own version in `ci.yml`: change both together
- [ ] **Decide how long a login lasts** (1) — Django's default two weeks, kept 2026-10-14 as
      "fine for now". Options: a longer `SESSION_COOKIE_AGE`, or `SESSION_SAVE_EVERY_REQUEST`
- [ ] **"New code" should revoke the previous QR invite** (1) — a skipped code stays valid
      for the rest of its 24 hours
- [ ] **Backup routine** (3) — the Railway plan has no automatic backups; production is only
      backed up by a manual `pg_dump`. Until automated: dump before every schema or data
      migration. See `PROJECT_CONTEXT.md`
- [x] **Upgrade off Django 4.2** (5) — to 5.2 LTS (supported until April 2028), with DRF 3.18
      and django-axes 9, which both need 5.2. No migrations. Python stays 3.12 for now;
      5.2 also supports 3.13 and 3.14, so moving means changing `backend/.python-version`
      and `ci.yml` together
- [x] **Duplicate ingredient in a recipe wipes the recipe's ingredients** (2) — found
      2026-12-26. Sending the same ingredient twice is a 500 (unique constraint), and
      `RecipeSerializer` is not in a transaction: on edit it has already deleted every
      ingredient row, so the recipe is saved with only the ones before the duplicate.
      Neither form stopped you picking an ingredient twice. Fixed: the serializer refuses a
      duplicate with a 400 and saves inside `transaction.atomic()`; all three forms hide the
      ingredients other rows already use
- [ ] **Per-row ingredient errors show a useless message** (1) — `cocktailsApi` reads
      `data.ingredients?.[0]` as a string, but a bad row's error is an object (a dict keyed
      by row index since DRF 3.18). Rare while the form's pickers prevent bad rows
- [ ] **Verify signup email addresses** (5) — invites are not tied to an email, so anyone with
      an invite can sign up with any address. Needed before public signup, and to be decided with
      emailed reset links (section 1)
- [ ] **Redis-backed throttling** (5) — `gunicorn --workers 3` with the local-memory cache
      gives each worker its own counter, so DRF limits are ~3x looser and reset on restart.
      Deferred

## Shipped

- [x] Create ingredient categories and update existing ingredients
- [x] Update so that we're using routes properly
- [x] Add Menus — planning, drag-and-drop ordering, share links, QR codes, activation
- [x] Add ability to click on an ingredient and see all recipes that use it
- [x] View ingredient, amount remaining — stock levels + `StockBottle` UI, and
      "add to buy list" from `IngredientDetail` (the list *page* is still outstanding)
- [x] Deploy — Railway (backend) + Vercel (frontend); see `PROJECT_CONTEXT.md`
- [x] Guest drink ordering from the public menu + bartender Orders view (`82483ae`)
- [x] Public menu visual polish, first pass — SVG decorations, QR modal, mobile fixes
- [x] Menu theming — decoration selector, fall SVG set, menu edit mode
      (`tasks/tasks-menu-theming-and-stats.md`)
- [x] Menu order stats at `/menus/:id/stats`
- [x] Multi-user 1.0–12.0: `SECRET_KEY` with no fallback, CI, same-origin proxy, default-deny
      API, ownership on every model, nested-write IDOR checks (`OwnedPrimaryKeyRelatedField`),
      secure cookies and HSTS, Vercel previews off, owner-only `/api/orders/` with separate
      guest endpoints, frontend test framework (9.0), login, invite-only signup
- [x] Backend tests for menus, orders, guest ordering and the buy list (159 tests)
- [x] Hurricane and Tiki Mug glasses, and a shorter Glencairn (PR #35, 2026-10-21)

## Ingredient Categories - Out of Scope

- [ ] Nested Categories: Hierarchical categories (categories within categories)
- [ ] Category Icons/Images: Visual representations for categories
- [ ] Category Ordering: Custom ordering or sorting of categories (will use alphabetical by default)
- [ ] Bulk Category Assignment: Assigning multiple ingredients to a category at once
- [ ] Category Import/Export: Importing or exporting categories
- [ ] Category Statistics: Displaying statistics about category usage (e.g., number of recipes, number of ingredients)
- [ ] Category Search: Advanced search or filtering of categories (basic list view only)
- [ ] Category Tags/Labels: Additional tagging or labeling system for categories
- [ ] Category History/Audit Trail: Tracking changes to categories over time
