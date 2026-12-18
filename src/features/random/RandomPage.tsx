import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useApp } from '../../app/AppProviders'
import { useServiceQuery } from '../../lib/useService'
import { useDocumentTitle } from '../../lib/hooks'
import type { CapsuleSummary } from '../../domain/types'
import { computeStatus } from '../../domain/clock'
import { CATEGORY_LABELS, MOOD_LABELS, THEME_LABELS } from '../../domain/labels'
import { formatDate } from '../../domain/time'
import { Button } from '../../components/ui/Button'
import { Countdown } from '../../components/ui/Countdown'
import { StatusBadge } from '../../components/ui/Badge'
import { Icon } from '../../components/ui/Icon'
import { EmptyState, ErrorState, PageLoader } from '../../components/ui/Feedback'

export function RandomPage() {
  useDocumentTitle('สุ่มค้นพบ')
  const { user, service, clock, motionEnabled } = useApp()
  const navigate = useNavigate()
  const now = clock.now()
  const [capsule, setCapsule] = useState<CapsuleSummary | null>(null)
  const [spinning, setSpinning] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ownerName, setOwnerName] = useState<string>('')

  const pool = useServiceQuery(
    (svc) => svc.listDiscoverable(user?.id ?? null),
    [user?.id],
  )

  const draw = useCallback(
    async (excludeId?: string) => {
      setSpinning(true)
      setError(null)
      const minimumSpin = motionEnabled ? 720 : 0
      const started = Date.now()
      try {
        const picked = await service.pickRandom(user?.id ?? null, excludeId)
        const owner = picked ? await service.getUser(picked.ownerId) : undefined
        const wait = Math.max(0, minimumSpin - (Date.now() - started))
        if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait))
        setCapsule(picked)
        setOwnerName(owner?.displayName ?? 'ผู้สร้าง')
        setSpinning(false)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'สุ่มไม่สำเร็จ')
        setSpinning(false)
      }
    },
    [motionEnabled, service, user?.id],
  )

  useEffect(() => {
    void draw()
    // Only on first mount: subsequent draws are explicit user actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="page-enter">
      <div className="shell">
        <div className="page-head">
          <div>
            <h1>สุ่มค้นพบความทรงจำ</h1>
            <p>
              ระบบจะเลือกจากแคปซูลสาธารณะเท่านั้น — ไม่มีทางหลุดไปถึงแคปซูลส่วนตัว
              หรือแคปซูลที่ไม่ระบุในหน้าค้นพบ
            </p>
          </div>
          <p className="stat-line">
            <span>
              ในขอบเขตการสุ่ม <b>{pool.data?.length ?? 0}</b> แคปซูล
            </span>
          </p>
        </div>

        {error ? (
          <ErrorState message={error} retry={() => void draw()} />
        ) : pool.loading || spinning ? (
          <div className="random-stage">
            <PageLoader label="กำลังเปิดแผนที่ดาวเพื่อหาความทรงจำ…" />
          </div>
        ) : capsule ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={capsule.id}
              className={`random-card theme-${capsule.theme}`}
              initial={motionEnabled ? { opacity: 0, y: 18, scale: 0.985 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={motionEnabled ? { opacity: 0, y: -10 } : { opacity: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="random-card__art" aria-hidden="true">
                <div
                  className={`vessel-art ${
                    capsule.vessel === 'memory-box'
                      ? 'vessel-art--memory-box'
                      : capsule.vessel === 'sealed-letter'
                        ? 'vessel-art--sealed-letter'
                        : 'vessel-art--celestial'
                  }`}
                >
                  <div className="vessel-art__ring" />
                  <div className="vessel-art__orb" />
                  <div className="vessel-art__ring vessel-art__ring--two" />
                  {capsule.vessel === 'sealed-letter' ? <div className="vessel-art__wax" /> : null}
                </div>
              </div>
              <div className="random-card__body">
                <div className="row gap-2 wrap">
                  <StatusBadge status={computeStatus(capsule, now)} />
                  <span className="badge badge--violet">{CATEGORY_LABELS[capsule.category].th}</span>
                  <span className="badge">{MOOD_LABELS[capsule.mood].th}</span>
                </div>
                <h2>{capsule.title}</h2>
                <p className="random-card__teaser">{capsule.teaser}</p>
                <dl className="kv">
                  <dt>ผู้สร้าง</dt>
                  <dd>{ownerName}</dd>
                  <dt>ภาชนะ</dt>
                  <dd>{THEME_LABELS[capsule.theme].th}</dd>
                  <dt>กำหนดเปิด</dt>
                  <dd>{formatDate(capsule.unlockAt)}</dd>
                </dl>
                {computeStatus(capsule, now) === 'locked' ? (
                  <div className="sealed-panel__label">
                    <Icon name="hourglass" size={16} />
                    <Countdown target={capsule.unlockAt} compact />
                  </div>
                ) : null}
                <div className="row gap-3 wrap" style={{ marginTop: '0.6rem' }}>
                  <Button
                    onClick={() => navigate(`/capsule/${capsule.id}`)}
                    iconRight={<Icon name="arrow-right" size={16} />}
                  >
                    เปิดแคปซูลนี้
                  </Button>
                  <Button
                    variant="soft"
                    onClick={() => void draw(capsule.id)}
                    iconLeft={<Icon name="shuffle" size={16} />}
                  >
                    สุ่มอีกครั้ง
                  </Button>
                  <Link to="/explore" className="btn btn--ghost btn--md">
                    ไปหน้าสำรวจ
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        ) : (
          <EmptyState
            icon={<Icon name="shuffle" size={28} />}
            title="ยังไม่มีแคปซูลให้สุ่ม"
            description="เมื่อมีแคปซูลสาธารณะในเครื่องนี้ ระบบจะสุ่มให้คุณได้ทันที"
            action={
              <Link to="/create" className="btn btn--soft btn--md">
                ผนึกแคปซูลแรก
              </Link>
            }
          />
        )}
      </div>
    </div>
  )
}
