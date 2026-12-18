import { handleSchema, passwordSchema } from '../../domain/validation'

export function validateCapsuleSignup(input: {
  handle: string
  displayName: string
  password: string
  confirm: string
}): string | null {
  const handle = handleSchema.safeParse(input.handle)
  if (!handle.success) return handle.error.issues[0]?.message ?? 'ชื่อผู้ใช้ไม่ถูกต้อง'
  if (!input.displayName.trim()) return 'ใส่ชื่อที่แสดง'
  if (input.displayName.trim().length > 40) return 'ชื่อที่แสดงยาวเกิน 40 ตัวอักษร'
  const password = passwordSchema.safeParse(input.password)
  if (!password.success) return password.error.issues[0]?.message ?? 'รหัสผ่านไม่ถูกต้อง'
  if (input.password !== input.confirm) return 'รหัสผ่านทั้งสองช่องไม่ตรงกัน'
  return null
}
