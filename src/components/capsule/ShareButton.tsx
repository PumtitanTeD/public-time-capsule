import { useCallback, useState } from 'react'
import { useApp } from '../../app/AppProviders'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'

/** Share/copy the local URL, with an explicit warning that localhost is not portable. */
export function ShareButton({ capsuleTitle }: { capsuleTitle: string }) {
  const { toast } = useApp()
  const [busy, setBusy] = useState(false)

  const copy = useCallback(async () => {
    const url = window.location.href
    setBusy(true)
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
      } else {
        const field = document.createElement('textarea')
        field.value = url
        field.style.position = 'fixed'
        field.style.opacity = '0'
        document.body.appendChild(field)
        field.select()
        document.execCommand('copy')
        document.body.removeChild(field)
      }
      toast({
        title: 'คัดลอกลิงก์แล้ว',
        description: `ลิงก์ของ “${capsuleTitle}” ใช้ได้เฉพาะเบราว์เซอร์นี้บนเครื่องนี้ — ไม่ใช่ลิงก์แชร์ข้ามเครื่อง`,
        tone: 'success',
      })
    } catch {
      toast({
        title: 'คัดลอกลิงก์ไม่สำเร็จ',
        description: `คัดลอกจากแถบที่อยู่เองได้: ${url}`,
        tone: 'error',
      })
    } finally {
      setBusy(false)
    }
  }, [capsuleTitle, toast])

  const nativeShare = async () => {
    if (!navigator.share) {
      await copy()
      return
    }
    try {
      await navigator.share({ title: capsuleTitle, url: window.location.href })
    } catch {
      /* user dismissed the sheet — nothing to report */
    }
  }

  return (
    <div className="row gap-2 wrap">
      <Button
        variant="soft"
        size="sm"
        loading={busy}
        iconLeft={<Icon name="copy" size={16} />}
        onClick={copy}
      >
        คัดลอกลิงก์
      </Button>
      {typeof navigator !== 'undefined' && 'share' in navigator ? (
        <Button variant="ghost" size="sm" iconLeft={<Icon name="share" size={16} />} onClick={nativeShare}>
          แชร์
        </Button>
      ) : null}
    </div>
  )
}
