// ของใช้ร่วมของเครื่องมือฝั่ง Node (build / generate / import) — หน้าเว็บไม่ได้ใช้ไฟล์นี้
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {slugOf, pageUrl, dataUrl, SET_DIRS} from '../site/slug.js';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// แกนคำนวณจาก hora — library.js = รายการ/ข้อเท็จจริง/prompt ของคลังคำอ่าน (หน้าเว็บใช้แค่ libChartKeys_ หาชิ้นที่ตรงกับดวง)
// phone.js = วิเคราะห์เบอร์โทร (หน้า /phone/ เรียกผ่าน HoraLib().phone) + ข้อเท็จจริงของชุดคู่เลขเบอร์
export const VENDOR_FILES = ['solar.js', 'code.js', 'analysis.js', 'api.js', 'library.js', 'phone.js'];
export const ENGINE_FILES = VENDOR_FILES;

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
    parts.join('\n\n') + '\n\n    // libraryKeys(chart, ปี ค.ศ.) → ชิ้นคำอ่านที่ตรงกับดวง [{set, key, why}]\n' +
    '    // phone(เบอร์, person?) → analyzePhone ของ hora (มี person = เทียบธาตุของเบอร์กับดวง)\n' +
    '    const phone = function(number, person){ return analyzePhone(number, person ? apiNormalizePerson_(person).input : null); };\n' +
    '    // almanac(ปี ค.ศ., เดือน 1–12, วัน) → ปฏิทินของวันนั้น: เสาปี · เสาวัน · ดาวประจำวัน (เหมาะ/เลี่ยง) · ราศีที่วันนั้นชง\n' +
    '    const almanac = function(y, m, d){ const t = bkkDate(y, m - 1, d, 12, 0), dp = pillarDay(t); return {year: pillarYear(t), day: dp, officer: jianChu(t), clash: CLASH[dp[1]]}; };\n' +
    '    return Object.freeze(Object.assign({}, horaPublicApi_(), {libraryKeys: libChartKeys_, phone: phone, almanac: almanac}));\n  })();\n  return HoraLib.api_;\n}\n';
}

// ---------- ชุดคำอ่าน (ลำดับตรงกับ LIB_ORDER ของ hora — test/build.test.mjs ตรวจ) · label = สัญลักษณ์ของชุด (เว็บไม่แสดงอักษรจีน) ----------
export const SETS = {
  'dm-season': {label: '🌗', labelTh: 'ธาตุตัวเอง × ฤดูเกิด'},
  'day-pillar': {label: '🏮', labelTh: 'เสาวันเกิด'},
  'dm': {label: '☯️', labelTh: 'ธาตุตัวเอง 10 แบบ'},
  'god-pos': {label: '🎭', labelTh: 'ดาว十神ในแต่ละเสา'},
  'yongshen': {label: '🍀', labelTh: 'ธาตุเสริม · ธาตุที่ต้องระวัง'},
  'nayin': {label: '🎵', labelTh: 'ธาตุชีวิตตามปีเกิด'},
  'shensha': {label: '✨', labelTh: 'ดาวพิเศษในแต่ละเสา'},
  'inter': {label: '🔗', labelTh: 'ฮะ ชง ไห่ เฮ้ง พัว ระหว่างเสา'},
  'luck': {label: '🛤️', labelTh: 'วัยจร 10 ปี × 十神'},
  'compat-dm': {label: '💞', labelTh: 'ความเข้ากันตามธาตุตัวเอง'},
  'compat-zod': {label: '🐾', labelTh: 'ความเข้ากันตามปีนักษัตร'},
  'phone': {label: '📱', labelTh: 'คู่เลขเบอร์โทร'},
  'flow-year': {label: '🗓️', labelTh: 'ดวงปีจรตามธาตุตัวเอง'},
  'strength': {label: '💪', labelTh: 'ดวงแข็ง · ดวงอ่อน'},
  'god-branch': {label: '🎭', labelTh: 'ดาว十神ที่ซ่อนในราศี'},
  'compat-day': {label: '💑', labelTh: 'ความเข้ากันตามราศีวัน (ตำแหน่งคู่ครอง)'},
  'flow-month': {label: '🌙', labelTh: 'ดวงเดือนจรตามธาตุตัวเอง'}
};
Object.keys(SETS).forEach(k => { SETS[k].dir = SET_DIRS[k]; });
export const SET_ORDER = Object.keys(SETS);
export {slugOf, pageUrl, dataUrl};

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
