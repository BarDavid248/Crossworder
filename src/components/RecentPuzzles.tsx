import { useEffect, useState } from 'react'
import { listPuzzles, thumbUrlFor, type PuzzleSummary } from '../api'

type Props = { onOpen: (id: string) => void }

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]

function relativeTime(timestamp: number) {
  const diff = timestamp - Date.now()
  const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) return format.format(Math.round(diff / ms), unit)
  }
  return format.format(0, 'minute')
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

/** "<תאריך>, <גודל>, <אותיות>" — the date the puzzle was added. */
function describe(puzzle: PuzzleSummary) {
  const added = DATE_FORMAT.format(puzzle.createdAt)
  if (!puzzle.calibrated) return `${added}, טרם הוגדר`
  const size = `${puzzle.rows}×${puzzle.cols}`
  if (puzzle.finished) return `${added}, ${size}, הושלם ✓`
  const letters =
    puzzle.filled === 0 ? 'ריק' : puzzle.filled === 1 ? 'אות אחת' : `${puzzle.filled} אותיות`
  return `${added}, ${size}, ${letters}`
}

export function RecentPuzzles({ onOpen }: Props) {
  const [puzzles, setPuzzles] = useState<PuzzleSummary[] | null>(null)

  useEffect(() => {
    let cancelled = false
    listPuzzles()
      .then((list) => !cancelled && setPuzzles(list))
      .catch(() => !cancelled && setPuzzles([]))
    return () => {
      cancelled = true
    }
  }, [])

  if (!puzzles || puzzles.length === 0) return null

  return (
    <section className="recent">
      <h2>המשך פתירה</h2>
      <ul className="recent-list">
        {puzzles.map((puzzle) => (
          <li key={puzzle.id}>
            <button className="recent-card" onClick={() => onOpen(puzzle.id)}>
              <img src={thumbUrlFor(puzzle.id)} alt="" loading="lazy" />
              <span className="recent-meta">
                <strong>{describe(puzzle)}</strong>
                <span>{relativeTime(puzzle.updatedAt)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
