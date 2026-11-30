# Memegrid

A minimal, distraction-free meme soundboard for use while gaming. Tap a tile, hear the sound. Built with Next.js, TypeScript and React, with [coss ui](https://coss.com/ui) components and [Tabler](https://tabler.io/icons) icons.

## Features

- Tile grid with one-tap playback; sounds can overlap, and playing tiles glow.
- Tabs: All, Popular, Trending, Recent, Favorites. Category chips (memes, games, reactions, ...) filter the grid.
- Forgiving search: ignores case, accents and punctuation, matches word by word, tolerates small typos, and ranks title matches first.
- "Search the web" fallback: finds sounds that are not in your library and lets you play them or save them locally.
- Favorites, saved in the browser.
- Floating stop button (bottom right).

### Shortcuts

| Key | Action |
| --- | --- |
| `/` | Focus search |
| `Space` | Stop all sounds |
| `Esc` | Stop all sounds and leave search |

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000.

To open it from a phone on the same Wi-Fi, use your computer's LAN address (for example `http://192.168.0.102:3000`). On macOS the firewall must allow incoming connections for `node`. `allowedDevOrigins` in `next.config.ts` already permits `192.168.*.*` and `10.*.*.*`.

## Sounds

Audio lives in `public/sounds/` and is git-ignored because of its size. Any `.mp3`, `.wav`, `.ogg` or `.m4a` file in that folder is picked up on the next page load. Titles come from `data/titles.json`, falling back to a cleaned-up filename.

Ways to fill the library:

- Drop files into `public/sounds/` yourself.
- Use "Search the web" in the app and save sounds one at a time. New titles are stored in `data/extra-titles.json`.
- Bulk crawl with the scripts in `scripts/`:
  1. `python3 scripts/crawl.py urls.txt` fetches listing/search pages from myinstants.com (one URL per line) and writes titles and page contents to `/tmp/mi`.
  2. Download the audio files you want into `public/sounds/` (for example with `curl` and `xargs -P`).
  3. `python3 scripts/build-catalog.py` regenerates `data/titles.json` and `data/catalog.json` (categories and the Popular/Trending/Recent lists).

Be gentle when crawling (limited parallelism), and note that these clips come from third parties and may be copyrighted; keep them for personal use.

## Usage tracking and auto-cleanup

Every play is recorded in `data/usage.json`. Once a sound has been in the library for 30 days of tracking, it is deleted automatically if it was played fewer than 3 times in the last 30 days. Favorites are never deleted. The check runs at most once a day, and deleted names are logged in `data/pruned.json`; they can be brought back with "Search the web".

- Preview: `curl http://localhost:3000/api/prune` (dry run, shows `wouldRemove` and the first date anything can be removed).
- Run now: `curl -X POST http://localhost:3000/api/prune`.
- The rule constants (`WINDOW_DAYS`, `MIN_USES`) live in `src/lib/usage.ts`.

## Project layout

```
src/app/page.tsx               page; reads the sound index on the server
src/app/api/sounds/            list + search (paged)
src/app/api/online/            search myinstants.com
src/app/api/save/              download a sound into public/sounds
src/components/soundboard.tsx  the UI
src/components/ui/             coss ui components
src/lib/catalog.ts             builds the in-memory index
src/lib/search.ts              ranking and fuzzy matching
data/                          titles, categories and lists
scripts/                       crawl and catalog tooling
```

## Git LFS

Audio files (`*.mp3`, `*.wav`, `*.ogg`, `*.m4a`) and the images in `public/assets/` are tracked with Git LFS (see `.gitattributes`). Install it once with `git lfs install`.
