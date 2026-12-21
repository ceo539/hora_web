# ซินแสหมู — เว็บดูดวงจีน 八字 (สาธารณะ)

เว็บนิ่งบน **GitHub Pages** · ตั้งดวงสี่เสาในเบราว์เซอร์ของผู้ใช้ (ไม่มีเซิร์ฟเวอร์ ไม่ส่งข้อมูลวันเกิดออกไปไหน) พร้อม **คลังคำอ่าน 1,464 ชิ้น** ที่สร้างล่วงหน้าด้วย Local AI แล้วประกอบเป็นคำอ่านเฉพาะดวงของแต่ละคน

- แกนคำนวณมาจาก [`ceo539/hora`](https://github.com/ceo539/hora) (โปรแกรมดูดวงส่วนตัวบน Apps Script) — ไม่เขียนซ้ำ ใช้ไฟล์ชุดเดียวกัน → ผลตรงกันเสมอ
- คำอ่านเก็บเป็นไฟล์ใน `content/` → ตรวจ/แก้ผ่าน git ได้ ทุก push เข้า `main` ขึ้นเว็บเอง

## โครงสร้าง

```
vendor/hora/        แกนคำนวณจาก hora (solar · code · analysis · api · library · phone) — ห้ามแก้ด้วยมือ ใช้ npm run sync-hora
site/               ไฟล์หน้าเว็บ: app.js (ตั้งดวง + ประกอบคำอ่าน) · match.js (ดูดวงคู่) · phone.js (เบอร์โทร) · ui.js (ของใช้ร่วม)
                    zh.js (อักษรจีน → สัญลักษณ์ + คำไทย)
                    md.js (Markdown → HTML ปลอดภัย) · slug.js (ที่อยู่หน้า) · style.css
content/            คำอ่าน <ชุด>.json — 13 ชุด (ดูตารางด้านล่าง)
tools/
  build.mjs         สร้าง dist/ (หน้าแรก + หน้าคำอ่านทีละชุด + sitemap) — หน้าแรก/หน้า SEO เป็น HTML จริง
  generate.mjs      สร้างคำอ่านที่ยังขาดด้วย Local AI (รันบนเครื่องที่มี vLLM)
  import-csv.mjs    นำคำอ่านจากชีตคลังคำอ่านของ hora (ดาวน์โหลด CSV) เข้ามา
  thai.mjs          ทำให้คำอ่านเป็นภาษาไทยล้วน (generate/import เรียกเอง · npm run thai)
  sync-hora.mjs     คัดลอกแกนคำนวณจาก repo hora (ตัดฟังก์ชันทดลองส่วนตัวออก)
  serve.mjs         เปิด dist/ บนเครื่อง
test/               node --test (ไม่ต้องติดตั้งอะไร · Node ≥ 20)
```

## ชุดคำอ่าน

| ชุด | จำนวน | หน้าเว็บ | หน้าแรกใช้เมื่อ |
|---|---|---|---|
| `dm-season` 日主×月令 | 120 | `/day-master/` | ทุกดวง |
| `day-pillar` 日柱 | 60 | `/day-pillar/` | ทุกดวง |
| `dm` 日主 | 10 | `/day-stem/` | ทุกดวง |
| `god-pos` 十神×ตำแหน่งเสา | 40 | `/ten-gods/` | 十神 ของแต่ละเสา |
| `yongshen` 用神/忌神 | 10 | `/useful-element/` | ธาตุเสริม/ระวังของดวง |
| `nayin` 納音 | 30 | `/nayin/` | 納音ปีเกิด |
| `shensha` 神煞×ตำแหน่ง | 49 | `/stars/` | ดาวที่พบในดวง |
| `inter` 刑沖合害×คู่เสา | 272 | `/interactions/` | ฮะ/ชง/ไห่/เฮ้ง/พัว ที่มีในดวง |
| `luck` 大運×十神×ช่วงวัย | 40 | `/luck-pillar/` | ส่วน "ดวงรายปี" (ปีที่เลือก) |
| `compat-dm` 日主×日主 | 100 | `/match-day-master/` | `/match/` ดูดวงคู่ (ทั้งสองมุม) |
| `compat-zod` ปีนักษัตร | 78 | `/match-zodiac/` | `/match/` ดูดวงคู่ |
| `phone` คู่เลขเบอร์ | 55 | `/phone-pair/` | `/phone/` วิเคราะห์เบอร์ (คู่เลขที่มีในเบอร์) |
| `flow-year` 流年 日主×ปี | 600 | `/year-forecast/` | ส่วน "ดวงรายปี" (ปีที่เลือก · เปลี่ยนปีในข้อความให้ตรงรอบ 60 ปี) |

รายการ/ข้อเท็จจริง/prompt ของทุกชุดอยู่ที่ `hora/src/library.js` (`LIB_SETS`) และชิ้นที่ตรงกับดวงหนึ่งหาด้วย `libChartKeys_` (ในเบราว์เซอร์ = `HoraLib().libraryKeys(chart, ปี)`) — เพิ่ม/แก้ชุดที่ hora แล้ว sync

## เครื่องมือ (คำนวณในเบราว์เซอร์ทั้งหมด)

- หน้าแรก "ดวงรายปี" — แถบวัยจรทั้งชีวิต + เลือกปี (ย้อน 10 ปี · ล่วงหน้า 30 ปี) → คำอ่าน 大運 + 流年 ของปีนั้น
- `/match/` ดูดวงคู่ — `HoraLib().relation()` + แนวโน้มรายปี `relationTimeline()` 10 ปี (คะแนนเทียบดวง · 十神 ที่มองกัน · ธาตุ日主 · ปีนักษัตร · จุดกระทบ) + คำอ่าน compat-dm/compat-zod · ดวง "คุณ" ใช้ร่วมกับหน้าแรก
- `/phone/` วิเคราะห์เบอร์ — `HoraLib().phone()` (= `analyzePhone` ของ hora) + คำอ่านคู่เลข · ติ๊ก "เทียบกับดวงของฉัน" = ใช้ดวงที่ตั้งไว้ในเครื่องเทียบธาตุ 河圖 กับ 用神/忌神 · ไม่จำเบอร์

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
node tools/generate.mjs --set dm,yongshen,flow-year                      # หลายชุด (ลำดับตามที่ระบุ)
node tools/generate.mjs --redo 甲-寅                                     # สร้างชิ้นนี้ใหม่
git add content && git commit -m "คำอ่านเพิ่ม" && git push               # เว็บอัปเดตเอง
```

ตั้งค่าผ่าน env เท่านั้น: `LOCAL_LLM_URL` (ค่าเริ่มต้น `http://localhost:8000`) · `LOCAL_LLM_MODEL` (`base`) · `LOCAL_LLM_API_KEY` (ถ้า vLLM ตั้ง `--api-key`)

> ⚠️ repo นี้เป็น public — **ห้าม**ใช้ self-hosted runner ของ GitHub Actions บนเครื่อง Local AI (pull request จาก fork สั่งรันโค้ดบนเครื่องได้) ให้รัน `generate.mjs` เองบนเครื่องแล้ว push

### คำอ่านต้องเป็นภาษาไทยล้วน ไม่มีอักษรจีน

`generate.mjs` / `import-csv.mjs` ตัดคำอังกฤษที่ AI ใส่วงเล็บซ้ำความ แทนคำที่พบบ่อย (BaZi → ปาจื้อ ฯลฯ) และแปลงอักษรจีนเป็นสัญลักษณ์ + คำไทย (甲 → 🌳ไม้หยาง · 子 → 🐭ชวด · 日主 → ธาตุตัวเอง ตาม `site/zh.js`) ให้เองก่อนบันทึก
หน้าเว็บแปลงผลจากตัวคำนวณด้วยพจนานุกรมชุดเดียวกัน (ตอน build และในเบราว์เซอร์)
คำที่ยังเหลือจะขึ้นเตือน และ `npm test` จะไม่ผ่าน (เว็บไม่อัปเดต) จนกว่าจะแก้:

```bash
npm run thai                   # ทำความสะอาด content/ ทั้งหมด + บอกจุดที่ต้องแก้มือ (เพิ่มคำใน tools/thai.mjs ได้)
```

### นำคำอ่านจากชีตของ hora

ชีต "ซินแสหมู — คลังคำอ่านพื้นดวง" → เลือกแท็บ → ไฟล์ → ดาวน์โหลด → CSV (ทีละแท็บ · ชุดดูจาก key เอง) แล้ว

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
