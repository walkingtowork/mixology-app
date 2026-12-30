# Project Context

Decisions, plans, and environment details for the mixology app ("The Bar Cart") that
aren't derivable from the code or git history. Companion to `PROJECT_REFERENCE.md`
(what exists) and `backlog.md` (what's queued) — this file captures *why* and *what's agreed*.

Last updated: 2026-10-13

---

## Deployment

**Backend** — Django on Railway: `https://mixology-app-production.up.railway.app`
- Railway project: `distinguished-courage`
- Postgres attached in the same Railway project; `DATABASE_URL` auto-injected
- Root directory: `backend/`
- Start command: `python manage.py migrate && gunicorn backend.wsgi --workers 3`
- Env vars: `SECRET_KEY`, `ALLOWED_HOSTS=.railway.app`, `DEBUG=False`,
  `CORS_ALLOWED_ORIGINS=https://thebarcart.vercel.app,https://mixology-app-eight.vercel.app`,
  `SECURE_SSL_REDIRECT=True`, `DATABASE_URL` (auto), `YOUTUBE_API_KEY` (YouTube links on the
  import page; without it the page says links aren't set up and offers the paste box). A free
  key from a Google Cloud project with only "YouTube Data API v3" on, restricted to that API:
  10,000 lookups a day
- Static files (the Django admin's CSS/JS) are served by WhiteNoise in finders mode since
  2026-10-13 — no `collectstatic`, so the start command above is unchanged
- `SECRET_KEY` has **no fallback** since 2026-09-21 — the app raises `ImproperlyConfigured`
  at startup if it is missing while `DEBUG=False`, rather than silently using the
  `django-insecure-` literal committed in `ade7f58`. Local dev needs `DEBUG=True` in
  `backend/.env`, both to get a fallback key and to keep the production-only security
  settings off plain-http localhost

**Frontend** — React/Vite on Vercel: `https://thebarcart.vercel.app` (renamed 2026-09-21;
the old `mixology-app-eight.vercel.app` stays as a 307 redirect, which keeps already-printed
QR codes working). Share URLs are built from `window.location.origin`
(`shareUrl` in `menus/planner.ts`), so nothing is hardcoded and new QR codes pick up the new
domain automatically.
- Repo: `walkingtowork/mixology-app`, root directory: `frontend/`
- **Same-origin since 2026-10-13.** `frontend/vercel.json` rewrites `/api`, `/admin` and
  `/static` to Railway, so the browser only talks to `thebarcart.vercel.app` and the session
  cookie is first-party. Django admin is at `https://thebarcart.vercel.app/admin/`.
- **No env vars.** `VITE_API_BASE_URL` was deleted; unset means same-origin. Re-adding it with
  the Railway URL and redeploying is the rollback to direct cross-origin calls.
- **Renaming the Vercel domain now needs a code change:** the origin is a literal in
  `CSRF_TRUSTED_ORIGINS` (`settings.py`), and without it every logged-in write is a 403 while
  reads keep working. `CORS_ALLOWED_ORIGINS` in Railway only matters for direct calls now.
- Vercel agent plugin is installed for Vercel-related tasks

**Data** — there is no fixture in the repo. `backend/data.json` was a one-time export for the
May 2026 Postgres migration and was deleted on 2026-10-13 (decision and reasoning in
`tasks/tasks-multi-user-accounts.md`, "Current state"). **Do not regenerate it from
production:** this repo is public, and a current fixture would commit real guest names and,
once accounts exist, password hashes. To get real data locally, restore a `pg_dump` into a
local Postgres (tasks 7.2/7.3, and the backup commands under Deployment below); the local
SQLite DB is otherwise its own seed.

**Local dev** — still SQLite automatically (`dj_database_url` falls back when `DATABASE_URL`
is unset). Run the backend with:
```bash
cd backend && source venv/bin/activate && python manage.py runserver
```

---

## Menus feature — agreed design decisions

Motivation: plan drink menus, track ingredient stock, and share menus with friends.

- Public shareable route works for **any** menu (not just the active one) — no auth required
- Only **one active menu at a time**; activating a new one deactivates the old one behind a
  confirmation modal
- The buy list is **global**, not per-menu
- "Add new recipe" from menu planning opens a **right-side drawer** to keep context; on save,
  the recipe is auto-added to the current menu
- Drinks can be removed from a menu during planning (typical flow: start with ~10, pare to ~5)
- Drink ordering within a menu: a "Reorder" button enters drag-and-drop mode
- `Ingredient` stock level: enum `0/25/50/75/100`; existing rows default to 75, new rows to 100
- Stock UI: vertical bottle-shaped CSS art, amber fill from the bottom, 5 clickable segments
- `IngredientDetail` page gets a "Used in…" recipes section
- `Menu` model carries a theming placeholder field (`theme_notes`, `TextField`, `blank=True`)
  — superseded by the structured decoration fields below; still unused by any UI
- Menus appear in the main nav (top + bottom) but **not** in the homepage stat cards.
  The home page shows the active menu's drinks above them (2026-12-27), each opening its recipe

---

## Menu decoration system

**Status: shipped** 2026-09-20. In the redesign (step 6b) the picker moved from `MenuForm`,
now gone, to the menu planner's Look tab (`menus/LookPanel.tsx`), and a menu's colours follow
its art. The history below is kept for context.

Decorations were hardcoded in `frontend/src/components/menus/PublicMenu.tsx`
(`UmeDecoration` top-left, `TacoDecoration` bottom-right), with the SVG components in
`frontend/src/components/menus/MenuDecorations.tsx`. The `theme_notes` field on `Menu` is
free text and is *not* used for decoration selection — it remains unused by any UI.

**Why it needs to change:** each menu needs its own theme; the "Umeshu & Tacos"
decorations don't suit future menus.

**Agreed plan:** structured `top_decoration` / `bottom_decoration` `CharField` choices on
the `Menu` model, exposed in the serializer and a thumbnail picker in `MenuForm`, rendered
through a registry in `PublicMenu`. Decided 2026-09-18:

- Both fields **default to `none`** — new menus start undecorated and opt in
- Positioning, corner and opacity move **out of each SVG and into a `DecorationSlot`
  wrapper**, so any decoration can occupy either slot (today each SVG hardcodes its own
  corner at `MenuDecorations.tsx:30` and `:63`)
- Unknown keys must render nothing rather than crash — a key dropped from the registry
  later will still be sitting in the database
- First new set is a fall theme (maple branch + acorn/gourd cluster) for the
  2026-09-20 party

**Blocker this uncovered:** there is no menu edit UI at all. `updateMenu()` exists in
`cocktailsApi.ts` but nothing calls it — you cannot rename a menu or change its theme
after creation. The decoration work therefore includes teaching `MenuForm` to handle
create *and* edit through one route wrapper, matching the `RecipeForm` pattern.

**Deferred:** whether menu theming should use full **background images** rather than
corner SVG art. Worth considering later; see `backlog.md`.

---

## Color system cleanup

**Status: superseded by the redesign** (step 1, PR #45, 2026-12-26). The new palette is a
set of semantic tokens in `frontend/src/styles/theme.css` (leaf green `--primary`, a red
`--danger` for the Orders count, and so on), and the Orders badge no longer matches the
current-page pill. The old `--color-*` names went with step 7b-2, when the last page was
rebuilt. The history below is kept for context.

`--color-primary` and `--color-accent` are both `#B45309` (dark amber) in
`frontend/src/index.css`. The alias is temporary so existing code using `--color-primary`
doesn't break.

**Why:** primary and accent are meant to be distinct, but the palette was never fully
designed — only the amber family was built out.

**How to fix:** define `--color-primary` as a true primary brand color (likely a different
hue), reserve `--color-accent` for the amber highlight, and audit every usage of both
variables to confirm the right semantic token is used.

**A concrete symptom** (found 2026-09-20): the Orders nav badge and the active nav link are
styled identically — `--color-accent` on `--color-accent-light` — so any nav page looks like
it has two items selected. Only the amber family was ever built out, so there was no third
colour to reach for. Fixing the palette properly gives Orders somewhere to go.

---

## Menu order stats

**Status: shipped**, and redrawn in the redesign (step 7b-1): the favorite, then a glass per
drink ordered (bars for all of them once one has more than fit on a line), then guests. Task breakdown in
`tasks/tasks-menu-theming-and-stats.md`.

An admin-only, per-menu page answering "what actually got drunk." Not visible to guests.
Decided 2026-09-18:

- Lives at **`/menus/:id/stats`** — its own page per menu, not a modal and not inline on
  `MenuPlanner` (the planning screen, which should stay free of pre-party zeros). The
  existing `/menus` list is already the "all menus" view, so no new list screen is needed
- Counts are **all-time per menu** — no per-night grouping, no date filter
- Shows the top drink with the totals, every drink ranked with those **nobody ordered** in the
  same list, and a **by-guest** breakdown
- Must be **reachable on mobile** — the host checks it behind the bar during ordering
  lulls. Mirror the Orders badge treatment from `525bf73`
- **No chart library**; a bar is a div with a percentage width

Two things the aggregation has to get right, both easy to miss:

- Zero-order menu items must still appear, so the query starts from `menu.items` and
  left-joins counts — aggregating over `Order` alone can only return drinks somebody ordered
- Orders outlive menu membership: pull a drink off a menu after the party and its orders
  still exist and still point at that menu. Flag those `on_menu: false` or the totals
  won't reconcile

Note `cancelOrder` hard-deletes, so cancelled drinks leave no trace — there is no
"cancelled" figure to report.

---

## Menu sections — brainstorm (2026-10-30)

Agreed with the user the day before the Halloween party. The **notes block** shipped first as
a stand-in: `Menu.notes`, free text below the drinks on the shared menu (`# ` = header,
`- ` = bullet, blank line = new paragraph), edited on the menu's planning screen. Single
column, at the bottom. When real sections arrive, existing notes can be converted into them.

Sections the user wants to consider:
- **Neat pours / spirits**: a small pour of one bottle (whiskey, liqueurs, umeshu…). Possibly
  a header per type, and maybe two columns in a smaller font
- **Non-alcoholic**: a zero-proof list, and/or an icon on main-menu drinks that can be made
  N/A. A **leaf** is the working choice for the icon; the user is open to others, so show options
- **Classics**: drinks that are available but not part of the event menu
- **Notes**: free text, optionally with no header (this is what shipped)

Decisions so far:
- **Pours, classics and notes are not orderable.** They're ask-the-bartender items. A pour is
  an Ingredient, not a Recipe, and `Order` points at a Recipe
- **"Make it N/A" will be an ordering option** on drinks that allow it, carried on the order,
  shown on the Orders screen **and on the stats screen**
- **Sections will probably be reused across menus**, but need an interface for adding and
  removing what's in them (not a fixed list)

Proposed shape (not yet agreed):
- Sections are generic: "Tonight's specials", "Classics" and "Zero-Proof" are all drink
  sections with different titles. A section header can be blank
- Each section picks a display style: **full cards** (today's look), **compact** (name and
  one line, for classics), **two-column list** (small font, for pours), **free text** (notes)
- Pours come from Ingredients, so stock levels already apply: list chosen bottles, or every
  in-stock bottle in chosen categories, and a bottle at 0% drops off on its own. A header
  per category solves the "own header per type" question
- Two recipe flags: "can be made N/A" (icon on the menu, enables the order option) and
  "non-alcoholic" (what a Zero-Proof section lists)
- Reuse: copy sections from another menu, or let a pours section be "everything in stock in
  these categories" so it never needs rebuilding

Other section ideas raised: beer, wine and cans in the fridge; shots; hot drinks (the guest
order limit should be revisited once these exist); food (e.g. Umeshu & Tacos);
"bartender's choice" (guest names a spirit and a flavor); house rules ("2 drinks in the
queue at a time"); "ask about…" for off-menu options.

Before building: render a mockup with options (N/A icons, pours layout) for the user to pick.

## Multi-user accounts — agreed decisions

**Status: in progress** — 1.0–8.0 shipped as of 2026-10-13; order scoping (PR #23) 10.0 (PR #24), 11.0 (PR #25), 9.0 (PR #26) and 12.0 (invites, PR #27) are all live as of 2026-10-14; 13.0 (password reset, PR #29) merged 2026-10-15; 14.0 is next. The login work was moved ahead of 9.0 (frontend tests) on 2026-10-14 so a login screen exists before the 2026-10-31 party. Full task breakdown, and a
"Current state" block that is kept up to date, in `tasks/tasks-multi-user-accounts.md`.

Motivation: the app was built single-user with no authentication at all. Sharing a menu link
lets a guest truncate the URL and reach the full app, and — more seriously — the API has no
`REST_FRAMEWORK` block, so DRF defaults to `AllowAny` and anyone can `curl -X DELETE` any
record without a browser. Decided in conversation on 2026-09-21:

- **Session cookie auth**, not tokens. Django's own session machinery, `HttpOnly`, immune to
  XSS token theft, and it reuses the built-in password-reset crypto.
- **Same-origin via a Vercel proxy**, not a custom domain (yet). `vercel.app` and
  `up.railway.app` are both on the Public Suffix List, so no shared parent cookie is possible
  and a cross-site session cookie would be blocked outright by Safari/iOS — the exact devices
  used behind the bar. An `/api/:path*` rewrite in `frontend/vercel.json` makes the browser
  talk to one origin, so the cookie is first-party, `SameSite=Lax` keeps working, and CORS
  stops being load-bearing. A custom domain is strictly better and remains the upgrade path:
  delete the rewrite, change one env var. Nothing built on the proxy is wasted.
- **`SameSite=Lax`** (Django's default) set *explicitly* in settings, so it reads as a
  decision and won't move under a future Django upgrade. It is defence in depth, not a
  replacement for CSRF tokens — keep `CsrfViewMiddleware` and DRF's CSRF enforcement.
- **Log in with email or username** (revised 2026-10-14; originally "email, not username").
  One "email or username" field plus password. Every account has both: new users choose a
  username and give an email at signup, and can sign in with either. Both are unique
  ignoring case; email is required; usernames are letters and numbers only, so a typed
  value containing `@` is always an email. Django's `USERNAME_FIELD` stays `username`, which keeps
  the admin, `createsuperuser` and the existing account tests as they are — the reason for
  the revision, along with `walkingtowork`/`admin` continuing to work unchanged.
- **Two-week sessions for now** (Django's default); revisiting is in `backlog.md`.
- **10.0 ships as one deploy** (2026-10-14): nobody is using the app in between, and the
  migration is only the email constraint. Precautions: the two production accounts have
  distinct emails (user confirmed), rehearse against a restored production dump, and take a
  fresh dump right before merging.
- **Invite-only signup.** No public registration form to find and farm.
- **New accounts start completely empty.** Every category, ingredient, recipe and menu belongs
  to exactly one user; nothing is shared or seeded. Since 2026-12-28 an account with no recipes is
  offered the starter bar, once: eight drinks and their 15 ingredients, created as that account's own
  rows, and only if they say yes.
- **Django admin is the admin area.** `accounts/admin.py` already registers `User` with list
  display, filters and search; it just needs the domain models to expose and filter by owner.
  No custom React admin — that would be the single largest chunk of work here for the least
  return. Accepted cost: admin is a separate login, so you sign in twice.
- **Password reset is built in full now, but delivered by hand at first.** Django's reset is
  two separable halves — token generation/validation needs nothing external; only *delivery*
  needs email. Build the real flow, point `EMAIL_BACKEND` at the console backend, and add an
  admin action that prints a copyable reset link. Switching to Gmail SMTP later was to be four env
  vars and zero code, but Railway is reported to block outgoing SMTP below its Pro plan (found
  2026-12-30), so it may need an email service's HTTPS API instead. The trap to avoid is not building the flow and retrofitting it.
- **Invites are delivered by hand too** — generate a link in Django admin, text it over,
  or (added 2026-10-14) show a QR code from "Invite someone" in the account menu.
  - **Invites are not tied to an email** (decided 2026-10-14). A QR invite can't know the
    address in advance, and a texted link verifies nothing about the email typed. So
    **signup emails are unverified**. That matters once password reset sends real email,
    and belongs on the public-launch list.
  - **Single-use.** QR invites last 24 hours; admin invites default to 7 days.
  - **Only accounts with "Can add invite"** (a Django permission, granted in admin) can make
    invites from the app, so people who sign up can't invite others.
  - **Public signup was considered and deferred.** It would be a database switch in admin,
    and turning it on is the "going public" step: it waits for rate limiting (15.0) and the
    Django upgrade at least.
  - **Links use `SITE_URL`**, not the request's host, because admin is reached through the
    Vercel proxy.
- **Rate limiting at "Tier 1" only**: DRF throttling plus `django-axes`. No Redis, no Vercel
  shared-secret gate. Note DRF throttling is inaccurate under `gunicorn --workers 3` (each
  worker counts separately), but `django-axes` is DB-backed and therefore accurate across
  workers — and login brute-force is the case that actually matters.
- **CI plus a rehearsed backup**, not a full staging environment. They cover different
  failures: CI catches code regressions (a broken tenant-isolation test is worthless if
  nobody runs it), a backup catches data disasters. Restoring a production dump locally and
  running the migration against it gets most of staging's value for a fraction of the cost.
- **The ownership migration is phased across separate deploys** — add nullable `owner`,
  backfill, then enforce `NOT NULL` and per-owner uniqueness. This matters more than usual
  because Railway runs `migrate` inside its start command: a migration that fails partway
  doesn't warn, it stops gunicorn from booting at all.

- **Vercel preview deployments are turned off** for the duration (decided 2026-09-21). They
  would otherwise proxy `/api` to production Railway, letting an unfinished branch write to
  real data. Proper isolation needs a second Railway environment plus a proxy function, which
  is not worth it for a solo project with no PR-review workflow.
- **A custom domain is deferred until the app goes public.** `thebarcart.vercel.app` is still
  under the `vercel.app` public suffix, so the rename on 2026-09-21 changed nothing about the
  cookie problem. Buying `thebarcart.com` would remove the proxy hop, make the session cookie
  first-party without any rewrite, and is a prerequisite for putting Cloudflare in front of
  the API — revisit it as part of any public-launch conversation, not before.

**Two landmines this uncovered**, both recorded because they are easy to miss:

- `CacheReadsMixin` (`cocktails/views.py:11`) stamps `Cache-Control: public` on every 200 GET
  for `Ingredient`, `Recipe` and `IngredientCategory` — precisely the three viewsets about to
  become per-user — while `PublicMenuView`, the one endpoint that genuinely benefits, has no
  caching at all. Putting a CDN in front of `public` responses is how one user gets served
  another's data. The fix is to invert it: drop caching from the owner-scoped viewsets and
  move it to the public menu (short max-age, so a late typo fix still propagates fast). This
  must land *with or before* the proxy. **Fixed 2026-10-13 (PR #18):** now `PublicCacheMixin`
  on `PublicMenuView` only, `max-age=30`, pinned by `CacheHeaderTests`.
- `backend/.env.example` documents `DJANGO_SECRET_KEY` while `settings.py:36` reads
  `SECRET_KEY`, falling back to the committed `django-insecure-…` placeholder from commit
  `ade7f58`. Following the repo's own example file lands you silently on a public key, at
  which point session cookies are forgeable. No real `.env` was ever committed and
  `.gitignore` has always covered it, so git history does *not* need rewriting — rotating the
  Railway value makes the old one worthless.

**Posture since task 6.0 (2026-10-13):** the API is `IsAuthenticated` by default. Anonymous
callers can do exactly two things, both keyed by a menu's share token — read the menu, and
place, list or cancel their own orders on it (`/api/public/menu/<token>/orders/`, since order
scoping, 2026-10-13) — so the `curl -X DELETE` exposure (closed 2026-10-12, task 2.5), the
"truncate the share URL and browse the whole bar" exposure and the open `/api/orders/` are
all gone. `/api/orders/` is now the owner's, so the Orders page needs a session like every
other page. Only the active menu accepts orders. Since 11.0 (live 2026-10-14) the app has
its own login page: signed out, every route but `/share/…` redirects to `/login`, and the API
answers 401 (not 403) when nobody is signed in so the frontend can tell that apart from a
refusal. Before 11.0 the only way in was `https://thebarcart.vercel.app/admin/`. Note production had **no user accounts at all**
until a superuser was created on 2026-10-12: `data.json` (since deleted) seeded only
cocktails data.

**Ownership, phase one (task 7.0, 2026-10-13):** `IngredientCategory`, `Ingredient`, `Recipe`,
`Menu` and `BuyListItem` each have a nullable `owner`, `on_delete=PROTECT` — deleting a user
who still owns anything is refused (the user's choice, "fine for now"). Every production row
belongs to the non-admin `walkingtowork` account; the superuser `admin` owns nothing by
design. `walkingtowork` was made staff so it can get a session through `/admin/` until the
login screen exists. Nothing reads `owner` yet. `MenuItem` and `Order` have no owner column;
they belong to whoever owns their menu.

**Ownership, phase two (task 8.0, 2026-10-13):** `owner` is `NOT NULL`, every viewset is
scoped to the signed-in user, and ids in request bodies must name the requester's own rows —
another user's row is a 404, never a 403. Category and ingredient names are unique per owner,
not globally. It shipped as one deploy rather than two at the user's call, since they would
not be writing to production during it. Day-to-day use is as `walkingtowork`; `admin` sees an
empty app by design. `/api/orders/` was the one endpoint left open; it was scoped next (see
"Posture" above).

**Deferred security work** is listed in `backlog.md` under "Security — deferred from
multi-user planning". It is safe for a handful of invited friends and explicitly *not* safe
for a public launch; raise it before any such conversation.

---

## Next features to build

**The multi-user overhaul above is now the active project** and supersedes the ordering below
until it ships.

1. **Menu theming via decoration selector** (in progress — deadline 2026-09-20)
   - See "Menu decoration system" above

2. **Menu order stats** (planned, no deadline)
   - See "Menu order stats" above. Orders accumulate in the DB regardless, so this is
     just as useful built after a party against real data

3. **Last call / ordering cutoff** for the public menu
   - The one piece of the original ordering plan that was never built
   - No design decisions yet

4. **Non-alcoholic / N/A menu options** (revisit once Menus is stable)
   - Options considered: a separate N/A menu type, or tagging recipes as N/A
   - No decision made yet

5. **Buy list has no view.** You can add ingredients to it from `IngredientDetail`, and the
   API is complete, but there is no route or page that shows the list. Easy win.

Bring these up proactively when working on menus, recipe features, or the public menu page.

**Shipped since this file was last updated** (was listed here as "to build"):
guest drink ordering + the bartender Orders view (`82483ae`), and the first pass of public
menu visual polish — SVG decorations, QR code modal, drag-and-drop menu planning.

---

## Working notes

- The `gh` CLI is not installed locally, so PRs have to be created via a URL. Suggest
  `brew install gh` followed by `gh auth login` next time a PR comes up.
- **CI exists** as of 2026-09-21: `.github/workflows/ci.yml`, running on every pull request
  and on `main` after merge. Two parallel jobs — backend (`manage.py test`,
  `makemigrations --check --dry-run`, `check --deploy --fail-level WARNING`) and frontend
  (`npm run build`, which is `tsc -b` plus the bundle, and the lint baseline gate). It still
  does not gate deploys: Railway and Vercel auto-deploy on push to `main` independently of
  the workflow result, so a red build on `main` means something already shipped.
- **CI's `SECRET_KEY` is a visible literal in the workflow, not a GitHub secret.** CI has no
  real users, sessions or data, so the key protects nothing; storing the real one there would
  add exposure for no benefit. It is also deliberately not prefixed `django-insecure-`, which
  would trip `security.W009` and make `check --deploy` noisy.
- **`security.W021` is silenced in `settings.py`**, which is what lets `check --deploy` run at
  `--fail-level WARNING`. Silencing the single warning we consciously accepted turns that step
  from a log line into a real gate on any *new* deployment warning.
- **Lint baseline is 0** (since 2026-12-17) — the standing `no-explicit-any`,
  `set-state-in-effect` and `exhaustive-deps` problems are all fixed. Enforced by
  `frontend/scripts/check-lint-baseline.mjs`, which fails the build when the count goes above
  `BASELINE`. Fix new problems rather than raising it.
- **Backups are entirely manual — this Railway plan has no automatic backups** (confirmed
  2026-10-12). Nothing is backing up production unless you run it yourself.
  **A Django fixture is NOT a backup**: the old `backend/data.json` (deleted 2026-10-13) was
  last touched 2026-05-06, held one menu and *zero* orders, and predated ordering, decorations
  and stock levels. Restoring anything like it would silently destroy months of data.
  Production Postgres is **18.6**, and local `libpq` is 18.6, so `pg_dump` matches the server
  exactly — no version-skew risk. Take a dump **periodically, and always immediately before
  any schema or data migration**:
  ```bash
  pg_dump "<DATABASE_PUBLIC_URL>" -Fc -f ~/backups/mixology/mixology-$(date +%F).dump
  pg_restore -l ~/backups/mixology/mixology-<date>.dump | grep -c "TABLE DATA"   # expect 23, one per table (more after a migration adds one)
  ```
  `DATABASE_PUBLIC_URL` is in the Postgres service's Variables tab — the `*.proxy.rlwy.net`
  host, not `postgres.railway.internal`, which does not resolve off-platform. Use
  `manage.py dumpdata` for seeding a dev database, never as a rollback: a fixture is
  schema-coupled and cannot be loaded back across a migration that changes the schema.
- **Confirming a deploy landed:** for the frontend, read the bundle name from the root HTML,
  then download it to a *file* and grep the file — capturing a ~370KB bundle into a shell
  variable produced a truncated, confidently wrong "not deployed" reading once. Vercel's
  bundle hash differs from a local build's, so hashes aren't comparable.
- **`origin/01-23-demo_89bc1ee1_add_activity_feed_api` is deliberately kept.** It holds one
  unmerged commit from 2026-01-23 adding `graphite-demo/server.js`, a file that exists
  nowhere else in the repo. It survived the 2026-09-20 branch cleanup on purpose.
- Preference is to plan before building — open a design discussion before implementing
  larger features.
