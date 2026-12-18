import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useDocumentTitle } from '../../lib/hooks'
import { Button } from '../../components/ui/Button'
import { LabeledInput } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'
import { validateCapsuleSignup } from './authValidation'

export function SignUpPage() {
  useDocumentTitle('สมัครบัญชีจำลอง')
  const { signUp, toast } = useApp()
  const navigate = useNavigate()
  const [handle, setHandle] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const localErrors = validateCapsuleSignup({ handle, displayName, password, confirm })
    if (localErrors) {
      setError(localErrors)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const account = await signUp({ handle, displayName, password })
      toast({
        title: `สร้างบัญชี ${account.displayName} แล้ว`,
        description: 'บัญชีนี้อยู่ในเครื่องนี้เท่านั้น',
        tone: 'success',
      })
      navigate(`/u/${account.handle}`, { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'สมัครไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="shell">
      <div className="auth-shell">
        <form className="auth-card" onSubmit={submit} noValidate>
          <h1>สมัครบัญชีจำลอง</h1>
          <p className="small muted">
            ไม่ต้องใช้อีเมล ไม่มีการยืนยันตัวตน — บัญชีนี้ใช้ในเบราว์เซอร์นี้เท่านั้น
          </p>

          {error ? (
            <p className="field__error" role="alert">
              {error}
            </p>
          ) : null}

          <LabeledInput
            label="ชื่อผู้ใช้ (ภาษาอังกฤษ)"
            placeholder="เช่น stardust_keeper"
            value={handle}
            autoComplete="username"
            required
            hint="a-z, 0-9 และ _ ความยาว 3–24 ตัวอักษร"
            onChange={(event) => setHandle(event.target.value)}
          />
          <LabeledInput
            label="ชื่อที่แสดง"
            placeholder="เช่น มายา ผู้เก็บดาว"
            value={displayName}
            required
            maxLength={40}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          <LabeledInput
            label="รหัสผ่าน"
            type="password"
            value={password}
            autoComplete="new-password"
            required
            hint="อย่างน้อย 8 ตัวอักษร — เก็บเป็นแฮช PBKDF2 ไม่ใช่ข้อความตรง"
            onChange={(event) => setPassword(event.target.value)}
          />
          <LabeledInput
            label="ยืนยันรหัสผ่าน"
            type="password"
            value={confirm}
            autoComplete="new-password"
            required
            onChange={(event) => setConfirm(event.target.value)}
          />
          <Button type="submit" size="lg" block loading={busy} iconLeft={<Icon name="star" size={17} />}>
            สร้างบัญชี
          </Button>
          <p className="auth-switch">
            มีบัญชีอยู่แล้ว? <Link to="/login">เข้าสู่ระบบ</Link>
          </p>
        </form>

        <aside className="auth-aside">
          <h2>บัญชีนี้ทำอะไรได้</h2>
          <ul className="prose" style={{ gap: '0.6rem' }}>
            <li>ผนึกแคปซูลของตัวเอง พร้อมรูป เสียง วิดีโอ และไฟล์</li>
            <li>ตั้งเวลาผนึกได้ไกลสุด 100 ปีปฏิทิน และกำหนดวันสิ้นสุดได้</li>
            <li>กดรีแอ็กชัน ติดตามผู้สร้างคนอื่น และสร้างซีรีส์ของตัวเอง</li>
            <li>สลับบัญชีจำลองเพื่อทดสอบสิทธิ์ได้ทุกเมื่อ</li>
          </ul>
          <p className="tiny dim">
            หมายเหตุ: ต้นแบบนี้เก็บข้อมูลใน IndexedDB และไม่มีการกู้คืนบัญชี
            หากล้างข้อมูลเบราว์เซอร์ บัญชีจะหายไปพร้อมแคปซูล
          </p>
        </aside>
      </div>
    </div>
  )
}
