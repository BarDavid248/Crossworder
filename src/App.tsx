import { useCallback, useEffect, useRef, useState } from 'react'
import { createPuzzle, imageUrlFor, loadPuzzle, uploadThumbnail } from './api'
import { GridCalibrator } from './components/GridCalibrator'
import { ImageLoader } from './components/ImageLoader'
import { RecentPuzzles } from './components/RecentPuzzles'
import { SolveLayer } from './components/SolveLayer'
import { Toolbar } from './components/Toolbar'
import { defaultGrid, hitTest } from './grid'
import { useAutosave } from './useAutosave'
import { useElementSize } from './useElementSize'
import type { Cursor, Grid, Letters, Point } from './types'

/** The puzzle id lives in the path as /p/<id>. */
function idFromLocation() {
  const match = window.location.pathname.match(/^\/p\/([\w-]+)$/)
  return match ? match[1] : null
}

export function App() {
  const [puzzleId, setPuzzleId] = useState<string | null>(idFromLocation)
  const [loadState, setLoadState] = useState<'ready' | 'loading' | 'missing' | 'error'>(
    idFromLocation() ? 'loading' : 'ready',
  )
  const [mode, setMode] = useState<'calibrate' | 'solve'>('calibrate')
  const [grid, setGrid] = useState<Grid>(() => defaultGrid(13, 13))
  const [letters, setLetters] = useState<Letters>({})
  const [cursor, setCursor] = useState<Cursor>({ row: 0, col: 0, dir: 'across' })
  const [rtl, setRtl] = useState(false)
  const [finished, setFinished] = useState(false)

  const captureRef = useRef<HTMLInputElement>(null)
  const { ref: overlayRef, setRef: setOverlayRef, size, measure } = useElementSize<HTMLDivElement>()
  const saveStatus = useAutosave(puzzleId, loadState === 'ready', {
    grid,
    letters,
    rtl,
    finished,
  })

  // Browser back/forward moves between "no puzzle" and a saved puzzle.
  useEffect(() => {
    const onPop = () => {
      const id = idFromLocation()
      setPuzzleId(id)
      setLoadState(id ? 'loading' : 'ready')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Hydrate from the server whenever the id in the URL changes.
  useEffect(() => {
    if (!puzzleId || loadState !== 'loading') return
    let cancelled = false
    loadPuzzle(puzzleId)
      .then((puzzle) => {
        if (cancelled) return
        if (!puzzle) {
          setLoadState('missing')
          return
        }
        setGrid(puzzle.grid ?? defaultGrid(13, 13))
        setLetters(puzzle.letters ?? {})
        setRtl(puzzle.rtl)
        setFinished(Boolean(puzzle.finished))
        setCursor({ row: 0, col: 0, dir: 'across' })
        setMode(puzzle.grid ? 'solve' : 'calibrate')
        setLoadState('ready')
      })
      .catch(() => !cancelled && setLoadState('error'))
    return () => {
      cancelled = true
    }
  }, [puzzleId, loadState])

  const toNormalized = useCallback(
    (e: { clientX: number; clientY: number }): Point => {
      const rect = overlayRef.current?.getBoundingClientRect()
      if (!rect) return { x: 0, y: 0 }
      return {
        x: Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1),
        y: Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1),
      }
    },
    [overlayRef],
  )

  function onOverlayPointerDown(e: React.PointerEvent) {
    if (mode !== 'solve') return
    // Without this the browser blurs the capture input on mousedown and the soft
    // keyboard closes; refocus explicitly inside the gesture instead.
    e.preventDefault()
    captureRef.current?.focus()

    const hit = hitTest(grid, toNormalized(e))
    if (!hit) return
    const sameCell = hit.row === cursor.row && hit.col === cursor.col
    setCursor({
      ...hit,
      dir: sameCell ? (cursor.dir === 'across' ? 'down' : 'across') : cursor.dir,
    })
  }

  async function onImage(file: File) {
    setLoadState('loading')
    try {
      const id = await createPuzzle(file)
      // Don't make the user wait on the preview for the "continue solving" list.
      void uploadThumbnail(id, file)
      window.history.pushState({}, '', `/p/${id}`)
      setGrid(defaultGrid(13, 13))
      setLetters({})
      setFinished(false)
      setCursor({ row: 0, col: 0, dir: 'across' })
      setMode('calibrate')
      setPuzzleId(id)
      setLoadState('ready')
    } catch {
      setLoadState('error')
    }
  }

  function openPuzzle(id: string) {
    window.history.pushState({}, '', `/p/${id}`)
    setPuzzleId(id)
    setLoadState('loading')
  }

  function newImage() {
    window.history.pushState({}, '', '/')
    setPuzzleId(null)
    setLoadState('ready')
    setLetters({})
    setFinished(false)
    setGrid(defaultGrid(13, 13))
    setCursor({ row: 0, col: 0, dir: 'across' })
    setMode('calibrate')
  }

  if (!puzzleId) {
    return (
      <div className="landing">
        <h1>Crossworder</h1>
        <ImageLoader onImage={onImage} error={loadState === 'error'} />
        <RecentPuzzles onOpen={openPuzzle} />
      </div>
    )
  }

  if (loadState === 'missing') {
    return (
      <div className="notice">
        <h1>התשבץ לא נמצא</h1>
        <p>התשבצים נשמרים בזיכרון בלבד, ולכן תשבץ נעלם אם השרת הופעל מחדש.</p>
        <button onClick={newImage}>התחלת תשבץ חדש</button>
      </div>
    )
  }

  return (
    <div className="app">
      {/* Using the toolbar leaves focus on a button or checkbox; hand it back to the
          grid so the next keystroke is a letter, not a re-click of that control. */}
      <div
        className="toolbar-wrap"
        onClick={() => {
          if (mode === 'solve') captureRef.current?.focus()
        }}
      >
        <Toolbar
          mode={mode}
          grid={grid}
          onGridChange={setGrid}
          onModeChange={setMode}
          finished={finished}
          onFinishedChange={setFinished}
          onClearLetters={() => setLetters({})}
          onNewImage={newImage}
          saveStatus={saveStatus}
        />
      </div>

      <div className="stage">
        <div className="stage-inner">
          <img
            className="puzzle"
            src={imageUrlFor(puzzleId)}
            alt="התשבץ לפתירה"
            draggable={false}
            onLoad={measure}
          />
          <div ref={setOverlayRef} className="overlay" onPointerDown={onOverlayPointerDown}>
            {mode === 'calibrate' ? (
              <GridCalibrator grid={grid} onChange={setGrid} toNormalized={toNormalized} />
            ) : (
              <SolveLayer
                grid={grid}
                letters={letters}
                setLetters={setLetters}
                cursor={cursor}
                setCursor={setCursor}
                rtl={rtl}
                onRtlChange={setRtl}
                size={size}
                inputRef={captureRef}
              />
            )}
          </div>
        </div>
      </div>

      {mode === 'calibrate' && (
        <p className="hint">
          גררו את ארבע הידיות אל פינות התשבץ, ואז עדכנו את מספר השורות והעמודות עד שהקווים
          יושבים על המשבצות המודפסות.
        </p>
      )}
    </div>
  )
}
