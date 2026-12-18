# Data Model — Public Time Capsule

ข้อมูลทั้งหมดเก็บใน IndexedDB ฐานข้อมูลชื่อ `public-time-capsule` (Dexie schema v1)
เวลาเป็น **epoch milliseconds** (`number`) ทุกที่; ISO string ถูกสร้างเฉพาะตอนแสดงผล/ส่งออก

## 1. ตารางและ index

| table | key | index | ใช้ทำอะไร |
| --- | --- | --- | --- |
| `users` | `id` | `&handle, isDemo, createdAt` | บัญชีจำลอง + โปรไฟล์ |
| `sessions` | `id` | `userId, createdAt` | session ที่อ้างจาก localStorage |
| `capsules` | `id` | `ownerId, visibility, unlockAt, expiresAt, seriesId, createdAt, sealedAt, *tags` | แคปซูลที่ผนึกแล้ว/ฉบับร่างระดับแคปซูล |
| `media` | `id` | `ownerId, capsuleId, kind, createdAt` | metadata + `Blob` ของสื่อ |
| `series` | `id` | `ownerId, visibility, createdAt` | ซีรีส์ |
| `follows` | `id` = `followerId:followingId` | `followerId, followingId, createdAt` | ความสัมพันธ์ติดตาม |
| `reactions` | `id` = `capsuleId:userId` | `capsuleId, userId, kind, createdAt` | 1 คน 1 รีแอ็กชันต่อแคปซูล |
| `drafts` | `id` | `ownerId, updatedAt` | ฉบับร่างที่แก้ได้ |
| `meta` | `key` | — | `seed.version`, `seed.seededAt` |
| `clock` | `id` = `clock` | — | (สงวน) เวลาจำลองแบบถาวร ถ้าเปิดใช้ในอนาคต |

> ในต้นแบบนี้ offset ของ Time Travel เก็บใน `localStorage` (`ptc.clock.offset`) เพราะเป็น preference เล็ก ๆ
> ส่วน `clock` table สงวนไว้สำหรับกรณีที่ต้องการเก็บ override ในฐานข้อมูล

## 2. รูปแบบข้อมูลหลัก

### User
```ts
{
  id: string
  handle: string          // a-z0-9_ เท่านั้น, ไม่ซ้ำ
  displayName: string
  bio: string
  avatarSeed: string      // ใช้สร้าง gradient avatar
  coverTone: VesselTheme
  createdAt: number
  isDemo: boolean
  passwordHash?: string   // PBKDF2-SHA256 120k iterations, base64
  passwordSalt?: string   // random 16 bytes, base64
}
```
**ไม่เก็บ plain-text password** และไม่เก็บอีเมล/เบอร์โทร (ไม่มีในผลิตภัณฑ์นี้)

### Capsule
```ts
{
  id, ownerId, title, teaser,
  category: 'memory'|'letter'|'dream'|'place'|'person'|'era'|'wish',
  mood: 'nostalgic'|'hopeful'|'bittersweet'|'serene'|'electric'|'tender',
  tags: string[],
  vessel: 'celestial'|'memory-box'|'sealed-letter',
  theme: 'midnight-violet'|'dawn-amber'|'deep-sea'|'rose-quartz'|'forest-static',
  visibility: 'public'|'unlisted'|'private',
  createdAt: number,
  unlockAt: number,          // เงื่อนไขปลดล็อกเดียว
  expiresAt?: number,
  sealedAt: number | null,   // null = ยังไม่ผนึก (แต่ผู้ใช้สร้างผ่าน draft)
  seriesId?: string,
  episode?: number,          // 1-based
  pages: Page[],
  schemaVersion: 1
}
```

### Page / Block
```ts
Page  = { id, title, blocks: Block[] }
Block = { id, type: 'text', text, style: 'serif'|'sans' }
      | { id, type: 'image'|'video'|'audio'|'file', mediaId, caption }
```
ข้อจำกัด: ≤ 20 หน้า, ≤ 12 บล็อก/หน้า, ≤ 60 บล็อก/แคปซูล, ข้อความ ≤ 4,000 ตัวอักษร

### MediaAsset
```ts
{ id, ownerId, capsuleId?, kind, mimeType, fileName, byteSize, blob: Blob, createdAt, durationMs?, width?, height? }
```
- `capsuleId` จะถูกเติมตอนผนึก (`attachToCapsule`)
- สื่อของฉบับร่าง (`capsuleId` ว่าง) เข้าถึงได้เฉพาะเจ้าของ

### Draft
```ts
{ id, ownerId, data: CapsuleDraft, createdAt, updatedAt }
CapsuleDraft = { title, teaser, category, mood, tags, vessel, theme, visibility, unlockAt, expiresAt?, seriesId?, pages }
```

### Series / Follow / Reaction
```ts
Series  = { id, ownerId, title, description, vessel, theme, visibility, createdAt }
Follow  = { id: `${followerId}:${followingId}`, followerId, followingId, createdAt }
Reaction= { id: `${capsuleId}:${userId}`, capsuleId, userId, kind: 'heart'|'spark'|'tear'|'star', createdAt }
```

## 3. ค่าที่ไม่เก็บเป็น flag (derive ทุกครั้ง)

| ค่า | คำนวณจาก | เหตุผล |
| --- | --- | --- |
| `status` (`locked/open/expired`) | `now` เทียบ `unlockAt`/`expiresAt` | ย้อนเวลาต้องกลับไปล็อกได้ทันที |
| จำนวนหน้า/บล็อกในฟีด (`pageCount`, `blockCount`) | โครงสร้าง `pages` | เป็น metadata ไม่ใช่เนื้อหา |
| reaction count | ตาราง `reactions` | toggle ได้และไม่ต้อง sync |
| follower/following count | ตาราง `follows` | |

## 4. Lifecycle

```
create wizard ──(autosave ทุก ~900ms)──▶ drafts
                                          │ sealDraft()
                                          ▼
                              validation + media ownership check
                                          │
                                          ▼
                         capsules (sealedAt = now, pages ล็อก)
                         media.capsuleId = capsule.id
                         drafts row ถูกลบ
                                          │
                       ┌──────────────────┼──────────────────┐
                       ▼                  ▼                  ▼
                    locked              open              expired
                (now < unlockAt)   (unlockAt ≤ now)   (expiresAt ≤ now)
                       │                  │                  │
                  summary only        full capsule      summary only
```

- หลังผนึกแล้ว แก้ไขไม่ได้: `CapsuleRepository.put` เปรียบเทียบ fingerprint ของแคปซูลที่ผนึกแล้ว
  และโยน `ImmutableCapsuleError` หากเนื้อหาต่างจากเดิม
- ซีรีส์เพิ่มตอนใหม่ได้โดยสร้างแคปซูลใหม่ (episode = จำนวนตอนที่มีอยู่ + 1) ไม่แตะตอนเก่า
- expired ไม่ถูกลบอัตโนมัติ — ยังอยู่ในรายการเพื่อเป็นหลักฐานว่ามีอยู่จริง แต่ไม่แสดงเนื้อหา

## 5. Seed data

- ผู้ใช้ 4 บัญชี (3 ผู้สร้าง + 1 ผู้ชม), 18 แคปซูล, 2 ซีรีส์, 5 follow, 21 reaction
- สถานะ ณ เวลา seed: open 7, locked 8, expired 3
- visibility: public 13, unlisted 3, private 2
- vessel: 6/6/6, ครบทั้ง 5 ธีม, ครบทุกหมวด/อารมณ์
- มีเคส 100 ปีปฏิทิน, 45 นาที, 7 วัน, ~2 ปี, ~25 ปี, ~60 ปี, และ open ที่จะหมดอายุใน 3 วัน
- id ของ seed เป็น deterministic (`seed_user_*`, `seed_cap_*`, `seed_series_*`) → seed ซ้ำไม่สร้างข้อมูลซ้ำ
- เนื้อหาอยู่ใน `src/data/seed-content.ts` (declarative, pure function ของ `now`)

## 6. ขนาดข้อมูล & migration

- แคปซูล 1 ใบ: metadata ไม่กี่ KB + Blob ตามจริง (สูงสุด 60 MB ต่อบัญชี)
- `schemaVersion: 1` ใน Capsule เพื่อรองรับ migration ในอนาคต
- Dexie `version(1)`; การเพิ่มตาราง/index ให้เพิ่ม `version(2).stores({...}).upgrade(...)`
- การ export/import ไม่ได้ทำในต้นแบบนี้ (ระบุใน FUTURE_BACKEND)
