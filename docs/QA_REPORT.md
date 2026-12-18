# QA Report — Public Time Capsule

วันที่ทดสอบ: 2026-11-29 · เครื่อง: Windows · เบราว์เซอร์: Chromium ผ่าน Playwright

## 1. สภาพแวดล้อม

| รายการ | ค่า |
| --- | --- |
| OS | Windows 10/11 (x64) |
| Node.js | v24.17.0 |
| npm | 11.13.0 |
| TypeScript | 7.0.2 |
| Vite | 8.4.0 |
| React | 19.3.1 |
| Chromium (Playwright) | 1255 / Playwright 1.65.1 |
| พอร์ต | 5000 (dev/preview/E2E) |

## 2. คำสั่งที่รันและผลจริง

| # | คำสั่ง | ผล |
| --- | --- | --- |
| 1 | `npm install` | สำเร็จ · 0 vulnerabilities |
| 2 | `npm run typecheck` (`tsc -b`) | **exit 0** — app + node + e2e projects |
| 3 | `npm test` (`vitest run`) | **9 ไฟล์ / 99 tests passed** · ~12–20s |
| 4 | `npx playwright test --workers=1` | **31 passed** (desktop 28 + mobile 3) · 6.0m |
| 5 | `npm run build` | **สำเร็จ** · `dist/assets/index-*.js` 1,446.62 kB (gzip 396.96) · CSS 70.41 kB (gzip 14.53) |
| 6 | `npm run lint` (oxlint) | **0 errors / 14 warnings** (react-compiler advisories) |
| 7 | `npm run preview` + smoke test (`:5001`) | ฮีโร่แสดง, การ์ด 9 ใบ, รูป media `naturalWidth=1200`, ฟอนต์ไทยโหลด, **no console errors** |

> หมายเหตุ: dev/preview ผูกพอร์ต 5000 ตามข้อกำหนด — การ smoke test ของ production build ใช้ `--port 5001`
> ชั่วคราวเพื่อไม่ชนกับ dev server ที่เปิดอยู่

## 3. Unit / Integration tests (Vitest)

| ไฟล์ | จำนวน | สิ่งที่ยืนยัน |
| --- | --- | --- |
| `src/domain/lifecycle.test.ts` | 19 | สถานะที่ 1 ms ก่อน/ตรง/หลัง unlock และ expiry, ไม่มี expiry, ข้อมูล expiry เสีย, leap year (29 ก.พ. +1 ปี, +100 ปี), ขอบเขต 100 ปี, countdown ระดับปี |
| `src/domain/visibility.test.ts` | 13 | public/unlisted/private, owner, forbidden ไม่มี metadata, locked/expired ไม่มี block text, follow ตัวเองไม่ได้, แก้ได้เฉพาะยังไม่ผนึก |
| `src/domain/validation.test.ts` | 13 | ฟิลด์บังคับ, 100 ปี, expires ≤ unlock, แท็กซ้ำ/เกิน, เพดานหน้า/บล็อก, enum, ข้อความ error ภาษาไทย, แท็ กไทยที่มีวรรณยุกต์ |
| `src/domain/browse.test.ts` | 9 | กรองสถานะตามเวลา, ค้นหาเฉพาะ title/teaser/tag, ไม่ match ข้อความในบล็อก, เรียงลำดับ, จัดกลุ่มปี, แท็ก |
| `src/domain/countdown.test.tsx` | 4 | timer ARIA, เดินเวลา, สถานะพร้อมเปิด, หน่วยปี |
| `src/repositories/immutability.test.ts` | 10 | sealed capsule แก้ไม่ได้ (ชื่อ/เวลา/sealedAt), เขียนซ้ำค่าเดิมได้, draft แก้ได้, index, media metadata, follows/reactions, clearAll |
| `src/services/capsules.test.ts` | 17 | locked คืน summary, media locked เข้าไม่ได้/เปิดได้หลังเวลา, draft media เฉพาะเจ้าของ, discovery เฉพาะ public, random, seal + attach + ลบ draft, validation, 100 ปี, ownership, episode ต่อเนื่อง, reaction/follow, home/profile |
| `src/services/auth.test.ts` | 7 | hash ไม่ใช่ plaintext, handle ซ้ำ, รหัสสั้น/ผิดรูปแบบ, login ผิดรหัส, restore/signOut, rotate session, update profile |
| `src/services/seed.test.ts` | 7 | 18+ แคปซูล, 4 บัญชี, 2 ซีรีส์, สถานะครบ, 100 ปี, ใกล้ unlock, idempotent, concurrent (StrictMode), deterministic, password hash, reset |

**รวม 99 tests ผ่านทั้งหมด**

## 4. E2E tests (Playwright) — 31 เคส

| ไฟล์ | เคส | สิ่งที่ตรวจ |
| --- | --- | --- |
| `discovery.spec.ts` | 6 | ฮีโร่/สถิติ/การ์ดจริง, ฟิลเตอร์+ค้นหา (ไม่รั่วข้อความ locked), ไทม์ไลน์+ตัวกรองปี, random, แคปซูลผนึก + คัดลอกลิงก์ localhost, deep link private ไม่เผยชื่อ |
| `unlock.spec.ts` | 5 | +30 วัน ปลดล็อก → เปิด album → ย้อนเวลากลับเป็นผนึก, อัลบั้มหลายหน้า + รูป blob + รีแอ็กชัน, guest ถูกพาไป login, แคปซูลหมดอายุซ่อนเรื่อง, แคปซูล 100 ปีนับเป็นปี |
| `creator.spec.ts` | 6 | สร้าง+อัปโหลดรูป+ผนึก+รีโหลดแล้วเนื้อหายังซ่อน, autosave/โหลดกลับ/ลบ draft, เรียงบล็อกด้วยคีย์บอร์ดและ drag, ไม่มีปุ่มแก้ไขหลังผนึก, Dev preview unlock ไม่บันทึก, validation แสดง error ไทย |
| `social.spec.ts` | 5 | follow + นับผู้ติดตาม + ห้าม follow ตัวเอง, เพิ่มตอนใหม่ในซีรีส์, prev/next หลังเปิด, คัดลอกลิงก์เตือน localhost, โปรไฟล์เห็นตามสิทธิ์ |
| `auth-a11y.spec.ts` | 6 | รหัสผิด, สมัคร+โปรไฟล์+ออก/เข้าใหม่, dialog focus trap/Esc/คืนโฟกัส, alt ของรูป + label ฟอร์ม, skip link, ไม่มี console error 7 เส้นทาง |
| `responsive.spec.ts` (mobile) | 3 | เมนูมือถือ + ไม่มี horizontal scroll + wizard บนมือถือ, reduced motion → fallback, WebGL ถูกปิด → fallback และยังใช้งานได้ |

**ผล: 31 passed / 0 failed (รันด้วย workers=1 เพื่อความเสถียรของ WebGL)**
หลังแก้ไขนาฬิกา/แคปซูลตามเวลาจำลอง ได้รันซ้ำทั้งชุดอีกครั้งบนโค้ดสุดท้าย (ผลตามหัวข้อ 2)

## 5. การตรวจด้วยเบราว์เซอร์จริง (manual probes)

| ตรวจ | ผล |
| --- | --- |
| รูปจาก IndexedDB | `<img>.naturalWidth = 1200` (blob URL) |
| วิดีโอ VP9 | `readyState = 4`, `duration = 5s`, `currentSrc = blob:` |
| เสียง WAV | `readyState = 4`, `duration = 6s` |
| ไฟล์แนบ | `<a download="notes-2569.txt" href="blob:...">` + ขนาด 2.6 KB |
| Time travel ย้อนกลับ | แคปซูลที่เปิดแล้วกลับเป็น «ผนึกอยู่» และ album ถูกลบออกจาก DOM |
| Preview unlock | แสดง banner PREVIEW UNLOCK, เปิดอ่านได้, reload แล้วหายและกลับไปผนึก |
| SIMULATED TIME | banner แสดงทุกหน้าเมื่อ offset ≠ 0 พร้อมปุ่มกลับเวลาจริง |
| WebGL fallback | ซ่อน canvas, แสดงภาพนิ่ง + ข้อความ «ภาพนิ่ง (WebGL ไม่พร้อมใช้งาน)» |
| Reduced motion | ไม่มี canvas เลย, ใช้ fallback |
| Responsive | 390×844 และ 1440×900 ไม่มี horizontal overflow |

ภาพหลักฐานอยู่ใน [`screenshots/`](screenshots/):
`home-desktop.jpg`, `home-mobile.jpg`, `explore.jpg`, `story-open.jpg`, `capsule-ready-to-open.jpg`, `create-review.jpg`, `file-attachment.jpg`

## 6. บั๊กที่พบระหว่างพัฒนาและแก้แล้ว

1. **Seed ชนกับ immutability guard** เมื่อเปิดหน้าแรกครั้งแรก (StrictMode เรียก effect สองครั้ง)
   → เพิ่ม in-flight promise ต่อ repository และให้ seed แทนที่ระเบียน seed เดิมก่อน `put`
2. **แท็กภาษาไทยถูก reject** เพราะ regex ไม่รับ combining marks (`\p{M}`)
   → แก้ regex และเพิ่ม unit test ภาษาไทย
3. **`sealDraft` ลบ `seriesId`** เมื่อไม่ได้ส่งพารามิเตอร์ที่สาม (spread ทับด้วย `undefined`)
   → ใช้ payload เดิมเมื่อไม่ระบุ seriesId และเพิ่ม test episode
4. **หน้า `/create/:draftId` ค้างที่ loader** หลัง reload เพราะ StrictMode cleanup ยกเลิก async ก่อน `setDraft`
   → เอา cancellation ออกและเพิ่ม error handling
5. **`.page-loader` ซ้ำ** ระหว่าง boot กับ CreatePage ทำให้ assertion สับสน → แยกความหมายด้วยการรอ heading
6. **ปุ่ม required asterisk กลายเป็นส่วนหนึ่งของชื่อ label** ทำให้ `getByLabel(..., {exact:true})` หาไม่เจอ
   → ย้ายเครื่องหมาย `*` ไปเป็น CSS `::after` (accessible name สะอาด)
7. **แคปซูลหมดอายุไม่ปรากฏที่ไหนเลย** ทำให้ตัวกรองสถานะ «หมดอายุ» ว่างเปล่า
   → ตัดสินใจให้ public ที่หมดอายุยังอยู่ในฟีด/ไทม์ไลน์ในฐานะ «จดหมายเหตุ» แต่ไม่แสดงเนื้อหา (D5)
8. **รีแอ็กชัน/ฟอลโลว์ทดสอบผิดบัญชี** (mai ติดตาม nop อยู่แล้ว) → เปลี่ยนเคสทดสอบเป็น jin
9. **countdown ไม่ตามเวลาจำลอง** — `Countdown` ใช้ `Date.now()` ตรง ๆ ทำให้เมื่อเปิด Time Travel
   ตัวเลขยังเป็นเวลาจริง → เพิ่ม `ClockContext` + `useClockNow` ให้ทุก countdown อ่านนาฬิกาเดียวกัน
10. **หน้ายังอ่านได้เมื่อย้อนเวลาโดยไม่ reload** — เดิมตัดสินจากผล fetch ครั้งแรก
    → ตัดสิน `canRead` จาก `liveStatus` ทุกเรนเดอร์ และ auto-reload เมื่อสถานะพลิกเป็น open

## 7. ข้อค้าง / ข้อจำกัดที่ยังเหลือ (ตามจริง)

1. **Bundle ใหญ่** — JS 1.45 MB (gzip 397 kB) เพราะ three.js ยังโหลดพร้อมแอป
   ไม่ได้ทำ route-level lazy loading; Vite เตือน chunk > 1.4 MB
2. **ไม่มี Safari/Firefox testing** — ทดสอบเฉพาะ Chromium (Playwright); WebGL fallback ถูกจำลองด้วยการปิด `getContext`
3. **jsdom + fake-indexeddb ไม่ structured-clone Blob** — unit test จึงตรวจ metadata ของ media
   ส่วนไบต์จริงตรวจในเบราว์เซอร์แล้ว (ภาพ/วิดีโอ/เสียง/ไฟล์)
4. **ไม่มี automated a11y audit (axe)** — ตรวจด้วย focus trap/Esc/skip link/label/alt และ manual review
5. **oxlint 14 warnings** — เป็นคำแนะนำของ react-compiler (set-state-in-effect, only-export-components, refs)
   ไม่มี error; ไม่ได้แก้เพราะเป็น pattern ที่ตั้งใจ (async boot/state)
6. **ความปลอดภัยระดับไคลเอนต์เท่านั้น** — ใครเปิด DevTools อ่าน IndexedDB ได้ (ระบุใน SECURITY_LIMITATIONS)
7. **Seed reactions 21 รายการ** ไม่ใช่ 24–36 ตามที่ร่างไว้ เพราะเพดานทางคณิตศาสตร์ของ 7 แคปซูลเปิด × 3 บัญชี
   (1 คน 1 รีแอ็กชัน/แคปซูล)
8. **ไม่มี real backend** — API/DB/storage/authz ทั้งหมดเป็นเอกสารใน `FUTURE_BACKEND.md` เท่านั้น
9. **demo password เปิดเผย** (`dream136`) — ใช้สำหรับบัญชีตัวอย่างเท่านั้น
10. **Drag-and-drop** ทดสอบด้วยเมาส์ใน Chromium และมีปุ่มลูกศรเป็นทางเลือกคีย์บอร์ด; ยังไม่ได้ทดสอบบน touch drag

## 8. วิธีทำซ้ำ

```bash
npm ci
npm run typecheck
npm test
npm run build
npx playwright install chromium   # ถ้ายังไม่มี
npx playwright test --workers=1
npm run dev                       # http://127.0.0.1:5000
```

E2E ใช้ `reuseExistingServer: true` จึงรัน dev server ไว้ก่อนหรือปล่อยให้ Playwright เปิดเองก็ได้
