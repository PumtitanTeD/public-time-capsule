import type { Block, CapsuleDraft, MediaAsset, Page } from '../../domain/types'
import type { BlockKind } from '../../domain/types'
import { newId } from '../../domain/ids'
import { addCalendarYears, DAY, HOUR, MINUTE } from '../../domain/time'
import {
  scanFileName,
  scanText,
  summarizeReport,
  type ModerationFinding,
  type ModerationReport,
} from '../../domain/moderation'

export function createEmptyPage(index: number): Page {
  return { id: newId('page'), title: index === 0 ? 'หน้าแรก' : `หน้า ${index + 1}`, blocks: [] }
}

export function createTextBlock(): Block {
  return { id: newId('block'), type: 'text', text: '', style: 'serif' }
}

export function createMediaBlock(kind: Exclude<BlockKind, 'text'>, mediaId: string): Block {
  return { id: newId('block'), type: kind, mediaId, caption: '' }
}

export function createEmptyDraft(now: number): CapsuleDraft {
  return {
    title: '',
    teaser: '',
    category: 'memory',
    mood: 'nostalgic',
    tags: [],
    vessel: 'celestial',
    theme: 'midnight-violet',
    visibility: 'public',
    unlockAt: now + 7 * DAY,
    pages: [createEmptyPage(0)],
  }
}

export const UNLOCK_PRESETS: { label: string; resolve: (now: number) => number }[] = [
  { label: '1 ชั่วโมง', resolve: (now) => now + HOUR },
  { label: '1 วัน', resolve: (now) => now + DAY },
  { label: '1 สัปดาห์', resolve: (now) => now + 7 * DAY },
  { label: '1 เดือน', resolve: (now) => now + 30 * DAY },
  { label: '1 ปี', resolve: (now) => addCalendarYears(now, 1) },
  { label: '10 ปี', resolve: (now) => addCalendarYears(now, 10) },
  { label: '100 ปี', resolve: (now) => addCalendarYears(now, 100) },
]

export function mediaKindOf(asset: MediaAsset): Exclude<BlockKind, 'text'> {
  return asset.kind
}

export function countDraft(draft: CapsuleDraft): { pages: number; blocks: number; media: number; words: number } {
  let blocks = 0
  let media = 0
  let words = 0
  for (const page of draft.pages) {
    blocks += page.blocks.length
    for (const block of page.blocks) {
      if (block.type === 'text') words += block.text.trim() ? block.text.trim().split(/\s+/).length : 0
      else media += 1
    }
  }
  return { pages: draft.pages.length, blocks, media, words }
}

export function draftModeration(
  draft: CapsuleDraft,
  mediaNames: Map<string, string>,
): ModerationReport {
  const findings: ModerationFinding[] = []
  for (const [pageIndex, page] of draft.pages.entries()) {
    for (const [blockIndex, block] of page.blocks.entries()) {
      const path = `หน้า ${pageIndex + 1} · บล็อก ${blockIndex + 1}`
      if (block.type === 'text') {
        findings.push(...scanText(block.text, path))
      } else {
        const name = mediaNames.get(block.mediaId)
        if (name) findings.push(...scanFileName(name))
        if (block.caption.trim()) findings.push(...scanText(block.caption, `${path} (คำบรรยาย)`))
      }
    }
  }
  if (draft.pages.every((page) => page.blocks.length === 0)) {
    findings.push({
      level: 'warn',
      code: 'no-content',
      message: 'ยังไม่มีเนื้อหา — ต้องมีอย่างน้อย 1 บล็อกก่อนผนึก',
    })
  }
  return summarizeReport(findings)
}

/** Oldest unlock moment the UI allows for a draft created "now". */
export function maxUnlockFor(now: number): number {
  return addCalendarYears(now, 100)
}

export function minutesUntil(target: number, now: number): number {
  return Math.max(0, Math.round((target - now) / MINUTE))
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}
