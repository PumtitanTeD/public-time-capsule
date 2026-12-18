import type { Repositories } from '../repositories/interfaces'
import type { Clock } from '../domain/clock'
import { computeStatus } from '../domain/clock'
import type {
  Capsule,
  CapsuleDraft,
  CapsuleSummary,
  Draft,
  Follow,
  MediaAsset,
  Reaction,
  ReactionKind,
  Series,
  User,
} from '../domain/types'
import { summarize } from '../domain/labels'
import type { CapsuleAccess } from '../domain/visibility'
import { canFollow, canViewCapsule, isDiscoverable, resolveCapsuleAccess } from '../domain/visibility'
import { followId, newId, reactionId } from '../domain/ids'
import { MAX_CAPSULE_MEDIA_BYTES, readSniffedMime, validateMediaFile } from '../domain/media-rules'
import { addCalendarYears } from '../domain/time'
import { validateCapsuleDraft } from '../domain/validation'
import type { BlockKind } from '../domain/types'

export class CapsuleServiceError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CapsuleServiceError'
  }
}

export interface ReactionSummary {
  counts: Record<ReactionKind, number>
  total: number
  mine: ReactionKind | null
}

export interface ProfileView {
  user: User
  capsules: CapsuleSummary[]
  followers: number
  following: number
  isFollowing: boolean
  isSelf: boolean
}

export interface SeriesView {
  series: Series
  owner?: User
  episodes: CapsuleSummary[]
}

export interface HomeData {
  upcoming: CapsuleSummary[]
  recentlyOpened: CapsuleSummary[]
  series: SeriesView[]
  stats: {
    capsules: number
    creators: number
    locked: number
    open: number
    yearsAhead: number
  }
}

export interface DiscoveryFilters {
  includeExpired?: boolean
}

/**
 * Application service: the only place that combines repositories, the clock and
 * domain rules. UI components call this, never Dexie directly, so visibility and
 * locked-content guarantees are enforced in one place.
 */
export class CapsuleService {
  private readonly repos: Repositories
  private readonly clock: Clock

  constructor(repos: Repositories, clock: Clock) {
    this.repos = repos
    this.clock = clock
  }

  private now(): number {
    return this.clock.now()
  }

  // ---------------------------------------------------------------- discovery

  async listDiscoverable(viewerId: string | null): Promise<CapsuleSummary[]> {
    const now = this.now()
    const all = await this.repos.capsules.listAll()
    return all
      .filter((capsule) => isDiscoverable(capsule, viewerId, now))
      .map(summarize)
      .sort((a, b) => {
        const aStatus = computeStatus(a, now)
        const bStatus = computeStatus(b, now)
        const rank = (status: string) => (status === 'locked' ? 0 : status === 'open' ? 1 : 2)
        if (rank(aStatus) !== rank(bStatus)) return rank(aStatus) - rank(bStatus)
        if (aStatus === 'locked') return a.unlockAt - b.unlockAt
        return b.unlockAt - a.unlockAt
      })
  }

  async listAllForOwner(ownerId: string, viewerId: string | null): Promise<CapsuleSummary[]> {
    const capsules = await this.repos.capsules.listByOwner(ownerId)
    return capsules
      .filter((capsule) => canViewCapsule(capsule, viewerId))
      .map(summarize)
      .sort((a, b) => b.createdAt - a.createdAt)
  }

  async getAccess(capsuleId: string, viewerId: string | null): Promise<CapsuleAccess> {
    const capsule = await this.repos.capsules.get(capsuleId)
    return resolveCapsuleAccess(capsule, viewerId, this.now())
  }

  async getSummary(capsuleId: string): Promise<CapsuleSummary | null> {
    const capsule = await this.repos.capsules.get(capsuleId)
    return capsule ? summarize(capsule) : null
  }

  async pickRandom(viewerId: string | null, excludeId?: string): Promise<CapsuleSummary | null> {
    const pool = (await this.listDiscoverable(viewerId)).filter(
      (capsule) => capsule.id !== excludeId,
    )
    if (pool.length === 0) return null
    return pool[Math.floor(Math.random() * pool.length)] ?? null
  }

  async getHomeData(viewerId: string | null): Promise<HomeData> {
    const now = this.now()
    const discoverable = await this.listDiscoverable(viewerId)
    const upcoming = discoverable
      .filter((capsule) => computeStatus(capsule, now) === 'locked')
      .sort((a, b) => a.unlockAt - b.unlockAt)
      .slice(0, 6)
    const recentlyOpened = discoverable
      .filter((capsule) => computeStatus(capsule, now) === 'open')
      .sort((a, b) => b.unlockAt - a.unlockAt)
      .slice(0, 6)
    const series = (await this.listSeries(viewerId)).slice(0, 3)
    const creators = new Set(discoverable.map((capsule) => capsule.ownerId))
    const maxUnlock = discoverable.reduce((max, capsule) => Math.max(max, capsule.unlockAt), now)
    return {
      upcoming,
      recentlyOpened,
      series,
      stats: {
        capsules: discoverable.length,
        creators: creators.size,
        locked: discoverable.filter((capsule) => computeStatus(capsule, now) === 'locked').length,
        open: discoverable.filter((capsule) => computeStatus(capsule, now) === 'open').length,
        yearsAhead: Math.max(0, Math.round((maxUnlock - now) / (365.2425 * 24 * 3600 * 1000))),
      },
    }
  }

  // -------------------------------------------------------------------- users

  async listUsers(): Promise<User[]> {
    return this.repos.users.list()
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.repos.users.get(id)
  }

  async getUsersByIds(ids: string[]): Promise<Map<string, User>> {
    const unique = Array.from(new Set(ids))
    const users = await Promise.all(unique.map((id) => this.repos.users.get(id)))
    const map = new Map<string, User>()
    for (const user of users) if (user) map.set(user.id, user)
    return map
  }

  async getProfile(handle: string, viewerId: string | null): Promise<ProfileView | null> {
    const user = await this.repos.users.byHandle(handle)
    if (!user) return null
    const capsules = (await this.repos.capsules.listByOwner(user.id))
      .filter((capsule) => (viewerId === user.id ? true : canViewCapsule(capsule, viewerId)))
      .map(summarize)
      .sort((a, b) => b.createdAt - a.createdAt)
    const followers = await this.repos.follows.listFollowers(user.id)
    const following = await this.repos.follows.listFollowing(user.id)
    let isFollowing = false
    if (viewerId && viewerId !== user.id) {
      const entry = await this.repos.follows
        .listFollowing(viewerId)
        .then((rows) => rows.find((row) => row.followingId === user.id))
      isFollowing = Boolean(entry)
    }
    return {
      user,
      capsules,
      followers: followers.length,
      following: following.length,
      isFollowing,
      isSelf: viewerId === user.id,
    }
  }

  // ------------------------------------------------------------------ social

  async followState(viewerId: string | null, targetId: string): Promise<boolean> {
    if (!viewerId) return false
    const rows = await this.repos.follows.listFollowing(viewerId)
    return rows.some((row) => row.followingId === targetId)
  }

  async toggleFollow(viewerId: string | null, target: User): Promise<boolean> {
    if (!viewerId) throw new CapsuleServiceError('ต้องเข้าสู่ระบบก่อนติดตามผู้สร้าง')
    if (!canFollow(target, viewerId)) {
      throw new CapsuleServiceError('ติดตามตัวเองไม่ได้')
    }
    const existing = await this.repos.follows.get(followId(viewerId, target.id))
    if (existing) {
      await this.repos.follows.remove(existing.id)
      return false
    }
    const follow: Follow = {
      id: followId(viewerId, target.id),
      followerId: viewerId,
      followingId: target.id,
      createdAt: this.now(),
    }
    await this.repos.follows.put(follow)
    return true
  }

  async reactionSummary(capsuleId: string, viewerId: string | null): Promise<ReactionSummary> {
    const reactions = await this.repos.reactions.listByCapsule(capsuleId)
    const counts: Record<ReactionKind, number> = { heart: 0, spark: 0, tear: 0, star: 0 }
    for (const reaction of reactions) counts[reaction.kind] += 1
    const mineRow = viewerId
      ? reactions.find((reaction) => reaction.userId === viewerId)
      : undefined
    return {
      counts,
      total: reactions.length,
      mine: mineRow ? mineRow.kind : null,
    }
  }

  async toggleReaction(
    capsuleId: string,
    viewerId: string | null,
    kind: ReactionKind,
  ): Promise<ReactionSummary> {
    if (!viewerId) throw new CapsuleServiceError('ต้องเข้าสู่ระบบก่อนกดรีแอ็กชัน')
    const access = await this.getAccess(capsuleId, viewerId)
    if (access.kind !== 'open') {
      throw new CapsuleServiceError('กดรีแอ็กชันได้เฉพาะแคปซูลที่เปิดแล้ว')
    }
    const id = reactionId(capsuleId, viewerId)
    const existing = await this.repos.reactions.get(capsuleId, viewerId)
    if (existing) {
      if (existing.kind === kind) {
        await this.repos.reactions.remove(id)
      } else {
        const updated: Reaction = { ...existing, kind, createdAt: this.now() }
        await this.repos.reactions.put(updated)
      }
    } else {
      await this.repos.reactions.put({
        id,
        capsuleId,
        userId: viewerId,
        kind,
        createdAt: this.now(),
      })
    }
    return this.reactionSummary(capsuleId, viewerId)
  }

  // ------------------------------------------------------------------ drafts

  async listDrafts(ownerId: string): Promise<Draft[]> {
    const drafts = await this.repos.drafts.listByOwner(ownerId)
    return drafts.sort((a, b) => b.updatedAt - a.updatedAt)
  }

  async getDraft(ownerId: string, draftId: string): Promise<Draft | null> {
    const draft = await this.repos.drafts.get(draftId)
    if (!draft || draft.ownerId !== ownerId) return null
    return draft
  }

  async saveDraft(ownerId: string, draftId: string | null, data: CapsuleDraft): Promise<Draft> {
    const now = this.now()
    if (draftId) {
      const existing = await this.getDraft(ownerId, draftId)
      if (!existing) throw new CapsuleServiceError('ไม่พบฉบับร่างนี้')
      const updated: Draft = { ...existing, data, updatedAt: now }
      await this.repos.drafts.put(updated)
      return updated
    }
    const draft: Draft = {
      id: newId('draft'),
      ownerId,
      data,
      createdAt: now,
      updatedAt: now,
    }
    await this.repos.drafts.put(draft)
    return draft
  }

  async deleteDraft(ownerId: string, draftId: string): Promise<void> {
    const draft = await this.getDraft(ownerId, draftId)
    if (!draft) return
    await this.repos.drafts.remove(draftId)
    await this.cleanupOrphanMedia(ownerId)
  }

  async sealDraft(ownerId: string, draftId: string, seriesId?: string): Promise<Capsule> {
    const draft = await this.getDraft(ownerId, draftId)
    if (!draft) throw new CapsuleServiceError('ไม่พบฉบับร่างนี้')
    const now = this.now()
    // An explicit seriesId overrides the draft; omitting it must not erase the
    // series that the draft already belongs to.
    const payload = seriesId ? { ...draft.data, seriesId } : draft.data
    const validation = validateCapsuleDraft(payload, now)
    if (!validation.ok || !validation.data) {
      throw new CapsuleServiceError(
        validation.errors[0]?.message ?? 'ข้อมูลแคปซูลยังไม่ครบถ้วน',
      )
    }
    const data = validation.data
    if (data.unlockAt <= draft.createdAt) {
      throw new CapsuleServiceError('เวลาที่จะเปิดเผยต้องอยู่หลังเวลาที่สร้างแคปซูล')
    }
    if (data.unlockAt > addCalendarYears(draft.createdAt, 100)) {
      throw new CapsuleServiceError('เปิดเผยได้ไกลสุด 100 ปีปฏิทินนับจากวันที่สร้าง')
    }
    const mediaIds = collectMediaIds(data.pages)
    for (const mediaId of mediaIds) {
      const asset = await this.repos.media.get(mediaId)
      if (!asset || asset.ownerId !== ownerId) {
        throw new CapsuleServiceError('มีสื่อที่ไม่พบในเครื่องหรือไม่ได้เป็นเจ้าของ')
      }
    }
    if (data.seriesId) {
      const series = await this.repos.series.get(data.seriesId)
      if (!series || series.ownerId !== ownerId) {
        throw new CapsuleServiceError('ไม่พบซีรีส์ที่เลือก')
      }
    }
    const capsule: Capsule = {
      id: newId('cap'),
      ownerId,
      title: data.title,
      teaser: data.teaser,
      category: data.category,
      mood: data.mood,
      tags: data.tags,
      vessel: data.vessel,
      theme: data.theme,
      visibility: data.visibility,
      createdAt: draft.createdAt,
      unlockAt: data.unlockAt,
      expiresAt: data.expiresAt,
      sealedAt: now,
      seriesId: data.seriesId,
      episode: await this.nextEpisodeNumber(data.seriesId),
      pages: data.pages,
      schemaVersion: 1,
    }
    await this.repos.capsules.put(capsule)
    if (mediaIds.length > 0) await this.repos.media.attachToCapsule(mediaIds, capsule.id)
    await this.repos.drafts.remove(draftId)
    return capsule
  }

  private async nextEpisodeNumber(seriesId?: string): Promise<number | undefined> {
    if (!seriesId) return undefined
    const episodes = await this.repos.capsules.listBySeries(seriesId)
    return episodes.length + 1
  }

  // ------------------------------------------------------------------- media

  async uploadMedia(
    ownerId: string,
    file: File,
    kind: Exclude<BlockKind, 'text'>,
  ): Promise<MediaAsset> {
    const validation = validateMediaFile(file, kind)
    if (!validation.ok) throw new CapsuleServiceError(validation.message ?? 'ไฟล์ไม่ผ่านการตรวจ')
    const used = await this.repos.media.totalBytesByOwner(ownerId)
    if (used + file.size > MAX_CAPSULE_MEDIA_BYTES) {
      throw new CapsuleServiceError(
        `พื้นที่สื่อในเครื่องเต็ม (${(MAX_CAPSULE_MEDIA_BYTES / 1024 / 1024).toFixed(0)} MB ต่อบัญชี) — ลบไฟล์เก่าหรือรีเซ็ตข้อมูล`,
      )
    }
    const blob = file.slice(0, file.size, file.type || 'application/octet-stream')
    const sniffed = await readSniffedMime(blob)
    const asset: MediaAsset = {
      id: newId('media'),
      ownerId,
      kind,
      mimeType: sniffed && kind === 'image' ? sniffed : file.type || 'application/octet-stream',
      fileName: file.name || `untitled-${kind}`,
      byteSize: file.size,
      blob,
      createdAt: this.now(),
    }
    await this.repos.media.put(asset)
    return asset
  }

  async getMedia(id: string): Promise<MediaAsset | undefined> {
    return this.repos.media.get(id)
  }

  /** Returns the asset only when the viewer is allowed to consume it. */
  async getMediaForViewer(id: string, viewerId: string | null): Promise<MediaAsset | null> {
    const asset = await this.repos.media.get(id)
    if (!asset) return null
    if (asset.capsuleId) {
      const access = await this.getAccess(asset.capsuleId, viewerId)
      return access.kind === 'open' ? asset : null
    }
    return viewerId === asset.ownerId ? asset : null
  }

  async mediaUsage(ownerId: string): Promise<{ bytes: number; limit: number; assets: MediaAsset[] }> {
    const assets = await this.repos.media.listByOwner(ownerId)
    return {
      bytes: assets.reduce((sum, asset) => sum + asset.byteSize, 0),
      limit: MAX_CAPSULE_MEDIA_BYTES,
      assets,
    }
  }

  async cleanupOrphanMedia(ownerId: string): Promise<number> {
    const [assets, capsules, drafts] = await Promise.all([
      this.repos.media.listByOwner(ownerId),
      this.repos.capsules.listByOwner(ownerId),
      this.repos.drafts.listByOwner(ownerId),
    ])
    const referenced = new Set<string>()
    for (const capsule of capsules) for (const id of collectMediaIds(capsule.pages)) referenced.add(id)
    for (const draft of drafts) for (const id of collectMediaIds(draft.data.pages)) referenced.add(id)
    let removed = 0
    for (const asset of assets) {
      if (!referenced.has(asset.id)) {
        await this.repos.media.remove(asset.id)
        removed += 1
      }
    }
    return removed
  }

  // ------------------------------------------------------------------ series

  async listSeries(viewerId: string | null): Promise<SeriesView[]> {
    const now = this.now()
    const all = await this.repos.series.list()
    const visible: SeriesView[] = []
    for (const series of all) {
      if (series.visibility === 'private' && series.ownerId !== viewerId) continue
      const episodes = (await this.repos.capsules.listBySeries(series.id))
        .filter((capsule) => canViewCapsule(capsule, viewerId))
        .filter((capsule) => {
          if (viewerId === series.ownerId) return true
          return computeStatus(capsule, now) !== 'expired'
        })
        .map(summarize)
        .sort((a, b) => (a.episode ?? 0) - (b.episode ?? 0))
      const owner = await this.repos.users.get(series.ownerId)
      visible.push({ series, owner, episodes })
    }
    return visible
  }

  async getSeries(seriesId: string, viewerId: string | null): Promise<SeriesView | null> {
    const series = await this.repos.series.get(seriesId)
    if (!series) return null
    if (series.visibility === 'private' && series.ownerId !== viewerId) return null
    const episodes = (await this.repos.capsules.listBySeries(seriesId))
      .filter((capsule) => canViewCapsule(capsule, viewerId))
      .map(summarize)
      .sort((a, b) => (a.episode ?? 0) - (b.episode ?? 0))
    const owner = await this.repos.users.get(series.ownerId)
    return { series, owner, episodes }
  }

  async createSeries(
    ownerId: string,
    input: Pick<Series, 'title' | 'description' | 'vessel' | 'theme' | 'visibility'>,
  ): Promise<Series> {
    const title = input.title.trim()
    if (title.length < 3) throw new CapsuleServiceError('ชื่อซีรีส์ต้องมีอย่างน้อย 3 ตัวอักษร')
    const series: Series = {
      id: newId('series'),
      ownerId,
      title,
      description: input.description.trim(),
      vessel: input.vessel,
      theme: input.theme,
      visibility: input.visibility,
      createdAt: this.now(),
    }
    await this.repos.series.put(series)
    return series
  }

  async getSeriesByOwner(ownerId: string): Promise<Series[]> {
    return this.repos.series.listByOwner(ownerId)
  }

  // -------------------------------------------------------------------- misc

  async listUserReactions(viewerId: string | null): Promise<Reaction[]> {
    if (!viewerId) return []
    return this.repos.reactions.listByUser(viewerId)
  }
}

export function collectMediaIds(pages: Capsule['pages']): string[] {
  const ids: string[] = []
  for (const page of pages) {
    for (const block of page.blocks) {
      if (block.type !== 'text') ids.push(block.mediaId)
    }
  }
  return ids
}
