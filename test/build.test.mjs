// สร้างเว็บนิ่ง: หน้าแรก + หน้าคำอ่านเฉพาะชุดที่มีข้อความ + sitemap
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {build} from '../tools/build.mjs';
import {writeContent, slugOf} from '../tools/lib.mjs';

test('ชุดตรงกับ hora (LIB_ORDER · 納音) · slug ไม่ซ้ำในแต่ละชุด ครบ 1,464 ชิ้น', async () => {
  const {loadHora, SET_ORDER, SETS} = await import('../tools/lib.mjs');
  const {NAYIN_ORDER, SET_DIRS} = await import('../site/slug.js');
  const h = loadHora(), S = h.get('LIB_SETS');
  assert.deepEqual(SET_ORDER, [...h.get('LIB_ORDER')]);
  assert.deepEqual(NAYIN_ORDER, [...h.get('NAYIN_NAMES').map(x => x[0])]);
  assert.equal(new Set(Object.values(SET_DIRS)).size, SET_ORDER.length, 'โฟลเดอร์ไม่ซ้ำ');
  let total = 0;
  for (const s of SET_ORDER) {
    const items = S[s].items(), slugs = items.map(k => slugOf(k, s));
    total += items.length;
    assert.equal(new Set(slugs).size, items.length, s);
    slugs.forEach(x => assert.match(x, /^[a-z0-9-]+$/, s + ' ' + x));
    assert.ok(SETS[s].dir && SETS[s].label && SETS[s].labelTh, s);
  }
  assert.equal(total, 1464);
  assert.equal(slugOf('戊-午'), 'wu-wu');
  assert.equal(slugOf('甲子'), 'jia-zi');
  assert.equal(slugOf('流年:甲@丙午', 'flow-year'), 'jia-bing-wu');
  assert.equal(slugOf('沖:子午@年日', 'inter'), 'chong-zi-wu-year-day');
  assert.equal(slugOf('三合:申子辰', 'inter'), 'san-he-shen-zi-chen');
  assert.equal(slugOf('海中金', 'nayin'), 'jia-zi-yi-chou');
  assert.equal(slugOf('เลข09', 'phone'), '09');
  assert.equal(slugOf('大運:正官@20', 'luck'), 'zheng-guan-20');
  assert.throws(() => slugOf('xx'));
  assert.throws(() => slugOf('甲', 'nope'));
});

test('build: หน้าคำอ่านเฉพาะชุดที่มีข้อความ · escape · ลิงก์สัมพัทธ์ · sitemap', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hora-web-'));
  const content = path.join(tmp, 'content'), out = path.join(tmp, 'dist');
  writeContent('dm-season', {
    '甲-寅': {title: '日主 甲 เกิดเดือน 寅', status: 'done', text: '**1. ภาพรวมตัวตน**\nต้นไม้ใหญ่ <script>x</script>', facts: 'บรรทัด 1\n  ย่อย', reviewed: true},
    '甲-卯': {title: 'ยังไม่มีข้อความ', status: 'done', text: ''}
  }, [], content);
  writeContent('day-pillar', {'甲子': {title: '日柱 甲子', status: 'cut', text: 'คำอ่าน', facts: ''}}, [], content);
  writeContent('flow-year', {'流年:甲@丙午': {title: 'ปี 丙午 สำหรับ日主 甲', status: 'done', text: 'ปีนี้', facts: ''}}, [], content);
  const r = build({out, contentDir: content, siteUrl: 'https://example.test/hora'});
  assert.equal(r.counts['dm-season'], 1);
  assert.equal(r.counts['day-pillar'], 1);
  assert.equal(r.counts['flow-year'], 1);
  assert.equal(r.counts.inter, 0);
  assert.equal(r.totals['flow-year'], 600);
  assert.equal(r.pages, 18, 'หน้าแรก + ดูดวงตามเรื่อง 5 หน้า + เครื่องมือ 2 หน้า + ดวงรายวัน + คลังคำอ่าน + เกี่ยวกับเรา + ติดต่อเรา + สารบัญ 3 ชุดที่มีคำอ่าน + 3 หน้าคำอ่าน');

  const page = fs.readFileSync(path.join(out, 'day-master/jia-yin/index.html'), 'utf8');
  assert.match(page, /<h1>ธาตุตัวเอง 🌳ไม้หยาง เกิดเดือน 🐯ขาล<\/h1>/, 'อักษรจีนในหน้า → สัญลักษณ์ + คำไทย');
  assert.doesNotMatch(page.replace(/<script[\s\S]*?<\/script>/g, ''), /[\u3400-\u9FFF]/);
  assert.match(page, /<h3>1\. ภาพรวมตัวตน<\/h3>/);
  assert.match(page, /&lt;script&gt;/);
  assert.doesNotMatch(page, /<script>x/);
  assert.match(page, /href="\.\.\/\.\.\/style\.css"/);
  assert.match(page, /rel="canonical" href="https:\/\/example\.test\/hora\/day-master\/jia-yin\/"/);
  assert.match(page, /ตรวจทานโดยซินแสแล้ว/);
  assert.match(page, /href="\.\.\/\.\.\/day-pillar\/jia-zi\/"/, 'ลิงก์ชุดที่เกี่ยวข้อง');
  assert.ok(!fs.existsSync(path.join(out, 'day-master/jia-mao')), 'ไม่มีข้อความ = ไม่สร้างหน้า');

  const home = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(home, /<script src="engine\/hora\.js"><\/script>/);
  assert.doesNotMatch(home, /name="system"/, 'ใช้ระบบคำนวณเดียว ไม่มีตัวเลือก');
  assert.doesNotMatch(home, /majo/);
  assert.match(home, /id="today-body"/, 'ปฏิทินมงคลวันนี้');
  assert.match(home, /class="icon-grid"/);
  // ดวงรายวันทางไลน์ = บริการหลัก: เป็นส่วนแรกของหน้าแรก + ปุ่มบนแถบหัว + ปุ่มกลางแถบล่าง
  assert.match(home, /<main>\s*<section class="slider cover"[^>]*>\s*<div class="slides"><a class="cover-slide" href="line\/"><img class="cover-art" src="cover\/line\.webp"[^>]*><span class="cover-text">[\s\S]*?ดูดวงรายวันฟรี/, 'ภาพปกต้องอยู่บนสุด และภาพแรกเป็นดวงรายวันทางไลน์');
  assert.match(home, /<\/section>\s*<section class="card icons"[\s\S]*?<\/section>\s*<section class="line-hero"/, 'แถวเหรียญต่อจากภาพปก แล้วจึงส่วนไลน์');
  for (const k of ['line', 'chart', 'phone']) for (const f of [`${k}.webp`, `${k}-s.webp`]) assert.ok(fs.existsSync(path.join(out, 'cover', f)), `ต้องมี cover/${f}`);
  assert.match(home, /<nav class="menu"[^>]*><a href="line\/"/, 'เมนูแรกต้องเป็นดวงรายวัน');
  // โลโก้ (เหรียญทอง + กองเหรียญ): หัวเว็บ · ไอคอนแท็บ · รูปตอนแชร์ลิงก์
  assert.match(home, /class="brand"[^>]*><img class="logo" src="logo.webp"[^>]*><img class="name" src="logo-word.webp" alt="ซินแสจู/);
  assert.match(home, /rel="icon" type="image\/png" href="favicon.png"/);
  assert.match(home, /property="og:image" content="https:\/\/[^"]+og.jpg"/);
  assert.match(home, /class="top-line" href="line\/"/);
  assert.match(home, /class="mid" href="line\/"|href="line\/" class="mid"/);
  assert.match(home, /href="year-forecast\/"/, 'ลิงก์ดวงรายปี');
  const lib = fs.readFileSync(path.join(out, 'library/index.html'), 'utf8');
  assert.match(lib, /href="\.\.\/day-master\/jia-yin\/"/, 'ตารางลัดลิงก์ถึงหน้าคำอ่าน');
  assert.match(lib, /1\/120 แบบ/);
  assert.match(lib, /1\/600 แบบ/);
  assert.match(lib, /href="\.\.\/interactions\/"/, 'ทุกหมวดเป็นแถว');
  const data = JSON.parse(fs.readFileSync(path.join(out, 'data/dm-season/jia-yin.json'), 'utf8'));
  assert.equal(data.url, 'day-master/jia-yin/');
  assert.equal(data.facts, undefined);
  assert.deepEqual(fs.readdirSync(path.join(out, 'data/dm-season')), ['jia-yin.json']);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'data/flow-year/jia-bing-wu.json'), 'utf8')).text, 'ปีนี้');

  const fy = fs.readFileSync(path.join(out, 'year-forecast/jia-bing-wu/index.html'), 'utf8');
  assert.match(fy, /<a href="\.\.\/">🗓️ ดวงปีจรตามธาตุตัวเอง<\/a>/, 'breadcrumb ไปสารบัญชุด');
  const idx = fs.readFileSync(path.join(out, 'year-forecast/index.html'), 'utf8');
  assert.match(idx, /<a href="jia-bing-wu\/">ปี 🔥ไฟหยาง🐴มะเมีย สำหรับธาตุตัวเอง 🌳ไม้หยาง<\/a>/);
  assert.match(idx, /<li class="muted">ปี 🌳ไม้หยาง🐭ชวด/, 'ชิ้นที่ยังไม่มีคำอ่านแสดงจาง ๆ');
  assert.match(idx, /มีคำอ่านแล้ว 1 จาก 600 ชิ้น/);
  assert.ok(fs.existsSync(path.join(out, 'interactions/index.html')), 'สารบัญชุดว่างก็สร้าง');

  const line = fs.readFileSync(path.join(out, 'line/index.html'), 'utf8');
  assert.match(line, /ทดลองฟรี 45 วัน/);
  assert.match(line, /<b>49<\/b> บาท/);
  assert.match(line, /เปิดรับสมาชิกเร็ว ๆ นี้/, 'ยังไม่ตั้งลิงก์ไลน์ = ปุ่มปิดไว้');
  assert.match(home, /href="line\/"/, 'หน้าแรกชวนสมัครดวงรายวัน');
  assert.match(page, /ซินแสจู/);
  assert.match(page, /<a href="\.\.\/\.\.\/about\/">เกี่ยวกับเรา<\/a>/, 'เมนูหลักทุกหน้า');
  assert.match(page, /<a href="\.\.\/\.\.\/library\/" aria-current="page">คลังคำอ่าน<\/a>/, "เมนูบอกหน้าปัจจุบัน");
  const about = fs.readFileSync(path.join(out, 'about/index.html'), 'utf8');
  // เจ้าของสั่ง: ไม่ใช้คำว่า ปาจื้อ · ไม่โชว์จำนวนคำอ่าน · ไม่เขียนว่าไม่เก็บวันเกิด · ไม่บอกว่าเอไอเขียน · ไม่บอกวิธีคำนวณ
  for (const [n, h] of [['home', home], ['about', about]]) assert.doesNotMatch(h, /ปาจื้อ|1,464|คำนวณอย่างไร|ยี่สิบสี่สารท|สัดส่วนธาตุ|ไม่เก็บวันเกิด|ไม่ส่งข้อมูลวันเกิด|ไม่ถูกส่งออก|เบราว์เซอร์|เอไอ|ปัญญาประดิษฐ์/, n);
  assert.match(about, /aria-current="page">เกี่ยวกับเรา/);
  // หน้าดูดวงตามเรื่อง (คำที่คนค้นมาก): ฟอร์ม ชื่อ นามสกุล วันเกิด เวลาเกิด · ไม่มีอักษรจีน
  for (const [dir, topic] of [['love', 'love'], ['career', 'career'], ['money', 'money'], ['health', 'health'], ['year-2570', 'year']]) {
    const t = fs.readFileSync(path.join(out, dir, 'index.html'), 'utf8');
    assert.match(t, new RegExp(`data-topic="${topic}"`), dir);
    assert.match(t, /name="name"[\s\S]*name="surname"[\s\S]*name="date"[\s\S]*name="time"/, dir + ' ฟอร์มชื่อ นามสกุล วันเกิด เวลาเกิด');
    assert.match(t, /<script type="module" src="\.\.\/topic\.js"><\/script>/, dir);
    assert.doesNotMatch(t, /[\u3400-\u9fff]/, dir + ' ไม่มีอักษรจีน');
  }
  assert.match(home, /<section class="line-hero"[\s\S]*?<h1>ดูดวงรายวัน รู้ล่วงหน้า/, 'หัวข้อหลักหน้าแรก = ดูดวงรายวัน');
  assert.equal((home.match(/<h1>/g) || []).length, 1, 'หน้าแรกมีหัวข้อหลักเดียว');
  assert.match(home, /<title>ดูดวงรายวัน รู้ล่วงหน้า/);
  assert.match(home, /<h2>ดูดวงวันเดือนปีเกิด ฟรี<\/h2>/);
  assert.match(home, /data-topic="all"/);
  assert.doesNotMatch(page, /ข้อมูลที่ระบบคำนวณ/, 'ไม่โชว์ข้อมูลที่ระบบคำนวณใต้คำอ่าน');
  const contact = fs.readFileSync(path.join(out, 'contact/index.html'), 'utf8');
  assert.match(contact, /ช่องทางติดต่อกำลังจะเปิดเร็ว ๆ นี้/, 'ยังไม่ใส่ช่องทาง = แจ้งว่าเร็ว ๆ นี้');
  assert.doesNotMatch(contact, /mailto:/);

  const sm = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
  assert.equal((sm.match(/<loc>/g) || []).length, 18);
  assert.match(sm, /<loc>https:\/\/example\.test\/hora\/match\/<\/loc>/);
  assert.doesNotMatch(sm, /interactions/, 'สารบัญที่ยังว่างไม่อยู่ใน sitemap');
  assert.match(fs.readFileSync(path.join(out, '404.html'), 'utf8'), /href="https:\/\/example\.test\/hora\/style\.css"/);
  for (const f of ['app.js', 'ui.js', 'match.js', 'phone.js', 'md.js', 'slug.js', 'style.css', 'engine/hora.js', 'robots.txt', '.nojekyll']) assert.ok(fs.existsSync(path.join(out, f)), f);

  // เครื่องมือ: โหลดตัวคำนวณ + สคริปต์ของหน้าจากรากเว็บ · ช่องฟอร์มตรงกับที่สคริปต์อ่าน
  const match = fs.readFileSync(path.join(out, 'match/index.html'), 'utf8');
  assert.match(match, /<script src="\.\.\/engine\/hora\.js"><\/script>/);
  assert.match(match, /<script type="module" src="\.\.\/match\.js"><\/script>/);
  for (const n of ['a_date', 'a_time', 'a_notime', 'a_gender', 'b_date', 'b_time', 'b_notime', 'b_gender']) assert.match(match, new RegExp('name="' + n + '"'), n);
  assert.match(match, /rel="canonical" href="https:\/\/example\.test\/hora\/match\/"/);
  const phone = fs.readFileSync(path.join(out, 'phone/index.html'), 'utf8');
  assert.match(phone, /name="number"/);
  assert.match(phone, /name="chart"/);
  assert.doesNotMatch(phone + fs.readFileSync(path.join(out, 'match/index.html'), 'utf8'), /[\u3400-\u9fff]/, 'หน้าเบอร์/ดวงคู่ไม่มีอักษรจีน');
  assert.match(home, /href="match\/"/);
  assert.match(home, /href="phone\/"/);
});
