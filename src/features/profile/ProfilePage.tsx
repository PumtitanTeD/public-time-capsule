import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useServiceQuery } from '../../lib/useService'
import { useDocumentTitle } from '../../lib/hooks'
import type { VesselTheme } from '../../domain/types'
import { THEME_LABELS } from '../../domain/labels'
import { Avatar } from '../../components/ui/Avatar'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Modal } from '../../components/ui/Modal'
import { LabeledInput, LabeledSelect, LabeledTextArea } from '../../components/ui/Field'
import { CapsuleCard } from '../../components/capsule/CapsuleCard'
import { FollowButton } from '../../components/capsule/FollowButton'
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/Feedback'
import { NotFoundPage } from '../about/NotFoundPage'

export function ProfilePage() {
  const { handle = '' } = useParams()
  const { user, clock, auth, setUser, refresh, toast } = useApp()
  const now = clock.now()
  const { data, loading, error, reload } = useServiceQuery(
    (svc) => svc.getProfile(handle, user?.id ?? null),
    [handle, user?.id],
  )
  useDocumentTitle(data?.user.displayName ?? 'โปรไฟล์')

  const [editOpen, setEditOpen] = useState(false)
  const [form, setForm] = useState({ displayName: '', bio: '', coverTone: 'midnight-violet' as VesselTheme })
  const [saving, setSaving] = useState(false)

  if (loading) {
    return (
      <div className="shell section">
        <PageLoader label="กำลังเปิดโปรไฟล์…" />
      </div>
    )
  }
  if (error) {
    return (
      <div className="shell section">
        <ErrorState message={error} retry={reload} />
      </div>
    )
  }
  if (!data) {
    return <NotFoundPage title="ไม่พบผู้สร้างคนนี้" description="ชื่อผู้ใช้นี้อาจไม่ถูกต้อง หรือบัญชีถูกลบจากเครื่องนี้แล้ว" />
  }

  const { user: profileUser, capsules, followers, following, isFollowing, isSelf } = data
  const tone = THEME_LABELS[profileUser.coverTone]

  const openEdit = () => {
    setForm({
      displayName: profileUser.displayName,
      bio: profileUser.bio,
      coverTone: profileUser.coverTone,
    })
    setEditOpen(true)
  }

  const saveProfile = async () => {
    if (!user) return
    if (!form.displayName.trim()) {
      toast({ title: 'ใส่ชื่อที่แสดงด้วย', tone: 'warn' })
      return
    }
    setSaving(true)
    try {
      const updated = await auth.updateProfile(user.id, {
        displayName: form.displayName.trim(),
        bio: form.bio.trim(),
        coverTone: form.coverTone,
      })
      setUser(updated)
      refresh()
      reload()
      setEditOpen(false)
      toast({ title: 'อัปเดตโปรไฟล์แล้ว', tone: 'success' })
    } catch (cause) {
      toast({
        title: 'บันทึกโปรไฟล์ไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : undefined,
        tone: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-enter">
      <div className="shell">
        <section className="profile-head">
          <div
            className="profile-head__cover"
            style={{
              backgroundImage: `radial-gradient(120% 150% at 10% 0%, ${tone.swatch[0]}66, transparent 62%), linear-gradient(120deg, ${tone.swatch[1]}, ${tone.swatch[2]})`,
            }}
            aria-hidden="true"
          />
          <div className="profile-head__body">
            <div className="profile-head__avatar-row">
              <span className="profile-head__avatar">
                <Avatar user={profileUser} size={88} />
              </span>
              <div className="row gap-2 wrap">
                {isSelf ? (
                  <>
                    <Button variant="soft" size="sm" onClick={openEdit} iconLeft={<Icon name="pencil" size={15} />}>
                      แก้ไขโปรไฟล์
                    </Button>
                    <Link to="/drafts" className="btn btn--ghost btn--sm">
                      ฉบับร่าง
                    </Link>
                    <Link to="/create" className="btn btn--primary btn--sm">
                      <Icon name="plus" size={15} /> แคปซูลใหม่
                    </Link>
                  </>
                ) : (
                  <FollowButton target={profileUser} initialFollowing={isFollowing} />
                )}
              </div>
            </div>
            <div>
              <h1 className="profile-head__name">{profileUser.displayName}</h1>
              <p className="profile-head__handle">
                @{profileUser.handle}
                {profileUser.isDemo ? ' · บัญชีตัวอย่าง' : ''}
              </p>
            </div>
            <p className="profile-head__bio">{profileUser.bio || 'ยังไม่ได้เขียน bio'}</p>
            <div className="profile-stats">
              <span>
                <b>{capsules.length}</b> แคปซูล
              </span>
              <span>
                <b>{followers}</b> ผู้ติดตาม
              </span>
              <span>
                <b>{following}</b> กำลังติดตาม
              </span>
              <span className="dim">เข้าร่วมเมื่อ {new Date(profileUser.createdAt).toLocaleDateString('th-TH-u-ca-gregory')}</span>
            </div>
          </div>
        </section>

        <section className="section section--tight" style={{ paddingBottom: '3.5rem' }}>
          <div className="section-head">
            <div>
              <h2>แคปซูลของ {profileUser.displayName}</h2>
              <p>
                {isSelf
                  ? 'รวมแคปซูลส่วนตัวและที่ไม่ระบุในหน้าค้นพบด้วย — มีเพียงคุณที่เห็นรายการเหล่านี้'
                  : 'แสดงเฉพาะแคปซูลที่คุณมีสิทธิ์เห็น'}
              </p>
            </div>
          </div>

          {capsules.length === 0 ? (
            <EmptyState
              icon={<Icon name="orbit" size={28} />}
              title={isSelf ? 'ยังไม่มีแคปซูล' : 'ผู้สร้างคนนี้ยังไม่มีแคปซูลที่คุณเห็นได้'}
              description={
                isSelf
                  ? 'เริ่มผนึกแคปซูลแรกของคุณ — ใช้เวลาสักครู่เดียว'
                  : 'แคปซูลส่วนตัวหรือที่ยังไม่เปิดจะไม่แสดงในโปรไฟล์สาธารณะ'
              }
              action={
                isSelf ? (
                  <Link to="/create" className="btn btn--primary btn--md">
                    ผนึกแคปซูลแรก
                  </Link>
                ) : null
              }
            />
          ) : (
            <div className="profile-grid">
              {capsules.map((capsule) => (
                <CapsuleCard key={capsule.id} capsule={capsule} owner={profileUser} now={now} />
              ))}
            </div>
          )}
        </section>
      </div>

      <Modal
        open={editOpen}
        title="แก้ไขโปรไฟล์"
        description="ข้อมูลนี้เก็บในเครื่องนี้เท่านั้น"
        onClose={() => setEditOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)} disabled={saving}>
              ยกเลิก
            </Button>
            <Button loading={saving} onClick={() => void saveProfile()}>
              บันทึก
            </Button>
          </>
        }
      >
        <div className="stack gap-4">
          <LabeledInput
            label="ชื่อที่แสดง"
            value={form.displayName}
            maxLength={40}
            onChange={(event) => setForm({ ...form, displayName: event.target.value })}
          />
          <LabeledTextArea
            label="bio"
            value={form.bio}
            rows={4}
            maxLength={240}
            hint={`${form.bio.length}/240`}
            onChange={(event) => setForm({ ...form, bio: event.target.value })}
          />
          <LabeledSelect
            label="โทนสีปก"
            value={form.coverTone}
            onChange={(event) => setForm({ ...form, coverTone: event.target.value as VesselTheme })}
          >
            {(Object.keys(THEME_LABELS) as VesselTheme[]).map((theme) => (
              <option key={theme} value={theme}>
                {THEME_LABELS[theme].th}
              </option>
            ))}
          </LabeledSelect>
          <p className="tiny dim">
            รูปโปรไฟล์ถูกวาดจากตัวอักษรและสีของคุณโดยอัตโนมัติ — ต้นแบบนี้ยังไม่อัปโหลดรูปโปรไฟล์
          </p>
        </div>
      </Modal>
    </div>
  )
}
