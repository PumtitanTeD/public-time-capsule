import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useAsync, useDocumentTitle } from '../../lib/hooks'
import { formatDateTime } from '../../domain/time'
import { countDraft } from './draftUtils'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { Modal } from '../../components/ui/Modal'
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/Feedback'

export function DraftsPage() {
  useDocumentTitle('ฉบับร่าง')
  const { user, service, toast, refresh, version } = useApp()
  const navigate = useNavigate()
  const drafts = useAsync(
    async () => (user ? service.listDrafts(user.id) : []),
    [user?.id],
    version,
  )
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null)
  const [busy, setBusy] = useState(false)

  if (!user) {
    return (
      <div className="shell section">
        <EmptyState
          icon={<Icon name="user" size={28} />}
          title="ต้องเข้าสู่ระบบก่อน"
          description="ฉบับร่างผูกกับบัญชีในเครื่องนี้ เข้าสู่ระบบเพื่อดูฉบับร่างของคุณ"
          action={
            <Link to="/login" state={{ from: '/drafts' }} className="btn btn--primary btn--md">
              เข้าสู่ระบบ
            </Link>
          }
        />
      </div>
    )
  }

  const remove = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      await service.deleteDraft(user.id, deleting.id)
      toast({ title: 'ลบฉบับร่างแล้ว', tone: 'success' })
      setDeleting(null)
      drafts.reload()
      refresh()
    } catch (cause) {
      toast({
        title: 'ลบไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : undefined,
        tone: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page-enter">
      <div className="shell">
        <div className="page-head">
          <div>
            <h1>ฉบับร่างของฉัน</h1>
            <p>ฉบับร่างยังแก้ไขได้ทุกอย่าง และจะไม่ปรากฏที่ไหนจนกว่าจะผนึก</p>
          </div>
          <Link to="/create" className="btn btn--primary btn--md">
            <Icon name="plus" size={16} /> ผนึกแคปซูลใหม่
          </Link>
        </div>

        {drafts.error ? (
          <ErrorState message={drafts.error} retry={drafts.reload} />
        ) : drafts.loading ? (
          <PageLoader label="กำลังเปิดลิ้นชักฉบับร่าง…" />
        ) : (drafts.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Icon name="pencil" size={28} />}
            title="ยังไม่มีฉบับร่าง"
            description="เริ่มเขียนแคปซูลแรก — บันทึกอัตโนมัติระหว่างทาง และผนึกเมื่อพร้อม"
            action={
              <Link to="/create" className="btn btn--primary btn--md">
                เริ่มสร้างแคปซูล
              </Link>
            }
          />
        ) : (
          <div className="draft-list">
            {(drafts.data ?? []).map((draft) => {
              const counts = countDraft(draft.data)
              return (
                <div key={draft.id} className="draft-item">
                  <div className="draft-item__body">
                    <p className="draft-item__title">{draft.data.title || 'ฉบับร่างไม่มีชื่อ'}</p>
                    <p className="draft-item__meta small dim">
                      แก้ไขล่าสุด {formatDateTime(draft.updatedAt)} · {counts.pages} หน้า ·{' '}
                      {counts.blocks} บล็อก · {counts.media} สื่อ
                    </p>
                  </div>
                  <div className="row gap-2">
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={() => navigate(`/create/${draft.id}`)}
                      iconLeft={<Icon name="pencil" size={15} />}
                    >
                      แก้ไขต่อ
                    </Button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`ลบฉบับร่าง ${draft.data.title || 'ไม่มีชื่อ'}`}
                      onClick={() =>
                        setDeleting({ id: draft.id, title: draft.data.title || 'ฉบับร่างไม่มีชื่อ' })
                      }
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(deleting)}
        title="ลบฉบับร่างนี้?"
        description="สื่อที่แนบไว้และไม่ได้ใช้ที่อื่นจะถูกลบตามไปด้วย"
        onClose={() => setDeleting(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleting(null)} disabled={busy}>
              ยกเลิก
            </Button>
            <Button variant="danger" loading={busy} onClick={() => void remove()}>
              ลบฉบับร่าง
            </Button>
          </>
        }
      >
        <p>“{deleting?.title}” จะหายไปจากเครื่องนี้และกู้คืนไม่ได้</p>
      </Modal>
    </div>
  )
}
