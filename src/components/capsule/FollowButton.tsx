import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import type { User } from '../../domain/types'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'

export function FollowButton({
  target,
  initialFollowing,
  size = 'md',
}: {
  target: User
  initialFollowing: boolean
  size?: 'sm' | 'md'
}) {
  const { user, service, toast, refresh } = useApp()
  const navigate = useNavigate()
  const [following, setFollowing] = useState(initialFollowing)
  const [busy, setBusy] = useState(false)

  if (user && user.id === target.id) return null

  const handle = async () => {
    if (!user) {
      toast({ title: 'ต้องเข้าสู่ระบบก่อนติดตาม', tone: 'warn' })
      navigate('/login', { state: { from: window.location.pathname } })
      return
    }
    setBusy(true)
    try {
      const next = await service.toggleFollow(user.id, target)
      setFollowing(next)
      refresh()
      toast({
        title: next ? `ติดตาม ${target.displayName} แล้ว` : `เลิกติดตาม ${target.displayName}`,
        tone: 'success',
      })
    } catch (cause) {
      toast({
        title: 'ทำรายการไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : undefined,
        tone: 'error',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      variant={following ? 'outline' : 'primary'}
      size={size}
      loading={busy}
      iconLeft={<Icon name={following ? 'check' : 'plus'} size={15} />}
      onClick={handle}
    >
      {following ? 'ติดตามอยู่' : 'ติดตาม'}
    </Button>
  )
}
