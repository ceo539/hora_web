# hora_web — เว็บดูดวงจีนสาธารณะ (GitHub Pages)

- repo นี้เป็น **public**: ห้ามใส่ API key / token / ที่อยู่เครื่อง Local AI / ข้อมูลวันเกิดจริงของใคร (test/privacy.test.mjs ตรวจอยู่) · ห้ามเพิ่ม self-hosted runner
- ห้ามอ้างชื่อบุคคล/สำนักของระบบคำนวณในเว็บ และหน้าเว็บใช้**ระบบคำนวณเดียว** (ค่าเริ่มต้นของตัวคำนวณ: เดือนตัดที่ 中氣 · ยาม 子 00–02) ไม่มีตัวเลือกระบบ — `sync-hora` แทนคำในไฟล์ vendor ให้เอง และ test/privacy.test.mjs ตรวจทั้ง repo
- `vendor/hora/` คือแกนคำนวณจาก repo `ceo539/hora` — **ห้ามแก้ด้วยมือ** แก้ที่ hora แล้ว `node tools/sync-hora.mjs ../hora` (ตัด `_test()` ส่วนตัวออกให้เอง)
- หน้าเว็บไม่มีเซิร์ฟเวอร์: คำนวณดวงในเบราว์เซอร์ (`engine/hora.js` = HoraLib + `libraryKeys`) · คำอ่านมาจาก `content/*.json` ที่สร้างไว้ล่วงหน้า (build แยกเป็น `data/<set>/<slug>.json` ให้หน้าแรกดึงเฉพาะชิ้นที่ตรงกับดวง) · ห้ามเรียก Local AI จากหน้าเว็บ
- ชุดคำอ่าน/key/ข้อเท็จจริง/prompt กำหนดที่ hora (`library.js`) เท่านั้น · ที่อยู่หน้า (slug) อยู่ที่ `site/slug.js` — key ใหม่ต้องทำ slug ได้และไม่ซ้ำ (test/build.test.mjs ตรวจ)
- ข้อความจาก AI ต้องผ่าน `site/md.js` (escape ทุกครั้ง) ก่อนแสดง
- push เข้า `main` = ขึ้นเว็บจริง (`.github/workflows/pages.yml`) → `npm test` ต้องผ่านเสมอ · แก้หน้าเว็บแล้วเปิดดูด้วย `npm run dev` ทั้งจอคอมและมือถือ (กว้าง 390px ต้องไม่มีแถบเลื่อนแนวนอน)
- โค้ด/คอมเมนต์ภาษาไทย คงศัพท์จีนเป็นอักษรจีน (日主, 月令, 日柱, 十神 ฯลฯ) · Node ≥ 20 ไม่มี dependency
