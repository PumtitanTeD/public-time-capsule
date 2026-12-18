# Public Time Capsule — ต้นแบบท้องถิ่น 100%

เว็บฝากความทรงจำสาธารณะที่ผนึกข้อความ รูป เสียง วิดีโอ และไฟล์ไว้ล่วงหน้า
แล้วเปิดให้อ่านเมื่อ **ถึงเวลาที่กำหนดเท่านั้น** — เป็นต้นแบบที่รันได้จริงบน `localhost`
ไม่มีคลาวด์ ไม่มี API ภายนอก ไม่มี analytics และไม่มีการโหลด asset จาก CDN ตอนใช้งาน

> หมายเหตุสำคัญ: นี่คือ **high-fidelity functional local prototype** ไม่ใช่ระบบ production-ready online
> ข้อมูลทั้งหมดอยู่ใน IndexedDB ของเบราว์เซอร์เครื่องนี้ และไม่สามารถแชร์ข้ามเครื่องได้

![หน้าแรกของ Public Time Capsule](docs/screenshots/home-desktop.jpg)

<p align="center">
  <img src="docs/screenshots/explore.jpg" alt="หน้าสำรวจแคปซูล" width="49%" />
  <img src="docs/screenshots/story-open.jpg" alt="หน้าอ่านเรื่องราวในแคปซูล" width="49%" />
</p>

---

## เริ่มใช้งาน

```bash
npm install
npm run dev          # http://127.0.0.1:5000
```

พอร์ต **5000** ถูกกำหนดตายตัว (`strictPort`) ทั้ง dev, preview และ E2E
เพื่อไม่ให้ชนกับโปรเจกต์อื่นในเครื่อง

```bash
npm run build        # typecheck (tsc -b) + production build
npm run preview      # เสิร์ฟ dist บนพอร์ต 5000
npm run typecheck    # tsc -b (รวม e2e)
npm test             # Vitest + Testing Library (99 tests)
npm run e2e          # Playwright (desktop + mobile)
```

ครั้งแรกที่เปิดหน้าเว็บ ระบบจะสร้างชุดข้อมูลตัวอย่างลง IndexedDB โดยอัตโนมัติ
(ใช้เวลาประมาณ 1–3 วินาที ขึ้นกับความเร็วของเครื่อง) จากนั้นจึงเข้าสู่หน้าแรก

### บัญชีตัวอย่าง

| ชื่อ | handle | บทบาท |
| --- | --- | --- |
| ไม กนกวรรณ | `maikanok` | นักเขียน/บรรณารักษ์ — เจ้าของซีรีส์ «จดหมายจากห้องอ่านหนังสือชั้นสอง» |
| นพ นพดล | `noppadol` | ช่างภาพกลางคืน — เจ้าของซีรีส์ «แผนที่ความทรงจำเมือง» |
| จิน จิรา | `jinjira` | ครู/นักพฤกษศาสตร์ — แคปซูลถึงเด็ก ๆ และเมล็ดในอนาคต |
| ผู้มาเยือนท้องฟ้า | `visitor` | บัญชีอ่าน/กดรีแอ็กชัน ไม่มีแคปซูล |

รหัสผ่านของบัญชีตัวอย่างแสดงอยู่ในหน้า Login ของแอปเอง (เป็นรหัสเดโมสำหรับบัญชีสมมติในเบราว์เซอร์เท่านั้น ไม่ใช่บัญชีจริง และเก็บเป็นแฮช PBKDF2-SHA256 + salt ไม่ใช่ข้อความตรง)
หน้า `/login` มีปุ่ม «เข้าใช้» ต่อบัญชีเพื่อสลับบัญชีได้ทันที และหน้า `/settings`
มี Demo Mode สำหรับสลับบัญชีระหว่างทดสอบสิทธิ์

### เส้นทางที่ควรลอง

| เส้นทาง | สิ่งที่เห็น |
| --- | --- |
| `/` | ฮีโร่ 3D + แคปซูลใกล้เปิด + แคปซูลที่เพิ่งเปิด + ซีรีส์ |
| `/explore` | ค้นหา/กรองหมวด อารมณ์ แท็ก สถานะ และเรียงลำดับ |
| `/timeline` | เดินตามปีที่แคปซูลจะเปิด (รวมปี 2126) |
| `/random` | สุ่มเฉพาะแคปซูลสาธารณะ |
| `/capsule/:id` | สถานะผนึก/เปิด/หมดเวลา + พิธีเปิด + อัลบั้มหลายหน้า |
| `/create` | Wizard 5 ขั้น พร้อม drag-and-drop และบันทึกฉบับร่างอัตโนมัติ |
| `/settings` | Time Travel, Preview Unlock (Dev Mode), Demo Mode, Reset |

---

## ข้อจำกัดที่ต้องรู้

- ข้อมูลอยู่ใน IndexedDB ของเบราว์เซอร์นี้เท่านั้น — ล้างข้อมูลเบราว์เซอร์ = ข้อมูลหาย
- ลิงก์แคปซูลเป็น `localhost` จึงใช้ได้เฉพาะเครื่องนี้ ไม่ใช่ลิงก์แชร์
- การซ่อนเนื้อหายังผนึกเป็นการป้องกันระดับแอป (ไม่ได้ส่ง pages/blocks ไปยัง UI)
  แต่ **ไม่สามารถกันคนที่เปิด DevTools อ่าน IndexedDB ได้**
- การตรวจเนื้อหาเป็นกฎพื้นฐานในเครื่อง ไม่ใช่ AI และไม่ได้ตรวจภาพ/เสียงจริง
- ไม่มีระบบกู้คืนบัญชี ไม่มีอีเมลยืนยัน ไม่มีผู้ดูแลระบบ
- ยังไม่มีการทดสอบบน Safari/Firefox จริง (ทดสอบบน Chromium ผ่าน Playwright)

รายละเอียดเต็มอยู่ใน [`docs/SECURITY_LIMITATIONS.md`](docs/SECURITY_LIMITATIONS.md)
และผลทดสอบจริงอยู่ใน [`docs/QA_REPORT.md`](docs/QA_REPORT.md) (99 unit tests · 31 E2E tests ผ่านทั้งหมด)

---

## โครงสร้างโปรเจกต์

```
src/
  app/            # bootstrap, providers, clock, router, error boundary
  domain/         # types, lifecycle, countdown, visibility, validation, moderation
  repositories/   # interfaces + Dexie (IndexedDB) adapter
  services/       # auth, capsule service, seed, PBKDF2 helpers
  features/       # home, explore, timeline, random, story, series, profile, creator, settings, auth, about
  components/     # ui primitives + capsule components + layout
  visuals/        # three.js vessel scene + WebGL/CSS fallback
  data/           # declarative seed content (18 capsules, 2 series)
  styles/         # design tokens + base + components + layout + pages
  tests/          # setup + fixtures
e2e/              # Playwright specs (desktop + mobile)
docs/             # decisions, architecture, data model, backend contract, security, QA
scripts/          # deterministic local media generator (Pillow + ffmpeg)
public/demo/      # bundled media (4 JPG, 1 WebM, 1 WAV, 1 TXT)
```

สถาปัตยกรรมและเหตุผลการตัดสินใจอยู่ใน [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md),
[`docs/DATA_MODEL.md`](docs/DATA_MODEL.md), [`docs/DECISIONS.md`](docs/DECISIONS.md)
และระบบดีไซน์อยู่ใน [`docs/DESIGN.md`](docs/DESIGN.md)

---

## สื่อตัวอย่างในเครื่อง

`public/demo/` ถูกสร้างด้วยสคริปต์ [`scripts/gen-media.py`](scripts/gen-media.py)
(procedural artwork จาก numpy + ffmpeg เข้ารหัส VP9 และ WAV ที่สังเคราะห์เอง)
ไม่ได้ดาวน์โหลดจากอินเทอร์เน็ต และตอน seed จะถูกอ่านเป็น Blob แล้วเก็บลง IndexedDB

สร้างใหม่ได้ด้วย (ต้องมี Python + numpy + Pillow และ ffmpeg):

```bash
npm run seed:media
```

ผู้ใช้ทั่วไปไม่ต้องรันสคริปต์นี้ — ไฟล์ถูก commit ไว้แล้ว

## ใบอนุญาต (License)

ซอร์สโค้ดเผยแพร่ภายใต้ [MIT License](LICENSE) แอปนี้เป็นเดโมที่เก็บข้อมูลในเบราว์เซอร์ของคุณเท่านั้น (IndexedDB) ไม่มีเซิร์ฟเวอร์และไม่มีบัญชีจริง ยังไม่มีเดโมออนไลน์ ให้รันในเครื่องตามหัวข้อเริ่มใช้งาน
