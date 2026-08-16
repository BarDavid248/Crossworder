import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'

// API_PORT rather than PORT: some dev harnesses set PORT for the frontend, and the two
// servers must not fight over the same port. PORT is the fallback because hosts like
// Railway inject it and expect the single production process to bind it.
const PORT = Number(process.env.API_PORT ?? process.env.PORT ?? 3001)
const MAX_PUZZLES = 200
const MAX_IMAGE_BYTES = 20 * 1024 * 1024

const here = path.dirname(fileURLToPath(import.meta.url))
const distDir = path.join(here, '..', 'dist')

/**
 * The whole database: id -> puzzle. In memory on purpose — everything is lost when the
 * process restarts. When it grows past MAX_PUZZLES the least recently touched one is dropped.
 */
const puzzles = new Map()

function touch(puzzle) {
  puzzle.updatedAt = Date.now()
  // Re-inserting moves the key to the end, so the first key is always the stalest.
  puzzles.delete(puzzle.id)
  puzzles.set(puzzle.id, puzzle)
  while (puzzles.size > MAX_PUZZLES) {
    puzzles.delete(puzzles.keys().next().value)
  }
}

function newId() {
  return crypto.randomBytes(8).toString('base64url')
}

const app = express()

app.post(
  '/api/puzzles',
  express.raw({ type: 'image/*', limit: MAX_IMAGE_BYTES }),
  (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Expected an image body' })
    }
    const puzzle = {
      id: newId(),
      image: req.body,
      mime: req.get('content-type') ?? 'application/octet-stream',
      thumb: null,
      thumbMime: null,
      grid: null,
      letters: {},
      rtl: false,
      finished: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    touch(puzzle)
    res.status(201).json({ id: puzzle.id })
  },
)

/** Summaries for the "continue solving" list, newest first. Deliberately does not touch(). */
app.get('/api/puzzles', (_req, res) => {
  const list = [...puzzles.values()]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((p) => ({
      id: p.id,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      rows: p.grid?.rows ?? null,
      cols: p.grid?.cols ?? null,
      filled: Object.keys(p.letters ?? {}).length,
      calibrated: Boolean(p.grid),
      finished: Boolean(p.finished),
    }))
  res.json(list)
})

app.get('/api/puzzles/:id', (req, res) => {
  const puzzle = puzzles.get(req.params.id)
  if (!puzzle) return res.status(404).json({ error: 'No such puzzle' })
  touch(puzzle)
  res.json({
    id: puzzle.id,
    grid: puzzle.grid,
    letters: puzzle.letters,
    rtl: puzzle.rtl,
    finished: Boolean(puzzle.finished),
    updatedAt: puzzle.updatedAt,
  })
})

app.get('/api/puzzles/:id/image', (req, res) => {
  const puzzle = puzzles.get(req.params.id)
  if (!puzzle) return res.status(404).end()
  touch(puzzle)
  // ?thumb=1 serves the small preview the client made at upload time, so a list of
  // puzzles doesn't pull down several megabytes of phone photos.
  const wantsThumb = req.query.thumb !== undefined
  const useThumb = wantsThumb && puzzle.thumb
  const body = useThumb ? puzzle.thumb : puzzle.image
  const mime = useThumb ? puzzle.thumbMime : puzzle.mime
  // Falling back to the full image is temporary — the thumbnail is uploaded moments after
  // the puzzle itself — so that response must not be cached as if it were the thumbnail.
  const cache = wantsThumb && !puzzle.thumb ? 'no-store' : 'private, max-age=3600'
  res.type(mime).set('Cache-Control', cache).send(body)
})

app.put(
  '/api/puzzles/:id/thumb',
  express.raw({ type: 'image/*', limit: '2mb' }),
  (req, res) => {
    const puzzle = puzzles.get(req.params.id)
    if (!puzzle) return res.status(404).json({ error: 'No such puzzle' })
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Expected an image body' })
    }
    puzzle.thumb = req.body
    puzzle.thumbMime = req.get('content-type') ?? 'image/jpeg'
    res.status(204).end()
  },
)

app.put('/api/puzzles/:id/state', express.json({ limit: '1mb' }), (req, res) => {
  const puzzle = puzzles.get(req.params.id)
  if (!puzzle) return res.status(404).json({ error: 'No such puzzle' })
  const { grid, letters, rtl, finished } = req.body ?? {}
  if (grid !== undefined) puzzle.grid = grid
  if (letters !== undefined) puzzle.letters = letters
  if (rtl !== undefined) puzzle.rtl = Boolean(rtl)
  if (finished !== undefined) puzzle.finished = Boolean(finished)
  touch(puzzle)
  res.status(204).end()
})

// Unknown API routes must not fall through to the SPA fallback below and answer with HTML.
app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown endpoint' }))

// In production the same process serves the built frontend; in dev Vite proxies /api here.
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir))
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')))
}

app.listen(PORT, () => {
  console.log(`Crossworder API listening on http://localhost:${PORT}`)
})
