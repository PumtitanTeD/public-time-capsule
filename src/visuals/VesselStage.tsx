import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { VesselKind, VesselTheme } from '../domain/types'
import { VESSEL_LABELS, THEME_LABELS } from '../domain/labels'
import { useApp } from '../app/AppProviders'
import { supportsWebGL, VesselScene } from './vesselScene'
import { Icon } from '../components/ui/Icon'

export interface VesselStageProps {
  vessel: VesselKind
  theme: VesselTheme
  className?: string
  /** Bump this number to play the opening animation. */
  openSignal?: number
  onOpened?: () => void
  size?: 'hero' | 'detail'
}

export function VesselFallback({
  vessel,
  theme,
  size = 'detail',
}: {
  vessel: VesselKind
  theme: VesselTheme
  size?: 'hero' | 'detail'
}) {
  const artClass =
    vessel === 'memory-box'
      ? 'vessel-art--memory-box'
      : vessel === 'sealed-letter'
        ? 'vessel-art--sealed-letter'
        : 'vessel-art--celestial'
  const themeInfo = THEME_LABELS[theme]
  const style = {
    '--accent': themeInfo.swatch[0],
    '--accent-soft': themeInfo.swatch[1],
  } as CSSProperties
  return (
    <div
      className={`vessel-fallback vessel-fallback--${size} theme-${theme}`}
      role="img"
      aria-label={`${VESSEL_LABELS[vessel].th} ธีม${themeInfo.th} (ภาพนิ่ง)`}
      style={style}
    >
      <div className={`vessel-art ${artClass}`}>
        <div className="vessel-art__ring" />
        <div className="vessel-art__orb" />
        <div className="vessel-art__ring vessel-art__ring--two" />
        {vessel === 'sealed-letter' ? <div className="vessel-art__wax" /> : null}
      </div>
      <span className="vessel-fallback__note">
        <Icon name="image" size={13} /> ภาพนิ่ง (WebGL ไม่พร้อมใช้งาน)
      </span>
    </div>
  )
}

/**
 * WebGL stage with three automatic fallbacks: no WebGL context, reduced-motion
 * preference, or a runtime error. The content above it never depends on WebGL.
 */
export function VesselStage({
  vessel,
  theme,
  className,
  openSignal = 0,
  onOpened,
  size = 'hero',
}: VesselStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const sceneRef = useRef<VesselScene | null>(null)
  const { motionEnabled } = useApp()
  const [webgl] = useState(() => supportsWebGL())
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [failed, setFailed] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const list = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches)
    list.addEventListener('change', handler)
    return () => list.removeEventListener('change', handler)
  }, [])

  const useFallback = !webgl || failed || reduced || !motionEnabled

  useEffect(() => {
    if (useFallback) return
    const container = containerRef.current
    if (!container) return
    let scene: VesselScene | null = null
    try {
      scene = new VesselScene(container, { vessel, theme, animated: motionEnabled })
      sceneRef.current = scene
      setReady(true)
    } catch {
      setFailed(true)
      return
    }
    return () => {
      scene?.destroy()
      sceneRef.current = null
      setReady(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useFallback])

  useEffect(() => {
    sceneRef.current?.rebuildVessel(vessel, theme)
  }, [vessel, theme])

  useEffect(() => {
    sceneRef.current?.setAnimated(motionEnabled)
  }, [motionEnabled])

  useEffect(() => {
    if (!openSignal) return
    const scene = sceneRef.current
    if (!scene) {
      onOpened?.()
      return
    }
    let cancelled = false
    void scene.playOpening().then(() => {
      if (!cancelled) onOpened?.()
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSignal])

  if (useFallback) {
    return (
      <div className={`vessel-stage vessel-stage--${size} ${className ?? ''}`}>
        <VesselFallback vessel={vessel} theme={theme} size={size} />
      </div>
    )
  }

  return (
    <div className={`vessel-stage vessel-stage--${size} ${className ?? ''}`}>
      <div
        className="vessel-stage__canvas"
        ref={containerRef}
        role="img"
        aria-label={`${VESSEL_LABELS[vessel].th} แบบสามมิติ ธีม${THEME_LABELS[theme].th}`}
      />
      {!ready ? (
        <div className="vessel-stage__loading" aria-hidden="true">
          <span className="spinner__ring" />
        </div>
      ) : null}
      <div className="vessel-stage__glow" aria-hidden="true" />
    </div>
  )
}
