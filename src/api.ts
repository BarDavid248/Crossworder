import type { Grid, Letters } from './types'

export type PuzzleState = {
  id: string
  grid: Grid | null
  letters: Letters
  rtl: boolean
  finished: boolean
  updatedAt: number
}

export type SolveState = { grid: Grid; letters: Letters; rtl: boolean; finished: boolean }

export type PuzzleSummary = {
  id: string
  createdAt: number
  updatedAt: number
  rows: number | null
  cols: number | null
  filled: number
  calibrated: boolean
  finished: boolean
}

export const imageUrlFor = (id: string) => `/api/puzzles/${id}/image`
export const thumbUrlFor = (id: string) => `/api/puzzles/${id}/image?thumb=1`

const THUMB_MAX = 240

/** Downscales the picked image in the browser; the server stores whatever we send. */
async function makeThumbnail(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, THUMB_MAX / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.7))
  } catch {
    return null
  }
}

/** Best-effort: a missing thumbnail just means the list falls back to the full image. */
export async function uploadThumbnail(id: string, file: File): Promise<void> {
  const thumb = await makeThumbnail(file)
  if (!thumb) return
  await fetch(`/api/puzzles/${id}/thumb`, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/jpeg' },
    body: thumb,
  }).catch(() => {})
}

export async function listPuzzles(): Promise<PuzzleSummary[]> {
  const res = await fetch('/api/puzzles')
  if (!res.ok) throw new Error(`List failed (${res.status})`)
  return (await res.json()) as PuzzleSummary[]
}

export async function createPuzzle(file: File): Promise<string> {
  const res = await fetch('/api/puzzles', {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  })
  if (!res.ok) throw new Error(`Upload failed (${res.status})`)
  const { id } = (await res.json()) as { id: string }
  return id
}

export async function loadPuzzle(id: string): Promise<PuzzleState | null> {
  const res = await fetch(`/api/puzzles/${id}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Load failed (${res.status})`)
  return (await res.json()) as PuzzleState
}

export async function savePuzzleState(id: string, state: SolveState): Promise<void> {
  const res = await fetch(`/api/puzzles/${id}/state`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(state),
  })
  if (!res.ok) throw new Error(`Save failed (${res.status})`)
}
