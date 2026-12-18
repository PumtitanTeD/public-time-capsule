import { afterEach, describe, expect, it } from 'vitest'
import { CapsuleDatabase } from '../repositories/db'
import { createRepositories } from '../repositories/indexeddb'
import { AuthService } from './auth'

const databases: CapsuleDatabase[] = []

function setup(): { db: CapsuleDatabase; auth: AuthService } {
  const db = new CapsuleDatabase(`auth-db-${Math.random().toString(36).slice(2)}`)
  databases.push(db)
  const storage = new MemoryStorage()
  return { db, auth: new AuthService(createRepositories(db), storage) }
}

class MemoryStorage implements Storage {
  private map = new Map<string, string>()
  get length() {
    return this.map.size
  }
  clear() {
    this.map.clear()
  }
  getItem(key: string) {
    return this.map.get(key) ?? null
  }
  key(index: number) {
    return Array.from(this.map.keys())[index] ?? null
  }
  removeItem(key: string) {
    this.map.delete(key)
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value))
  }
}

afterEach(async () => {
  while (databases.length > 0) {
    const db = databases.pop()
    if (db) await db.delete()
  }
})

describe('local auth', () => {
  it('hashes the password instead of storing it', async () => {
    const { db, auth } = setup()
    const { user } = await auth.signUp({
      handle: 'stardust',
      displayName: 'ผู้เก็บดาว',
      password: 'super-secret-123',
    })
    const stored = await db.users.get(user.id)
    expect(stored).toBeDefined()
    expect(stored?.passwordHash).toBeTruthy()
    expect(stored?.passwordSalt).toBeTruthy()
    expect(stored?.passwordHash).not.toContain('super-secret-123')
    expect(JSON.stringify(stored)).not.toContain('super-secret-123')
  })

  it('normalises handles and blocks duplicates', async () => {
    const { auth } = setup()
    const { user } = await auth.signUp({ handle: 'StarDust', displayName: 'A', password: '12345678' })
    expect(user.handle).toBe('stardust')
    await expect(
      auth.signUp({ handle: 'stardust', displayName: 'B', password: '12345678' }),
    ).rejects.toThrow()
  })

  it('rejects short passwords and invalid handles', async () => {
    const { auth } = setup()
    await expect(auth.signUp({ handle: 'ok_handle', displayName: 'A', password: 'short' })).rejects.toThrow()
    await expect(
      auth.signUp({ handle: 'bad handle!', displayName: 'A', password: '12345678' }),
    ).rejects.toThrow()
  })

  it('signs in with the right password only', async () => {
    const { auth } = setup()
    await auth.signUp({ handle: 'keeper', displayName: 'Keeper', password: 'correct-horse' })
    await auth.signOut()
    await expect(auth.signIn('keeper', 'wrong-password')).rejects.toThrow()
    const result = await auth.signIn('KEEPER', 'correct-horse')
    expect(result.user.handle).toBe('keeper')
  })

  it('restores a session and clears it on sign out', async () => {
    const { auth } = setup()
    const { user } = await auth.signUp({
      handle: 'session_user',
      displayName: 'Session',
      password: '12345678',
    })
    const restored = await auth.restore()
    expect(restored?.id).toBe(user.id)
    await auth.signOut()
    expect(await auth.restore()).toBeNull()
    expect(auth.readSessionId()).toBeNull()
  })

  it('rotates session ids when signing in again', async () => {
    const { auth } = setup()
    await auth.signUp({ handle: 'rotate', displayName: 'R', password: '12345678' })
    const first = auth.readSessionId()
    const again = await auth.signIn('rotate', '12345678')
    const second = auth.readSessionId()
    expect(first).not.toBe(second)
    expect(again.session.id).toBe(second)
  })

  it('updates profile fields without touching credentials', async () => {
    const { auth } = setup()
    const { user } = await auth.signUp({ handle: 'editor', displayName: 'E', password: '12345678' })
    const updated = await auth.updateProfile(user.id, { bio: 'ไบโอใหม่', coverTone: 'deep-sea' })
    expect(updated.bio).toBe('ไบโอใหม่')
    expect(updated.passwordHash).toBe(user.passwordHash)
  })
})
