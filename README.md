# Crossworder

Solve a scanned or photographed crossword by typing letters on top of the image. The image is
never modified — the letters live in an overlay above it.

```bash
npm install && npm run dev
```

That starts two processes: the API on port 3001 and Vite on 5173, which proxies `/api` to it.
Open http://localhost:5173.

## Using it

1. Drop a photo or scan of a crossword onto the page (or click to pick a file). The image is
   uploaded and the URL becomes `/p/<id>` — that link is the puzzle. Open it again (or on
   another device on the same network) to carry on.

   The start screen also lists everything the server is holding under **Continue solving**,
   newest first, with a thumbnail and how far along it is — so you don't need the link.
2. Drag the four handles onto the outer corners of the puzzle and set the number of rows and
   columns until the blue lines sit on the printed squares. Mild skew from a hand-held photo is
   fine — the grid is interpolated between the four corners, so it follows the tilt.
3. Press **סיום — התחלת פתירה** and type.

| Key | Action |
| --- | --- |
| any letter | write it in the current square and move on |
| Tab / Space / Enter | switch between across and down |
| arrows | move without typing |
| Backspace | clear the current square, or step back and clear |
| click a square | select it; click it again to flip direction |

"Across" follows the script you type: a Hebrew letter advances leftwards, a Latin letter
rightwards, and the direction switches as soon as you type in the other script. It is stored per
puzzle, so reopening one keeps whichever direction it was last used with. Arrow keys stay
physical — `ArrowLeft` always moves left.

The interface is Hebrew and the page is `dir="rtl"`; the puzzle overlay is positioned in
physical coordinates, so the grid does not flip with the layout.

There are no clues, no answer checking, and no blocked-square detection — the black squares are
in the scan already.

## Saving

Changes are pushed to the server ~half a second after you stop typing; the toolbar shows
`Saving…` / `Saved`, or a red warning if the server can't be reached.

**The database is a `Map` in the server process.** Everything — images included — is lost when
the server restarts, and only the 200 most recently touched puzzles are kept. There is no
authentication: anyone with the id can read and change the puzzle.

## API

| Route | Purpose |
| --- | --- |
| `POST /api/puzzles` | raw image body (`Content-Type: image/*`, ≤20 MB) → `{ id }` |
| `GET /api/puzzles` | summaries for the start screen, newest first |
| `GET /api/puzzles/:id` | `{ id, grid, letters, rtl, updatedAt }` |
| `GET /api/puzzles/:id/image` | the stored image bytes; `?thumb=1` for the small preview |
| `PUT /api/puzzles/:id/state` | `{ grid?, letters?, rtl? }` → 204 |
| `PUT /api/puzzles/:id/thumb` | preview image, generated in the browser at upload time |

## Production

```bash
npm run build && npm start
```

`npm start` serves the built frontend and the API from one process on port 3001 (override with
`API_PORT`). It deliberately does not read `PORT`, so a dev harness that sets `PORT` for the
frontend can't make the two servers collide.
