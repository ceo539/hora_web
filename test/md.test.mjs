import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderMd, plainSummary, escapeHtml} from '../site/md.js';

test('แปลงหัวข้อ ตัวหนา รายการ ย่อหน้า', () => {
  const html = renderMd('**1. ภาพรวมตัวตน**\nต้นไม้ใหญ่ **甲**\nบรรทัดสอง\n\n**2. นิสัย** เนื้อความในบรรทัดเดียว\n- ข้อดี\n* ข้อเสีย\n## หัวข้อ #');
  assert.equal(html, [
    '<h3>1. ภาพรวมตัวตน</h3>',
    '<p>ต้นไม้ใหญ่ <strong>甲</strong><br>บรรทัดสอง</p>',
    '<h3>2. นิสัย</h3>',
    '<p>เนื้อความในบรรทัดเดียว</p>',
    '<ul><li>ข้อดี</li><li>ข้อเสีย</li></ul>',
    '<h3>หัวข้อ #</h3>'
  ].join('\n'));
});

test('escape HTML ทุกจุด — AI ใส่แท็กมาก็ไม่ทำงาน', () => {
  const html = renderMd('<script>alert(1)</script>\n- <img src=x onerror=alert(1)>\n**<b>x</b>**');
  assert.doesNotMatch(html, /<script|<img|<b>/);
  assert.match(html, /&lt;script&gt;/);
  assert.equal(escapeHtml(`"'&`), '&quot;&#39;&amp;');
});

test('สรุปสั้นสำหรับ meta description', () => {
  const s = plainSummary('**1. ภาพรวมตัวตน**\n' + 'ก'.repeat(300));
  assert.equal(s.length, 155);
  assert.ok(s.endsWith('…'));
  assert.doesNotMatch(s, /\*\*|ภาพรวมตัวตน/);
});

test('retime: คำอ่าน流年 (ใช้ร่วมทุก 60 ปี) เปลี่ยนปีในชื่อ/ข้อความเป็นปีที่เลือก', async () => {
  const {retime} = await import('../site/ui.js');
  const e = {title: 'ปี 丙申 (ค.ศ. 2076 · วอก) สำหรับ日主 丁 (ไฟ-)', text: 'ในปี 2076 (พ.ศ. 2619) นี้ ค.ศ. 2076 ส่วนปี 20761 ไม่ใช่', url: 'x/'};
  const r = retime(e, 2016);
  assert.equal(r.title, 'ปี 丙申 (พ.ศ. 2559 · วอก) สำหรับ日主 丁 (ไฟ-)');
  assert.equal(r.text, 'ในปี 2016 (พ.ศ. 2559) นี้ ค.ศ. 2016 ส่วนปี 20761 ไม่ใช่');
  assert.equal(r.url, 'x/');
  assert.equal(retime(e, 2076).title, 'ปี 丙申 (พ.ศ. 2619 · วอก) สำหรับ日主 丁 (ไฟ-)');
  assert.deepEqual(retime({title: 'ไม่มีปี', text: 'a'}, 2020), {title: 'ไม่มีปี', text: 'a'});
});

test('คำแปลศัพท์: ครั้งแรกที่เจอ · ในตัวหนาหัวข้อยังเป็นหัวข้อ · มีวงเล็บอยู่แล้วไม่ซ้ำ', () => {
  const html = renderMd('**เจียไช้**\nมี เจียไช้ อีก · 🌳ไม้หยาง (ต้นไม้ใหญ่) · ก้านแฝง กับ ก้านปี');
  assert.match(html, /<h3>เจียไช้ <span class="gloss">\(ดาวทรัพย์ประจำ\)<\/span><\/h3>/);
  assert.equal((html.match(/ดาวทรัพย์ประจำ/g) || []).length, 1, 'แปลครั้งเดียว');
  assert.doesNotMatch(html, /ไม้ใหญ่\)<\/span>/, 'มีวงเล็บอธิบายแล้ว');
  assert.match(html, /ก้านแฝง <span class="gloss">\(ธาตุที่ซ่อนอยู่\)<\/span> กับ ก้านปี <span class="gloss">\(ธาตุหลักของปี\)<\/span>/);
});
