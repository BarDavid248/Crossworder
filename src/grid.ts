import type { Grid, Point } from './types'

/**
 * Bilinear interpolation between the four calibrated corners.
 * u runs left->right (0..1), v runs top->bottom (0..1).
 * This absorbs the mild skew of a hand-held photo without any image processing.
 */
export function lerpQuad(grid: Grid, u: number, v: number): Point {
  const { tl, tr, bl, br } = grid
  return {
    x:
      (1 - u) * (1 - v) * tl.x +
      u * (1 - v) * tr.x +
      (1 - u) * v * bl.x +
      u * v * br.x,
    y:
      (1 - u) * (1 - v) * tl.y +
      u * (1 - v) * tr.y +
      (1 - u) * v * bl.y +
      u * v * br.y,
  }
}

/** The four corners of one cell, in normalized coordinates. */
export function cellQuad(grid: Grid, row: number, col: number): [Point, Point, Point, Point] {
  const u0 = col / grid.cols
  const u1 = (col + 1) / grid.cols
  const v0 = row / grid.rows
  const v1 = (row + 1) / grid.rows
  return [
    lerpQuad(grid, u0, v0),
    lerpQuad(grid, u1, v0),
    lerpQuad(grid, u1, v1),
    lerpQuad(grid, u0, v1),
  ]
}

export function cellCenter(grid: Grid, row: number, col: number): Point {
  return lerpQuad(grid, (col + 0.5) / grid.cols, (row + 0.5) / grid.rows)
}

/** Axis-aligned bounding box of a cell, as normalized left/top/width/height. */
export function cellBox(grid: Grid, row: number, col: number) {
  const q = cellQuad(grid, row, col)
  const xs = q.map((p) => p.x)
  const ys = q.map((p) => p.y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

function sign(a: Point, b: Point, c: Point) {
  return (a.x - c.x) * (b.y - c.y) - (b.x - c.x) * (a.y - c.y)
}

function pointInTriangle(p: Point, a: Point, b: Point, c: Point) {
  const d1 = sign(p, a, b)
  const d2 = sign(p, b, c)
  const d3 = sign(p, c, a)
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0
  return !(hasNeg && hasPos)
}

/** Which cell contains this normalized point, or null if it fell outside the grid. */
export function hitTest(grid: Grid, p: Point): { row: number; col: number } | null {
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const [a, b, c, d] = cellQuad(grid, row, col)
      if (pointInTriangle(p, a, b, c) || pointInTriangle(p, a, c, d)) return { row, col }
    }
  }
  return null
}

/** Rough average cell size in normalized units — used to scale the letter font. */
export function averageCellSize(grid: Grid) {
  const box = cellBox(grid, Math.floor(grid.rows / 2), Math.floor(grid.cols / 2))
  return Math.min(box.width, box.height)
}

/** A grid inset from the image edges, used before the user has calibrated anything. */
export function defaultGrid(rows: number, cols: number): Grid {
  return {
    tl: { x: 0.1, y: 0.1 },
    tr: { x: 0.9, y: 0.1 },
    bl: { x: 0.1, y: 0.9 },
    br: { x: 0.9, y: 0.9 },
    rows,
    cols,
  }
}
