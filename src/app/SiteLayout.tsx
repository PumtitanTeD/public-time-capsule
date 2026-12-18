import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Header } from '../components/layout/Header'
import { Footer } from '../components/layout/Footer'
import { TimeBanners } from '../components/layout/TimeBanners'
import { CosmicBackdrop } from '../components/layout/CosmicBackdrop'
import { useApp } from './AppProviders'
import { PageLoader } from '../components/ui/Feedback'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [pathname])
  return null
}

export function SiteLayout({ children }: { children?: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main">
        ข้ามไปยังเนื้อหาหลัก
      </a>
      <CosmicBackdrop />
      <ScrollToTop />
      <Header />
      <TimeBanners />
      <main id="main" tabIndex={-1}>
        {children ?? <Outlet />}
      </main>
      <Footer />
    </>
  )
}

/** Blocks rendering until the local seed and session restore have finished. */
export function AppGate({ children }: { children: ReactNode }) {
  const { ready, bootError } = useApp()
  if (bootError) {
    return (
      <div className="shell" style={{ paddingBlock: '4rem' }}>
        <div className="panel panel--pad" role="alert">
          <h1>เปิดฐานข้อมูลในเครื่องไม่สำเร็จ</h1>
          <p className="muted" style={{ marginTop: '0.8rem' }}>
            {bootError}
          </p>
          <p className="small dim" style={{ marginTop: '0.6rem' }}>
            หากเบราว์เซอร์ปิด IndexedDB ไว้ (เช่น โหมดส่วนตัวบางรุ่น) ตัวต้นแบบนี้จะไม่สามารถทำงานได้
          </p>
        </div>
      </div>
    )
  }
  if (!ready) return <PageLoader />
  return <>{children}</>
}
