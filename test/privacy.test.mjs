// repo นี้เป็น public — ห้ามมีข้อมูลส่วนตัวหรือรหัสลับหลุดเข้ามากับไฟล์ที่ sync จาก hora หรือไฟล์อื่น ๆ
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {ROOT, VENDOR_FILES} from '../tools/lib.mjs';
import {stripPrivate} from '../tools/sync-hora.mjs';

function files(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(d => {
    if (['.git', 'node_modules', 'dist'].includes(d.name)) return [];
    const p = path.join(dir, d.name);
    return d.isDirectory() ? files(p) : [p];
  });
}

test('vendor/hora ไม่มีฟังก์ชันทดลองที่มีวันเกิดจริง', () => {
  for (const f of VENDOR_FILES) {
    const src = fs.readFileSync(path.join(ROOT, 'vendor', 'hora', f), 'utf8');
    assert.doesNotMatch(src, /\nfunction _test\(/, f);
    assert.doesNotMatch(src, /calculateChart\(\{name:\s*'[^']+'/, f);
  }
  const cut = stripPrivate('a\nfunction _test(){\n  x();\n}\nfunction keep(){}\n', 'x.js');
  assert.equal(cut, 'a\n// (ตัด _test() ของ hora ออก — ฟังก์ชันทดลองส่วนตัว)\nfunction keep(){}\n');
});

test('ไม่มี API key / bot token / ที่อยู่เครื่อง Local AI ในทุกไฟล์', () => {
  const bad = [
    [/AIza[0-9A-Za-z_-]{30,}/, 'Google API key'],
    [/\b\d{8,10}:[A-Za-z0-9_-]{30,}\b/, 'Telegram bot token'],
    [/[a-z0-9-]+\.[a-z0-9]+\.ts\.net/i, 'ที่อยู่ Tailscale'],
    [/sk-[A-Za-z0-9]{20,}/, 'API key']
  ];
  for (const f of files(ROOT)) {
    if (/\.(png|jpg|ico)$/.test(f)) continue;
    const s = fs.readFileSync(f, 'utf8');
    for (const [re, what] of bad) assert.doesNotMatch(s, re, what + ' ใน ' + path.relative(ROOT, f));
  }
});

test('ไม่อ้างชื่อบุคคล/สำนักของระบบคำนวณในทุกไฟล์ (รวมข้อความที่ตัวคำนวณส่งออก)', () => {
  const NAME = /\u0e21\u0e32\u0e28/;   // เขียนเป็นรหัสเพื่อไม่ให้ไฟล์เทสต์มีคำนั้นเอง
  for (const f of files(ROOT)) {
    if (/\.(png|jpg|ico)$/.test(f)) continue;
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), NAME, path.relative(ROOT, f));
  }
  const sample = '// \u0e2d.\u0e21\u0e32\u0e28: x\nkindLabel: \'中氣 (\u0e23\u0e30\u0e1a\u0e1a \u0e2d.\u0e21\u0e32\u0e28)\'\n * v3 (\u0e2d.\u0e21\u0e32\u0e28-style)\n';
  assert.equal(stripPrivate(sample, 'x.js'), '// ระบบตัดเดือนที่ 中氣: x\nkindLabel: \'中氣 (ระบบตัดเดือนที่ 中氣)\'\n * v3\n');
});
