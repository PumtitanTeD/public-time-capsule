import { useApp } from '../../app/AppProviders'
import { formatDateTime } from '../../domain/time'
import { Icon } from '../ui/Icon'

export function TimeBanners() {
  const { clock, refresh, toast } = useApp()

  const resetTime = () => {
    clock.setOffset(0)
    clock.setPreview(null)
    refresh()
    toast({ title: 'กลับสู่เวลาจริงแล้ว', tone: 'success' })
  }

  return (
    <div className="time-banners" aria-live="polite">
      {clock.isSimulated ? (
        <div className="time-banner time-banner--simulated" role="status">
          <span className="time-banner__tag">SIMULATED TIME</span>
          <span>
            เวลาจำลอง: <strong>{formatDateTime(clock.now())}</strong>{' '}
            <span className="dim">
              ({clock.offset > 0 ? '+' : ''}
              {(clock.offset / 3600000).toFixed(1)} ชั่วโมงจากเวลาจริง)
            </span>
          </span>
          <button type="button" className="time-banner__action" onClick={resetTime}>
            <Icon name="refresh" size={14} /> กลับเวลาจริง
          </button>
        </div>
      ) : null}
      {clock.isPreviewing ? (
        <div className="time-banner time-banner--preview" role="status">
          <span className="time-banner__tag">PREVIEW UNLOCK</span>
          <span>กำลังดูตัวอย่างการเปิดแคปซูล — ข้อมูลไม่ถูกแก้ไขและจะหายเมื่อโหลดหน้าใหม่</span>
          <button
            type="button"
            className="time-banner__action"
            onClick={() => {
              clock.setPreview(null)
              refresh()
            }}
          >
            <Icon name="close" size={14} /> ปิดตัวอย่าง
          </button>
        </div>
      ) : null}
    </div>
  )
}
