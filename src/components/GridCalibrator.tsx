import type { Dispatch, SetStateAction } from 'react'
import { lerpQuad } from '../grid'
import type { CornerKey, Grid, Point } from '../types'

type Props = {
  grid: Grid
  onChange: Dispatch<SetStateAction<Grid>>
  /** Converts a pointer event to normalized (0..1) overlay coordinates. */
  toNormalized: (e: { clientX: number; clientY: number }) => Point
}

const CORNERS: { key: CornerKey; label: string }[] = [
  { key: 'tl', label: 'הזזת הפינה השמאלית העליונה' },
  { key: 'tr', label: 'הזזת הפינה הימנית העליונה' },
  { key: 'bl', label: 'הזזת הפינה השמאלית התחתונה' },
  { key: 'br', label: 'הזזת הפינה הימנית התחתונה' },
]

/** Polyline points for one grid line, sampled so it follows the skew of the quad. */
function line(grid: Grid, fixed: 'u' | 'v', t: number) {
  const steps = 8
  const pts: string[] = []
  for (let i = 0; i <= steps; i++) {
    const s = i / steps
    const p = fixed === 'u' ? lerpQuad(grid, t, s) : lerpQuad(grid, s, t)
    pts.push(`${p.x},${p.y}`)
  }
  return pts.join(' ')
}

export function GridCalibrator({ grid, onChange, toNormalized }: Props) {
  function startDrag(key: CornerKey, e: React.PointerEvent) {
    e.preventDefault()
    e.stopPropagation()
    const move = (ev: PointerEvent) => {
      onChange((prev) => ({ ...prev, [key]: toNormalized(ev) }))
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return (
    <>
      <svg className="calibrator-lines" viewBox="0 0 1 1" preserveAspectRatio="none">
        {Array.from({ length: grid.cols + 1 }, (_, i) => (
          <polyline key={`c${i}`} points={line(grid, 'u', i / grid.cols)} vectorEffect="non-scaling-stroke" />
        ))}
        {Array.from({ length: grid.rows + 1 }, (_, i) => (
          <polyline key={`r${i}`} points={line(grid, 'v', i / grid.rows)} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>

      {CORNERS.map(({ key, label }) => (
        <button
          key={key}
          className="handle"
          aria-label={label}
          style={{ left: `${grid[key].x * 100}%`, top: `${grid[key].y * 100}%` }}
          onPointerDown={(e) => startDrag(key, e)}
        />
      ))}
    </>
  )
}
