# lumadeck-app

The web app of lumadeck, a CD player on a Raspberry Pi Zero. One installable page (PWA) for desktop, Android and iPad. It is served by [lumadeck-gateway](https://github.com/atamanahmet/lumadeck-gateway).

## Status

In progress. All views are built, not tried with the gateway or on a device. The source is in `src/`.

## Put it in the gateway

With `lumadeck-gateway` next to this repo:

    powershell -ExecutionPolicy Bypass -File scripts\copy.ps1

Then build the gateway as its README says. The gateway must first embed the `page` folder.

## Change the look

| What | Where |
|---|---|
| Colors, fonts, rounding, borders | `src/theme/booklet.css` |
| Sizes, spacing, per component settings | `src/theme/tokens.css` |
| Placement | `src/layout/` |
| Icons | `src/icons.js` |
| Error and drive messages | `src/messages.js` |

The accent color follows the cover art. For a fixed color set `--color-accent: var(--palette-blue)` in the theme.

A new theme is a copy of `booklet.css`, linked in `src/index.html` instead. The paper color is also in `src/index.html` (`theme-color`) and `src/manifest.json`.

## Tests

    node --test tests/*.test.js
