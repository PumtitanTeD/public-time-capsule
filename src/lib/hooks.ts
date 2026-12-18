import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * A shared, low-frequency "now" tick. Components that render countdowns opt
 * into a 1s interval; lists can opt into 10s. This keeps a single countdown
 * from re-rendering the whole page every second.
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (intervalMs <= 0) return
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])
  return now
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(query).matches
  })
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const list = window.matchMedia(query)
    const handler = (event: MediaQueryListEvent) => setMatches(event.matches)
    setMatches(list.matches)
    list.addEventListener('change', handler)
    return () => list.removeEventListener('change', handler)
  }, [query])
  return matches
}

export interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: string | null
  reload: () => void
}

/**
 * Small data-loading primitive. Works with any loader and re-runs when the
 * global data version bumps (after a mutation) or when deps change.
 */
export function useAsync<T>(
  loader: () => Promise<T>,
  deps: unknown[],
  version = 0,
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [localVersion, setLocalVersion] = useState(0)
  const loaderRef = useRef(loader)
  loaderRef.current = loader

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    loaderRef
      .current()
      .then((result) => {
        if (cancelled) return
        setData(result)
        setLoading(false)
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        setError(cause instanceof Error ? cause.message : 'เกิดข้อผิดพลาดที่ไม่คาดคิด')
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version, localVersion])

  const reload = useCallback(() => setLocalVersion((value) => value + 1), [])
  return { data, loading, error, reload }
}

/** Creates (and revokes) an object URL for a Blob, e.g. a media asset. */
export function useBlobUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    const previous = document.title
    document.title = title ? `${title} · Public Time Capsule` : 'Public Time Capsule'
    return () => {
      document.title = previous
    }
  }, [title])
}

/** Focus the first field of a dialog/route for keyboard users. */
export function useAutoFocus<T extends HTMLElement>(): React.RefObject<T | null> {
  const ref = useRef<T | null>(null)
  useEffect(() => {
    const timer = window.setTimeout(() => ref.current?.focus(), 60)
    return () => window.clearTimeout(timer)
  }, [])
  return ref
}
