# Pocket Town

[Open Pocket Town](https://mb4828.github.io/pocket-town/)

Choose a storefront to start playing. Use the town icon to return to town. Each location saves its own progress on this device and shares the sound setting.

- **Pocket Mart** — Tap or drag groceries and coupons onto the scanner. Take cards at the reader or count out exact change in US dollars.
- **Pocket Eats** — Start with rice or lettuce, then layer the requested meat and toppings over the base. Tap or drag meat to one of four grills, flip it once, then tap or drag the cooked portion to the bowl. Cook ahead for later customers in the same shift. Tap or drag other ingredients to the bowl. Use Reset to start the bowl over without disturbing the grills. Each bowl earns 100 points minus 20 per incorrect serve, with a minimum of 20. Orders grow from three to six ingredients over successive shifts.
- **Pocket Plex** — Take tickets and serve requested popcorn from the machine. Each batch makes four portions. Tap a full theater to start its 12-second movie, then tap Clean to reopen it after three seconds. Each ticket earns 10 points, each bag of popcorn earns 5 and each cleanup earns 25.

Open the site online once and let it finish loading to play all three games offline. Use your browser’s install or Add to Home Screen option for a standalone app.

## Development

Use Node.js 22.12+ and npm. Run `npm ci` and `npm run dev`. Run `npm test` with Google Chrome installed to check shifts, touch input, progress and offline navigation. Run `npm run build` to produce a root-hosted static site in `dist/`.

The town starts in `index.html` and `town/`. Each location in `games/` owns its HTML, styles, game logic and save key. Import `shared/app.js` for fonts, sound, storage and service worker registration. Customer sprites live in `public/art/residents/`.

To add a location, link its directory from town, add its HTML entry to `vite.config.js` and add a Playwright spec under `tests/`. The service worker precaches the entire build.

## GitHub Pages

Pushes to `main` deploy one site through GitHub Actions. The Pages build uses the GitHub repository name for its base path. Locally, `npm run build:pages` defaults to `/pocket-town/`. Preview it with `npx vite preview --mode pages`.
