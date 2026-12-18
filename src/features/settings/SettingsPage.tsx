import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useAsync, useDocumentTitle } from '../../lib/hooks'
import { formatBytes, formatDateTime, DAY, HOUR } from '../../domain/time'
import { DEMO_PASSWORD } from '../../services/crypto'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Modal } from '../../components/ui/Modal'
import { LabeledInput } from '../../components/ui/Field'
import { Countdown } from '../../components/ui/Countdown'

export function SettingsPage() {
  useDocumentTitle('ตั้งค่าและเครื่องมือ')
  const {
    user,
    auth,
    service,
    clock,
    preferences,
    setPreferences,
    refresh,
    version,
    toast,
    signOut,
    signInDemo,
    resync,
  } = useApp()
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmSignOut, setConfirmSignOut] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [customHours, setCustomHours] = useState('24')

  const demo = useAsync(() => auth.listDemoAccounts(), [], version)
  const usage = useAsync(
    async () => (user ? service.mediaUsage(user.id) : { bytes: 0, limit: 60 * 1024 * 1024, assets: [] }),
    [user?.id, version],
  )

  const setOffset = (ms: number) => {
    clock.setOffset(ms)
    refresh()
    toast({
      title: ms === 0 ? 'กลับสู่เวลาจริง' : 'ปรับเวลาจำลองแล้ว',
      description: ms === 0 ? undefined : `เวลาปัจจุบันในระบบ: ${formatDateTime(clock.now())}`,
      tone: ms === 0 ? 'success' : 'warn',
    })
  }

  const applyHours = () => {
    const hours = Number(customHours)
    if (!Number.isFinite(hours) || hours === 0) {
      toast({ title: 'ใส่จำนวนชั่วโมงเป็นตัวเลข', tone: 'warn' })
      return
    }
    setOffset(clock.offset + hours * HOUR)
  }

  const switchAccount = async (handle: string) => {
    try {
      const account = await signInDemo(handle)
      refresh()
      toast({ title: `สลับไปบัญชี ${account.displayName}`, tone: 'success' })
    } catch (cause) {
      toast({
        title: 'สลับบัญชีไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : undefined,
        tone: 'error',
      })
    }
  }

  const cleanupMedia = async () => {
    if (!user) return
    const removed = await service.cleanupOrphanMedia(user.id)
    usage.reload()
    toast({
      title: 'ล้างสื่อที่ไม่ถูกใช้งานแล้ว',
      description: `ลบ ${removed} ไฟล์ที่ไม่ได้อ้างถึงในฉบับร่างหรือแคปซูล`,
      tone: 'success',
    })
  }

  const reset = async () => {
    setResetting(true)
    try {
      await resync()
      setConfirmReset(false)
      toast({
        title: 'รีเซ็ตข้อมูลในเครื่องแล้ว',
        description: 'โหลดชุดข้อมูลตัวอย่างกลับมาใหม่พร้อมบัญชีตัวอย่าง',
        tone: 'success',
      })
    } catch (cause) {
      toast({
        title: 'รีเซ็ตไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : undefined,
        tone: 'error',
      })
    } finally {
      setResetting(false)
    }
  }

  const usagePercent = usage.data ? Math.min(100, (usage.data.bytes / usage.data.limit) * 100) : 0

  return (
    <div className="page-enter">
      <div className="shell">
        <div className="page-head">
          <div>
            <h1>ตั้งค่าและเครื่องมือทดสอบ</h1>
            <p>
              ทุกอย่างในหน้านี้ทำงานเฉพาะในเครื่องนี้ — เครื่องมือเวลาใช้สำหรับตรวจสถานะผนึก/เปิด
              โดยไม่แก้ไขข้อมูลของแคปซูล
            </p>
          </div>
        </div>

        <div className="settings-grid" style={{ paddingBottom: '4rem' }}>
          <section className="settings-card">
            <h2>บัญชีปัจจุบัน</h2>
            {user ? (
              <>
                <div className="row gap-3">
                  <Avatar user={user} size={46} />
                  <div>
                    <p style={{ color: 'var(--text)', fontWeight: 600 }}>{user.displayName}</p>
                    <p className="tiny dim">
                      @{user.handle} · {user.isDemo ? 'บัญชีตัวอย่าง' : 'บัญชีที่สร้างเอง'}
                    </p>
                  </div>
                </div>
                <p className="settings-row__hint">{user.bio}</p>
                <div className="row gap-2 wrap">
                  <Link to={`/u/${user.handle}`} className="btn btn--soft btn--sm">
                    ดูโปรไฟล์
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => setConfirmSignOut(true)}>
                    ออกจากระบบ
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p>ยังไม่ได้เข้าสู่ระบบ — เข้าใช้บัญชีตัวอย่างเพื่อทดลองทุกฟีเจอร์</p>
                <Link to="/login" className="btn btn--primary btn--sm">
                  เข้าสู่ระบบ
                </Link>
              </>
            )}
          </section>

          <section className="settings-card">
            <h2>การแสดงผลและเสียง</h2>
            <div className="settings-row">
              <div>
                <p className="settings-row__label">เสียงบรรยากาศ</p>
                <p className="settings-row__hint">ปิดไว้เป็นค่าเริ่มต้น และเล่นเฉพาะเมื่อคุณกดเปิด</p>
              </div>
              <Button
                variant={preferences.sound ? 'soft' : 'outline'}
                size="sm"
                onClick={() => setPreferences({ sound: !preferences.sound })}
                iconLeft={<Icon name={preferences.sound ? 'volume' : 'mute'} size={16} />}
              >
                {preferences.sound ? 'เปิดอยู่' : 'ปิดอยู่'}
              </Button>
            </div>
            <div className="settings-row">
              <div>
                <p className="settings-row__label">ลดการเคลื่อนไหว</p>
                <p className="settings-row__hint">
                  ปิดแอนิเมชัน 3D และการเปลี่ยนหน้าทั้งหมด (ค่าเริ่มต้นจะตามการตั้งค่าระบบ)
                </p>
              </div>
              <Button
                variant={preferences.reducedMotion ? 'soft' : 'outline'}
                size="sm"
                onClick={() => setPreferences({ reducedMotion: !preferences.reducedMotion })}
              >
                {preferences.reducedMotion ? 'เปิดอยู่' : 'ปิดอยู่'}
              </Button>
            </div>
            <div className="settings-row">
              <div>
                <p className="settings-row__label">Dev Mode</p>
                <p className="settings-row__hint">
                  เปิดปุ่ม “ดูตัวอย่างการเปิด” บนแคปซูลที่ยังผนึกของตัวเอง — ไม่แก้ข้อมูลใด ๆ
                </p>
              </div>
              <Button
                variant={preferences.devMode ? 'soft' : 'outline'}
                size="sm"
                onClick={() => setPreferences({ devMode: !preferences.devMode })}
              >
                {preferences.devMode ? 'เปิดอยู่' : 'ปิดอยู่'}
              </Button>
            </div>
          </section>

          <section className="settings-card settings-card--wide">
            <h2>Time Travel (เวลาจำลอง)</h2>
            <p>
              เวลาจริงเป็นค่าเริ่มต้น — การปรับเวลาจะติดป้าย <strong>SIMULATED TIME</strong> ไว้เสมอ
              และเปลี่ยนเฉพาะการคำนวณสถานะ ไม่แตะข้อมูลในฐานข้อมูล
            </p>
            <div className="row gap-3 wrap">
              <span className="time-travel__readout">{formatDateTime(clock.now())}</span>
              {clock.isSimulated ? (
                <span className="badge badge--amber">
                  SIMULATED · {clock.offset > 0 ? '+' : ''}
                  {(clock.offset / HOUR).toFixed(1)} ชั่วโมง
                </span>
              ) : (
                <span className="badge badge--mint">เวลาจริง</span>
              )}
            </div>
            <div className="time-travel">
              <Button variant="soft" size="sm" onClick={() => setOffset(clock.offset + HOUR)}>
                +1 ชั่วโมง
              </Button>
              <Button variant="soft" size="sm" onClick={() => setOffset(clock.offset + DAY)}>
                +1 วัน
              </Button>
              <Button variant="soft" size="sm" onClick={() => setOffset(clock.offset + 7 * DAY)}>
                +7 วัน
              </Button>
              <Button variant="soft" size="sm" onClick={() => setOffset(clock.offset + 30 * DAY)}>
                +30 วัน
              </Button>
              <Button variant="soft" size="sm" onClick={() => setOffset(clock.offset + 365 * DAY)}>
                +1 ปี
              </Button>
              <Button
                variant="soft"
                size="sm"
                onClick={() => setOffset(clock.offset + 10 * 365 * DAY)}
              >
                +10 ปี
              </Button>
              <Button variant="outline" size="sm" onClick={() => setOffset(clock.offset - DAY)}>
                −1 วัน
              </Button>
              <Button variant="outline" size="sm" onClick={() => setOffset(0)}>
                กลับเวลาจริง
              </Button>
            </div>
            <div className="row gap-2 wrap">
              <LabeledInput
                label="เลื่อนเอง (ชั่วโมง)"
                type="number"
                value={customHours}
                onChange={(event) => setCustomHours(event.target.value)}
                className="filter-select"
              />
              <Button variant="soft" size="sm" onClick={applyHours} style={{ alignSelf: 'end' }}>
                เลื่อนตามจำนวนนี้
              </Button>
            </div>
            {clock.isPreviewing ? (
              <div className="moderation-item">
                <Icon name="eye" size={16} />
                <span>
                  Preview Unlock เปิดอยู่ (ในหน่วยความจำ) —{' '}
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      clock.setPreview(null)
                      refresh()
                    }}
                  >
                    ปิดตัวอย่าง
                  </button>
                </span>
              </div>
            ) : null}
            <p className="tiny dim">
              การย้อนเวลาจะทำให้แคปซูลที่เปิดแล้วกลับไปอยู่ในสถานะผนึกอีกครั้ง —
              ลองย้อน −1 วันแล้วเปิดหน้าแคปซูลที่เพิ่งเปิดเพื่อตรวจสอบ
            </p>
          </section>

          <section className="settings-card">
            <h2>บัญชีตัวอย่าง (Demo Mode)</h2>
            <p>
              สลับบัญชีเพื่อตรวจสิทธิ์การมองเห็น รหัสผ่านของทุกบัญชีคือ{' '}
              <code>{DEMO_PASSWORD}</code> และถูกเก็บเป็นแฮช PBKDF2
            </p>
            <div className="demo-accounts">
              {demo.loading ? <p className="tiny dim">กำลังโหลด…</p> : null}
              {(demo.data ?? []).map((account) => (
                <div key={account.id} className="demo-account">
                  <Avatar user={account} size={34} />
                  <div className="demo-account__info">
                    <p className="demo-account__name">{account.displayName}</p>
                    <p className="tiny dim">@{account.handle}</p>
                  </div>
                  <Button
                    variant={user?.id === account.id ? 'ghost' : 'soft'}
                    size="sm"
                    disabled={user?.id === account.id}
                    onClick={() => void switchAccount(account.handle)}
                  >
                    {user?.id === account.id ? 'กำลังใช้' : 'สลับ'}
                  </Button>
                </div>
              ))}
            </div>
            <Link to="/login" className="btn btn--ghost btn--sm">
              ไปหน้าเข้าสู่ระบบ
            </Link>
          </section>

          <section className="settings-card">
            <h2>พื้นที่จัดเก็บในเครื่อง</h2>
            <p>
              สื่อทั้งหมดเก็บเป็น Blob ใน IndexedDB ของเบราว์เซอร์นี้ จำกัด{' '}
              {formatBytes(usage.data?.limit ?? 0)} ต่อบัญชี
            </p>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${usagePercent}%` }} />
            </div>
            <p className="tiny dim">
              ใช้อยู่ {formatBytes(usage.data?.bytes ?? 0)} · {usage.data?.assets.length ?? 0} ไฟล์
            </p>
            <div className="row gap-2 wrap">
              <Button variant="soft" size="sm" onClick={() => void cleanupMedia()} disabled={!user}>
                ล้างสื่อที่ไม่ได้ใช้
              </Button>
              <Button variant="ghost" size="sm" onClick={() => usage.reload()}>
                รีเฟรช
              </Button>
            </div>
          </section>

          <section className="settings-card settings-card--wide">
            <h2>ข้อมูลตัวอย่างและการรีเซ็ต</h2>
            <p>
              ชุดข้อมูลตัวอย่างมี 18 แคปซูลจาก 3 ผู้สร้าง พร้อม 2 ซีรีส์ และบัญชีตัวอย่าง 4 บัญชี
              — การรีเซ็ตจะลบทุกอย่างในเครื่องนี้แล้วโหลดชุดตัวอย่างกลับมาใหม่
            </p>
            <div className="settings-row">
              <div>
                <p className="settings-row__label">โหลดข้อมูลตัวอย่างใหม่ / ล้างข้อมูลทั้งหมด</p>
                <p className="settings-row__hint">
                  ลบแคปซูล ฉบับร่าง สื่อ บัญชี และรีแอ็กชันทั้งหมดในเบราว์เซอร์นี้ (ย้อนกลับไม่ได้)
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={() => setConfirmReset(true)}>
                รีเซ็ตข้อมูลในเครื่อง
              </Button>
            </div>
          </section>
        </div>

        {user && clock.isPreviewing ? (
          <div className="sealed-panel" style={{ marginBottom: '3rem' }}>
            <span className="sealed-panel__label">
              <Icon name="eye" size={16} /> Preview Unlock ทำงานอยู่
            </span>
            <p className="sealed-panel__note">
              เวลาที่เห็นในระบบถูกเลื่อนชั่วคราวเพื่อดูตัวอย่างการเปิด — ข้อมูลไม่ถูกบันทึก
              และจะหายเมื่อโหลดหน้าใหม่
            </p>
            <Countdown target={clock.now() + 60_000} compact />
          </div>
        ) : null}
      </div>

      <Modal
        open={confirmSignOut}
        title="ออกจากระบบ?"
        description="ข้อมูลยังอยู่ในเครื่อง และเข้าใหม่ได้ทุกเมื่อ"
        onClose={() => setConfirmSignOut(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmSignOut(false)}>
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                await signOut()
                setConfirmSignOut(false)
                toast({ title: 'ออกจากระบบแล้ว', tone: 'info' })
              }}
            >
              ออกจากระบบ
            </Button>
          </>
        }
      >
        <p>คุณจะกลับไปเป็นผู้เยี่ยมชม และยังอ่านแคปซูลสาธารณะที่เปิดแล้วได้ตามเดิม</p>
      </Modal>

      <Modal
        open={confirmReset}
        title="รีเซ็ตข้อมูลทั้งหมดในเครื่อง?"
        description="การกระทำนี้ย้อนกลับไม่ได้"
        onClose={() => setConfirmReset(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReset(false)} disabled={resetting}>
              ยกเลิก
            </Button>
            <Button variant="danger" loading={resetting} onClick={() => void reset()}>
              ยืนยันรีเซ็ต
            </Button>
          </>
        }
      >
        <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', paddingLeft: '1.1rem', listStyle: 'disc' }}>
          <li>แคปซูลทุกใบที่คุณสร้าง (รวมที่ผนึกแล้ว) จะถูกลบ</li>
          <li>ฉบับร่าง สื่อที่อัปโหลด และบัญชีที่สมัครเองจะถูกลบ</li>
          <li>รีแอ็กชัน การติดตาม และการตั้งค่าเวลาจำลองจะถูกล้าง</li>
          <li>ระบบจะโหลดชุดข้อมูลตัวอย่างกลับมาให้ใหม่</li>
        </ul>
      </Modal>
    </div>
  )
}
