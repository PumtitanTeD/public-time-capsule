import type { Repositories } from '../repositories/interfaces'
import type { Session, User } from '../domain/types'
import { SESSION_STORAGE_KEY } from '../repositories/db'
import { newId, normalizeHandle } from '../domain/ids'
import { loginSchema, signUpSchema } from '../domain/validation'
import { DEMO_PASSWORD, hashPassword, verifyPassword } from './crypto'

export class AuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AuthError'
  }
}

export interface AuthResult {
  user: User
  session: Session
}

/**
 * Local-only auth. Accounts are rows in IndexedDB; the active session id is the
 * only thing kept in localStorage (allowed: small session preference).
 */
export class AuthService {
  private readonly repos: Repositories
  private readonly storage: Storage | undefined

  constructor(repos: Repositories, storage: Storage | undefined = safeStorage()) {
    this.repos = repos
    this.storage = storage
  }

  readSessionId(): string | null {
    return this.storage?.getItem(SESSION_STORAGE_KEY) ?? null
  }

  private writeSessionId(id: string | null): void {
    if (!this.storage) return
    if (id) this.storage.setItem(SESSION_STORAGE_KEY, id)
    else this.storage.removeItem(SESSION_STORAGE_KEY)
  }

  async restore(): Promise<User | null> {
    const sessionId = this.readSessionId()
    if (!sessionId) return null
    const session = await this.repos.sessions.get(sessionId)
    if (!session) {
      this.writeSessionId(null)
      return null
    }
    const user = await this.repos.users.get(session.userId)
    if (!user) {
      this.writeSessionId(null)
      return null
    }
    return user
  }

  async signUp(input: { handle: string; displayName: string; password: string }): Promise<AuthResult> {
    const parsed = signUpSchema.safeParse(input)
    if (!parsed.success) {
      throw new AuthError(parsed.error.issues[0]?.message ?? 'ข้อมูลสมัครไม่ถูกต้อง')
    }
    const handle = normalizeHandle(parsed.data.handle)
    const existing = await this.repos.users.byHandle(handle)
    if (existing) {
      throw new AuthError(`ชื่อผู้ใช้ @${handle} ถูกใช้แล้วในเครื่องนี้`)
    }
    const { hash, salt } = await hashPassword(parsed.data.password)
    const now = Date.now()
    const user: User = {
      id: newId('user'),
      handle,
      displayName: parsed.data.displayName.trim(),
      bio: 'ยังไม่ได้เขียนอะไรไว้เลย — แต่มีแคปซูลรออยู่',
      avatarSeed: handle,
      coverTone: 'midnight-violet',
      createdAt: now,
      isDemo: false,
      passwordHash: hash,
      passwordSalt: salt,
    }
    await this.repos.users.put(user)
    const session = await this.startSession(user.id)
    return { user, session }
  }

  async signIn(handleInput: string, password: string): Promise<AuthResult> {
    const parsed = loginSchema.safeParse({ handle: handleInput, password })
    if (!parsed.success) {
      throw new AuthError(parsed.error.issues[0]?.message ?? 'ข้อมูลเข้าสู่ระบบไม่ถูกต้อง')
    }
    const handle = normalizeHandle(parsed.data.handle)
    const user = await this.repos.users.byHandle(handle)
    if (!user || !user.passwordHash || !user.passwordSalt) {
      throw new AuthError('ไม่พบบัญชีนี้ในเครื่อง หรือบัญชีนี้ไม่มีรหัสผ่าน')
    }
    const valid = await verifyPassword(parsed.data.password, user.passwordSalt, user.passwordHash)
    if (!valid) throw new AuthError('รหัสผ่านไม่ถูกต้อง')
    const session = await this.startSession(user.id)
    return { user, session }
  }

  /** Demo panel helper: signs in a seeded demo account with the documented password. */
  async signInDemo(handle: string): Promise<AuthResult> {
    return this.signIn(handle, DEMO_PASSWORD)
  }

  async signOut(): Promise<void> {
    const sessionId = this.readSessionId()
    if (sessionId) await this.repos.sessions.remove(sessionId)
    this.writeSessionId(null)
  }

  async startSession(userId: string): Promise<Session> {
    const previous = this.readSessionId()
    if (previous) await this.repos.sessions.remove(previous)
    const session: Session = { id: newId('sess'), userId, createdAt: Date.now() }
    await this.repos.sessions.put(session)
    this.writeSessionId(session.id)
    return session
  }

  async listDemoAccounts(): Promise<User[]> {
    return this.repos.users.listDemo()
  }

  async listAllAccounts(): Promise<User[]> {
    return this.repos.users.list()
  }

  async updateProfile(
    userId: string,
    patch: Partial<Pick<User, 'displayName' | 'bio' | 'coverTone' | 'avatarSeed'>>,
  ): Promise<User> {
    const user = await this.repos.users.get(userId)
    if (!user) throw new AuthError('ไม่พบผู้ใช้')
    const next: User = { ...user, ...patch }
    await this.repos.users.put(next)
    return next
  }
}

function safeStorage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}
