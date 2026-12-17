# Pirate Games

A static game catalogue for [pirategames.org](https://pirategames.org) — built for GitHub
Pages, no server and no build step. A tea-stained, paper-textured page of raised cards, one
per game, using the Chi-Rho pirate mark as its logo and favicon.

## Structure

```
.
├── index.html         # The site — tea-stained catalogue of game cards
├── data/games.js      # Single source of truth for the game list (window.GAMES)
├── scripts/           # CI helper for pull request screenshots (not part of the site)
├── images/
│   ├── pirate-logo.svg # Chi-Rho "P + crossbones" mark (favicon + logo)
│   ├── favicon.*       # Raster favicon fallbacks
│   └── games/          # Per-game cover thumbnails
└── logos/index.html   # Logo lab — mockups of the mark for picking a direction
```

The page reads the shared `data/games.js` and renders a card per game: a cover thumbnail
(or an emoji stand-in), the title, a one-line blurb, and a Play / Coming-soon label. No
search, no tags, no filters — just the games.

## Editing the catalogue

Open `data/games.js` and edit the `window.GAMES` array. Each entry:

| field      | what it is                                            |
|------------|-------------------------------------------------------|
| `id`       | unique slug                                           |
| `title`    | display name                                          |
| `blurb`    | one-line description                                  |
| `accent`   | hex color for the emoji thumbnail tint                |
| `glyph`    | emoji shown when there's no `thumb` (cover stand-in)  |
| `thumb`    | optional — path to a cover image (e.g. `images/games/foo.png`) |
| `url`      | where the game lives (`#` until wired up)             |
| `soon`     | optional — `true` shows "Coming soon" and disables the link |
| `requestAccess` | optional — `true` shows "Request Access" and disables the link; visitors must ask the owner directly |

`category`, `tags`, `year`, and `plays` may still be present on entries but are not shown
by the current design. Live games open in a new tab.

## Local preview

Plain static files, so any static server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Use the server rather than opening via `file://` so the `data/games.js` load path resolves.

## Deploy to GitHub Pages

Push to the repo; Pages serves from the `/ (root)` folder of the branch. The custom domain
is set via `CNAME` (`pirategames.org`).

## Before and after screenshots for pull requests

The Page screenshots workflow runs on pull requests that change `index.html`, `data/` or
`images/`. It renders the page at the base and head revisions and saves:

- `page.png`: the full page at 1280 px width.
- `card-ID.png`: one image for each card whose `data/games.js` entry or thumbnail file changed.

Open the workflow run summary to download the ZIP. The `before` and `after` folders use
matching filenames. Added and removed games appear on one side only.

To request screenshots for an existing PR, push a trusted revision containing the workflow to
a branch named `screenshots/pr-NUMBER`. For example, run
`git push origin HEAD:refs/heads/screenshots/pr-3` for PR #3. The workflow reads the PR's
current revisions. The workflow needs no App key and has read-only repository access.

Signed-in users with repository read access can download the artifact for 14 days. To share it
in a PR, copy the download link from the run summary into the PR description. GitHub App
installation tokens cannot upload native PR attachments.

To run the comparison locally, check out the two revisions into folders, then run:

```bash
npm install --no-save --no-package-lock playwright@1.65.2
node scripts/page-screenshots.mjs BEFORE_DIR AFTER_DIR OUTPUT_DIR
```
