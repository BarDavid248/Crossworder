import { useEffect, useRef, useState } from 'react'
import { savePuzzleState, type SolveState } from './api'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

const DEBOUNCE_MS = 500

/**
 * Pushes the solving state to the server shortly after it stops changing.
 * `hydrated` guards against saving the empty state back over a puzzle we are still loading.
 */
export function useAutosave(id: string | null, hydrated: boolean, state: SolveState) {
  const [status, setStatus] = useState<SaveStatus>('idle')
  const latest = useRef(state)
  latest.current = state

  // Snapshot of what the server already has, so hydrating a puzzle doesn't save it straight back.
  const baseline = useRef<string | null>(null)
  useEffect(() => {
    baseline.current = null
    setStatus('idle')
  }, [id, hydrated])

  const { grid, letters, rtl, finished } = state

  useEffect(() => {
    if (!id || !hydrated) return
    const snapshot = JSON.stringify({ grid, letters, rtl, finished })
    if (baseline.current === null) {
      baseline.current = snapshot
      return
    }
    if (baseline.current === snapshot) return
    baseline.current = snapshot
    setStatus('saving')
    const timer = setTimeout(() => {
      savePuzzleState(id, latest.current)
        .then(() => setStatus('saved'))
        .catch(() => {
          // Forget the snapshot so the next edit re-sends everything.
          baseline.current = null
          setStatus('error')
        })
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [id, hydrated, grid, letters, rtl, finished])

  return status
}
