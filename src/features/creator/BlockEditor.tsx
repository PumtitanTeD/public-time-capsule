import { useRef, useState } from 'react'
import { useApp } from '../../app/AppProviders'
import type { Block, BlockKind, CapsuleDraft, MediaAsset } from '../../domain/types'
import { MEDIA_RULES, validateMediaFile } from '../../domain/media-rules'
import { createEmptyPage, createMediaBlock, createTextBlock, moveItem } from './draftUtils'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { TextArea } from '../../components/ui/Field'
import { MediaBlockView } from '../../components/capsule/MediaBlockView'

type MediaKind = Exclude<BlockKind, 'text'>

const ADD_BUTTONS: { kind: BlockKind; label: string; icon: 'pencil' | 'image' | 'film' | 'music' | 'file' }[] = [
  { kind: 'text', label: 'ข้อความ', icon: 'pencil' },
  { kind: 'image', label: 'รูปภาพ', icon: 'image' },
  { kind: 'video', label: 'วิดีโอ', icon: 'film' },
  { kind: 'audio', label: 'เสียง', icon: 'music' },
  { kind: 'file', label: 'ไฟล์', icon: 'file' },
]

export function BlockEditor({
  draft,
  onChange,
  ownerId,
}: {
  draft: CapsuleDraft
  onChange: (next: CapsuleDraft) => void
  ownerId: string
}) {
  const { service, toast } = useApp()
  const [pageIndex, setPageIndex] = useState(0)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)
  const [uploading, setUploading] = useState<MediaKind | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const pendingKind = useRef<MediaKind>('image')
  const page = draft.pages[Math.min(pageIndex, draft.pages.length - 1)]

  const updatePage = (updater: (blocks: Block[], title: string) => { blocks: Block[]; title: string }) => {
    const nextPages = draft.pages.map((entry, index) => {
      if (index !== pageIndex) return entry
      const updated = updater(entry.blocks, entry.title)
      return { ...entry, ...updated }
    })
    onChange({ ...draft, pages: nextPages })
  }

  const addTextBlock = () => updatePage((blocks, title) => ({ blocks: [...blocks, createTextBlock()], title }))

  const requestUpload = (kind: MediaKind) => {
    pendingKind.current = kind
    const input = fileInputRef.current
    if (!input) return
    input.accept = MEDIA_RULES[kind].accept.join(',')
    input.value = ''
    input.click()
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    const kind = pendingKind.current
    const validation = validateMediaFile(file, kind)
    if (!validation.ok) {
      toast({ title: 'ไฟล์ไม่ผ่านการตรวจ', description: validation.message, tone: 'error' })
      return
    }
    setUploading(kind)
    try {
      const asset: MediaAsset = await service.uploadMedia(ownerId, file, kind)
      updatePage((blocks, title) => ({
        blocks: [...blocks, createMediaBlock(asset.kind, asset.id)],
        title,
      }))
      if (validation.message) {
        toast({ title: 'แนบไฟล์แล้ว แต่มีข้อควรระวัง', description: validation.message, tone: 'warn' })
      } else {
        toast({ title: 'แนบไฟล์แล้ว', description: asset.fileName, tone: 'success' })
      }
    } catch (cause) {
      toast({
        title: 'อัปโหลดไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : 'ลองใหม่',
        tone: 'error',
      })
    } finally {
      setUploading(null)
    }
  }

  const updateBlock = (blockId: string, patch: Partial<Block>) => {
    updatePage((blocks, title) => ({
      blocks: blocks.map((block) => (block.id === blockId ? ({ ...block, ...patch } as Block) : block)),
      title,
    }))
  }

  const removeBlock = (blockId: string) => {
    updatePage((blocks, title) => ({ blocks: blocks.filter((block) => block.id !== blockId), title }))
  }

  const reorder = (from: number, to: number) => {
    updatePage((blocks, title) => ({ blocks: moveItem(blocks, from, to), title }))
  }

  const dropAt = (target: number) => {
    if (dragIndex === null) return
    reorder(dragIndex, target)
    setDragIndex(null)
    setOverIndex(null)
  }

  const addPage = () => {
    const next = [...draft.pages, createEmptyPage(draft.pages.length)]
    onChange({ ...draft, pages: next })
    setPageIndex(next.length - 1)
  }

  const removePage = (index: number) => {
    if (draft.pages.length <= 1) {
      toast({ title: 'ต้องมีอย่างน้อย 1 หน้า', tone: 'warn' })
      return
    }
    const next = draft.pages.filter((_, entryIndex) => entryIndex !== index)
    onChange({ ...draft, pages: next })
    setPageIndex(Math.max(0, Math.min(index, next.length - 1)))
  }

  const movePage = (from: number, to: number) => {
    const next = moveItem(draft.pages, from, to)
    if (next === draft.pages) return
    onChange({ ...draft, pages: next })
    setPageIndex(to)
  }

  return (
    <div className="editor-layout">
      <input
        ref={fileInputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          void handleFile(event.target.files?.[0])
          event.target.value = ''
        }}
      />

      <div className="page-list" role="tablist" aria-label="หน้าของแคปซูล">
        {draft.pages.map((entry, index) => (
          <div key={entry.id} className="row gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={index === pageIndex}
              aria-current={index === pageIndex}
              className="page-pill"
              onClick={() => setPageIndex(index)}
              style={{ flex: 1 }}
            >
              <span className="tiny dim">{index + 1}</span>
              <span className="page-pill__grow">{entry.title || `หน้า ${index + 1}`}</span>
              <span className="tiny dim">{entry.blocks.length}</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => movePage(index, index - 1)}
              disabled={index === 0}
              aria-label={`เลื่อนหน้า ${index + 1} ขึ้น`}
              title="เลื่อนหน้าขึ้น"
            >
              <Icon name="chevron-down" size={15} style={{ transform: 'rotate(180deg)' }} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => movePage(index, index + 1)}
              disabled={index === draft.pages.length - 1}
              aria-label={`เลื่อนหน้า ${index + 1} ลง`}
              title="เลื่อนหน้าลง"
            >
              <Icon name="chevron-down" size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => removePage(index)}
              aria-label={`ลบหน้า ${index + 1}`}
              title="ลบหน้านี้"
            >
              <Icon name="trash" size={15} />
            </button>
          </div>
        ))}
        <Button
          variant="ghost"
          size="sm"
          onClick={addPage}
          iconLeft={<Icon name="plus" size={15} />}
          disabled={draft.pages.length >= 20}
        >
          เพิ่มหน้า
        </Button>
      </div>

      <div>
        <div className="input-row" style={{ marginBottom: '0.9rem' }}>
          <label className="field">
            <span className="field__label">ชื่อหน้านี้</span>
            <input
              className="input"
              value={page.title}
              maxLength={80}
              placeholder={`หน้า ${pageIndex + 1}`}
              onChange={(event) => updatePage((blocks) => ({ blocks, title: event.target.value }))}
            />
          </label>
          <p className="field__hint" style={{ alignSelf: 'end', paddingBottom: '0.7rem' }}>
            {page.blocks.length} บล็อกในหน้านี้ · ลากเพื่อเรียง หรือใช้ปุ่มลูกศรบนคีย์บอร์ด
          </p>
        </div>

        <div className="block-list">
          {page.blocks.length === 0 ? (
            <div className="dropzone" aria-hidden="true">
              <Icon name="layers" size={22} />
              ยังไม่มีบล็อก — เลือกประเภทเนื้อหาด้านล่าง
            </div>
          ) : null}

          {page.blocks.map((block, index) => (
            <div
              key={block.id}
              className="block-card"
              data-dragging={dragIndex === index}
              data-drop={overIndex === index && dragIndex !== null && dragIndex !== index}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragEnd={() => {
                setDragIndex(null)
                setOverIndex(null)
              }}
              onDragOver={(event) => {
                event.preventDefault()
                setOverIndex(index)
              }}
              onDrop={(event) => {
                event.preventDefault()
                dropAt(index)
              }}
            >
              <div className="block-card__head">
                <span className="block-card__grip" aria-hidden="true" title="ลากเพื่อย้ายบล็อก">
                  <Icon name="grip" size={18} />
                </span>
                <span className="block-card__label">
                  {block.type === 'text' ? 'ข้อความ' : `สื่อ: ${block.type}`}
                </span>
                <div className="block-card__actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => reorder(index, index - 1)}
                    disabled={index === 0}
                    aria-label="ย้ายบล็อกขึ้น"
                  >
                    <Icon name="chevron-down" size={15} style={{ transform: 'rotate(180deg)' }} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => reorder(index, index + 1)}
                    disabled={index === page.blocks.length - 1}
                    aria-label="ย้ายบล็อกลง"
                  >
                    <Icon name="chevron-down" size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => removeBlock(block.id)}
                    aria-label="ลบบล็อกนี้"
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              </div>

              {block.type === 'text' ? (
                <>
                  <TextArea
                    value={block.text}
                    rows={4}
                    maxLength={4000}
                    aria-label="ข้อความในบล็อก"
                    placeholder="เขียนความทรงจำของคุณ…"
                    onChange={(event) => updateBlock(block.id, { text: event.target.value })}
                  />
                  <div className="row gap-3 wrap">
                    <label className="row gap-2 small dim">
                      <input
                        type="radio"
                        name={`style-${block.id}`}
                        checked={block.style === 'serif'}
                        onChange={() => updateBlock(block.id, { style: 'serif' })}
                      />
                      แบบจดหมาย (Serif)
                    </label>
                    <label className="row gap-2 small dim">
                      <input
                        type="radio"
                        name={`style-${block.id}`}
                        checked={block.style === 'sans'}
                        onChange={() => updateBlock(block.id, { style: 'sans' })}
                      />
                      แบบบันทึก (Sans)
                    </label>
                    <span className="tiny dim" style={{ marginLeft: 'auto' }}>
                      {block.text.length}/4000
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="block-card__preview">
                    <MediaBlockView mediaId={block.mediaId} caption={block.caption} enabled />
                  </div>
                  <label className="field">
                    <span className="field__label">คำบรรยายใต้สื่อ (ไม่บังคับ)</span>
                    <input
                      className="input"
                      value={block.caption}
                      maxLength={300}
                      onChange={(event) => updateBlock(block.id, { caption: event.target.value })}
                    />
                  </label>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="block-toolbar">
          {ADD_BUTTONS.map((item) =>
            item.kind === 'text' ? (
              <Button
                key={item.kind}
                variant="soft"
                size="sm"
                onClick={addTextBlock}
                iconLeft={<Icon name={item.icon} size={15} />}
              >
                {item.label}
              </Button>
            ) : (
              <Button
                key={item.kind}
                variant="outline"
                size="sm"
                loading={uploading === item.kind}
                onClick={() => requestUpload(item.kind as MediaKind)}
                iconLeft={<Icon name={item.icon} size={15} />}
              >
                {item.label}
              </Button>
            ),
          )}
        </div>
        <p className="tiny dim" style={{ marginTop: '0.6rem' }}>
          รูป ≤ 6 MB · วิดีโอ ≤ 24 MB · เสียง ≤ 12 MB · ไฟล์ ≤ 8 MB — พื้นที่รวม 60 MB ต่อบัญชีในเครื่องนี้
        </p>
      </div>
    </div>
  )
}
