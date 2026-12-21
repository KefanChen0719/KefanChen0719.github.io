# Michelin page source

The page at `/michelin/` is one self-contained HTML file, generated from the files in this folder.
This folder starts with an underscore, so GitHub Pages does not publish it.

| File | What it is |
|---|---|
| `data.json` | The restaurants: name, stars, city, country, year, map position, notes |
| `template.html` | The page itself (markup, styles and script) with a `__SEED__` placeholder for the data |
| `build.mjs` | Puts the data into the template |
| `michelin.html` | Generated. An editable copy to open locally |

## Updating the site

1. Edit `data.json` (add a line, or change one).
2. Run `node _src/michelin/build.mjs` from the repository root. It needs Node 18 or later and no packages.
3. Commit and push. GitHub Pages republishes within a minute or two.

## Editing in the browser instead

Open `michelin.html` locally. It has Add, Edit and Delete, and saves changes in that browser only.
When done, choose Data, then Export backup, and replace `data.json` with the downloaded file. Then build and push as above.

## Progress section

`data.json` also holds what the Progress section shows:

- `goals`: a target for one of three counts from your own records. `metric` is `stars`, `threeStar` or `countries`.
- `collections`: a titled list of restaurant names taken from the guide. `asOf` records when the list was taken; it is not shown on the page.
  A name counts as visited when it matches the name of one of your restaurants (case, accents and punctuation are ignored).
  These lists go out of date when a new guide comes out; replace `members` and `asOf` then.

## Tests

`test/run.mjs` opens the built files in a headless browser and checks about a hundred things: the totals,
filters, search, favorites, Progress, add/edit/delete, import/export, the published copy, and the small-screen layout.
It does not need the network; map calls go to a stand-in for Leaflet, so it checks the map logic but not how the real map looks.

    node _src/michelin/build.mjs && node _src/michelin/test/run.mjs

It needs Playwright (`npm i playwright`). Run it after changing `template.html`.
Most checks use `test/fixture.json`, a frozen copy of the data, so adding restaurants to `data.json` does not break them.

## Icons and share preview

`assets.py` regenerates the favicon files at the site root and `michelin/og.png`, the picture shown when the link is shared.
The page's address is written into `template.html` (`og:url`, `og:image`); change it there if the site moves to its own domain.

## Notes

- `stars` is 1, 2 or 3. `lat` and `lng` can be `null` if the place should not appear on the map.
- Ids only need to be unique.
- The map uses Leaflet from jsDelivr and Esri basemap tiles; neither needs an API key.
