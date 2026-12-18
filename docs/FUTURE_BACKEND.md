# Future Backend — สถาปัตยกรรมและสัญญา API (เอกสารเท่านั้น)

> เอกสารนี้อธิบาย «ถ้าจะทำให้เป็นบริการออนไลน์จริง» ต้องมีอะไรบ้าง
> **ยังไม่มีการสร้าง backend, ฐานข้อมูลออนไลน์, auth ภายนอก หรือ storage ใด ๆ ในโปรเจกต์นี้**
> ต้นแบบที่ส่งมอบรันบน IndexedDB ในเครื่องเท่านั้น

## 1. ภาพรวมระบบเป้าหมาย

```
Browser (React) ──HTTPS──▶ API Gateway ──▶ Auth Service (Argon2id, sessions)
                                   │
                                   ├──▶ Capsule Service ──▶ PostgreSQL (primary)
                                   │                         └─ read replica
                                   ├──▶ Media Service ──▶ S3-compatible bucket
                                   │                     (signed PUT/GET, lifecycle)
                                   ├──▶ Moderation Queue ──▶ workers + human review
                                   └──▶ Notification Service (email)  [ไม่ใช่ scope ปัจจุบัน]
```

หลักการ:

1. **เซิร์ฟเวอร์เป็นผู้ตัดสินเวลา** (authoritative clock, NTP-synced) — ห้ามเชื่อเวลาไคลเอนต์
2. **ทุก authorization เกิดที่เซิร์ฟเวอร์** — client เป็นเพียงผู้แสดงผล
3. **เนื้อหาที่ผนึกไม่ออกจากฐานข้อมูล** จนกว่า `now >= unlock_at` (บังคับที่ query level)
4. **media ไม่อยู่ใน JSON ของแคปซูล** — ใช้ signed URL อายุสั้น
5. **immutability** บังคับด้วย constraint/trigger ไม่ใช่แค่ application logic

## 2. Authentication

| เรื่อง | ข้อเสนอ |
| --- | --- |
| การเก็บรหัสผ่าน | Argon2id (memory 64 MB, iterations 3, parallelism 4) + per-user salt |
| Session | opaque random 256-bit, เก็บเป็น hash ใน DB, ส่งใน `HttpOnly; Secure; SameSite=Lax` cookie |
| CSRF | double-submit token หรือ same-site cookie + custom header |
| Rate limit | 5 ครั้ง/นาที ต่อ IP+account, exponential backoff, CAPTCHA เมื่อจำเป็น |
| บัญชีตัวอย่าง | แยก environment `demo`, seed ด้วยข้อมูลสมมติ, ปิดการสมัครจริงชั่วคราว |
| รีเซ็ตรหัสผ่าน | token อายุ 30 นาทีส่งทางอีเมล (ต้องมีอีเมลในบัญชีจริง) |
| 2FA | TOTP ทางเลือก (ไม่ใช่ scope รอบนี้) |

**Endpoints**

```
POST /v1/auth/signup      { handle, displayName, password }        → 201 { user, session }
POST /v1/auth/login       { handle, password }                     → 200 { user }
POST /v1/auth/logout                                               → 204
GET  /v1/auth/session                                              → 200 { user } | 401
PATCH /v1/users/me        { displayName?, bio?, coverTone? }        → 200 { user }
GET  /v1/users/:handle                                             → 200 { user, counts }
```

## 3. API สัญญาหลัก

ทุก endpoint ใช้ JSON, ต้องมี session (ยกเว้น GET ที่ระบุว่า public)
error รูปแบบเดียวกัน:

```json
{ "error": { "code": "CAPSULE_LOCKED", "message": "แคปซูลยังไม่ถึงเวลาเปิด", "requestId": "..." } }
```

### 3.1 Capsules

| Method | Path | หมายเหตุ |
| --- | --- | --- |
| `GET` | `/v1/feed?cursor=&category=&mood=&tag=&status=&sort=` | public เท่านั้น; locked คืน summary |
| `GET` | `/v1/capsules/:id` | คืน `summary` ถ้า locked/expired, `capsule` ถ้า open และมีสิทธิ์ |
| `POST` | `/v1/drafts` | สร้างฉบับร่าง |
| `PATCH` | `/v1/drafts/:id` | autosave (idempotent ด้วย `If-Match` ETag) |
| `DELETE` | `/v1/drafts/:id` | |
| `POST` | `/v1/drafts/:id/seal` | ตรวจ validation + media ownership + ตั้ง `sealed_at` |
| `GET` | `/v1/capsules/:id/episode-nav` | prev/next ในซีรีส์ (เฉพาะที่ผู้ดูเห็นได้) |

**Response shape (สรุป)**

```jsonc
// GET /v1/capsules/:id  (locked)
{
  "kind": "locked",
  "capsule": {
    "id": "cap_...", "title": "...", "teaser": "...",
    "category": "memory", "mood": "nostalgic", "tags": ["..."],
    "vessel": "celestial", "theme": "midnight-violet",
    "visibility": "public", "createdAt": "2026-11-29T02:00:00Z",
    "unlockAt": "2027-11-29T02:00:00Z", "expiresAt": null,
    "pageCount": 3, "blockCount": 9,
    "owner": { "handle": "maikanok", "displayName": "ไม กนกวรรณ" }
  }
}
```

```jsonc
// GET /v1/capsules/:id  (open)
{
  "kind": "open",
  "capsule": {
    "...": "metadata เดียวกัน",
    "pages": [
      { "id": "page_...", "title": "...", "blocks": [
        { "id": "b1", "type": "text", "text": "...", "style": "serif" },
        { "id": "b2", "type": "image", "media": { "id": "m1", "url": "https://...signed", "width": 1200, "height": 800, "caption": "..." } }
      ]}
    ]
  }
}
```

**ข้อบังคับ:** ถ้า `now < unlock_at` หรือ `now >= expires_at` ต้องไม่คืน `pages`/`media` ในทุกกรณี
รวมถึง `HEAD`, cache và search index

### 3.2 Discovery

| Method | Path | หมายเหตุ |
| --- | --- | --- |
| `GET` | `/v1/explore` | เหมือน feed + facets (tags/categories/moods) |
| `GET` | `/v1/timeline?year=` | จัดกลุ่มตามปีที่เปิด |
| `GET` | `/v1/random` | public เท่านั้น, ตัด private/unlisted ที่ชั้น query |
| `GET` | `/v1/series` · `/v1/series/:id` | ตอนเรียงตาม episode |
| `POST` | `/v1/series` | สร้างซีรีส์ |

### 3.3 Social

| Method | Path | หมายเหตุ |
| --- | --- | --- |
| `PUT` | `/v1/capsules/:id/reaction` | body `{ kind }`; 409 ถ้าผนึกอยู่ |
| `DELETE` | `/v1/capsules/:id/reaction` | toggle off |
| `PUT` | `/v1/users/:id/follow` | ห้าม self-follow (422) |
| `DELETE` | `/v1/users/:id/follow` | |
| `GET` | `/v1/users/:handle/followers` | แบ่งหน้า |

### 3.4 Media

```
POST /v1/media/presign   { kind, fileName, contentType, byteSize }
                         → 200 { mediaId, uploadUrl, headers, expiresAt }
POST /v1/media/:id/complete
                         → 200 { mediaId, status: "ready" }
GET  /v1/media/:id/url   → 200 { url, expiresAt }   // ตรวจสิทธิ์ทุกครั้ง
```

- อัปโหลดตรงไปยัง object storage ด้วย presigned URL (ไม่ผ่าน API)
- ตรวจ `content-type` จาก magic bytes ที่ worker หลังอัปโหลด; quarantine ถ้าไม่ตรง
- signed GET อายุ 5–15 นาที; ห้าม cache สาธารณะ
- ต้องตรวจ `capsule.unlock_at <= now` ทุกครั้งที่ออก URL

## 4. ฐานข้อมูล (PostgreSQL) — ร่าง

```sql
create table users (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique check (handle ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null,
  bio text not null default '',
  password_hash text not null,
  password_salt text not null,
  cover_tone text not null default 'midnight-violet',
  created_at timestamptz not null default now()
);

create table capsules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id),
  title text not null check (char_length(title) between 4 and 80),
  teaser text not null check (char_length(teaser) between 10 and 240),
  category text not null,
  mood text not null,
  tags text[] not null default '{}',
  vessel text not null,
  theme text not null,
  visibility text not null check (visibility in ('public','unlisted','private')),
  created_at timestamptz not null,
  unlock_at timestamptz not null,
  expires_at timestamptz,
  sealed_at timestamptz,
  series_id uuid references series(id),
  episode int,
  schema_version int not null default 1,
  check (expires_at is null or expires_at > unlock_at),
  check (unlock_at <= created_at + interval '100 years')
);

create table pages (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references capsules(id) on delete cascade,
  position int not null,
  title text not null default '',
  unique (capsule_id, position)
);

create table blocks (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references pages(id) on delete cascade,
  position int not null,
  type text not null,
  text_content text,
  media_id uuid references media(id),
  caption text not null default '',
  check ((type = 'text') = (text_content is not null))
);

create table media (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references users(id),
  capsule_id uuid references capsules(id),
  kind text not null,
  mime_type text not null,
  file_name text not null,
  byte_size bigint not null,
  storage_key text not null,
  created_at timestamptz not null default now()
);

create table reactions (
  capsule_id uuid not null references capsules(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now(),
  primary key (capsule_id, user_id)
);

create table follows (
  follower_id uuid not null references users(id) on delete cascade,
  following_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
```

**Immutability ที่ระดับฐานข้อมูล**

```sql
create or replace function forbid_sealed_mutation() returns trigger language plpgsql as $$
begin
  if old.sealed_at is not null then
    raise exception 'capsule is sealed';
  end if;
  return new;
end $$;

create trigger capsules_no_update_after_seal
before update on capsules
for each row execute function forbid_sealed_mutation();
```

(ในทางปฏิบัติต้องอนุญาตการแก้ `visibility` เฉพาะกรณีที่ผลิตภัณฑ์อนุญาต — รอบนี้ «ห้ามทั้งหมด»)

**Query ที่ปลอดภัยสำหรับ locked content**

```sql
select c.*, null as pages
from capsules c
where c.id = $1
  and (c.unlock_at <= now() and (c.expires_at is null or now() < c.expires_at))
  and (c.visibility <> 'private' or c.owner_id = $viewer);
```
ถ้าไม่มีแถว → คืน summary จาก query ที่สอง (ไม่ join pages) แล้วให้ API ตัดสินใจ

## 5. Authorization matrix

| actor | locked public | open public | unlisted (direct) | private | draft | media |
| --- | --- | --- | --- | --- | --- | --- |
| guest | summary | full | summary/full ถ้า open | ❌ ไม่มี metadata | ❌ | เฉพาะที่ open+ไม่ private |
| logged-in | summary | full | ตาม visibility | ❌ | ❌ | ตามแคปซูล |
| owner | summary | full | full | full | full | ทั้งหมดของตัวเอง |
| moderator | ตามนโยบาย | ตามนโยบาย | ตามนโยบาย | ❌ | ❌ | เฉพาะที่ถูกรายงาน |

## 6. Authoritative clock

- ใช้ `now()` ของ PostgreSQL เป็นแหล่งเดียวในการตัดสิน (`clock_timestamp()` ถ้าต้องการค่าต่อคำขอ)
- เซิร์ฟเวอร์ซิงก์ NTP และตั้ง `statement_timeout`/`lock_timeout`
- ห้ามรับ `unlock_at` จาก client โดยไม่ตรวจว่า `> now()` และ `<= created_at + 100 years`
- response ทุกครั้งแนบ `serverTime` เพื่อให้ client แสดง countdown ตรงกัน

## 7. Moderation (แยก «คน» กับ «โมเดล» ให้ชัด)

1. **Rule-based** — คำต้องห้าม, ชนิดไฟล์, ขนาด, ชื่อไฟล์
2. **Model-based** — ต้องระบุรุ่น/ผู้ให้บริการ และติดป้ายใน UI ว่า «ตรวจโดยระบบอัตโนมัติ»
   (ต้นแบบนี้ **ไม่มี** ขั้นนี้)
3. **Human review** — คิวสำหรับเนื้อหาที่ถูก flag หรือถูกรายงาน
4. กระบวนการอุทธรณ์ + audit log ทุกการตัดสิน
5. การลบต้องเก็บเหตุผลและผู้ดำเนินการ (soft delete + tombstone)

## 8. Storage lifecycle

- Object storage: bucket แยก public/private, เข้ารหัส SSE, versioning เปิด
- Lifecycle: ย้าย media ของแคปซูลที่ expired ไปชั้น cold หลัง 30 วัน; ลบเมื่อเจ้าของลบหรือตามนโยบาย
- ไม่ลบอัตโนมัติเมื่อ expired (ตามข้อกำหนดผลิตภัณฑ์)

## 9. Migration จากต้นแบบนี้

1. **Export** — เขียนสคริปต์อ่าน IndexedDB (`capsules`, `media`, `users`, …) เป็น JSON + ไฟล์ Blob
2. **Import** — API ฝั่งเซิร์ฟเวอร์รับ JSON, อัปโหลด media ผ่าน presigned URL, map id เดิมเป็น uuid ใหม่
3. **ตรวจความสอดคล้อง** — `unlock_at > created_at`, `expires_at > unlock_at`, `unlock_at ≤ created_at + 100y`
4. **Training/demo** — ลบข้อมูลตัวอย่างออก หรือย้ายไป environment `demo`
5. **Cutover** — เปิด read-only ต้นแบบ, freeze การเขียน, import, ตรวจ, สลับ DNS/โดเมน

## 10. Observability & operations

- structured logs + `requestId`, ไม่ log เนื้อหาแคปซูลหรือรหัสผ่าน
- metrics: latency, error rate, unlock jobs, media quota
- alert: 429 spike, DB replica lag, storage 4xx, moderation backlog
- backup: PITR รายวัน, ทดสอบ restore รายไตรมาส
- feature flags สำหรับเปิด/ปิด demo mode, preview unlock (เฉพาะ staff)

## 11. สิ่งที่ **ไม่** ต้องมีในสโคปนี้

comments, chat, notifications, payments, ads, analytics, public API, mobile app
— ทั้งหมดอยู่นอกเหนือข้อกำหนดของผลิตภัณฑ์รอบนี้
