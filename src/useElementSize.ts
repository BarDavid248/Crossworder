import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Tracks an element's rendered size so overlay math can work in pixels.
 * Uses a callback ref because the observed node is mounted conditionally — an effect
 * running on first render would find nothing to observe. `measure` is exposed so the
 * caller can re-measure at moments a ResizeObserver may miss (e.g. the image loading).
 */
export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const observer = useRef<ResizeObserver | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  const measure = useCallback(() => {
    const node = ref.current
    if (!node) return
    const { width, height } = node.getBoundingClientRect()
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }))
  }, [])

  const setRef = useCallback(
    (node: T | null) => {
      observer.current?.disconnect()
      ref.current = node
      if (!node) return

      const ro = new ResizeObserver(measure)
      ro.observe(node)
      observer.current = ro
      measure()
    },
    [measure],
  )

  useEffect(() => {
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure])

  return { ref, setRef, size, measure }
}
