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
| Preset colors | `src/theme/presets.css` |
| Edges, shine, shadow, tint, muted text | `src/theme/depth.css` |
| Sizes, spacing, fonts, rounding | `src/theme/tokens.css` |
| Placement | `src/layout/` |
| Icons | `src/icons.js` |
| Top bar keys | `src/components/key.css` |
| Name plate drawing | `src/components/nameplate.js`, colors in `src/theme/depth.css` |
| Error and drive messages | `src/messages.js` |

The six main colors and the fonts can also be changed on each device, in Settings. They are saved on the device only. No font file is bundled.

A new preset is one block in `presets.css` and one line, with its group and light or dark, in `presets` in `src/state/theme.js`.

## Album covers

Open an album and tap Edit. Every user can add a cover and pick which one their own device shows. The deck screen shows `cover.jpg`, only an admin changes it, and the old one is kept. An added picture is saved as a JPEG of at most 1200 pixels.

## Your own fonts

Settings, Fonts takes woff2, woff, ttf and otf files up to 20 MB. Headings and text can use different fonts, each with its own size, weight and italic.

The limit is a choice of this app, not a standard. It is this high so that large fonts fit too:

| Font | Usual size |
|---|---|
| Latin, woff2 | 20 to 100 KB |
| Latin, ttf or otf | 100 KB to 1 MB |
| Chinese, Japanese or Korean | 5 to 20 MB |

A font stays in the browser of the device. It is never sent to the deck, so a large one costs no Wi-Fi, only space on the device and a slower first load. A woff2 file is the smallest.

A font file with one weight gets its bold from the browser, and Light looks the same as Normal.

## Tests

    node --test tests/*.test.js
