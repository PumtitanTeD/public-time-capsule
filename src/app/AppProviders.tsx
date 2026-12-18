import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Repositories } from '../repositories/interfaces'
import { createRepositories } from '../repositories/indexeddb'
import { db, PREFERENCES_STORAGE_KEY } from '../repositories/db'
import type { User } from '../domain/types'
import { AppClock } from './clock'
import { ClockContext } from './ClockContext'
import { CapsuleService } from '../services/capsules'
import { AuthService } from '../services/auth'
import { resetAllData, seedDemoData } from '../services/seed'

export interface ToastInput {
  title: string
  description?: string
  tone?: 'info' | 'success' | 'warn' | 'error'
  durationMs?: number
}

interface ToastRecord extends ToastInput {
  id: number
}

export interface Preferences {
  sound: boolean
  reducedMotion: boolean
  /** Enables the owner-only "Preview Unlock" dev tool on sealed capsules. */
  devMode: boolean
}

interface AppContextValue {
  repos: Repositories
  auth: AuthService
  service: CapsuleService
  clock: AppClock
  user: User | null
  ready: boolean
  bootError: string | null
  version: number
  refresh: () => void
  signIn: (handle: string, password: string) => Promise<User>
  signInDemo: (handle: string) => Promise<User>
  signUp: (input: { handle: string; displayName: string; password: string }) => Promise<User>
  signOut: () => Promise<void>
  setUser: (user: User | null) => void
  toast: (input: ToastInput) => void
  preferences: Preferences
  setPreferences: (patch: Partial<Preferences>) => void
  motionEnabled: boolean
  ambient: { playing: boolean; toggle: () => void }
  resync: () => Promise<void>
}

const AppContext = createContext<AppContextValue | null>(null)

function readPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY)
    if (!raw) return { sound: false, reducedMotion: false, devMode: false }
    const parsed = JSON.parse(raw) as Partial<Preferences>
    return {
      sound: Boolean(parsed.sound),
      reducedMotion: Boolean(parsed.reducedMotion),
      devMode: Boolean(parsed.devMode),
    }
  } catch {
    return { sound: false, reducedMotion: false, devMode: false }
  }
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [repos] = useState(() => createRepositories(db))
  const [clock] = useState(() => new AppClock())
  const [auth] = useState(() => new AuthService(repos))
  const service = useMemo(() => new CapsuleService(repos, clock), [repos, clock])
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [toasts, setToasts] = useState<ToastRecord[]>([])
  const [preferences, setPreferencesState] = useState<Preferences>(() => readPreferences())
  const [systemReducedMotion, setSystemReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [ambientPlaying, setAmbientPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const toastSeq = useRef(1)

  const refresh = useCallback(() => setVersion((value) => value + 1), [])

  const toast = useCallback((input: ToastInput) => {
    const id = toastSeq.current++
    const record: ToastRecord = { tone: 'info', durationMs: 5200, ...input, id }
    setToasts((current) => [...current, record])
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id))
    }, record.durationMs)
  }, [])

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id))
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const list = window.matchMedia('(prefers-reduced-motion: reduce)')
    const handler = (event: MediaQueryListEvent) => setSystemReducedMotion(event.matches)
    list.addEventListener('change', handler)
    return () => list.removeEventListener('change', handler)
  }, [])

  useEffect(() => {
    let cancelled = false
    const boot = async () => {
      try {
        await seedDemoData(repos)
        const restored = await auth.restore()
        if (cancelled) return
        setUser(restored)
        setReady(true)
      } catch (cause) {
        if (cancelled) return
        setBootError(cause instanceof Error ? cause.message : 'เปิดฐานข้อมูลในเครื่องไม่สำเร็จ')
        setReady(true)
      }
    }
    void boot()
    return () => {
      cancelled = true
    }
  }, [auth, repos])

  useEffect(() => {
    const audio = new Audio('/demo/ambient-loop.wav')
    audio.loop = true
    audio.volume = 0.35
    audioRef.current = audio
    return () => {
      audio.pause()
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!preferences.sound) {
      audioRef.current?.pause()
      setAmbientPlaying(false)
    }
  }, [preferences.sound])

  const setPreferences = useCallback((patch: Partial<Preferences>) => {
    setPreferencesState((current) => {
      const next = { ...current, ...patch }
      try {
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(next))
      } catch {
        /* storage full or blocked — preferences simply won't persist */
      }
      return next
    })
  }, [])

  const toggleAmbient = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      audio
        .play()
        .then(() => {
          setAmbientPlaying(true)
          setPreferences({ sound: true })
        })
        .catch(() => {
          toast({
            title: 'เปิดเสียงไม่สำเร็จ',
            description: 'เบราว์เซอร์ไม่อนุญาตให้เล่นเสียงอัตโนมัติ — ลองกดอีกครั้ง',
            tone: 'warn',
          })
        })
    } else {
      audio.pause()
      setAmbientPlaying(false)
      setPreferences({ sound: false })
    }
  }, [setPreferences, toast])

  const signIn = useCallback(
    async (handle: string, password: string) => {
      const result = await auth.signIn(handle, password)
      setUser(result.user)
      refresh()
      return result.user
    },
    [auth, refresh],
  )

  const signInDemo = useCallback(
    async (handle: string) => {
      const result = await auth.signInDemo(handle)
      setUser(result.user)
      refresh()
      return result.user
    },
    [auth, refresh],
  )

  const signUp = useCallback(
    async (input: { handle: string; displayName: string; password: string }) => {
      const result = await auth.signUp(input)
      setUser(result.user)
      refresh()
      return result.user
    },
    [auth, refresh],
  )

  const signOut = useCallback(async () => {
    await auth.signOut()
    setUser(null)
    refresh()
  }, [auth, refresh])

  const resync = useCallback(async () => {
    await resetAllData(repos)
    setUser(null)
    clock.reset()
    refresh()
  }, [clock, refresh, repos])

  const value: AppContextValue = {
    repos,
    auth,
    service,
    clock,
    user,
    ready,
    bootError,
    version,
    refresh,
    signIn,
    signInDemo,
    signUp,
    signOut,
    setUser,
    toast,
    preferences,
    setPreferences,
    motionEnabled: !preferences.reducedMotion && !systemReducedMotion,
    ambient: { playing: ambientPlaying, toggle: toggleAmbient },
    resync,
  }

  return (
    <AppContext.Provider value={value}>
      <ClockContext.Provider value={clock}>{children}</ClockContext.Provider>
      <div className="toast-viewport" role="status" aria-live="polite" aria-atomic="false">
        <AnimatePresence initial={false}>
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              className={`toast toast--${item.tone ?? 'info'}`}
              initial={value.motionEnabled ? { opacity: 0, y: 12, scale: 0.98 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={value.motionEnabled ? { opacity: 0, y: -6 } : { opacity: 0 }}
              transition={{ duration: 0.24, ease: 'easeOut' }}
            >
              <div className="toast__body">
                <p className="toast__title">{item.title}</p>
                {item.description ? <p className="toast__desc">{item.description}</p> : null}
              </div>
              <button
                type="button"
                className="toast__close"
                onClick={() => dismissToast(item.id)}
                aria-label="ปิดการแจ้งเตือน"
              >
                ×
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  )
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp must be used inside <AppProviders>')
  return context
}
