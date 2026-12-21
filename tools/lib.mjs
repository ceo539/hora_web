// ของใช้ร่วมของเครื่องมือฝั่ง Node (build / generate / import) — หน้าเว็บไม่ได้ใช้ไฟล์นี้
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// แกนคำนวณจาก hora — library.js ใช้เฉพาะตอนสร้างคำอ่าน (ข้อเท็จจริง + prompt) ไม่ส่งขึ้นหน้าเว็บ
export const VENDOR_FILES = ['solar.js', 'code.js', 'analysis.js', 'api.js', 'library.js'];
export const ENGINE_FILES = ['solar.js', 'code.js', 'analysis.js', 'api.js'];

const vendorPath = f => path.join(ROOT, 'vendor', 'hora', f);
export const horaCommit = () => fs.readFileSync(vendorPath('HORA_COMMIT'), 'utf8').trim();

// โหลดซอร์ส hora ทั้งหมดลง sandbox เดียว (เหมือน global ของ Apps Script) → {ctx, get(expr)}
export function loadHora() {
  const ctx = vm.createContext({console});
  for (const f of VENDOR_FILES) vm.runInContext(fs.readFileSync(vendorPath(f), 'utf8'), ctx, {filename: 'hora/' + f});
  return {ctx, get: expr => vm.runInContext(expr, ctx)};
}

// ตัวคำนวณดวงสำหรับเบราว์เซอร์: ห่อทุกอย่างในฟังก์ชัน HoraLib() ชื่อเดียว (แบบเดียวกับ HoraLib.gs ของ hora)
export function browserBundle() {
  const parts = ENGINE_FILES.map(f => '// ═══ hora/src/' + f + ' ═══\n' + fs.readFileSync(vendorPath(f), 'utf8').replace(/\s+$/, ''));
  return '/* ตัวคำนวณดวง — สร้างจาก ceo539/hora ' + horaCommit() + ' · ห้ามแก้ไฟล์นี้ด้วยมือ (แก้ที่ hora แล้ว sync) */\n' +
    'function HoraLib(){\n  if (HoraLib.api_) return HoraLib.api_;\n  HoraLib.api_ = (function(){\n' +
    parts.join('\n\n') + '\n\n    return Object.freeze(horaPublicApi_());\n  })();\n  return HoraLib.api_;\n}\n';
}

// ---------- ชุดคำอ่าน ----------
export const SETS = {
  'dm-season': {dir: 'day-master', label: '日主 × 月令', labelTh: 'ธาตุตัวเอง × ฤดูเกิด'},
  'day-pillar': {dir: 'day-pillar', label: '日柱', labelTh: 'เสาวันเกิด'}
};
export const SET_ORDER = ['dm-season', 'day-pillar'];

// slug ภาษาอังกฤษ (พินอิน) ใช้ทำ URL — 戊 = wu (ก้าน) / 午 = wu (ราศี) ไม่ชนกันเพราะอยู่คนละตำแหน่ง
const STEM_PY = {'甲': 'jia', '乙': 'yi', '丙': 'bing', '丁': 'ding', '戊': 'wu', '己': 'ji', '庚': 'geng', '辛': 'xin', '壬': 'ren', '癸': 'gui'};
const BRANCH_PY = {'子': 'zi', '丑': 'chou', '寅': 'yin', '卯': 'mao', '辰': 'chen', '巳': 'si', '午': 'wu', '未': 'wei', '申': 'shen', '酉': 'you', '戌': 'xu', '亥': 'hai'};
export function slugOf(key) {
  const [s, b] = key.includes('-') ? key.split('-') : [key[0], key[1]];
  if (!STEM_PY[s] || !BRANCH_PY[b]) throw new Error('key ไม่ถูกต้อง: ' + key);
  return STEM_PY[s] + '-' + BRANCH_PY[b];
}

// ---------- ไฟล์คำอ่าน content/<set>.json = {key: entry} ----------
export const contentPath = (set, dir = path.join(ROOT, 'content')) => path.join(dir, set + '.json');
export function readContent(set, dir) {
  const p = contentPath(set, dir);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {};
}
// เขียนเรียงตามลำดับรายการของชุด (diff อ่านง่าย) · เขียนไฟล์ชั่วคราวแล้ว rename กันไฟล์เสียกลางทาง
export function writeContent(set, data, items, dir) {
  const out = {};
  items.forEach(k => { if (data[k]) out[k] = data[k]; });
  Object.keys(data).forEach(k => { if (!out[k]) out[k] = data[k]; });
  const p = contentPath(set, dir);
  fs.mkdirSync(path.dirname(p), {recursive: true});
  fs.writeFileSync(p + '.tmp', JSON.stringify(out, null, 1) + '\n');
  fs.renameSync(p + '.tmp', p);
}

// เวลาไทยแบบ 2026-12-21 09:16 (ไม่ขึ้นกับ timezone ของเครื่อง)
export function bkkStamp(d = new Date()) {
  const t = new Date(d.getTime() + 7 * 3600e3).toISOString();
  return t.slice(0, 10) + ' ' + t.slice(11, 16);
}
