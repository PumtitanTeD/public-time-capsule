import { z } from 'zod'
import { CATEGORIES, MOODS, VESSEL_KINDS, VESSEL_THEMES, VISIBILITIES } from './types'
import { addCalendarYears, maxSealWindowEnd, MINUTE } from './time'

export const MAX_PAGES = 20
export const MAX_BLOCKS_PER_PAGE = 12
export const MAX_BLOCKS_TOTAL = 60
export const MAX_TEXT_LENGTH = 4000
export const MAX_TAGS = 8
export const MIN_TITLE = 4
export const MAX_TITLE = 80
export const MIN_TEASER = 10
export const MAX_TEASER = 240

export const textBlockSchema = z.object({
  id: z.string().min(1),
  type: z.literal('text'),
  text: z.string().trim().min(1, 'ข้อความต้องไม่ว่าง').max(MAX_TEXT_LENGTH, 'ข้อความยาวเกินไป'),
  style: z.enum(['serif', 'sans']),
})

export const mediaBlockSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['image', 'video', 'audio', 'file']),
  mediaId: z.string().min(1),
  caption: z.string().max(300).default(''),
})

export const blockSchema = z.discriminatedUnion('type', [textBlockSchema, mediaBlockSchema])

export const pageSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().max(80).default(''),
  blocks: z.array(blockSchema).max(MAX_BLOCKS_PER_PAGE, `แต่ละหน้าใส่ได้สูงสุด ${MAX_BLOCKS_PER_PAGE} บล็อก`),
})

export const tagSchema = z
  .string()
  .trim()
  .min(2, 'แท็กต้องมีอย่างน้อย 2 ตัวอักษร')
  .max(24, 'แท็กยาวเกินไป')
  .regex(/^[\p{L}\p{M}\p{N}\-_ ]+$/u, 'แท็กใช้ได้เฉพาะตัวอักษร ตัวเลข ขีดกลาง และช่องว่าง')

export function createCapsuleDraftSchema(now: number = Date.now()) {
  return z.object({
    title: z
      .string()
      .trim()
      .min(MIN_TITLE, `ชื่อแคปซูลต้องมีอย่างน้อย ${MIN_TITLE} ตัวอักษร`)
      .max(MAX_TITLE, `ชื่อแคปซูลยาวเกิน ${MAX_TITLE} ตัวอักษร`),
    teaser: z
      .string()
      .trim()
      .min(MIN_TEASER, `คำโปรยต้องมีอย่างน้อย ${MIN_TEASER} ตัวอักษร`)
      .max(MAX_TEASER, `คำโปรยยาวเกิน ${MAX_TEASER} ตัวอักษร`),
    category: z.enum(CATEGORIES),
    mood: z.enum(MOODS),
    tags: z.array(tagSchema).max(MAX_TAGS, `ใส่แท็กได้สูงสุด ${MAX_TAGS} แท็ก`),
    vessel: z.enum(VESSEL_KINDS),
    theme: z.enum(VESSEL_THEMES),
    visibility: z.enum(VISIBILITIES),
    unlockAt: z.number().int().positive(),
    expiresAt: z.number().int().positive().optional(),
    seriesId: z.string().min(1).optional(),
    pages: z
      .array(pageSchema)
      .min(1, 'ต้องมีอย่างน้อย 1 หน้า')
      .max(MAX_PAGES, `ใส่ได้สูงสุด ${MAX_PAGES} หน้า`),
  })
  .superRefine((value, ctx) => {
    const totalBlocks = value.pages.reduce((sum, page) => sum + page.blocks.length, 0)
    if (totalBlocks === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['pages'],
        message: 'ต้องมีเนื้อหาอย่างน้อย 1 บล็อกก่อนผนึก',
      })
    }
    if (totalBlocks > MAX_BLOCKS_TOTAL) {
      ctx.addIssue({
        code: 'custom',
        path: ['pages'],
        message: `ทั้งแคปซูลใส่ได้สูงสุด ${MAX_BLOCKS_TOTAL} บล็อก`,
      })
    }
    if (value.expiresAt !== undefined && value.expiresAt <= value.unlockAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['expiresAt'],
        message: 'วันสิ้นสุดต้องอยู่หลังวันเปิดเผยอย่างน้อย 1 นาที',
      })
    }
    const maxUnlock = addCalendarYears(now, 100)
    if (value.unlockAt > maxUnlock) {
      ctx.addIssue({
        code: 'custom',
        path: ['unlockAt'],
        message: 'เปิดเผยได้ไกลสุด 100 ปีปฏิทินนับจากวันนี้',
      })
    }
    const duplicateTags = value.tags.filter((tag, index) => value.tags.indexOf(tag) !== index)
    if (duplicateTags.length > 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['tags'],
        message: `มีแท็กซ้ำ: ${Array.from(new Set(duplicateTags)).join(', ')}`,
      })
    }
  })
}

export const capsuleDraftSchema = createCapsuleDraftSchema()

export type CapsuleDraftInput = z.input<typeof capsuleDraftSchema>
export type ValidatedCapsuleDraft = z.output<typeof capsuleDraftSchema>

export interface FieldError {
  path: string
  message: string
}

export function validateCapsuleDraft(value: unknown, now: number = Date.now()): {
  ok: boolean
  errors: FieldError[]
  data?: ValidatedCapsuleDraft
} {
  const result = createCapsuleDraftSchema(now).safeParse(value)
  if (result.success) return { ok: true, errors: [], data: result.data }
  const errors = result.error.issues.map((issue) => ({
    path: issue.path.join('.') || 'form',
    message: issue.message,
  }))
  return { ok: false, errors }
}

export const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'ชื่อผู้ใช้ต้องมีอย่างน้อย 3 ตัวอักษร')
  .max(24, 'ชื่อผู้ใช้ยาวเกิน 24 ตัวอักษร')
  .regex(/^[a-z0-9_]+$/, 'ใช้ได้เฉพาะ a-z, 0-9 และ _')

export const passwordSchema = z
  .string()
  .min(8, 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร')
  .max(72, 'รหัสผ่านต้องไม่เกิน 72 ตัวอักษร')

export const signUpSchema = z.object({
  handle: handleSchema,
  displayName: z.string().trim().min(1, 'ใส่ชื่อที่แสดง').max(40, 'ชื่อยาวเกิน 40 ตัวอักษร'),
  password: passwordSchema,
})

export const loginSchema = z.object({
  handle: handleSchema,
  password: z.string().min(1, 'ใส่รหัสผ่าน'),
})

export function validateUnlockWindow(
  createdAt: number,
  unlockAt: number,
  now: number,
): FieldError[] {
  const errors: FieldError[] = []
  if (!Number.isFinite(unlockAt)) {
    errors.push({ path: 'unlockAt', message: 'ต้องเลือกวันและเวลาที่จะเปิดเผย' })
    return errors
  }
  if (unlockAt < now - MINUTE) {
    errors.push({ path: 'unlockAt', message: 'เวลาที่จะเปิดเผยต้องอยู่ในอนาคต' })
  }
  if (unlockAt > maxSealWindowEnd(createdAt)) {
    errors.push({
      path: 'unlockAt',
      message: 'แคปซูลเปิดเผยได้ไกลสุด 100 ปีนับจากวันที่สร้าง',
    })
  }
  return errors
}

export function validateSealTimeRange(createdAt: number, unlockAt: number): FieldError[] {
  const errors: FieldError[] = []
  if (unlockAt <= createdAt) {
    errors.push({ path: 'unlockAt', message: 'เวลาที่จะเปิดเผยต้องอยู่หลังเวลาที่สร้าง' })
  }
  if (unlockAt > maxSealWindowEnd(createdAt)) {
    errors.push({ path: 'unlockAt', message: 'เกินขอบเขต 100 ปีปฏิทิน' })
  }
  return errors
}
