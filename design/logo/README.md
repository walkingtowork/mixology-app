# Logo options

Drawn 2026-12-28 to replace `old-logo.svg`, which looked like a robot's head. **A, the two-shelf trolley, is in use**,
to try for a while: the user owns a cart like it, though its tab icon looks a bit like a shopping cart.

Each option has a full drawing and a simpler `-tab` one, because the full one blurs at 16px. The shaker is all
silver here, as the user asked; the coupe is the option as drawn, with a red drink (the app's coupe took only its cherry).

To switch to another:

1. `frontend/src/components/layout/BrandMark.tsx`: change `picture` (`cart_trolley`, `cart_round`, `cart_push`,
   `shaker` or `coupe`; drawn in `ui/PictureIcon.tsx`)
2. Copy the matching `-tab.svg` over `frontend/public/favicon.svg`
3. Redraw `favicon-32.png` (the tab icon at 32px) and `apple-touch-icon.png` (the full drawing on a square,
   180px, no rounded corners: iOS rounds them) in `frontend/public/`
