import { Link } from 'react-router-dom'
import { Icon } from '../ui/Icon'

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell site-footer__inner">
        <div className="site-footer__brand">
          <span className="brand__mark" aria-hidden="true">
            <Icon name="orbit" size={22} />
          </span>
          <div>
            <p className="site-footer__name">Public Time Capsule</p>
            <p className="small dim">
              ต้นแบบท้องถิ่น 100% — ข้อมูลอยู่ใน IndexedDB ของเบราว์เซอร์เครื่องนี้เท่านั้น
            </p>
          </div>
        </div>
        <nav className="site-footer__links" aria-label="ลิงก์ท้ายเว็บ">
          <Link to="/explore">สำรวจ</Link>
          <Link to="/timeline">ไทม์ไลน์</Link>
          <Link to="/series">ซีรีส์</Link>
          <Link to="/about">ข้อจำกัดความปลอดภัย</Link>
          <Link to="/settings">ตั้งค่า &amp; เครื่องมือ</Link>
        </nav>
        <p className="site-footer__note tiny">
          ไม่มีการเชื่อมต่อคลาวด์ ไม่มีบัญชีออนไลน์ ไม่มี analytics — และไม่มีการอ้างว่าระบบนี้
          ป้องกันการอ่านข้อมูลจาก DevTools ได้
        </p>
      </div>
    </footer>
  )
}
