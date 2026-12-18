import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import type { ReactionKind } from '../../domain/types'
import { REACTION_KINDS } from '../../domain/types'
import { REACTION_LABELS } from '../../domain/labels'
import type { ReactionSummary } from '../../services/capsules'
import { Icon } from '../ui/Icon'
import type { IconName } from '../ui/Icon'

const REACTION_ICONS: Record<ReactionKind, IconName> = {
  heart: 'heart',
  spark: 'spark',
  tear: 'drop',
  star: 'star',
}

export function ReactionBar({
  capsuleId,
  summary,
  onChanged,
}: {
  capsuleId: string
  summary: ReactionSummary
  onChanged: (next: ReactionSummary) => void
}) {
  const { user, service, toast, refresh } = useApp()
  const navigate = useNavigate()
  const [pending, setPending] = useState<ReactionKind | null>(null)

  const handleClick = async (kind: ReactionKind) => {
    if (!user) {
      toast({
        title: 'ต้องเข้าสู่ระบบก่อน',
        description: 'บัญชีเป็นบัญชีจำลองในเครื่องนี้ เข้าสู่ระบบได้ทันทีจากหน้าเข้าสู่ระบบ',
        tone: 'warn',
      })
      navigate('/login', { state: { from: `/capsule/${capsuleId}` } })
      return
    }
    setPending(kind)
    try {
      const next = await service.toggleReaction(capsuleId, user.id, kind)
      onChanged(next)
      refresh()
    } catch (cause) {
      toast({
        title: 'กดรีแอ็กชันไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : 'ลองอีกครั้ง',
        tone: 'error',
      })
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="reactions" role="group" aria-label="รีแอ็กชันต่อแคปซูลนี้">
      {REACTION_KINDS.map((kind) => {
        const active = summary.mine === kind
        const count = summary.counts[kind]
        return (
          <button
            key={kind}
            type="button"
            className="reaction"
            data-kind={kind}
            aria-pressed={active}
            aria-label={`${REACTION_LABELS[kind].th} (${count} คน)`}
            disabled={pending !== null}
            onClick={() => handleClick(kind)}
          >
            <span className="reaction__icon">
              <Icon name={REACTION_ICONS[kind]} size={16} filled={active} />
            </span>
            <span>{count}</span>
          </button>
        )
      })}
    </div>
  )
}
