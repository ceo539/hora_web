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
