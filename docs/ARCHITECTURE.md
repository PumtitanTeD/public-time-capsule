# Architecture — Public Time Capsule (local prototype)

## 1. เป้าหมายของสถาปัตยกรรม

1. **สถานะของแคปซูลต้องเป็นฟังก์ชันของเวลาเท่านั้น** — ผนึก/เปิด/หมดเวลา คำนวณสดทุกครั้ง
   ไม่มี flag ที่แก้ถาวรในฐานข้อมูล
2. **เนื้อหาที่ยังผนึกต้องไม่เดินทางไปถึง UI** — ไม่ใช่แค่ซ่อนด้วย CSS
3. **เปลี่ยน backend ได้โดยไม่รื้อ UI** — ชั้น `domain` + `repositories` + `services` แยกจาก React
4. **ทุกอย่างรันได้ออฟไลน์ 100%** — ไม่มี network call ภายนอกตอน runtime

## 2. ชั้นของระบบ

```
┌────────────────────────────────────────────────────────────┐
│ features/  (React pages)                                    │
│  home · explore · timeline · random · story · series        │
│  profile · creator · settings · auth · about                │
└───────────────▲──────────────────────────────┬─────────────┘
                │ hooks (useServiceQuery)      │ events
┌───────────────┴──────────────────────────────▼─────────────┐
│ services/   CapsuleService · AuthService · seed             │
│  - รวม repo + clock + กฎโดเมนไว้ที่เดียว                     │
│  - ตรวจสิทธิ์ก่อนคืน media/เนื้อหา                            │
└───────────────▲──────────────────────────────┬─────────────┘
                │ interfaces                    │
┌───────────────┴──────────────────────────────▼─────────────┐
│ repositories/  interfaces.ts → indexeddb.ts (Dexie)         │
│  users · sessions · capsules · media · series · follows     │
│  reactions · drafts · meta · clock                          │
└───────────────▲──────────────────────────────┬─────────────┘
                │                               │
┌───────────────┴──────────────────────────────▼─────────────┐
│ domain/  types · clock · countdown · visibility ·           │
│          validation (zod) · browse · moderation · media     │
│  ไม่ import React และไม่รู้จัก Dexie                        │
└────────────────────────────────────────────────────────────┘
```

- `domain` เป็น pure TypeScript ทั้งหมด → unit test เร็วและไม่พึ่งเบราว์เซอร์
- `repositories` เป็น interface + adapter เดียว (IndexedDB) และมี guard ความ immutable อยู่ที่ adapter
- `services` เป็นที่เดียวที่ประกอบ repo + เวลา + กฎสิทธิ์ → UI ไม่เรียก Dexie ตรง ๆ
- `features` เรียกผ่าน `useServiceQuery(loader)` ซึ่ง re-run เมื่อมีการ mutate (`refresh()` bump version)

## 3. Boot sequence

```
main.tsx
 └─ <ErrorBoundary><AppProviders><BrowserRouter><AppGate><AppRoutes/>
```

`AppProviders` ทำงานตามลำดับ:

1. สร้าง `Repositories` (Dexie) / `AppClock` / `AuthService` / `CapsuleService` ครั้งเดียว
2. `seedDemoData(repos)` — idempotent, ตรวจ meta `seed.version`
3. `auth.restore()` — อ่าน session id จาก `localStorage` แล้วโหลด user
4. `ready = true` → `AppGate` ปลดล็อกให้ render หน้าเว็บ

ระหว่างข้อ 2–3 `AppGate` แสดง `PageLoader` แบบ cinematic ถ้า seed ล้มเหลวจะแสดงหน้าข้อผิดพลาดพร้อมสาเหตุ
(ไม่ปล่อยจอขาว)

**StrictMode:** effect ถูกเรียกสองครั้งในโหมด dev ทำให้ seed ถูกเรียกพร้อมกันได้
จึงมี in-flight promise ต่อ repository instance (`WeakMap`) และการ seed จะ `remove` แคปซูลของ seed ก่อน `put`
เพื่อไม่ชนกับ guard ความ immutable

## 4. Clock เป็นแหล่งความจริงเดียว

```ts
interface Clock { now(): number }
```

- `AppClock` = `Date.now() + offset (Time Travel) + preview (Preview Unlock)`
- `offset` เก็บใน `localStorage` (เป็น preference เล็ก ๆ) และติดป้าย **SIMULATED TIME** ทุกหน้า
- `preview` อยู่ในหน่วยความจำเท่านั้น → reload แล้วหาย และไม่แตะข้อมูล
- `computeStatus({unlockAt, expiresAt}, now)`:
  - `now >= expiresAt` → `expired`
  - `now < unlockAt` → `locked`
  - อื่น ๆ → `open`
- ก่อนถึงกำหนด 1 ms = locked, ตรงกำหนด = open, ตรง expiry = expired (มี unit test ครบ)

ทุกหน้าจอที่แสดงสถานะใช้ `useNow(1s)` เฉพาะจุดที่ต้องเดินเวลา (countdown, badge)
และ `access` จาก service จะถูกคำนวณใหม่เมื่อ clock เปลี่ยน

## 5. Access projection — หัวใจของการไม่รั่วเนื้อหา

```ts
type CapsuleAccess =
  | { kind: 'not_found' }
  | { kind: 'forbidden' }                       // ไม่มี metadata ใด ๆ
  | { kind: 'locked';  capsule: CapsuleSummary }
  | { kind: 'expired'; capsule: CapsuleSummary }
  | { kind: 'open';    capsule: Capsule }       // มี pages/blocks
```

- `CapsuleSummary` **ไม่มี** `pages` หรือ `blocks` → การค้นหา/ฟีด/การ์ด จึงไม่มีทางมีข้อความที่ผนึก
- `resolveCapsuleAccess` ตรวจ `visibility` → `computeStatus` → คืนเฉพาะ projection ที่อนุญาต
- `Capsule` เต็มจะถูกคืนเฉพาะ `open` และผู้ดูมีสิทธิ์เท่านั้น
- `getMediaForViewer`: ถ้า asset ผูกกับแคปซูล จะต้องผ่าน `resolveCapsuleAccess` เป็น `open` ก่อน
  ถ้าเป็นสื่อของฉบับร่าง จะคืนให้เฉพาะเจ้าของ
- E2E ตรวจด้วยการค้นหาข้อความที่อยู่ในบล็อกของแคปซูลที่ผนึก → ต้องได้ 0 ผลลัพธ์
  และตรวจ DOM หลังโหลดหน้า locked → ต้องไม่มีข้อความนั้น

## 6. Media

- อัปโหลดผ่าน `CapsuleService.uploadMedia` → ตรวจชนิด/ขนาด/โควตา → เก็บ `Blob` ในตาราง `media`
- แสดงผลด้วย `useBlobUrl(blob)` ที่สร้าง `URL.createObjectURL` และ revoke ตอน unmount
- ไม่มี URL ถาวรของสื่อ → ล็อกแล้วโหลดไม่ได้เพราะไม่มีทาง "เดา" URL
- ไฟล์ที่ชื่อลงท้าย `.exe/.bat/...` ถูกเก็บได้ แต่ UI แสดงเป็นไฟล์ดาวน์โหลด ไม่เปิดอัตโนมัติ
- ข้อจำกัด: รูป ≤ 6 MB, วิดีโอ ≤ 24 MB, เสียง ≤ 12 MB, ไฟล์ ≤ 8 MB, รวม ≤ 60 MB ต่อบัญชี

## 7. Routing

| path | หน้า | หมายเหตุ |
| --- | --- | --- |
| `/` | Home | hero 3D + upcoming/opened/series |
| `/explore` | Explore | ตัวกรองอยู่ใน query string |
| `/timeline` | Timeline | จัดกลุ่มตามปีที่เปิด |
| `/random` | Random | สุ่มจาก public เท่านั้น |
| `/capsule/:id` | Story | 4 สถานะ + พิธีเปิด + album |
| `/series` · `/series/:id` | Series | ตอนเรียงตาม episode |
| `/u/:handle` | Profile | เห็นเฉพาะแคปซูลที่มีสิทธิ์ |
| `/create` · `/create/:draftId` | Creator wizard | autosave |
| `/drafts` | Drafts | เจ้าของเท่านั้น |
| `/settings` | Dev tools | time travel / demo / reset |
| `/login` · `/signup` | Auth | บัญชีจำลอง |
| `/about` | Transparency | ข้อจำกัดความปลอดภัย |
| `*` | 404 | ออกแบบไว้ |

## 8. Visual system

- 3D: `three.js` เขียนตรง (ไม่ใช้ R3F) — `VesselScene` สร้าง starfield + ภาชนะ 3 แบบ
  (`celestial` icosahedron + rings, `memory-box` box + lid + wax, `sealed-letter` paper + flap + wax)
- Fallback อัตโนมัติ 3 กรณี: ไม่มี WebGL / `prefers-reduced-motion` / ผู้ใช้ปิดแอนิเมชัน → `VesselFallback` (CSS)
- Canvas ถูก mask ด้วย radial-gradient เพื่อไม่ให้เห็นขอบเขตรูปสี่เหลี่ยมของ additive starfield
- Motion: framer-motion สำหรับ transition ของหน้า/การ์ด/toast; ลดการเคลื่อนไหวจะปิดทั้งหมด
  (ทั้ง `prefers-reduced-motion` และสวิตช์ใน Settings)
- Typography: `Noto Sans Thai` (เนื้อหา) + `Cormorant Garamond` (display/อักษรละติน) โหลดจาก `@fontsource` ในเครื่อง
- Icon: ชุด SVG ที่เขียนเอง 24px stroke 1.5 ทั้งหมด (ไม่มี emoji เป็นไอคอน)
- Theme: CSS variables ต่อ `VesselTheme` (`--accent`, `--accent-glow`, …)

## 9. State & data refresh

- ไม่ใช้ global store ภายนอก; ใช้ React context 1 ตัว (`AppProviders`) + `version` counter
- ทุก mutation เรียก `refresh()` → `useServiceQuery` ที่ depend กับ version จะโหลดใหม่
- `useNow(1s)` เฉพาะ countdown/badge ทำให้หน้าใหญ่ไม่ re-render ทุกวินาที

## 10. Testing strategy

| ชั้น | เครื่องมือ | สิ่งที่ยืนยัน |
| --- | --- | --- |
| domain | Vitest | เวลา 1ms ก่อน/ตรง/หลัง, leap year, 100 ปี, visibility, validation, search leak |
| repository | Vitest + fake-indexeddb | immutability ของแคปซูลที่ผนึก, media metadata, clearAll |
| service | Vitest | seal flow, media permission, reactions, follows, random pool, series episode |
| auth | Vitest | hash ไม่ใช่ plaintext, duplicate handle, session restore/rotate |
| seed | Vitest | 18+ แคปซูล, สถานะครบ, 100 ปี, idempotent, concurrent-safe |
| UI | Testing Library | Countdown, ARIA timer |
| E2E | Playwright (Chromium) | ทุกเส้นทางหลัก, time travel, preview, drag/keyboard, media blob, mobile, reduced motion, WebGL fallback |

## 11. เส้นทางสู่ backend จริง (สรุป)

`Repositories` ถูกออกแบบให้แทนที่ด้วย HTTP adapter ได้ทั้งชุด โดยไม่แตะ `features/`
รายละเอียดสัญญา API/DB/storage/authz อยู่ใน [`FUTURE_BACKEND.md`](FUTURE_BACKEND.md)
