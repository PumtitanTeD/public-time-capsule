import { useState } from 'react'
import { useApp } from '../../app/AppProviders'
import type { MediaAsset } from '../../domain/types'
import { useBlobUrl } from '../../lib/hooks'
import { useServiceQuery } from '../../lib/useService'
import { formatBytes } from '../../domain/time'
import { Icon } from '../ui/Icon'
import type { IconName } from '../ui/Icon'
import { Modal } from '../ui/Modal'

/** Loads an asset through the permission-checked service (never a raw URL). */
export function useMediaAsset(mediaId: string, enabled: boolean) {
  const { service, user } = useApp()
  return useServiceQuery(
    async () => (enabled ? service.getMediaForViewer(mediaId, user?.id ?? null) : null),
    [mediaId, enabled, user?.id],
  )
}

function kindIcon(asset: MediaAsset): IconName {
  if (asset.kind === 'image') return 'image'
  if (asset.kind === 'video') return 'film'
  if (asset.kind === 'audio') return 'music'
  return 'file'
}

export function MediaBlockView({
  mediaId,
  caption,
  enabled = true,
}: {
  mediaId: string
  caption?: string
  enabled?: boolean
}) {
  const { data: asset, loading, error } = useMediaAsset(mediaId, enabled)
  const url = useBlobUrl(asset?.blob ?? null)
  const [lightbox, setLightbox] = useState(false)

  if (loading) {
    return (
      <div className="media-placeholder" role="status">
        <span className="spinner__ring" aria-hidden="true" />
        กำลังโหลดสื่อจากเครื่อง…
      </div>
    )
  }

  if (error) {
    return (
      <div className="media-placeholder" role="alert">
        <Icon name="alert" size={22} />
        โหลดสื่อไม่สำเร็จ: {error}
      </div>
    )
  }

  if (!asset || !url) {
    return (
      <div className="media-placeholder">
        <Icon name="seal" size={22} />
        สื่อนี้ยังไม่พร้อมใช้งาน หรือถูกผนึกไว้
      </div>
    )
  }

  return (
    <figure className="story-media">
      {asset.kind === 'image' ? (
        <div className="story-media__frame">
          <img
            className="story-media__image"
            src={url}
            alt={caption || asset.fileName}
            loading="lazy"
            onClick={() => setLightbox(true)}
          />
        </div>
      ) : null}

      {asset.kind === 'video' ? (
        <div className="story-media__frame">
          <video className="story-media__video" src={url} controls playsInline preload="metadata">
            เบราว์เซอร์นี้เล่นวิดีโอไม่ได้
          </video>
        </div>
      ) : null}

      {asset.kind === 'audio' ? (
        <div className="story-media__frame" style={{ padding: '0.9rem' }}>
          <p className="row gap-2 small" style={{ marginBottom: '0.5rem' }}>
            <Icon name="music" size={16} /> {asset.fileName}
          </p>
          <audio className="story-media__audio" src={url} controls preload="metadata" />
        </div>
      ) : null}

      {asset.kind === 'file' ? (
        <a className="story-file" href={url} download={asset.fileName}>
          <span className="story-file__icon">
            <Icon name={kindIcon(asset)} size={20} />
          </span>
          <span className="story-file__meta">
            <span className="story-file__name">{asset.fileName}</span>
            <span className="tiny dim">
              {formatBytes(asset.byteSize)} · ดาวน์โหลดจากเครื่องนี้
            </span>
          </span>
          <Icon name="download" size={18} />
        </a>
      ) : null}

      {caption ? <figcaption className="story-media__caption">{caption}</figcaption> : null}

      {asset.kind === 'image' ? (
        <Modal open={lightbox} title={asset.fileName} onClose={() => setLightbox(false)} size="lg">
          <img src={url} alt={caption || asset.fileName} style={{ width: '100%', borderRadius: 12 }} />
          {caption ? <p className="small dim" style={{ marginTop: '0.6rem' }}>{caption}</p> : null}
        </Modal>
      ) : null}
    </figure>
  )
}
