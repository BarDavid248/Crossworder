import { useEffect } from 'react'
import type { RefObject } from 'react'
import { cellBox, cellCenter } from '../grid'
import type { Cursor, Grid, Letters } from '../types'

type Props = {
  grid: Grid
  letters: Letters
  setLetters: (update: (prev: Letters) => Letters) => void
  cursor: Cursor
  setCursor: (cursor: Cursor) => void
  rtl: boolean
  onRtlChange: (rtl: boolean) => void
  size: { width: number; height: number }
  /** The hidden input; owned by App so a click on the puzzle can refocus it. */
  inputRef: RefObject<HTMLInputElement>
}

const key = (row: number, col: number) => `${row},${col}`

/**
 * Which way "across" runs, taken from the letter being typed: Hebrew goes right to left,
 * Latin left to right. Anything else leaves the current direction alone.
 */
function directionOf(letter: string): boolean | null {
  if (/\p{Script=Hebrew}/u.test(letter)) return true
  if (/\p{Script=Latin}/u.test(letter)) return false
  return null
}

export function SolveLayer({
  grid,
  letters,
  setLetters,
  cursor,
  setCursor,
  rtl,
  onRtlChange,
  size,
  inputRef,
}: Props) {
  // The input exists for soft keyboards and IME; keeping it focused is a convenience,
  // not the mechanism — keys are handled on window so typing survives losing focus.
  useEffect(() => {
    inputRef.current?.focus()
  }, [cursor, inputRef])

  const clamp = (row: number, col: number) => ({
    row: Math.min(Math.max(row, 0), grid.rows - 1),
    col: Math.min(Math.max(col, 0), grid.cols - 1),
  })

  /** One step along the current direction; `back` walks the other way. */
  function step(c: Cursor, back = false, useRtl = rtl): Cursor {
    const sign = (back ? -1 : 1) * (c.dir === 'across' && useRtl ? -1 : 1)
    const next =
      c.dir === 'across' ? clamp(c.row, c.col + sign) : clamp(c.row + sign, c.col)
    return { ...next, dir: c.dir }
  }

  function write(letter: string) {
    // The script of this letter decides the direction, and applies to this letter's own
    // advance — waiting for the state update would step the wrong way on the first one.
    const detected = directionOf(letter)
    const nextRtl = detected ?? rtl
    if (detected !== null && detected !== rtl) onRtlChange(detected)

    setLetters((prev) => ({ ...prev, [key(cursor.row, cursor.col)]: letter }))
    setCursor(step(cursor, false, nextRtl))
  }

  function erase(row: number, col: number) {
    setLetters((prev) => {
      const next = { ...prev }
      delete next[key(row, col)]
      return next
    })
  }

  function onKeyDown(e: KeyboardEvent) {
    const k = e.key

    // Leave browser shortcuts alone, and don't hijack typing in a real form field
    // (the row/column boxes) — but a focused button must not swallow the keyboard.
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const target = e.target as HTMLElement | null
    if (
      target &&
      target !== inputRef.current &&
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    ) {
      return
    }

    if (k.length === 1 && /\p{L}/u.test(k)) {
      e.preventDefault()
      // Only Latin has a meaningful upper case; Hebrew is unaffected by toUpperCase.
      write(k.toUpperCase())
      return
    }

    switch (k) {
      case 'Backspace': {
        e.preventDefault()
        if (letters[key(cursor.row, cursor.col)]) {
          erase(cursor.row, cursor.col)
        } else {
          const back = step(cursor, true)
          erase(back.row, back.col)
          setCursor(back)
        }
        return
      }
      case 'Delete':
        e.preventDefault()
        erase(cursor.row, cursor.col)
        return
      case 'Tab':
      case ' ':
      case 'Enter':
        e.preventDefault()
        setCursor({ ...cursor, dir: cursor.dir === 'across' ? 'down' : 'across' })
        return
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown': {
        e.preventDefault()
        const d =
          k === 'ArrowLeft'
            ? { row: 0, col: -1 }
            : k === 'ArrowRight'
              ? { row: 0, col: 1 }
              : k === 'ArrowUp'
                ? { row: -1, col: 0 }
                : { row: 1, col: 0 }
        const dir = d.col !== 0 ? 'across' : 'down'
        setCursor({ ...clamp(cursor.row + d.row, cursor.col + d.col), dir })
        return
      }
    }
  }

  // Keys are handled on window, so typing still works after a click lands somewhere
  // that isn't a cell — a toolbar button, the margin, or off the grid entirely.
  useEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  // Font size follows the rendered size of a middle cell.
  const mid = cellBox(grid, Math.floor(grid.rows / 2), Math.floor(grid.cols / 2))
  const cellPx = Math.min(mid.width * size.width, mid.height * size.height)
  const inputAt = cellCenter(grid, cursor.row, cursor.col)

  const cells = []
  for (let row = 0; row < grid.rows; row++) {
    for (let col = 0; col < grid.cols; col++) {
      const box = cellBox(grid, row, col)
      const isActive = row === cursor.row && col === cursor.col
      const inWord = cursor.dir === 'across' ? row === cursor.row : col === cursor.col
      cells.push(
        <div
          key={key(row, col)}
          className={`cell${isActive ? ' cell--active' : inWord ? ' cell--word' : ''}`}
          style={{
            left: `${box.left * 100}%`,
            top: `${box.top * 100}%`,
            width: `${box.width * 100}%`,
            height: `${box.height * 100}%`,
            fontSize: `${cellPx * 0.68}px`,
          }}
        >
          {letters[key(row, col)] ?? ''}
        </div>,
      )
    }
  }

  return (
    <div className="solve-layer">
      {cells}
      <input
        ref={inputRef}
        className="capture-input"
        style={{ left: `${inputAt.x * 100}%`, top: `${inputAt.y * 100}%` }}
        value=""
        // Soft keyboards often report keydown as "Unidentified"; take the letter from the value.
        onChange={(e) => {
          const ch = e.target.value.slice(-1)
          if (ch && /\p{L}/u.test(ch)) write(ch.toUpperCase())
        }}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        aria-label="הזנת אותיות לתשבץ"
      />
    </div>
  )
}
