// คำอ่านใน content/ ต้องเป็นภาษาไทย (คงศัพท์จีนได้) — ห้ามคำอังกฤษ/อักษรภาษาอื่นที่ AI เขียนหลุดมา
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {build} from '../tools/build.mjs';
import {SETS, SET_ORDER, readContent} from '../tools/lib.mjs';

import {FOREIGN, thaiOnly, foreignBits} from '../tools/thai.mjs';

test('thaiOnly: ตัดวงเล็บอังกฤษที่ซ้ำความ · แทนคำที่พบบ่อย · อักษรจีนเป็นสัญลักษณ์', () => {
  assert.equal(thaiOnly('ระวังภาวะหมดไฟ (Burnout) และคิดมาก (Over-thinking, Stress)'), 'ระวังภาวะหมดไฟ และคิดมาก');
  assert.equal(thaiOnly('เกิด Burnout (ภาวะหมดไฟ) ได้'), 'เกิด ภาวะหมดไฟ ได้');
  assert.equal(thaiOnly('ในทางโหราศาสตร์ BaZi เมื่อ日主 甲 (ไม้+) ออกจาก Comfort Zone'), 'ในทางโหราศาสตร์จีน เมื่อธาตุตัวเอง 🌳ไม้หยาง ออกจาก พื้นที่ปลอดภัยของตัวเอง');
  assert.equal(thaiOnly('ไฟ $\\rightarrow$ ดิน'), 'ไฟ → ดิน');
  assert.equal(thaiOnly('ดวงจีนสี่เสา (ปาจื้อ) ตามหลักวิชา ปาจื้อ'), 'ดวงจีนสี่เสา ตามหลักวิชาดวงจีนสี่เสา', 'ไม่ใช้คำว่า ปาจื้อ');
  assert.deepEqual(foreignBits(thaiOnly('คำแปลก xyz ตรงนี้')), ['คำแปลก xyz ตรงนี้']);
});

test('คำอ่านทุกชิ้น (ชื่อ + ข้อความ) ไม่มีคำภาษาอังกฤษหรืออักษรภาษาอื่น', () => {
  const bad = [];
  for (const s of SET_ORDER) for (const [k, e] of Object.entries(readContent(s))) for (const f of ['title', 'text']) {
    const m = String(e[f] || '').match(new RegExp('.{0,15}' + FOREIGN.source + '+.{0,15}'));
    if (m) bad.push(s + ' ' + k + ' ' + f + ': ' + m[0].replace(/\n/g, ' '));
  }
  assert.deepEqual(bad.slice(0, 20), [], 'พบ ' + bad.length + ' จุด');
});

test('คำอ่านใช้น้ำเสียงเดียวกัน: ไม่มีคำลงท้าย ครับ/ค่ะ', () => {
  const bad = [];
  for (const s of SET_ORDER) for (const [k, e] of Object.entries(readContent(s))) for (const f of ['title', 'text']) {
    const m = String(e[f] || '').match(/.{0,15}(?:ครับ|ค่ะ).{0,5}/);
    if (m) bad.push(s + ' ' + k + ' ' + f + ': ' + m[0].replace(/\n/g, ' '));
  }
  assert.deepEqual(bad.slice(0, 20), [], 'พบ ' + bad.length + ' จุด');
});

test('หน้าเว็บที่ build จริงไม่มีคำภาษาอังกฤษในข้อความที่ผู้ใช้เห็น', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'hora-web-th-'));
  build({out, siteUrl: 'https://example.test/'});
  const visible = p => fs.readFileSync(path.join(out, p), 'utf8')
    .replace(/<head>[\s\S]*?<\/head>/, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&\w+;/g, ' ');
  const pages = ['index.html', 'match/index.html', 'phone/index.html', '404.html'];
  for (const s of SET_ORDER) {
    const dir = path.join(out, SETS[s].dir);
    pages.push(SETS[s].dir + '/index.html');
    const first = fs.readdirSync(dir).find(x => fs.statSync(path.join(dir, x)).isDirectory());
    if (first) pages.push(SETS[s].dir + '/' + first + '/index.html');
  }
  for (const p of pages) {
    assert.doesNotMatch(visible(p), /[A-Za-z]{2,}/, p);
    assert.doesNotMatch(visible(p), /[\u3400-\u9FFF]/, p + ' มีอักษรจีน');
  }
  // ข้อความที่สคริปต์หน้าเว็บสร้างเอง (นอก template) + placeholder
  for (const f of ['app.js', 'match.js', 'phone.js', 'ui.js']) {
    const src = fs.readFileSync(path.join(out, f), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
    for (const m of src.matchAll(/>([^<>\n]*[\u0E00-\u0E7F][^<>\n]*)</g)) assert.doesNotMatch(m[1].replace(/\$\{[^}]*\}/g, ''), /[A-Za-z]{2,}/, f + ': ' + m[1]);
  }
  fs.rmSync(out, {recursive: true, force: true});
});

test('zh: แปลงอักษรจีนทุกคำที่ตัวคำนวณ (hora) อาจส่งออก · ตัดวงเล็บที่ซ้ำความ · HTML ไม่แตะ script', async () => {
  const {zhToSymbol, unknownZh, zhHtml} = await import('../site/zh.js');
  const vendor = ['api.js', 'code.js', 'analysis.js', 'phone.js', 'library.js']
    .map(f => fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'vendor', 'hora', f), 'utf8').replace(/\/\/.*$/gm, '')).join('\n');
  assert.deepEqual([...new Set(unknownZh(vendor))], [], 'คำจีนในตัวคำนวณที่ยังไม่มีในพจนานุกรม site/zh.js');
  assert.equal(zhToSymbol('ระหว่างปีชวด (子) และ ไม้+ (甲)'), 'ระหว่างปี🐭ชวด และ 🌳ไม้หยาง');
  assert.equal(zhToSymbol('**七殺 (ฉิกสั้วะ)** · 日主 (ธาตุตัวเอง) · 甲 (ต้นไม้ใหญ่)'), '**ฉิกสั้วะ** · ธาตุตัวเอง · 🌳ไม้หยาง (ต้นไม้ใหญ่)');
  assert.equal(zhToSymbol('ปี 丙午 · 沖:子午@年日 · อ่อน (身弱)'), 'ปี 🔥ไฟหยาง🐴มะเมีย · ชง:🐭ชวด🐴มะเมีย@ปี-วัน · อ่อน (ดวงอ่อน)');
  assert.equal(zhHtml('<p title="日主">甲</p><script>var x="甲"</script>'), '<p title="ธาตุตัวเอง">🌳ไม้หยาง</p><script>var x="甲"</script>');
});
