import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useAsync, useDocumentTitle } from '../../lib/hooks'
import { DEMO_PASSWORD } from '../../services/crypto'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { LabeledInput } from '../../components/ui/Field'
import { Icon } from '../../components/ui/Icon'

export function LoginPage() {
  useDocumentTitle('เข้าสู่ระบบ')
  const { auth, signIn, signInDemo, user, toast, version } = useApp()
  const navigate = useNavigate()
  const location = useLocation()
  const target = (location.state as { from?: string } | null)?.from ?? '/'
  const [handle, setHandle] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const demo = useAsync(() => auth.listDemoAccounts(), [], version)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const account = await signIn(handle, password)
      toast({ title: `ยินดีต้อนรับ ${account.displayName}`, tone: 'success' })
      navigate(target, { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'เข้าสู่ระบบไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  const signInWithDemo = async (demoHandle: string) => {
    setBusy(true)
    setError(null)
    try {
      const account = await signInDemo(demoHandle)
      toast({
        title: `เข้าสู่ระบบเป็น ${account.displayName}`,
        description: 'บัญชีตัวอย่างใช้รหัสผ่านที่กำหนดไว้และถูกแฮชในเครื่อง',
        tone: 'success',
      })
      navigate(target, { replace: true })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'เข้าสู่ระบบด้วยบัญชีตัวอย่างไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="shell">
      <div className="auth-shell">
        <form className="auth-card" onSubmit={submit} noValidate>
          <h1>เข้าสู่ระบบ</h1>
          <p className="small muted">
            บัญชีทั้งหมดอยู่ในเครื่องนี้ — หากยังไม่มีบัญชี สมัครได้ในไม่กี่วินาที
          </p>

          {user ? (
            <div className="moderation-item moderation-item--ok">
              <Icon name="check" size={16} />
              <span>
                คุณเข้าสู่ระบบอยู่แล้วในชื่อ {user.displayName} —{' '}
                <Link to={`/u/${user.handle}`}>ไปที่โปรไฟล์</Link>
              </span>
            </div>
          ) : null}

          {error ? (
            <p className="field__error" role="alert">
              {error}
            </p>
          ) : null}

          <LabeledInput
            label="ชื่อผู้ใช้"
            placeholder="เช่น maikanok"
            value={handle}
            autoComplete="username"
            required
            onChange={(event) => setHandle(event.target.value)}
          />
          <LabeledInput
            label="รหัสผ่าน"
            type="password"
            placeholder="อย่างน้อย 8 ตัวอักษร"
            value={password}
            autoComplete="current-password"
            required
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button type="submit" size="lg" block loading={busy} iconLeft={<Icon name="unlock" size={17} />}>
            เข้าสู่ระบบ
          </Button>
          <p className="auth-switch">
            ยังไม่มีบัญชี? <Link to="/signup">สมัครบัญชีจำลอง</Link>
          </p>
          <p className="tiny dim">
            รหัสผ่านถูกแฮชด้วย PBKDF2-SHA256 + salt ก่อนเก็บใน IndexedDB — ไม่มีการเก็บ plain text
            แต่ข้อมูลยังอยู่ในเครื่องนี้เท่านั้น
          </p>
        </form>

        <aside className="auth-aside">
          <h2>บัญชีตัวอย่างในเครื่อง</h2>
          <p>
            ทั้งสามบัญชีมีแคปซูลอยู่แล้ว ใช้ดูสถานะผนึก/เปิด และทดลองรีแอ็กชันได้ทันที
            รหัสผ่านของทุกบัญชีคือ <code>{DEMO_PASSWORD}</code>
          </p>
          <div className="demo-accounts">
            {demo.loading ? <p className="small dim">กำลังโหลดบัญชี…</p> : null}
            {(demo.data ?? []).map((account) => (
              <div key={account.id} className="demo-account">
                <Avatar user={account} size={36} />
                <div className="demo-account__info">
                  <p className="demo-account__name">{account.displayName}</p>
                  <p className="tiny dim">@{account.handle}</p>
                </div>
                <Button
                  variant="soft"
                  size="sm"
                  disabled={busy}
                  onClick={() => void signInWithDemo(account.handle)}
                >
                  เข้าใช้
                </Button>
              </div>
            ))}
          </div>
          <p className="tiny dim">
            การเข้าใช้บัญชีตัวอย่างยังผ่านกระบวนการตรวจรหัสผ่านจริงในเครื่อง ไม่ใช่การข้ามระบบสิทธิ์
          </p>
        </aside>
      </div>
    </div>
  )
}
