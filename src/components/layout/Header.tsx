import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useApp } from '../../app/AppProviders'
import { Avatar } from '../ui/Avatar'
import { ButtonLink } from '../ui/Button'
import { Icon } from '../ui/Icon'
import type { IconName } from '../ui/Icon'

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" fill="none" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="7.2" stroke="currentColor" strokeWidth="1.5" />
      <ellipse
        cx="16"
        cy="16"
        rx="13.4"
        ry="5.2"
        transform="rotate(-24 16 16)"
        stroke="currentColor"
        strokeWidth="1.1"
        opacity="0.72"
      />
      <circle cx="26.4" cy="9.6" r="1.8" fill="currentColor" />
    </svg>
  )
}

const NAV: { to: string; label: string; icon: IconName }[] = [
  { to: '/explore', label: 'สำรวจ', icon: 'search' },
  { to: '/timeline', label: 'ไทม์ไลน์', icon: 'calendar' },
  { to: '/random', label: 'สุ่มค้นพบ', icon: 'shuffle' },
  { to: '/series', label: 'ซีรีส์', icon: 'layers' },
]

export function Header() {
  const { user, signOut, clock, motionEnabled, ambient, toast } = useApp()
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const accountRef = useRef<HTMLDivElement | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const handleSignOut = async () => {
    await signOut()
    setAccountOpen(false)
    setMenuOpen(false)
    toast({ title: 'ออกจากระบบแล้ว', description: 'ข้อมูลทั้งหมดยังอยู่ในเครื่องนี้', tone: 'info' })
    navigate('/')
  }

  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <Link to="/" className="brand" aria-label="Public Time Capsule — หน้าแรก">
          <span className="brand__mark" aria-hidden="true">
            <BrandMark />
          </span>
          <span className="brand__text">
            <span className="brand__name">Time Capsule</span>
            <span className="brand__sub">ผนึกความทรงจำถึงอนาคต</span>
          </span>
        </Link>

        <nav className="site-nav" aria-label="เมนูหลัก">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} className="site-nav__link">
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="site-header__actions">
          {clock.isSimulated || clock.isPreviewing ? (
            <span className="time-flag" title="เวลาจำลองถูกเปิดอยู่">
              <Icon name="clock" size={14} />
              เวลาจำลอง
            </span>
          ) : null}
          <button
            type="button"
            className="icon-btn"
            onClick={ambient.toggle}
            aria-pressed={ambient.playing}
            aria-label={ambient.playing ? 'ปิดเสียงบรรยากาศ' : 'เปิดเสียงบรรยากาศ'}
            title={ambient.playing ? 'ปิดเสียงบรรยากาศ' : 'เปิดเสียงบรรยากาศ (ปิดไว้เป็นค่าเริ่มต้น)'}
          >
            <Icon name={ambient.playing ? 'volume' : 'mute'} size={19} />
          </button>

          {user ? (
            <div className="account" ref={accountRef}>
              <button
                type="button"
                className="account__trigger"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => setAccountOpen((value) => !value)}
              >
                <Avatar user={user} size={32} />
                <span className="account__name">{user.displayName}</span>
                <Icon name="chevron-down" size={15} />
              </button>
              <AnimatePresence>
                {accountOpen ? (
                  <motion.div
                    className="account__menu"
                    role="menu"
                    initial={motionEnabled ? { opacity: 0, y: -6 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    exit={motionEnabled ? { opacity: 0, y: -4 } : { opacity: 0 }}
                    transition={{ duration: 0.16 }}
                  >
                    <Link role="menuitem" to={`/u/${user.handle}`} onClick={() => setAccountOpen(false)}>
                      <Icon name="user" size={17} /> โปรไฟล์ของฉัน
                    </Link>
                    <Link role="menuitem" to="/drafts" onClick={() => setAccountOpen(false)}>
                      <Icon name="pencil" size={17} /> ฉบับร่าง
                    </Link>
                    <Link role="menuitem" to="/settings" onClick={() => setAccountOpen(false)}>
                      <Icon name="settings" size={17} /> ตั้งค่า &amp; เครื่องมือ
                    </Link>
                    <button role="menuitem" type="button" onClick={handleSignOut}>
                      <Icon name="logout" size={17} /> ออกจากระบบ
                    </button>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : (
            <Link to="/login" className="btn btn--ghost btn--sm btn--anchor">
              เข้าสู่ระบบ
            </Link>
          )}

          <ButtonLink to="/create" size="sm" iconLeft={<Icon name="plus" size={16} />}>
            ผนึกแคปซูล
          </ButtonLink>

          <button
            type="button"
            className="icon-btn menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            aria-label={menuOpen ? 'ปิดเมนู' : 'เปิดเมนู'}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} size={22} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            id="mobile-nav"
            className="mobile-nav"
            ref={menuRef}
            initial={motionEnabled ? { opacity: 0, height: 0 } : false}
            animate={{ opacity: 1, height: 'auto' }}
            exit={motionEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="shell mobile-nav__inner">
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="mobile-nav__link"
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon name={item.icon} size={19} />
                  {item.label}
                </NavLink>
              ))}
              <Link to="/drafts" className="mobile-nav__link" onClick={() => setMenuOpen(false)}>
                <Icon name="pencil" size={19} /> ฉบับร่างของฉัน
              </Link>
              <Link to="/settings" className="mobile-nav__link" onClick={() => setMenuOpen(false)}>
                <Icon name="settings" size={19} /> ตั้งค่า
              </Link>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  )
}
