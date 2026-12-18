import type {
  Capsule,
  CapsuleSummary,
  CapsuleStatus,
  Category,
  Mood,
  ReactionKind,
  VesselKind,
  VesselTheme,
  Visibility,
} from './types'

export interface Labeled {
  th: string
  en: string
}

export const CATEGORY_LABELS: Record<Category, Labeled> = {
  memory: { th: 'ความทรงจำ', en: 'Memory' },
  letter: { th: 'จดหมาย', en: 'Letter' },
  dream: { th: 'ความฝัน', en: 'Dream' },
  place: { th: 'สถานที่', en: 'Place' },
  person: { th: 'ผู้คน', en: 'Person' },
  era: { th: 'ยุคสมัย', en: 'Era' },
  wish: { th: 'ความหวัง', en: 'Wish' },
}

export const MOOD_LABELS: Record<Mood, Labeled> = {
  nostalgic: { th: 'คิดถึงอดีต', en: 'Nostalgic' },
  hopeful: { th: 'เปี่ยมหวัง', en: 'Hopeful' },
  bittersweet: { th: 'หวานปนขม', en: 'Bittersweet' },
  serene: { th: 'สงบ', en: 'Serene' },
  electric: { th: 'ตื่นเต้น', en: 'Electric' },
  tender: { th: 'อ่อนโยน', en: 'Tender' },
}

export const VESSEL_LABELS: Record<VesselKind, { th: string; en: string; hint: string }> = {
  celestial: {
    th: 'แคปซูลดวงดาว',
    en: 'Celestial Capsule',
    hint: 'ทรงกลมเรืองแสง ล้อมด้วยวงโคจร — เหมาะกับความฝันและความหวังไกล',
  },
  'memory-box': {
    th: 'กล่องความทรงจำ',
    en: 'Memory Box',
    hint: 'กล่องไม้ขอบทอง เปิดฝาแล้วมีแสงลอดออกมา — เหมาะกับสิ่งของและภาพถ่าย',
  },
  'sealed-letter': {
    th: 'จดหมายผนึกครั่ง',
    en: 'Sealed Letter',
    hint: 'กระดาษพับพร้อมตราประทับครั่ง — เหมาะกับข้อความถึงใครสักคน',
  },
}

export const THEME_LABELS: Record<VesselTheme, { th: string; swatch: string[] }> = {
  'midnight-violet': { th: 'ราตรีม่วง', swatch: ['#8b6cff', '#3b2568', '#0b0a1f'] },
  'dawn-amber': { th: 'รุ่งอรุณทอง', swatch: ['#ffb774', '#a75f3a', '#1b1220'] },
  'deep-sea': { th: 'ทะเลลึก', swatch: ['#57c8e8', '#1d5f86', '#07131f'] },
  'rose-quartz': { th: 'โรสควอตซ์', swatch: ['#ff9fc4', '#8a3f63', '#1a0f18'] },
  'forest-static': { th: 'ป่าไฟฟ้า', swatch: ['#7ff0b8', '#2c6d57', '#08140f'] },
}

export const VISIBILITY_LABELS: Record<Visibility, { th: string; hint: string }> = {
  public: {
    th: 'สาธารณะ',
    hint: 'ปรากฏใน Public Feed, Timeline และ Random Discovery',
  },
  unlisted: {
    th: 'ไม่ระบุในหน้าค้นพบ',
    hint: 'เปิดได้ด้วยลิงก์ตรงในเครื่องนี้เท่านั้น แต่ไม่โผล่ในฟีด ค้นหา หรือสุ่ม',
  },
  private: {
    th: 'ส่วนตัว',
    hint: 'มีเพียงเจ้าของที่เข้าถึงได้',
  },
}

export const STATUS_LABELS: Record<CapsuleStatus, { th: string; en: string }> = {
  locked: { th: 'ผนึกอยู่', en: 'Sealed' },
  open: { th: 'เปิดแล้ว', en: 'Unlocked' },
  expired: { th: 'ปิดหน้าต่างแล้ว', en: 'Expired' },
}

export const REACTION_LABELS: Record<ReactionKind, { th: string; glyph: string }> = {
  heart: { th: 'ประทับใจ', glyph: '♥' },
  spark: { th: 'จุดประกาย', glyph: '✦' },
  tear: { th: 'ซึ้ง', glyph: '◍' },
  star: { th: 'เก็บไว้', glyph: '★' },
}

export const BLOCK_LABELS = {
  text: 'ข้อความ',
  image: 'รูปภาพ',
  video: 'วิดีโอ',
  audio: 'เสียง',
  file: 'ไฟล์',
} as const

export function categoryLabel(value: Category): string {
  return CATEGORY_LABELS[value].th
}

export function moodLabel(value: Mood): string {
  return MOOD_LABELS[value].th
}

export function vesselLabel(value: VesselKind): string {
  return VESSEL_LABELS[value].th
}

export function summarize(capsule: Capsule): CapsuleSummary {
  return {
    id: capsule.id,
    ownerId: capsule.ownerId,
    title: capsule.title,
    teaser: capsule.teaser,
    category: capsule.category,
    mood: capsule.mood,
    tags: capsule.tags,
    vessel: capsule.vessel,
    theme: capsule.theme,
    visibility: capsule.visibility,
    createdAt: capsule.createdAt,
    unlockAt: capsule.unlockAt,
    expiresAt: capsule.expiresAt,
    sealedAt: capsule.sealedAt,
    seriesId: capsule.seriesId,
    episode: capsule.episode,
    pageCount: capsule.pages.length,
    blockCount: capsule.pages.reduce((total, page) => total + page.blocks.length, 0),
  }
}
