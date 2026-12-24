# PIR Sandwich Panel Calculator

A browser calculator for a PIR (polyisocyanurate) sandwich panel line. It answers the
questions that come up between the order and the shift: how much chemical a run takes,
which stock to cut, how much steel the skins need, how much coil is left on the decoiler,
and which double-belt settings that panel ran at last time.

It is a single-page React app. No backend, no account, no analytics: everything runs in
the browser and saved recipes stay in that browser's local storage.

<img src="docs/screenshot-calculator.png" width="300" alt="Calculator: foam consumption for an order">
<img src="docs/screenshot-cutting.png" width="300" alt="Cutting: stock lengths, scrap percentage and cut order">
<img src="docs/screenshot-metal.png" width="300" alt="Metal: thickness tolerance and coil remaining length">

## What it calculates

**Foam (Calculator)** — enter the panel (width, thickness, pieces) and the recipe in parts
per hundred polyol. It returns kg per metre and for the whole order for each component
(ISO, polyol, additives, catalyst, pentane), plus the pump flows for the line speed, and a
breakdown chart. A recipe can be saved with its gel time and contact time and reloaded later.

**Reverse** — the other direction: given how much of one component is left in the drum, how
many metres of panel it makes before the line stops.

**Cutting** — cut optimisation for the panel lengths. Enter the required sizes with their
piece counts and the stock lengths on hand; it returns which stock to cut, the waste, and
the cut order, with the scrap percentage per plan. A printed cut report can be imported
from Excel/CSV.

**Metal** — steel thickness tolerance for the ordered coil (EN 10346 / EN 10143, DX51D and
the usual zinc weights), the coil remaining length from the radial wall or the outside
diameter, and the skin weight per order so the coil can be checked before it is loaded.

**Double Belt** — records the settings a panel type actually ran at: top and bottom zone
temperatures, left and right side-block height, for a given panel type, thickness and width.
It records settings; it does not control the machine.

**Primer, Rockwool, Charts** — primer consumption by coverage, rock wool core and adhesive
weights, and the result breakdown as charts.

The interface is English and Arabic, switchable, and features can be hidden from Settings.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static build in dist/
npm test         # unit tests for the cut optimiser and number input
```

Node 20 or newer. The page pulls Tailwind and the Inter font from their CDNs, so the first
load needs a connection.

To build the Android app, add Capacitor and the Android platform
(`npx cap add android`) and point it at `dist/`.

## Notes

- The two recipes that ship with the app are **examples with round numbers**, not
  production formulations. A real recipe is entered by whoever owns the line.
- Saved recipes are per browser. Clearing site data clears them.
- The thickness tolerance card is a table lookup from the standards named on it; it is a
  reference, not a substitute for the coil certificate.

## Licence

MIT — see [LICENSE](LICENSE).
