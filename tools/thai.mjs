// คำอ่านเป็นภาษาไทยล้วน: ตัดคำอังกฤษที่ AI ใส่วงเล็บซ้ำความ + แทนคำอังกฤษ/คำเพี้ยนที่พบบ่อยด้วยคำไทย
// แล้วแปลงอักษรจีนเป็นสัญลักษณ์ + คำไทย (site/zh.js — ชุดเดียวกับที่หน้าเว็บใช้)
// generate.mjs / import-csv.mjs เรียก thaiOnly() ก่อนบันทึกทุกชิ้น · test/content.test.mjs ตรวจว่าไม่เหลือ
//
//   node tools/thai.mjs        → ทำความสะอาด content/ ทั้งหมด แล้วบอกจุดที่ยังเหลือ (ต้องแก้มือ)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readContent, writeContent, loadHora, SET_ORDER} from './lib.mjs';
import {zhToSymbol} from '../site/zh.js';

// ละติน (รวมเวียดนาม) · กรีก · ซีริลลิก · ฮีบรู/อาหรับ · อักษรอินเดีย/สิงหล · ลาว · พม่า · เขมร · คานะ · ฮันกึล · อักษรจีน · สัญลักษณ์ LaTeX
export const FOREIGN = /[A-Za-z\u00C0-\u024F\u1E00-\u1EFF\u0370-\u03FF\u0400-\u04FF\u0590-\u06FF\u0900-\u0DFF\u0E80-\u0EFF\u1000-\u109F\u1780-\u17FF\u3040-\u30FF\u3400-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF$\\]/;

const EN = String.raw`[A-Za-z][A-Za-z0-9.'’&+\-]*(?:[ ,/&+\-]+[A-Za-z0-9][A-Za-z0-9.'’&+\-]*)*`;
const PAREN_EN = new RegExp(String.raw` ?\(\s*(?:${EN})\s*\)`, 'g');   // หมดไฟ (Burnout) → หมดไฟ
const EN_THEN_TH = new RegExp(String.raw`(?<![A-Za-z])(${EN}) \(([^()A-Za-z]*[\u0E00-\u0E7F][^()A-Za-z]*)\)`, 'g');   // Burnout (หมดไฟ) → หมดไฟ

// แทนคำ (เรียงจากวลียาว → สั้น) · เจอคำใหม่ที่ AI ชอบใช้ เพิ่มที่นี่แล้วรัน node tools/thai.mjs
const WORDS = [
  // คำเพี้ยน/ภาษาอื่นที่หลุดมา
  [/đại diện|mew represent|mew 代表|mewakili/g, 'หมายถึง'], [/ mew เป็นตัวแทนของ/g, ' เป็นตัวแทนของ'],
  [/เอี๊ยะยìm|เอี๊ยะยิม|เอี๊ยะยิ่น/g, 'เอี๊ยะยิ่ม'], [/บậยุ่ง/g, 'ยุ่ง'],
  [/ ?\((?:นา âm|ฮ Thun)\)/g, ''], [/นา âm \(納音\)/g, '納音'], [/ธาตุนา âm/g, 'ธาตุ納音'], [/ธาตุนา âเสียง/g, 'ธาตุ納音 ซึ่งเป็นเสียง'],
  [/ \(Sān Huì\)/g, ''], [/ราศีแฝend/g, 'ราศีแฝง'], [/ขัดขาdeleteกัน/g, 'ขัดขากัน'], [/เชี่ยวreen/g, 'เชี่ยวกราก'],
  [/เหนื่อย trud/g, 'เหนื่อย'], [/บาดห SUS หู/g, 'บาดหู'], [/คนRight/g, 'คนช่วยเหลือ'], [/อยู่waออกมา/g, 'อยู่ออกมา'],
  [/ดุlineกัน/g, 'ดุใส่กัน'], [/เสริมindices /g, 'เสริม'], [/กระแสfn้ำ/g, 'กระแสน้ำ'], [/คู่Ked/g, 'คู่ครอง'],
  [/ ?\$\\rightarrow\$ ?/g, ' → '], [/ jordดิน/g, ' ดิน'], [/ขยายBANGพื้นที่/g, 'ขยายพื้นที่'], [/กันและHER/g, 'กันและกัน'],
  [/หลอมmelt/g, 'หลอม'], [/ใช้wasอารมณ์/g, 'ใช้อารมณ์'], [/\(กeng-yin\)/g, '(เกงอิ๊ง)'], [/ tranh แย่ง/g, ' แย่ง'],
  [/ใช้peronal emotion/g, 'ใช้อารมณ์ส่วนตัว'], [/ในดวงchart/g, 'ในดวง'], [/ไว้ได้long-term/g, 'ไว้ได้ในระยะยาว'],
  // วลี/คำศัพท์
  [/"Done is better than perfect"/g, '"ทำให้เสร็จดีกว่ารอให้สมบูรณ์แบบ"'],
  [/การ ?overthink(?:ing)?/gi, 'การคิดมาก'], [/"Overthinking"/g, '"คิดมากเกินไป"'], [/overthink(?:ing)?/gi, 'คิดมากเกินไป'],
  [/" ?perfectionist"/gi, '"ต้องการความสมบูรณ์แบบ"'], [/ความเป็น Perfectionist/g, 'ความต้องการความสมบูรณ์แบบ'], [/perfectionist/gi, 'คนที่ต้องการความสมบูรณ์แบบ'],
  [/(สภาวะ|ภาวะ|อาการ) ?Burnout/g, '$1หมดไฟ'], [/"Burnout"/g, '"หมดไฟ"'], [/Burnout/g, 'ภาวะหมดไฟ'],
  [/"?Comfort Zone"?/g, 'พื้นที่ปลอดภัยของตัวเอง'], [/"?Safe Zone"?/g, 'พื้นที่ปลอดภัย'],
  [/Content Creator/g, 'ผู้สร้างสรรค์เนื้อหา'], [/Content/g, 'เนื้อหา'],
  [/งาน ?Routine/g, 'งานประจำซ้ำ ๆ'], [/Routine/g, 'งานประจำ'],
  [/Influencer/g, 'ผู้มีอิทธิพลทางความคิดบนโซเชียล'], [/Profile/g, 'ผลงาน'],
  [/Win-Win/g, 'ได้ประโยชน์ทั้งสองฝ่าย'], [/Passive Income/g, 'รายได้อัตโนมัติ'], [/\(Active Income /g, '(รายได้'], [/Active Income/g, 'รายได้จากการลงมือทำ'],
  [/"soft power"/gi, '"อำนาจละมุน"'], [/"Portfolio"/g, '"แฟ้มผลงาน"'], [/"Personal Brand"/g, '"ตัวตนที่คนจดจำ"'],
  [/Branding/g, 'แบรนด์'], [/ธุรกิจ E-commerce/g, 'ธุรกิจขายของออนไลน์'], [/ทันสมัย AI /g, 'ทันสมัย ปัญญาประดิษฐ์ '],
  [/สร้าง Connection/g, 'สร้างเครือข่าย'], [/ด้วย ?Ego/g, 'ด้วยอัตตา'], [/มา ?offset /g, 'มาถ่วงดุล'],
  [/ค่อนข้าง Fix /g, 'ค่อนข้างตายตัว '], [/การ Respire /g, 'ระบบทางเดินหายใจ '], [/แผน B หรือแผนสำรอง/g, 'แผนสำรอง'], [/แผน B/g, 'แผนสำรอง'],
  [/ ?tendency ?/gi, 'แนวโน้ม'], [/ vs\.? /g, ' กับ '],
  // ชื่อศาสตร์
  [/ศาสตร์ ?BaZi/g, 'ศาสตร์ปาจื้อ'], [/ดวงจีน BaZi/g, 'ดวงจีนปาจื้อ'], [/(^|[ (])BaZi/g, '$1ปาจื้อ'], [/BaZi/g, 'ปาจื้อ'],
  // ชื่อแบรนด์: prompt ใน vendor ยังเรียกตัวเองด้วยชื่อเดิม → แทนเป็นชื่อใหม่ทุกครั้งที่ทำความสะอาด
  [/ซินแสหมู/g, 'ซินแสจู'],
  // น้ำเสียงเดียวกันทั้งเว็บ: ไม่ใช้คำลงท้าย ครับ/ค่ะ (ระวัง โยคะ)
  [/ ?ครับ/g, ''], [/ ?ค่ะ(?=[\s:.,!)"]|$)/g, '']
];

// เว็บไม่ใช้คำว่า "ปาจื้อ" (เจ้าของสั่ง) → เรียก "ดวงจีนสี่เสา" · ทำหลังแปลงอักษรจีน (八字 → ดวงจีนสี่เสา)
const NO_BAZI = [
  [/(ดวงจีน)?สี่เสา ?\((?:ปาจื้อ|ดวงจีนสี่เสา)\)/g, '$1สี่เสา'], [/ ?\(ปาจื้อ\)/g, ''],
  [/(ดวงจีน)?สี่เสา ?ปาจื้อ/g, '$1สี่เสา'], [/ดวงจีน ?ปาจื้อ/g, 'ดวงจีนสี่เสา'], [/โหราศาสตร์ ?ปาจื้อ/g, 'โหราศาสตร์จีน'],
  [/ ?ปาจื้อ/g, 'ดวงจีนสี่เสา']
];

export function thaiOnly(text) {
  let t = String(text || '').replace(PAREN_EN, '').replace(EN_THEN_TH, (m, en, th) => th);
  for (const [re, to] of WORDS) t = t.replace(re, to);
  t = zhToSymbol(t);
  for (const [re, to] of NO_BAZI) t = t.replace(re, to);
  return t;
}

// จุดที่ยังมีอักษรต่างภาษา (พร้อมบริบท) — ให้แก้มือ
export function foreignBits(text) {
  return [...String(text || '').matchAll(new RegExp('.{0,15}' + FOREIGN.source + '+.{0,15}', 'g'))].map(m => m[0].replace(/\n/g, ' '));
}

export function cleanAll(dir) {
  const LIB = loadHora().get('LIB_SETS'), left = [];
  let changed = 0;
  for (const s of SET_ORDER) {
    const data = readContent(s, dir);
    let dirty = false;
    for (const [k, e] of Object.entries(data)) for (const f of ['title', 'text']) {
      if (!e[f]) continue;
      const t = thaiOnly(e[f]);
      if (t !== e[f]) { e[f] = t; dirty = true; changed++; }
      foreignBits(t).forEach(b => left.push(s + ' ' + k + ': ' + b));
    }
    if (dirty) writeContent(s, data, LIB[s].items(), dir);
  }
  return {changed, left};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = cleanAll();
  console.log('แก้ ' + r.changed + ' ช่อง' + (r.left.length ? ' · ยังเหลือ ' + r.left.length + ' จุด (แก้มือใน content/ แล้วรันใหม่):\n' + r.left.join('\n') : ' · ไม่มีคำต่างภาษาเหลือ'));
  if (r.left.length) process.exitCode = 1;
}
