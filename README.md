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
| Preset colors (Cream, White, Dark) | `src/theme/presets.css` |
| Edges, shine, shadow, tint, muted text | `src/theme/depth.css` |
| Sizes, spacing, fonts, rounding | `src/theme/tokens.css` |
| Placement | `src/layout/` |
| Icons | `src/icons.js` |
| Error and drive messages | `src/messages.js` |

The six main colors and the fonts can also be changed on each device, in Settings. They are saved on the device only. No font file is bundled.

A new preset is one block in `presets.css` and one line in `presets` in `src/state/theme.js`.

## Tests

    node --test tests/*.test.js
