import { useEffect, useRef, useState } from 'react'
import type { Capsule, Page } from '../../domain/types'
import { Icon } from '../ui/Icon'
import { Button } from '../ui/Button'
import { MediaBlockView } from './MediaBlockView'

/**
 * Multi-page album. Every block is only requested when its page is visible, and
 * media access goes through the service so a locked capsule can never fetch it.
 */
export function AlbumViewer({ capsule }: { capsule: Capsule }) {
  const [index, setIndex] = useState(0)
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]))
  const stageRef = useRef<HTMLDivElement | null>(null)
  const pages = capsule.pages
  const page = pages[index]

  useEffect(() => {
    setVisited((current) => {
      if (current.has(index)) return current
      const next = new Set(current)
      next.add(index)
      return next
    })
  }, [index])

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setIndex((value) => Math.min(pages.length - 1, value + 1))
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setIndex((value) => Math.max(0, value - 1))
      }
    }
    node.addEventListener('keydown', onKeyDown)
    return () => node.removeEventListener('keydown', onKeyDown)
  }, [pages.length])

  if (!page) return null

  const go = (next: number) => {
    setIndex(Math.max(0, Math.min(pages.length - 1, next)))
    stageRef.current?.focus()
  }

  return (
    <section className="album" aria-label={`อัลบั้มของ ${capsule.title}`}>
      <div className="album__bar">
        <div className="album__tabs" role="tablist" aria-label="หน้าของแคปซูล">
          {pages.map((entry, entryIndex) => (
            <button
              key={entry.id}
              type="button"
              role="tab"
              id={`page-tab-${entry.id}`}
              aria-selected={entryIndex === index}
              aria-controls={`page-panel-${entry.id}`}
              className="album__tab"
              onClick={() => setIndex(entryIndex)}
              title={entry.title || `หน้า ${entryIndex + 1}`}
            >
              <span className="album__tab-num" aria-hidden="true">
                {entryIndex + 1}
              </span>
              <span className="album__tab-label">{entry.title ? entry.title : `หน้า ${entryIndex + 1}`}</span>
            </button>
          ))}
        </div>
        <span className="album__counter">
          {index + 1} / {pages.length}
        </span>
      </div>

      <div
        className="album__stage"
        ref={stageRef}
        tabIndex={0}
        role="tabpanel"
        id={`page-panel-${page.id}`}
        aria-labelledby={`page-tab-${page.id}`}
        aria-live="polite"
      >
        {page.title ? <h3 className="album__page-title">{page.title}</h3> : null}
        <div className="story-blocks">
          {page.blocks.map((block) =>
            block.type === 'text' ? (
              <p key={block.id} className={`story-text story-text--${block.style}`}>
                {block.text}
              </p>
            ) : (
              <MediaBlockView
                key={block.id}
                mediaId={block.mediaId}
                caption={block.caption}
                enabled={visited.has(index)}
              />
            ),
          )}
        </div>
      </div>

      <div className="album__footer">
        <Button
          variant="soft"
          size="sm"
          onClick={() => go(index - 1)}
          disabled={index === 0}
          iconLeft={<Icon name="chevron-left" size={16} />}
        >
          ก่อนหน้า
        </Button>
        <div className="album__dots" aria-hidden="true">
          {pages.map((entry, entryIndex) => (
            <span key={entry.id} className={`album__dot ${entryIndex === index ? 'is-active' : ''}`} />
          ))}
        </div>
        <Button
          variant={index === pages.length - 1 ? 'ghost' : 'primary'}
          size="sm"
          onClick={() => go(index + 1)}
          disabled={index === pages.length - 1}
          iconRight={<Icon name="chevron-right" size={16} />}
        >
          หน้าถัดไป
        </Button>
      </div>
    </section>
  )
}

/** Read-only summary of page structure, used by the creator review step. */
export function pagesSummary(pages: Page[]): { pages: number; blocks: number; media: number } {
  let blocks = 0
  let media = 0
  for (const page of pages) {
    blocks += page.blocks.length
    media += page.blocks.filter((block) => block.type !== 'text').length
  }
  return { pages: pages.length, blocks, media }
}
