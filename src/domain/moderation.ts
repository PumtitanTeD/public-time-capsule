/**
 * Local-only moderation heuristics.
 *
 * IMPORTANT: this module performs string matching, file-type/size checks and
 * simple anomaly detection on the client. It is NOT an AI classifier: it does
 * not "understand" images, audio or video, and the product UI must never claim
 * that it does. See docs/SECURITY_LIMITATIONS.md.
 */

export type ModerationLevel = 'ok' | 'warn'

export interface ModerationFinding {
  level: ModerationLevel
  code: string
  message: string
}

export interface ModerationReport {
  level: ModerationLevel
  findings: ModerationFinding[]
}

/** A tiny, transparent, editable word list — not a safety guarantee. */
const FLAGGED_TERMS = [
  'เลขบัญชี',
  'บัตรประชาชน',
  'รหัสผ่าน',
  'password',
  'เลขหลังบัตร',
  'ที่อยู่จัดส่ง',
]

const SUSPICIOUS_FILE_EXTENSIONS = ['.exe', '.bat', '.cmd', '.msi', '.scr', '.ps1', '.vbs', '.js']

export function scanText(text: string, path: string): ModerationFinding[] {
  const findings: ModerationFinding[] = []
  const trimmed = text.trim()
  if (!trimmed) {
    findings.push({
      level: 'warn',
      code: 'empty-text',
      message: `${path}: บล็อกข้อความว่างเปล่า`,
    })
  }
  const digitsOnly = trimmed.replace(/[^0-9]/g, '')
  if (digitsOnly.length >= 13 && /^[0-9\s-]+$/.test(trimmed)) {
    findings.push({
      level: 'warn',
      code: 'possible-id-number',
      message: `${path}: ข้อความดูเหมือนเลขบัตรหรือเลขบัญชี — โปรดตรวจก่อนผนึก`,
    })
  }
  const lower = trimmed.toLowerCase()
  for (const term of FLAGGED_TERMS) {
    if (lower.includes(term.toLowerCase())) {
      findings.push({
        level: 'warn',
        code: 'sensitive-term',
        message: `${path}: พบคำที่อาจเป็นข้อมูลส่วนตัว ("${term}")`,
      })
      break
    }
  }
  if (/(https?:\/\/|www\.)/i.test(trimmed)) {
    findings.push({
      level: 'warn',
      code: 'external-link',
      message: `${path}: มีลิงก์ภายนอก — เว็บนี้ไม่โหลดเนื้อหาภายนอก`,
    })
  }
  return findings
}

export function scanFileName(fileName: string): ModerationFinding[] {
  const lower = fileName.toLowerCase()
  const hit = SUSPICIOUS_FILE_EXTENSIONS.find((ext) => lower.endsWith(ext))
  if (!hit) return []
  return [
    {
      level: 'warn',
      code: 'risky-extension',
      message: `ไฟล์ "${fileName}" เป็นชนิดที่อาจเป็นอันตราย (${hit}) — เก็บได้แต่จะไม่ถูกเปิดอัตโนมัติ`,
    },
  ]
}

export function summarizeReport(findings: ModerationFinding[]): ModerationReport {
  return { level: findings.some((f) => f.level === 'warn') ? 'warn' : 'ok', findings }
}
