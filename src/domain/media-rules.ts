import type { BlockKind } from './types'

/**
 * Local storage limits. They exist to keep a single browser profile healthy,
 * not to model a production upload pipeline. Values are deliberately generous
 * but small enough to fit comfortably in IndexedDB.
 */
export interface MediaRule {
  kind: Exclude<BlockKind, 'text'>
  accept: string[]
  maxBytes: number
  label: string
}

export const MEDIA_RULES: Record<Exclude<BlockKind, 'text'>, MediaRule> = {
  image: {
    kind: 'image',
    accept: ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'],
    maxBytes: 6 * 1024 * 1024,
    label: 'รูปภาพ (PNG, JPEG, WebP, GIF, AVIF)',
  },
  video: {
    kind: 'video',
    accept: ['video/webm', 'video/mp4'],
    maxBytes: 24 * 1024 * 1024,
    label: 'วิดีโอ (WebM, MP4)',
  },
  audio: {
    kind: 'audio',
    accept: ['audio/wav', 'audio/x-wav', 'audio/mpeg', 'audio/ogg', 'audio/webm', 'audio/mp4'],
    maxBytes: 12 * 1024 * 1024,
    label: 'เสียง (WAV, MP3, OGG, WebM)',
  },
  file: {
    kind: 'file',
    accept: [],
    maxBytes: 8 * 1024 * 1024,
    label: 'ไฟล์ทั่วไป (สูงสุด 8 MB)',
  },
}

export const MAX_CAPSULE_MEDIA_BYTES = 60 * 1024 * 1024

export interface MediaValidation {
  ok: boolean
  message?: string
  detectedMime?: string
}

/** Magic-byte sniffing for the image types we display inline. */
export function sniffMime(bytes: Uint8Array): string | null {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte)
  if (startsWith([0x89, 0x50, 0x4e, 0x47])) return 'image/png'
  if (startsWith([0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith([0x47, 0x49, 0x46, 0x38])) return 'image/gif'
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8))
    return 'image/webp'
  if (startsWith([0x1a, 0x45, 0xdf, 0xa3])) return 'video/webm'
  if (startsWith([0x42, 0x4d])) return 'image/bmp'
  return null
}

export function validateMediaFile(
  file: { name: string; size: number; type: string },
  kind: Exclude<BlockKind, 'text'>,
): MediaValidation {
  const rule = MEDIA_RULES[kind]
  if (file.size === 0) {
    return { ok: false, message: 'ไฟล์ว่างเปล่า' }
  }
  if (file.size > rule.maxBytes) {
    return {
      ok: false,
      message: `ไฟล์ใหญ่เกินกำหนด: ${rule.label} จำกัด ${(rule.maxBytes / 1024 / 1024).toFixed(0)} MB`,
    }
  }
  if (kind !== 'file' && file.type && !rule.accept.includes(file.type)) {
    return { ok: false, message: `ชนิดไฟล์ ${file.type} ไม่รองรับสำหรับ${rule.label}` }
  }
  const extension = file.name.toLowerCase().split('.').pop() ?? ''
  if (kind === 'file') {
    const risky = ['exe', 'bat', 'cmd', 'msi', 'ps1', 'vbs', 'scr']
    if (risky.includes(extension)) {
      // Kept, not executed: warn through moderation instead of blocking storage.
      return { ok: true, message: `ไฟล์ .${extension} จะถูกเก็บแต่ไม่เปิดอัตโนมัติ` }
    }
  }
  return { ok: true }
}

export async function readSniffedMime(blob: Blob): Promise<string | null> {
  const head = new Uint8Array(await blob.slice(0, 16).arrayBuffer())
  return sniffMime(head)
}
