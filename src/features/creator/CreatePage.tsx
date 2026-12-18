import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useApp } from '../../app/AppProviders'
import { useDocumentTitle } from '../../lib/hooks'
import { useAsync } from '../../lib/hooks'
import type { CapsuleDraft, Category, Mood, Series, VesselTheme, Visibility } from '../../domain/types'
import { CATEGORIES, MOODS, VESSELS_ORDER, VISIBILITIES_ORDER } from './constants'
import {
  CATEGORY_LABELS,
  MOOD_LABELS,
  THEME_LABELS,
  VESSEL_LABELS,
  VISIBILITY_LABELS,
} from '../../domain/labels'
import { addCalendarYears, formatDateTime, fromLocalInputValue, toLocalInputValue } from '../../domain/time'
import { validateCapsuleDraft } from '../../domain/validation'
import type { FieldError } from '../../domain/validation'
import { draftModeration, maxUnlockFor, createEmptyDraft, UNLOCK_PRESETS } from './draftUtils'
import { BlockEditor } from './BlockEditor'
import { Button } from '../../components/ui/Button'
import { Icon } from '../../components/ui/Icon'
import { LabeledInput, LabeledSelect, LabeledTextArea, Field } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { MediaBlockView } from '../../components/capsule/MediaBlockView'
import { PageLoader } from '../../components/ui/Feedback'

const STEPS = ['ภาชนะและธีม', 'เนื้อหาและหน้า', 'รายละเอียด', 'เวลาเปิดเผย', 'ตรวจทานและผนึก'] as const

export function CreatePage() {
  useDocumentTitle('ผนึกแคปซูล')
  const { user, service, toast, refresh, clock } = useApp()
  const navigate = useNavigate()
  const params = useParams<{ draftId?: string }>()
  const [search] = useSearchParams()
  const seriesParam = search.get('series')
  const [draft, setDraft] = useState<CapsuleDraft | null>(null)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState<FieldError[]>([])
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [lastSaved, setLastSaved] = useState<number | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [sealing, setSealing] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [seriesOpen, setSeriesOpen] = useState(false)
  const [newSeries, setNewSeries] = useState({ title: '', description: '' })
  const draftIdRef = useRef<string | null>(params.draftId ?? null)
  const initializedFor = useRef<string | null>(null)
  const lastSavedPayload = useRef<string>('')
  const [mediaNames, setMediaNames] = useState<Map<string, string>>(new Map())

  const seriesList = useAsync(
    async () => (user ? service.getSeriesByOwner(user.id) : []),
    [user?.id],
  )

  // React StrictMode mounts twice in development. The load must still finish
  // after the first cleanup, otherwise the wizard stays on its loader forever.
  useEffect(() => {
    if (!user || initializedFor.current === user.id) return
    initializedFor.current = user.id
    void (async () => {
      try {
        if (params.draftId) {
          const existing = await service.getDraft(user.id, params.draftId)
          if (!existing) {
            setLoadError('ไม่พบฉบับร่างนี้ หรือคุณไม่ใช่เจ้าของ')
            return
          }
          draftIdRef.current = existing.id
          lastSavedPayload.current = JSON.stringify(existing.data)
          setMediaNames(await loadMediaNames(service, existing.data))
          setDraft(existing.data)
        } else {
          const base = createEmptyDraft(clock.now())
          if (seriesParam) base.seriesId = seriesParam
          setDraft(base)
        }
      } catch (cause) {
        setLoadError(cause instanceof Error ? cause.message : 'เปิดฉบับร่างไม่สำเร็จ')
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  // Autosave: drafts must survive a reload, even if the user never presses save.
  useEffect(() => {
    if (!draft || !user) return
    const payload = JSON.stringify(draft)
    if (payload === lastSavedPayload.current) return
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          setSaveState('saving')
          const saved = await service.saveDraft(user.id, draftIdRef.current, draft)
          draftIdRef.current = saved.id
          lastSavedPayload.current = payload
          setLastSaved(saved.updatedAt)
          setSaveState('saved')
          if (!params.draftId) {
            navigate(`/create/${saved.id}`, { replace: true })
          }
        } catch {
          setSaveState('error')
        }
      })()
    }, 600)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, user?.id])

  const moderation = useMemo(
    () => (draft ? draftModeration(draft, mediaNames) : { level: 'ok' as const, findings: [] }),
    [draft, mediaNames],
  )

  const validation = useMemo(
    () => (draft ? validateCapsuleDraft(draft, clock.now()) : { ok: false, errors: [] }),
    [draft, clock],
  )

  if (!user) {
    return (
      <div className="shell section">
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            <Icon name="user" size={28} />
          </div>
          <h1 style={{ fontSize: 'var(--text-2xl)' }}>ต้องเข้าสู่ระบบก่อนผนึกแคปซูล</h1>
          <p>บัญชีเป็นบัญชีจำลองในเครื่องนี้ — เข้าใช้บัญชีตัวอย่างได้ทันที</p>
          <div className="row gap-3 wrap" style={{ justifyContent: 'center' }}>
            <Link to="/login" state={{ from: '/create' }} className="btn btn--primary btn--md">
              เข้าสู่ระบบ
            </Link>
            <Link to="/signup" className="btn btn--outline btn--md">
              สมัครบัญชีใหม่
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="shell section">
        <div className="empty-state" role="alert">
          <h1 style={{ fontSize: 'var(--text-2xl)' }}>{loadError}</h1>
          <Link to="/drafts" className="btn btn--soft btn--md">
            กลับไปฉบับร่างของฉัน
          </Link>
        </div>
      </div>
    )
  }

  if (!draft) {
    return (
      <div className="shell section">
        <PageLoader label="กำลังเปิดฉบับร่าง…" />
      </div>
    )
  }

  const errorFor = (path: string) => errors.find((error) => error.path === path)?.message

  const validateStep = (): boolean => {
    const found: FieldError[] = []
    if (step === 1) {
      const blocks = draft.pages.flatMap((page) => page.blocks)
      if (blocks.length === 0) {
        found.push({ path: 'pages', message: 'เพิ่มเนื้อหาอย่างน้อย 1 บล็อกก่อนไปขั้นต่อไป' })
      }
      if (blocks.some((block) => block.type === 'text' && !block.text.trim())) {
        found.push({ path: 'pages', message: 'มีบล็อกข้อความที่ยังว่างอยู่ — เขียนหรือลบบล็อกนั้น' })
      }
    }
    if (step === 2) {
      if (draft.title.trim().length < 4) found.push({ path: 'title', message: 'ชื่อแคปซูลต้องมีอย่างน้อย 4 ตัวอักษร' })
      if (draft.teaser.trim().length < 10)
        found.push({ path: 'teaser', message: 'คำโปรยต้องมีอย่างน้อย 10 ตัวอักษร เพื่อให้คนอื่นรู้ว่าจะพบอะไร' })
      if (draft.tags.length > 8) found.push({ path: 'tags', message: 'ใส่ได้สูงสุด 8 แท็ก' })
    }
    if (step === 3) {
      if (!Number.isFinite(draft.unlockAt) || draft.unlockAt <= clock.now()) {
        found.push({ path: 'unlockAt', message: 'เวลาที่จะเปิดเผยต้องอยู่ในอนาคต' })
      }
      if (draft.unlockAt > maxUnlockFor(clock.now())) {
        found.push({ path: 'unlockAt', message: 'เปิดเผยได้ไกลสุด 100 ปีปฏิทิน' })
      }
      if (draft.expiresAt && draft.expiresAt <= draft.unlockAt) {
        found.push({ path: 'expiresAt', message: 'วันสิ้นสุดต้องอยู่หลังวันเปิดเผย' })
      }
    }
    setErrors(found)
    return found.length === 0
  }

  const goNext = () => {
    if (!validateStep()) return
    setErrors([])
    setStep((value) => Math.min(STEPS.length - 1, value + 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const goBack = () => {
    setErrors([])
    setStep((value) => Math.max(0, value - 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const addTag = () => {
    const value = tagInput.trim()
    if (!value) return
    if (draft.tags.includes(value)) {
      setTagInput('')
      return
    }
    if (draft.tags.length >= 8) {
      toast({ title: 'ใส่ได้สูงสุด 8 แท็ก', tone: 'warn' })
      return
    }
    setDraft({ ...draft, tags: [...draft.tags, value] })
    setTagInput('')
  }

  const seal = async () => {
    setSealing(true)
    try {
      const saved = await service.saveDraft(user.id, draftIdRef.current, draft)
      draftIdRef.current = saved.id
      const capsule = await service.sealDraft(user.id, saved.id, draft.seriesId)
      refresh()
      toast({
        title: 'ผนึกแคปซูลสำเร็จ',
        description: 'เนื้อหาและค่าทั้งหมดถูกล็อกแล้ว — จะเปิดเมื่อถึงเวลาที่กำหนดเท่านั้น',
        tone: 'success',
      })
      navigate(`/capsule/${capsule.id}`, { replace: true })
    } catch (cause) {
      setConfirmOpen(false)
      toast({
        title: 'ผนึกไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : 'ลองอีกครั้ง',
        tone: 'error',
      })
    } finally {
      setSealing(false)
    }
  }

  const createSeries = async () => {
    if (newSeries.title.trim().length < 3) {
      toast({ title: 'ชื่อซีรีส์สั้นเกินไป', tone: 'warn' })
      return
    }
    try {
      const series = await service.createSeries(user.id, {
        title: newSeries.title,
        description: newSeries.description,
        vessel: draft.vessel,
        theme: draft.theme,
        visibility: draft.visibility,
      })
      seriesList.reload()
      setDraft({ ...draft, seriesId: series.id })
      setSeriesOpen(false)
      setNewSeries({ title: '', description: '' })
      toast({ title: 'สร้างซีรีส์แล้ว', description: series.title, tone: 'success' })
    } catch (cause) {
      toast({
        title: 'สร้างซีรีส์ไม่สำเร็จ',
        description: cause instanceof Error ? cause.message : undefined,
        tone: 'error',
      })
    }
  }

  const seriesOptions = seriesList.data ?? []

  return (
    <div className="page-enter">
      <div className="shell">
        <div className="page-head">
          <div>
            <h1>ผนึกแคปซูลใหม่</h1>
            <p>
              ฉบับร่างบันทึกอัตโนมัติในเครื่องนี้ — กลับมาแก้ต่อได้ทุกเมื่อจนกว่าจะกดผนึก
              หลังผนึกแล้วทุกอย่างจะแก้ไม่ได้
            </p>
          </div>
          <p className="stat-line">
            <span>
              สถานะบันทึก:{' '}
              <b>
                {saveState === 'saving'
                  ? 'กำลังบันทึก…'
                  : saveState === 'saved'
                    ? `บันทึกแล้ว ${lastSaved ? formatDateTime(lastSaved) : ''}`
                    : saveState === 'error'
                      ? 'บันทึกไม่สำเร็จ'
                      : 'รอการเปลี่ยนแปลง'}
              </b>
            </span>
          </p>
        </div>

        <div className="wizard">
          <div className="wizard__steps" role="list" aria-label="ขั้นตอนการสร้าง">
            {STEPS.map((label, index) => (
              <button
                key={label}
                type="button"
                role="listitem"
                className="wizard__step"
                aria-current={index === step ? 'step' : undefined}
                data-done={index < step}
                onClick={() => {
                  if (index <= step) setStep(index)
                  else if (validateStep()) setStep(index)
                }}
              >
                <Icon name={index < step ? 'check' : index === 0 ? 'orbit' : 'chevron-right'} size={14} />
                {label}
              </button>
            ))}
          </div>

          <div className="wizard__panel">
            {errors.length > 0 ? (
              <div className="moderation-list" role="alert" style={{ marginBottom: '1rem' }}>
                {errors.map((error) => (
                  <div key={`${error.path}-${error.message}`} className="moderation-item">
                    <Icon name="alert" size={16} />
                    <span>{error.message}</span>
                  </div>
                ))}
              </div>
            ) : null}
            {step === 0 ? (
              <>
                <h2>เลือกภาชนะและธีม</h2>
                <p>ภาชนะคือหน้าตาของแคปซูลตอนยังผนึกอยู่ — เลือกให้เข้ากับเรื่องที่คุณจะเล่า</p>
                <div className="vessel-picker">
                  {VESSELS_ORDER.map((kind) => {
                    const info = VESSEL_LABELS[kind]
                    const artClass =
                      kind === 'memory-box'
                        ? 'vessel-art--memory-box'
                        : kind === 'sealed-letter'
                          ? 'vessel-art--sealed-letter'
                          : 'vessel-art--celestial'
                    return (
                      <button
                        key={kind}
                        type="button"
                        className={`vessel-option theme-${draft.theme}`}
                        aria-pressed={draft.vessel === kind}
                        onClick={() => setDraft({ ...draft, vessel: kind })}
                      >
                        {draft.vessel === kind ? (
                          <span className="vessel-option__check">
                            <Icon name="check" size={14} />
                          </span>
                        ) : null}
                        <span className="vessel-option__art">
                          <span className={`vessel-art ${artClass}`} aria-hidden="true">
                            <span className="vessel-art__ring" />
                            <span className="vessel-art__orb" />
                            <span className="vessel-art__ring vessel-art__ring--two" />
                            {kind === 'sealed-letter' ? <span className="vessel-art__wax" /> : null}
                          </span>
                        </span>
                        <h3>{info.th}</h3>
                        <p>{info.hint}</p>
                      </button>
                    )
                  })}
                </div>

                <Field label="ธีมสี" hint="ธีมจะติดไปกับแคปซูลและใช้ในหน้าการเปิด">
                  <div className="theme-picker">
                    {(Object.keys(THEME_LABELS) as VesselTheme[]).map((theme) => (
                      <button
                        key={theme}
                        type="button"
                        className="theme-swatch"
                        aria-pressed={draft.theme === theme}
                        onClick={() => setDraft({ ...draft, theme })}
                      >
                        <span
                          className="theme-swatch__dot"
                          style={{
                            background: `linear-gradient(140deg, ${THEME_LABELS[theme].swatch[0]}, ${THEME_LABELS[theme].swatch[1]})`,
                          }}
                        />
                        {THEME_LABELS[theme].th}
                      </button>
                    ))}
                  </div>
                </Field>
                <p className="tiny dim" style={{ marginTop: '0.6rem' }}>
                  ตัวอย่างการเปิดแบบ 3D จะใช้ได้เมื่อเบราว์เซอร์รองรับ WebGL — ถ้าไม่รองรับ ระบบจะแสดงภาพนิ่งแทน
                </p>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <h2>เนื้อหาและหน้า</h2>
                <p>
                  จัดเรื่องราวเป็นหลายหน้าได้สูงสุด 20 หน้า — ลากบล็อกเพื่อเรียงลำดับ
                  หรือใช้ปุ่มลูกศรเพื่อจัดเรียงด้วยคีย์บอร์ด
                </p>
                <BlockEditor draft={draft} onChange={setDraft} ownerId={user.id} />
              </>
            ) : null}

            {step === 2 ? (
              <>
                <h2>รายละเอียดที่คนอื่นเห็น</h2>
                <p>ชื่อและคำโปรยจะแสดงในฟีดแม้แคปซูลยังผนึกอยู่ — อย่าใส่เนื้อหาสำคัญไว้ในคำโปรย</p>
                <div className="input-row">
                  <LabeledInput
                    label="ชื่อแคปซูล"
                    value={draft.title}
                    maxLength={80}
                    error={errorFor('title')}
                    placeholder="เช่น ถึงต้นไม้ที่ยังไม่เกิด"
                    onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  />
                  <LabeledSelect
                    label="หมวดความทรงจำ"
                    value={draft.category}
                    onChange={(event) =>
                      setDraft({ ...draft, category: event.target.value as Category })
                    }
                  >
                    {CATEGORIES.map((item) => (
                      <option key={item} value={item}>
                        {CATEGORY_LABELS[item].th}
                      </option>
                    ))}
                  </LabeledSelect>
                  <LabeledSelect
                    label="อารมณ์"
                    value={draft.mood}
                    onChange={(event) => setDraft({ ...draft, mood: event.target.value as Mood })}
                  >
                    {MOODS.map((item) => (
                      <option key={item} value={item}>
                        {MOOD_LABELS[item].th}
                      </option>
                    ))}
                  </LabeledSelect>
                </div>
                <LabeledTextArea
                  label="คำโปรย"
                  value={draft.teaser}
                  rows={3}
                  maxLength={240}
                  error={errorFor('teaser')}
                  hint={`${draft.teaser.length}/240 — อธิบายบรรยากาศของแคปซูลโดยไม่ spoil เนื้อหา`}
                  placeholder="หนึ่งหรือสองประโยคที่ชวนให้คนอื่นรอวันเปิด"
                  onChange={(event) => setDraft({ ...draft, teaser: event.target.value })}
                />

                <Field label="แท็ก" hint="สูงสุด 8 แท็ก ใช้ตัวอักษร ตัวเลข ช่องว่าง หรือขีดกลาง">
                  <div className="row gap-2 wrap">
                    {draft.tags.map((tag) => (
                      <span key={tag} className="chip">
                        #{tag}
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 20, height: 20 }}
                          aria-label={`ลบแท็ก ${tag}`}
                          onClick={() =>
                            setDraft({ ...draft, tags: draft.tags.filter((item) => item !== tag) })
                          }
                        >
                          <Icon name="close" size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="row gap-2" style={{ marginTop: '0.5rem' }}>
                    <input
                      className="input"
                      value={tagInput}
                      placeholder="พิมพ์แท็กแล้วกด Enter"
                      aria-label="เพิ่มแท็ก"
                      maxLength={24}
                      onChange={(event) => setTagInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ',') {
                          event.preventDefault()
                          addTag()
                        }
                      }}
                    />
                    <Button variant="soft" size="sm" onClick={addTag} type="button">
                      เพิ่ม
                    </Button>
                  </div>
                </Field>

                <Field label="การมองเห็น" hint={VISIBILITY_LABELS[draft.visibility].hint}>
                  <div className="stack gap-2">
                    {VISIBILITIES_ORDER.map((visibility) => (
                      <label key={visibility} className="row gap-2 small">
                        <input
                          type="radio"
                          name="visibility"
                          checked={draft.visibility === visibility}
                          onChange={() => setDraft({ ...draft, visibility: visibility as Visibility })}
                        />
                        <span style={{ color: 'var(--text)' }}>
                          {VISIBILITY_LABELS[visibility].th}
                        </span>
                        <span className="dim tiny">{VISIBILITY_LABELS[visibility].hint}</span>
                      </label>
                    ))}
                  </div>
                </Field>

                <Field label="ซีรีส์ (ไม่บังคับ)" hint="รวมแคปซูลหลายตอนที่เล่าเรื่องเดียวกัน — เพิ่มตอนใหม่ได้ภายหลัง">
                  <div className="row gap-2 wrap">
                    <select
                      className="input select"
                      value={draft.seriesId ?? ''}
                      onChange={(event) =>
                        setDraft({ ...draft, seriesId: event.target.value || undefined })
                      }
                    >
                      <option value="">ไม่รวมในซีรีส์</option>
                      {seriesOptions.map((series: Series) => (
                        <option key={series.id} value={series.id}>
                          {series.title}
                        </option>
                      ))}
                    </select>
                    <Button variant="outline" size="sm" onClick={() => setSeriesOpen(true)}>
                      สร้างซีรีส์ใหม่
                    </Button>
                  </div>
                </Field>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <h2>เวลาเปิดเผย</h2>
                <p>
                  ใช้เวลาเท่านั้นในการปลดล็อก — ไม่มีรหัสผ่าน ไม่มีเงื่อนไขให้ครบคน
                  และเปิดได้ไกลสุด 100 ปีปฏิทินนับจากวันนี้
                </p>
                <div className="input-row">
                  <Field
                    label="เปิดเผยเมื่อ"
                    hint={`ต้องอยู่ภายใน ${formatDateTime(maxUnlockFor(clock.now()))}`}
                    error={errorFor('unlockAt')}
                  >
                    <input
                      className="input"
                      type="datetime-local"
                      value={toLocalInputValue(draft.unlockAt)}
                      aria-invalid={Boolean(errorFor('unlockAt'))}
                      onChange={(event) => {
                        const value = fromLocalInputValue(event.target.value)
                        if (Number.isFinite(value)) setDraft({ ...draft, unlockAt: value })
                      }}
                    />
                  </Field>
                  <Field
                    label="สิ้นสุดการเปิด (ไม่บังคับ)"
                    hint="เมื่อเลยวันนี้ เนื้อหาจะไม่แสดงอีก แต่ข้อมูลไม่ถูกลบ"
                    error={errorFor('expiresAt')}
                  >
                    <input
                      className="input"
                      type="datetime-local"
                      value={draft.expiresAt ? toLocalInputValue(draft.expiresAt) : ''}
                      onChange={(event) => {
                        const value = event.target.value
                          ? fromLocalInputValue(event.target.value)
                          : undefined
                        setDraft({ ...draft, expiresAt: value })
                      }}
                    />
                  </Field>
                </div>

                <Field label="ทางลัด">
                  <div className="time-travel">
                    {UNLOCK_PRESETS.map((preset) => (
                      <Button
                        key={preset.label}
                        variant="soft"
                        size="sm"
                        onClick={() => setDraft({ ...draft, unlockAt: preset.resolve(clock.now()) })}
                      >
                        อีก {preset.label}
                      </Button>
                    ))}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDraft({ ...draft, expiresAt: undefined })}
                    >
                      ล้างวันสิ้นสุด
                    </Button>
                  </div>
                </Field>

                <div className="sealed-panel" style={{ marginTop: '1rem' }}>
                  <span className="sealed-panel__label">
                    <Icon name="calendar" size={16} /> กำหนดการ
                  </span>
                  <dl className="kv">
                    <dt>จะเปิด</dt>
                    <dd>{formatDateTime(draft.unlockAt)}</dd>
                    <dt>หมดเขตรับชม</dt>
                    <dd>{draft.expiresAt ? formatDateTime(draft.expiresAt) : 'ไม่กำหนด'}</dd>
                    <dt>ไกลจากนี้</dt>
                    <dd>
                      {Math.max(0, Math.round((draft.unlockAt - clock.now()) / 86_400_000))} วัน
                    </dd>
                  </dl>
                  {draft.unlockAt > addCalendarYears(clock.now(), 100) ? (
                    <p className="field__error" role="alert">
                      เกินขอบเขต 100 ปีปฏิทิน — ลดวันที่ลงก่อนผนึก
                    </p>
                  ) : null}
                </div>
              </>
            ) : null}

            {step === 4 ? (
              <>
                <h2>ตรวจทานก่อนผนึก</h2>
                <p>ตรวจทุกอย่างให้เรียบร้อย — หลังกดผนึกแล้วจะแก้ไขไม่ได้แม้แต่ตัวอักษรเดียว</p>

                {validation.ok ? (
                  <div className="moderation-item moderation-item--ok">
                    <Icon name="check" size={16} />
                    <span>แบบฟอร์มผ่านการตรวจสอบทั้งหมด พร้อมผนึก</span>
                  </div>
                ) : (
                  <div className="moderation-list">
                    {validation.errors.map((error) => (
                      <div key={`${error.path}-${error.message}`} className="moderation-item">
                        <Icon name="alert" size={16} />
                        <span>{error.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="review-grid" style={{ marginTop: '1rem' }}>
                  <dl className="review-block">
                    <dt>ชื่อ</dt>
                    <dd>{draft.title || '—'}</dd>
                    <dt style={{ marginTop: '0.5rem' }}>คำโปรย</dt>
                    <dd>{draft.teaser || '—'}</dd>
                  </dl>
                  <dl className="review-block">
                    <dt>ภาชนะ / ธีม</dt>
                    <dd>
                      {VESSEL_LABELS[draft.vessel].th} · {THEME_LABELS[draft.theme].th}
                    </dd>
                    <dt style={{ marginTop: '0.5rem' }}>หมวด / อารมณ์</dt>
                    <dd>
                      {CATEGORY_LABELS[draft.category].th} · {MOOD_LABELS[draft.mood].th}
                    </dd>
                  </dl>
                  <dl className="review-block">
                    <dt>กำหนดเปิด</dt>
                    <dd>{formatDateTime(draft.unlockAt)}</dd>
                    <dt style={{ marginTop: '0.5rem' }}>สิ้นสุด</dt>
                    <dd>{draft.expiresAt ? formatDateTime(draft.expiresAt) : 'ไม่กำหนด'}</dd>
                  </dl>
                  <dl className="review-block">
                    <dt>การมองเห็น</dt>
                    <dd>{VISIBILITY_LABELS[draft.visibility].th}</dd>
                    <dt style={{ marginTop: '0.5rem' }}>เนื้อหา</dt>
                    <dd>
                      {draft.pages.length} หน้า ·{' '}
                      {draft.pages.reduce((total, page) => total + page.blocks.length, 0)} บล็อก
                    </dd>
                  </dl>
                </div>

                <div className="row gap-2 wrap" style={{ margin: '1rem 0' }}>
                  {draft.tags.map((tag) => (
                    <span key={tag} className="tag">
                      #{tag}
                    </span>
                  ))}
                  {draft.seriesId ? (
                    <span className="badge badge--violet">
                      ซีรีส์: {seriesOptions.find((entry) => entry.id === draft.seriesId)?.title ?? '—'}
                    </span>
                  ) : null}
                </div>

                <h3 style={{ fontSize: 'var(--text-base)', marginBottom: '0.3rem' }}>
                  การตรวจเนื้อหาเบื้องต้น (ในเครื่อง)
                </h3>
                <p className="tiny dim">
                  เป็นเพียงการตรวจข้อความและชนิดไฟล์ด้วยกฎพื้นฐาน — ไม่ใช่ AI ตรวจภาพหรือเสียง
                </p>
                <div className="moderation-list">
                  {moderation.findings.length === 0 ? (
                    <div className="moderation-item moderation-item--ok">
                      <Icon name="check" size={16} />
                      <span>ไม่พบสิ่งที่ควรระวังจากกฎพื้นฐาน</span>
                    </div>
                  ) : (
                    moderation.findings.map((finding, index) => (
                      <div key={`${finding.code}-${index}`} className="moderation-item">
                        <Icon name="alert" size={16} />
                        <span>{finding.message}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="row gap-3 wrap" style={{ marginTop: '1.2rem' }}>
                  <Button
                    variant="soft"
                    onClick={() => setPreviewOpen(true)}
                    iconLeft={<Icon name="eye" size={16} />}
                  >
                    ดูตัวอย่างก่อนผนึก
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() => setConfirmOpen(true)}
                    disabled={!validation.ok}
                    iconLeft={<Icon name="seal" size={16} />}
                  >
                    ผนึกแคปซูล
                  </Button>
                </div>
              </>
            ) : null}

            <div className="wizard__footer">
              <Button variant="ghost" onClick={goBack} disabled={step === 0}>
                ย้อนกลับ
              </Button>
              <div className="row gap-3 wrap">
                <Link to="/drafts" className="btn btn--ghost btn--md">
                  ไปที่ฉบับร่าง
                </Link>
                {step < STEPS.length - 1 ? (
                  <Button onClick={goNext} iconRight={<Icon name="arrow-right" size={16} />}>
                    ถัดไป
                  </Button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        title="ยืนยันการผนึกแคปซูล"
        description="การผนึกเป็นการกระทำที่ย้อนกลับไม่ได้"
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)} disabled={sealing}>
              ยกเลิก
            </Button>
            <Button variant="primary" loading={sealing} onClick={() => void seal()}>
              ผนึกเลย
            </Button>
          </>
        }
      >
        <ul style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', paddingLeft: '1.1rem', listStyle: 'disc' }}>
          <li>เนื้อหา ค่าของแคปซูล และเวลาจะถูกบันทึกแบบแก้ไขไม่ได้</li>
          <li>ทุกคนจะเห็นคำโปรยและแท็ก แต่เนื้อหาภายในจะถูกซ่อนจนถึงเวลาที่กำหนด</li>
          <li>ห้ามใช้ password หรือเงื่อนไขอื่นแทนเวลา — ระบบใช้เวลาเท่านั้น</li>
          <li>หลังผนึกแล้ว แก้ไขได้เพียงการสร้างแคปซูลตอนใหม่ในซีรีส์เดิม</li>
        </ul>
      </Modal>

      <Modal
        open={previewOpen}
        title="ตัวอย่างก่อนผนึก"
        description="นี่คือหน้าตาเนื้อหาหลังแคปซูลเปิดแล้ว — ไม่มีการบันทึกการผนึกจากหน้าต่างนี้"
        onClose={() => setPreviewOpen(false)}
        size="lg"
        footer={
          <Button variant="soft" onClick={() => setPreviewOpen(false)}>
            ปิดตัวอย่าง
          </Button>
        }
      >
        <div className="stack gap-5">
          {draft.pages.map((page, pageIndex) => (
            <div key={page.id}>
              <p className="tiny dim">
                หน้า {pageIndex + 1}
                {page.title ? ` · ${page.title}` : ''}
              </p>
              <div className="story-blocks">
                {page.blocks.map((block) =>
                  block.type === 'text' ? (
                    <p key={block.id} className={`story-text story-text--${block.style}`}>
                      {block.text || '(บล็อกข้อความว่าง)'}
                    </p>
                  ) : (
                    <MediaBlockView key={block.id} mediaId={block.mediaId} caption={block.caption} enabled />
                  ),
                )}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      <Modal
        open={seriesOpen}
        title="สร้างซีรีส์ใหม่"
        onClose={() => setSeriesOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setSeriesOpen(false)}>
              ยกเลิก
            </Button>
            <Button onClick={() => void createSeries()}>สร้างและเลือกซีรีส์นี้</Button>
          </>
        }
      >
        <div className="stack gap-4">
          <LabeledInput
            label="ชื่อซีรีส์"
            value={newSeries.title}
            maxLength={60}
            onChange={(event) => setNewSeries({ ...newSeries, title: event.target.value })}
          />
          <LabeledTextArea
            label="คำอธิบาย"
            value={newSeries.description}
            rows={3}
            maxLength={240}
            onChange={(event) => setNewSeries({ ...newSeries, description: event.target.value })}
          />
        </div>
      </Modal>
    </div>
  )
}

async function loadMediaNames(
  service: { getMedia: (id: string) => Promise<{ fileName: string } | undefined> },
  draft: CapsuleDraft,
): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  for (const page of draft.pages) {
    for (const block of page.blocks) {
      if (block.type !== 'text') {
        const asset = await service.getMedia(block.mediaId)
        if (asset) map.set(block.mediaId, asset.fileName)
      }
    }
  }
  return map
}
