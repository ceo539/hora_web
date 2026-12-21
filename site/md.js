// แปลงคำอ่าน (Markdown อย่างง่ายที่ AI เขียน) → HTML ปลอดภัย · ใช้ทั้งในเบราว์เซอร์และตอน build
// รองรับ: **ตัวหนา** · หัวข้อ (# / บรรทัดที่เป็นตัวหนาทั้งบรรทัด) · รายการ - * • · ย่อหน้า
// ทุกข้อความถูก escape ก่อน → AI ใส่ <script> มาก็แสดงเป็นตัวอักษร
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

const inline = s => escapeHtml(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

export function renderMd(text) {
  const out = [];
  let para = [], list = [];
  const flushPara = () => { if (para.length) out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; };
  const flushList = () => { if (list.length) out.push('<ul>' + list.map(x => '<li>' + inline(x) + '</li>').join('') + '</ul>'); list = []; };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    let m;
    if (!line) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^#{1,6}\s+(.+)$/)) || (m = line.match(/^\*\*([^*]+)\*\*:?$/))) {
      flushPara(); flushList();
      out.push('<h3>' + inline(m[1].replace(/\*\*/g, '')) + '</h3>');
      continue;
    }
    // หัวข้อตัวหนาตามด้วยเนื้อความในบรรทัดเดียวกัน เช่น "**1. ภาพรวม** ข้อความ…"
    if ((m = line.match(/^\*\*(\d{1,2}\.[^*]+)\*\*\s*(.+)$/))) {
      flushPara(); flushList();
      out.push('<h3>' + inline(m[1]) + '</h3>');
      para.push(m[2]);
      continue;
    }
    if ((m = line.match(/^[-*•]\s+(.+)$/))) { flushPara(); list.push(m[1]); continue; }
    flushList();
    para.push(line);
  }
  flushPara(); flushList();
  return out.join('\n');
}

// ข้อความสั้นสำหรับ meta description (ตัด markdown ออก)
export function plainSummary(text, max = 155) {
  const s = String(text || '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^\d{1,2}\.\s*[^\n]*\n/, '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
