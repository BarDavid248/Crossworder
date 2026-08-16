export type Point = { x: number; y: number }

export type Direction = 'across' | 'down'

/**
 * Grid corners are stored in normalized coordinates (0..1 of the image box), so the
 * calibration stays valid no matter what size the image is rendered at.
 */
export type Grid = {
  tl: Point
  tr: Point
  bl: Point
  br: Point
  rows: number
  cols: number
}

export type Cursor = { row: number; col: number; dir: Direction }

/** Letters keyed by `${row},${col}`. */
export type Letters = Record<string, string>

export type CornerKey = 'tl' | 'tr' | 'bl' | 'br'
