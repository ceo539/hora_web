// นำคำอ่านที่ hora (Apps Script) สร้างไว้ในชีต "ซินแสหมู — คลังคำอ่านพื้นดวง" เข้ามาใน content/
//
//   ในชีต: เลือกแท็บ → ไฟล์ → ดาวน์โหลด → CSV  (ทำทีละแท็บ · 13 แท็บ) แล้วส่งให้ทีเดียวได้หลายไฟล์
//   node tools/import-csv.mjs ~/Downloads/คลังคำอ่าน-*.csv
//   node tools/import-csv.mjs ไฟล์.csv --force      → ทับชิ้นที่มีอยู่แล้วด้วย
//
// รับเฉพาะแถว status = done/cut ที่มีข้อความ · ชุดดูจาก key (key ไม่ซ้ำกันข้ามชุด)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readContent, writeContent, loadHora, SET_ORDER} from './lib.mjs';
import {thaiOnly} from './thai.mjs';

// CSV ตาม RFC 4180 (ช่องที่มี , " หรือขึ้นบรรทัดใหม่อยู่ในเครื่องหมายคำพูด "" = " )
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  const s = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x !== ''));
}

export function importCsv(text, opts = {}) {
  const rows = parseCsv(text);
  const head = rows.shift() || [];
  const col = name => head.indexOf(name);
  ['key', 'status', 'text'].forEach(n => { if (col(n) < 0) throw new Error('CSV ไม่มีคอลัมน์ ' + n + ' (ต้องดาวน์โหลดจากชีตคลังคำอ่านของ hora)'); });
  const SETS = loadHora().get('LIB_SETS');
  const setOf = {};
  SET_ORDER.forEach(s => SETS[s].items().forEach(k => { setOf[k] = s; }));
  const stats = {added: 0, skipped: 0, ignored: 0, sets: {}};
  const cache = {};
  for (const r of rows) {
    const get = n => (col(n) >= 0 ? r[col(n)] : '');
    const key = get('key').trim(), status = get('status').trim(), text = get('text');
    const setKey = setOf[key];
    if (!setKey || !['done', 'cut'].includes(status) || !text.trim()) { stats.ignored++; continue; }
    const data = cache[setKey] || (cache[setKey] = readContent(setKey, opts.dir));
    if (data[key] && !opts.force) { stats.skipped++; continue; }
    const num = n => (get(n) === '' ? 0 : Number(get(n)) || 0);
    data[key] = {title: get('title') || SETS[setKey].title(key), status, text: thaiOnly(text), facts: get('facts') || SETS[setKey].facts(key),
      model: get('model'), tokens: num('tokens'), continued: num('continued'), seconds: num('seconds'),
      updated: get('updated'), reviewed: /^(true|yes|y|1|✓|✔|ok|ตรวจแล้ว)$/i.test(get('reviewed').trim())};
    stats.added++;
    stats.sets[setKey] = (stats.sets[setKey] || 0) + 1;
  }
  for (const setKey of Object.keys(cache)) writeContent(setKey, cache[setKey], SETS[setKey].items(), opts.dir);
  return stats;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
  const force = process.argv.includes('--force');
  if (!files.length) { console.error('ใช้: node tools/import-csv.mjs <ไฟล์.csv> [--force]'); process.exit(1); }
  for (const f of files) {
    const s = importCsv(fs.readFileSync(f, 'utf8'), {force});
    console.log(f + ': เพิ่ม ' + s.added + ' · มีอยู่แล้ว ' + s.skipped + ' · ข้าม (ยังไม่เสร็จ/ไม่ใช่คำอ่าน) ' + s.ignored);
  }
}
