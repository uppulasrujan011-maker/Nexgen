# Nexgen Original Logo Placement

Place the official **Nexgen Box Cricket & Cafe** logo files in this directory:

- `nexgen-logo-dark.png` (or `.svg`) — used on dark sports surfaces (`#080808` / `#111111`)
- `nexgen-logo-light.png` (or `.svg`) — used on warm cream / light booking surfaces (`#F5F3ED` / `#FFFFFF`)

Update `logoLightPath` / `logoDarkPath` in `src/lib/config/site-data.ts` (or via `/admin` once connected to the database) so the `NexgenLogo` component renders the exact original artwork without distortion or color alteration.
