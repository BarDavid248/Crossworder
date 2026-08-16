import type { Grid } from '../types'
import type { SaveStatus } from '../useAutosave'

const SAVE_LABEL: Record<SaveStatus, string> = {
  idle: '',
  saving: 'שומר…',
  saved: 'נשמר',
  error: 'לא נשמר — אין קשר עם השרת',
}

type Props = {
  mode: 'calibrate' | 'solve'
  grid: Grid
  onGridChange: (grid: Grid) => void
  onModeChange: (mode: 'calibrate' | 'solve') => void
  finished: boolean
  onFinishedChange: (finished: boolean) => void
  onClearLetters: () => void
  onNewImage: () => void
  saveStatus: SaveStatus
}

export function Toolbar({
  mode,
  grid,
  onGridChange,
  onModeChange,
  finished,
  onFinishedChange,
  onClearLetters,
  onNewImage,
  saveStatus,
}: Props) {
  return (
    <div className="toolbar">
      {mode === 'calibrate' ? (
        <>
          <label>
            שורות
            <input
              type="number"
              min={2}
              max={60}
              value={grid.rows}
              onChange={(e) => onGridChange({ ...grid, rows: clampCount(e.target.value, grid.rows) })}
            />
          </label>
          <label>
            עמודות
            <input
              type="number"
              min={2}
              max={60}
              value={grid.cols}
              onChange={(e) => onGridChange({ ...grid, cols: clampCount(e.target.value, grid.cols) })}
            />
          </label>
          <button className="primary" onClick={() => onModeChange('solve')}>
            סיום — התחלת פתירה
          </button>
        </>
      ) : (
        <>
          <button
            className={finished ? 'finished' : 'primary'}
            onClick={() => onFinishedChange(!finished)}
          >
            {finished ? '✓ הושלם' : 'סימון כהושלם'}
          </button>
          <button onClick={() => onModeChange('calibrate')}>כיול</button>
          <button
            onClick={() => {
              if (window.confirm('לנקות את כל האותיות שכתבת בתשבץ?')) onClearLetters()
            }}
          >
            ניקוי
          </button>
        </>
      )}

      <button className="ghost" onClick={onNewImage}>
        חזרה
      </button>

      <span className={`save-status${saveStatus === 'error' ? ' save-status--error' : ''}`}>
        {SAVE_LABEL[saveStatus]}
      </span>
    </div>
  )
}

function clampCount(value: string, fallback: number) {
  const n = Number.parseInt(value, 10)
  if (Number.isNaN(n)) return fallback
  return Math.min(Math.max(n, 2), 60)
}
