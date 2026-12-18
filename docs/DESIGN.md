# Design System — Public Time Capsule

## 1. จุดยืนของภาพ (visual point of view)

«ห้องเก็บความทรงจำใต้ท้องฟ้ากลางคืน» — ไม่ใช่ dashboard และไม่ใช่หน้า CRUD
ทุกหน้าอยู่บนท้องฟ้าสีม่วงเข้มที่มีดาวจาง ๆ แสงเรืองจากภาชนะเป็นแหล่งกำเนิดแสงหลัก
ตัวอักษรไทยอ่านง่าย เนื้อเรื่องใช้ serif เมื่อเป็นจดหมาย และ sans เมื่อเป็นบันทึก
ความรู้สึกที่ต้องการ: **อบอุ่น ลึกลับ และรอคอย** ไม่ใช่ความหวือหวาแบบเกม

หลักที่ใช้ตัดสินทุกครั้งที่กำกวม:

1. **ภาชนะคือพระเอก** — 3D vessel / ภาพนิ่งของภาชนะต้องเด่นกว่าการ์ดและปุ่ม
2. **เวลาแสดงออกด้วยตัวเลขที่นิ่ง** — countdown ใช้ tabular numerals, ไม่กระพริบ
3. **แสงไม่ใช่สีพื้น** — ใช้ radial glow จากจุดเดียว (accent) ไม่ไล่สีทั้งหน้า
4. **การเคลื่อนไหวมีหนึ่งช่วงที่ออกแบบ** — พิธีเปิด ไม่ใช่ทุก section เด้งเข้าจอ

## 2. Tokens (`src/styles/tokens.css`)

### สี
| token | ค่า | ใช้ |
| --- | --- | --- |
| `--bg-0` | `#050410` | พื้นหลังสุด |
| `--bg-1` / `--bg-2` / `--bg-3` | `#090718` / `#110c27` / `#1a1336` | ชั้นพื้นผิว |
| `--surface*` | rgba ชุดม่วงเข้ม | panel/dialog/card |
| `--text` | `#f2eeff` | หัวข้อ/ข้อความหลัก |
| `--text-muted` | `#b0a6d1` | เนื้อความรอง (ผ่าน 4.5:1 บนพื้นเข้ม) |
| `--text-dim` | `#81779f` | metadata (ใช้กับตัวเล็กเท่านั้น) |
| `--violet` / `--violet-bright` | `#a58bff` / `#c4b2ff` | accent หลัก/ลิงก์ |
| `--cyan`, `--amber`, `--rose`, `--mint` | ตามธีม | สถานะ/อารมณ์ |
| `--line`, `--line-strong` | rgba ม่วงอ่อน | เส้นขอบ |
| `--danger`, `--warning`, `--success` | ตามชื่อ | feedback |

ธีมภาชนะ 5 แบบ override `--accent`, `--accent-soft`, `--accent-deep`, `--accent-glow`
บน wrapper `.theme-*` → การ์ด/ฮีโร่/อัลบั้มรับสีเดียวกันทั้งชุด

### ตัวอักษร
- `--font-sans`: **Noto Sans Thai** (400/500/600/700) — เนื้อหาและ UI
- `--font-display`: **Cormorant Garamond** (500/600 + italic) — ตัวเลขปี, ชื่อแบรนด์, คำโปรย serif
- scale: `--text-xs` 0.75 → `--text-4xl` clamp(2.4, …, 4.2)
- display สูงสุดไม่เกิน 6rem; tracking ต่ำสุด -0.03em
- เนื้อความยาว 60–70ch, line-height 1.75–1.95

### ระยะ/รูปทรง
- `--shell: 1280px`, gutter `clamp(1rem, 3vw, 3rem)`
- radius: 10 / 16 / 24 / 32 / pill
- ระยะแนวตั้ง section: `clamp(2.6rem, 4vw, 5.5rem)`
- เงานิ่ง: `--shadow-card`, `--shadow-deep` (มี offset + blur ทุกตัว)

## 3. องค์ประกอบหลัก

| องค์ประกอบ | รายละเอียด |
| --- | --- |
| `Button` | 5 variant (primary/soft/outline/ghost/danger) × 3 size; primary มี inner highlight + offset shadow; loading spinner; block |
| `Field` / `LabeledInput` | label + hint + error, `aria-invalid`, required แสดงด้วย `::after` (ไม่กิน accessible name) |
| `CapsuleCard` | ซองจดหมาย: art ภาชนะ + สถานะ + หมวด + title + teaser + เจ้าของ + เวลา (countdown ถ้าผนึก) |
| `Countdown` | `role="timer"` + aria-label เต็ม; segments ปี/เดือน/วัน หรือ ชม:นาที:วินาที; compact mode |
| `AlbumViewer` | tabs + stage + prev/next + dots; ลูกศรซ้าย/ขวาเมื่อโฟกัส stage |
| `ReactionBar` | 4 ปุ่ม toggle (heart/spark/tear/star) + จำนวน, `aria-pressed` |
| `Modal` | focus trap, Esc, คืนโฟกัส, ล็อก scroll |
| `Toast` | มุมขวาล่าง, `aria-live=polite`, 4 tone |
| `VesselStage` | three.js + fallback 3 ระดับ (WebGL/reduced-motion/error) |
| `Icon` | 56 ไอคอน SVG เขียนเอง 24px stroke 1.5 (ไม่มี emoji) |

## 4. Motion

- Easing: `--ease-out: cubic-bezier(.22,1,.36,1)`; ระยะ 160/240/520 ms
- **หนึ่งช่วงที่ออกแบบ**: พิธีเปิดแคปซูล — ภาชนะหมุนเร็วขึ้น + ขยาย + starfield เคลื่อน + progress bar 1.5s
- Hover การ์ด: ยกขึ้น 4px + เปลี่ยนสีขอบ + เงาลึกขึ้น (ไม่ใช้ transform scale)
- Toast/dialog: fade + translateY สั้น ๆ
- `prefers-reduced-motion` หรือสวิตช์ใน Settings → ปิด animation, ใช้ `VesselFallback`, ไม่มี canvas

## 5. Accessibility

- Skip link เป็น element แรกของหน้า และโฟกัสได้
- Focus ring 2px `--focus` offset 3px ทุก interactive element
- ลำดับหัวข้อ: h1 หนึ่งตัวต่อหน้า, h2 ตาม section, h3 ในการ์ด
- ฟอร์มทุกช่องมี label จริง; error ใช้ `role="alert"`
- Dialog: `role="dialog"`, `aria-modal`, focus trap, Esc, คืนโฟกัส
- ภาษา: `<html lang="th">`; ตัวเลขใช้ `font-variant-numeric: tabular-nums`
- สี: ข้อความรองผ่าน 4.5:1; placeholder ใช้ `#9188b0`; ไม่ใช้สีอย่างเดียวสื่อความหมาย (มีข้อความ/ไอคอนกำกับ)
- ปุ่มไอคอนมี `aria-label` ภาษาไทยทุกปุ่ม
- ไม่มี autoplay เสียง; ผู้ใช้ต้องกดเปิด

## 6. Responsive

- Desktop-first 1440 → mobile 390
- Breakpoints: 560 / 720 / 860 / 880 / 900 / 980 (ตามองค์ประกอบ ไม่ใช่ device)
- ฮีโร่: 2 คอลัมน์ ≥900px; มือถือเรียงลงและซองแคปซูลเป็นการ์ดเต็มความกว้าง
- การ์ด: `auto-fill minmax(min(100%,268px),1fr)`
- ตาราง timeline: ปีซ้ายแบบ sticky บนจอใหญ่, Stack บนมือถือ
- Header: nav ซ่อน <980, hamburger + full-width menu; brand sub ซ่อน <720
- ไม่มี horizontal scroll (ตรวจด้วย Playwright ทุกหน้า)

## 7. Theming

`VesselTheme` 5 ชุด: `midnight-violet`, `dawn-amber`, `deep-sea`, `rose-quartz`, `forest-static`
แต่ละชุดให้นิยาม `--accent`, `--accent-soft`, `--accent-deep`, `--accent-glow` และ swatch 3 สี
ผู้สร้างเลือกได้ใน wizard และติดไปทุกที่ของการ์ด/หน้าแคปซูล

## 8. ข้อควรระวังเมื่อแก้ดีไซน์

- อย่าเพิ่ม gradient text หรือ kicker เหนือหัวข้อ
- อย่าใช้ emoji เป็นไอคอน
- อย่าใส่ border ด้านเดียว (ใช้ขอบเต็มหรือ tint)
- อย่าเพิ่ม card ซ้อน card
- ทุก shadow ต้องมี offset + blur; halo สีไม่มี offset ใช้เฉพาะ glow ของภาชนะ
- ภาพ/ไอคอนต้องมากับข้อความ ไม่ใช่สีเดียว
