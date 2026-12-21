// คัดลอกแกนคำนวณจาก repo hora (โปรแกรมดูดวงส่วนตัวบน Apps Script) มาไว้ที่ vendor/hora/
//
//   node tools/sync-hora.mjs ../hora
//
// - ไฟล์ใน vendor/hora/ ห้ามแก้ด้วยมือ → แก้ที่ hora แล้ว sync ใหม่ (ให้สองที่คำนวณตรงกันเสมอ)
// - เก็บ commit ของ hora ไว้ใน vendor/hora/HORA_COMMIT เพื่ออ้างอิงย้อนกลับได้
import fs from 'node:fs';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ROOT, VENDOR_FILES} from './lib.mjs';

// repo นี้เป็น public → ตัดฟังก์ชันทดลองส่วนตัวของ hora ที่มีข้อมูลวันเกิดจริงทิ้ง (ไม่ใช้ในการคำนวณ)
// test/privacy.test.mjs ตรวจซ้ำว่าไม่มีหลุดเข้ามา
const PRIVATE_FUNCS = ['_test'];
// ไม่อ้างชื่อบุคคล/สำนักในเว็บสาธารณะ → เรียกระบบตามจุดตัดเดือนแทน (เฉพาะข้อความ/คอมเมนต์ ไม่แตะค่าที่ใช้คำนวณ)
const NAME_RULES = [
  [/\s*\(\u0e2d\.\u0e21\u0e32\u0e28-style\)/g, ''],
  [/\u0e23\u0e30\u0e1a\u0e1a\s*\u0e2d\.\s*\u0e21\u0e32\u0e28/g, 'ระบบตัดเดือนที่ 中氣'],
  [/\u0e2d\.\s*\u0e21\u0e32\u0e28/g, 'ระบบตัดเดือนที่ 中氣']
];
export function stripPrivate(src, file) {
  let out = src;
  for (const name of PRIVATE_FUNCS) {
    const start = out.indexOf('\nfunction ' + name + '(');
    if (start < 0) continue;
    const end = out.indexOf('\n}\n', start);
    if (end < 0) throw new Error(file + ': หาจุดจบของ ' + name + ' ไม่เจอ');
    out = out.slice(0, start) + '\n// (ตัด ' + name + '() ของ hora ออก — ฟังก์ชันทดลองส่วนตัว)' + out.slice(end + 2);
  }
  for (const [re, to] of NAME_RULES) out = out.replace(re, to);
  return out;
}

function main() {
  const src = path.resolve(process.argv[2] || path.join(ROOT, '..', 'hora'));
  if (!fs.existsSync(path.join(src, 'src', 'code.js'))) {
    console.error('ไม่พบ ' + path.join(src, 'src', 'code.js') + ' — ระบุที่อยู่ repo hora เช่น node tools/sync-hora.mjs ../hora');
    process.exit(1);
  }
  let commit = 'unknown';
  try {
    commit = execSync('git rev-parse --short HEAD', {cwd: src}).toString().trim();
    if (execSync('git status --porcelain -- src', {cwd: src}).toString().trim()) commit += '+dirty';
  } catch {}
  const dir = path.join(ROOT, 'vendor', 'hora');
  fs.mkdirSync(dir, {recursive: true});
  for (const f of VENDOR_FILES) {
    fs.writeFileSync(path.join(dir, f), stripPrivate(fs.readFileSync(path.join(src, 'src', f), 'utf8'), f));
  }
  fs.writeFileSync(path.join(dir, 'HORA_COMMIT'), commit + '\n');
  console.log('sync ' + VENDOR_FILES.join(', ') + ' จาก hora ' + commit);
  if (commit.endsWith('+dirty')) console.log('⚠️  hora/src มีการแก้ที่ยังไม่ commit');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
