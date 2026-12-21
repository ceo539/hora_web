# ซินแสหมู — เว็บดูดวงจีน 八字 (สาธารณะ)

เว็บนิ่งบน **GitHub Pages** · ตั้งดวงสี่เสาในเบราว์เซอร์ของผู้ใช้ (ไม่มีเซิร์ฟเวอร์ ไม่ส่งข้อมูลวันเกิดออกไปไหน) พร้อม **คลังคำอ่านพื้นดวง** ที่สร้างล่วงหน้าด้วย Local AI

- แกนคำนวณมาจาก [`ceo539/hora`](https://github.com/ceo539/hora) (โปรแกรมดูดวงส่วนตัวบน Apps Script) — ไม่เขียนซ้ำ ใช้ไฟล์ชุดเดียวกัน → ผลตรงกันเสมอ
- คำอ่านเก็บเป็นไฟล์ใน `content/` → ตรวจ/แก้ผ่าน git ได้ ทุก push เข้า `main` ขึ้นเว็บเอง

## โครงสร้าง

```
vendor/hora/        แกนคำนวณจาก hora (solar · code · analysis · api · library) — ห้ามแก้ด้วยมือ ใช้ npm run sync-hora
site/               ไฟล์หน้าเว็บ: app.js (ตั้งดวง + แสดงคำอ่าน) · md.js (Markdown → HTML ปลอดภัย) · style.css
content/            คำอ่าน: dm-season.json (日主×月令 120) · day-pillar.json (日柱 60)
tools/
  build.mjs         สร้าง dist/ (หน้าแรก + หน้าคำอ่านทีละชุด + sitemap) — หน้าแรก/หน้า SEO เป็น HTML จริง
  generate.mjs      สร้างคำอ่านที่ยังขาดด้วย Local AI (รันบนเครื่องที่มี vLLM)
  import-csv.mjs    นำคำอ่านจากชีตคลังคำอ่านของ hora (ดาวน์โหลด CSV) เข้ามา
  sync-hora.mjs     คัดลอกแกนคำนวณจาก repo hora (ตัดฟังก์ชันทดลองส่วนตัวออก)
  serve.mjs         เปิด dist/ บนเครื่อง
test/               node --test (ไม่ต้องติดตั้งอะไร · Node ≥ 20)
```

## ใช้งาน

```bash
npm test                       # เทสต์ทั้งหมด
npm run dev                    # build + เปิด http://localhost:8080/
```

### เพิ่มคำอ่านด้วย Local AI (บนเครื่องที่รัน vLLM)

```bash
git pull
LOCAL_LLM_URL=http://localhost:8000 node tools/generate.mjs              # ทำทุกชิ้นที่ยังขาด (หยุดกลางทางแล้วรันใหม่ได้)
node tools/generate.mjs --set day-pillar --limit 10                      # ทีละชุด/จำกัดจำนวน
node tools/generate.mjs --redo 甲-寅                                     # สร้างชิ้นนี้ใหม่
git add content && git commit -m "คำอ่านเพิ่ม" && git push               # เว็บอัปเดตเอง
```

ตั้งค่าผ่าน env เท่านั้น: `LOCAL_LLM_URL` (ค่าเริ่มต้น `http://localhost:8000`) · `LOCAL_LLM_MODEL` (`base`) · `LOCAL_LLM_API_KEY` (ถ้า vLLM ตั้ง `--api-key`)

> ⚠️ repo นี้เป็น public — **ห้าม**ใช้ self-hosted runner ของ GitHub Actions บนเครื่อง Local AI (pull request จาก fork สั่งรันโค้ดบนเครื่องได้) ให้รัน `generate.mjs` เองบนเครื่องแล้ว push

### นำคำอ่านจากชีตของ hora

ชีต "ซินแสหมู — คลังคำอ่านพื้นดวง" → เลือกแท็บ → ไฟล์ → ดาวน์โหลด → CSV (ทีละแท็บ) แล้ว

```bash
node tools/import-csv.mjs ~/Downloads/*.csv          # เพิ่มเฉพาะชิ้นที่ยังไม่มี · --force = ทับของเดิม
```

### ตรวจทานคำอ่าน

แก้ `content/*.json` ตรง ๆ: แก้ `text` ได้ · ตั้ง `"reviewed": true` = ขึ้นป้าย "ตรวจทานโดยซินแสแล้ว" · `"status": "hidden"` = ซ่อนจากเว็บ

### อัปเดตแกนคำนวณจาก hora

```bash
node tools/sync-hora.mjs ../hora && npm test
```

## ขึ้นเว็บ

`.github/workflows/pages.yml`: push เข้า `main` → `npm test` → `node tools/build.mjs` → GitHub Pages
ครั้งแรกเปิด **Settings → Pages → Source: GitHub Actions** · ใช้โดเมนของตัวเอง: ตั้ง Repository variable `SITE_URL` (เช่น `https://example.com/`) สำหรับ canonical/sitemap

## ต่อยอด (ยังไม่ได้ทำ)

คำอ่าน AI เฉพาะบุคคล: หน้าเว็บ → Cloudflare Worker (จำกัดจำนวนครั้ง + cache ตามรหัสดวง) → คิว → สคริปต์บนเครื่อง Local AI ดึงงานไปทำแล้วส่งผลกลับ — เครื่องไม่ต้องเปิดออกสู่เน็ต
