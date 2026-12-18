import { Link } from 'react-router-dom'
import { Icon } from '../../components/ui/Icon'

export function NotFoundPage({
  title = 'ไม่พบหน้าที่คุณตามหา',
  description = 'ลิงก์นี้อาจถูกพิมพ์ผิด หรือแคปซูลที่อ้างถึงถูกลบออกจากเครื่องนี้แล้ว',
}: {
  title?: string
  description?: string
}) {
  return (
    <div className="shell">
      <div className="not-found">
        <div>
          <p className="not-found__code" aria-hidden="true">
            404
          </p>
          <h1>{title}</h1>
          <p>{description}</p>
          <div className="row gap-3 wrap" style={{ justifyContent: 'center' }}>
            <Link to="/" className="btn btn--primary btn--md">
              กลับหน้าแรก
            </Link>
            <Link to="/explore" className="btn btn--outline btn--md">
              สำรวจแคปซูล
            </Link>
          </div>
          <p className="tiny dim" style={{ marginTop: '1.4rem' }}>
            <Icon name="globe" size={13} /> ลิงก์ทั้งหมดในต้นแบบนี้เป็น localhost — ใช้ได้เฉพาะเบราว์เซอร์นี้
          </p>
        </div>
      </div>
    </div>
  )
}
