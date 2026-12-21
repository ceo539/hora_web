// แปลงคำอ่าน (Markdown อย่างง่ายที่ AI เขียน) → HTML ปลอดภัย · ใช้ทั้งในเบราว์เซอร์และตอน build
// รองรับ: **ตัวหนา** · หัวข้อ (# / บรรทัดที่เป็นตัวหนาทั้งบรรทัด) · รายการ - * • · ย่อหน้า
// ทุกข้อความถูก escape ก่อน → AI ใส่ <script> มาก็แสดงเป็นตัวอักษร
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

const inline = s => escapeHtml(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

// คำแปลศัพท์ดวงจีน: ครั้งแรกที่เจอในคำอ่านแต่ละชิ้น ต่อท้ายด้วยคำแปลตัวเล็ก (เจ้าของสั่ง: คงศัพท์ไว้ แต่ต้องมีคำแปลช่วยให้เข้าใจ)
// เรียงคำยาวก่อนคำสั้น (ก้านแฝง ก่อน ก้าน) · ถ้าคำอ่านเขียนวงเล็บอธิบายไว้แล้วจะไม่ใส่ซ้ำ
export const GLOSS = [
  ['ปีเกย', 'ดาวเพื่อนพ้อง'], ['เกียบไช้', 'ดาวคู่แข่ง'], ['เจี๊ยะซิ้ง', 'ดาวพรสวรรค์'], ['เซียกัว', 'ดาวความคิดนอกกรอบ'],
  ['เพียงไช้', 'ดาวลาภลอย'], ['เจียไช้', 'ดาวทรัพย์ประจำ'], ['ฉิกสั้วะ', 'ดาวแรงกดดัน'], ['เจียกัว', 'ดาวหน้าที่การงาน'],
  ['เพียงอิ่ง', 'ดาวความรู้พิเศษ'], ['เจียอิ่ง', 'ดาวผู้อุปถัมภ์'], ['ลกซิ้ง', 'ดาวลาภยศ'], ['เอี๊ยะยิ่ม', 'ดาวใจร้อน'],
  ['สิบเทพ', 'ดาวสิบดวงในดวงชะตา'],
  ['ไม้หยาง', 'ไม้ใหญ่'], ['ไม้หยิน', 'ไม้ดอก'], ['ไฟหยาง', 'ไฟพระอาทิตย์'], ['ไฟหยิน', 'ไฟเทียน'],
  ['ดินหยาง', 'ดินภูเขา'], ['ดินหยิน', 'ดินสวน'], ['ทองหยาง', 'เหล็กกล้า'], ['ทองหยิน', 'ทองอัญมณี'],
  ['น้ำหยาง', 'น้ำทะเล'], ['น้ำหยิน', 'น้ำฝน'],
  ['ธาตุตัวเอง', 'ธาตุประจำตัวคุณ'], ['ปีจร', 'ดวงประจำปีนั้น'], ['วัยจร', 'ช่วงดวงทุก 10 ปี'],
  ['เสาปี', 'ตำแหน่งปีเกิด'], ['เสาเดือน', 'ตำแหน่งเดือนเกิด'], ['เสาวัน', 'ตำแหน่งวันเกิด'], ['เสายาม', 'ตำแหน่งเวลาเกิด'],
  ['ก้านแฝง', 'ธาตุที่ซ่อนอยู่'], ['ก้านปี', 'ธาตุหลักของปี'], ['ก้านเดือน', 'ธาตุหลักของเดือน'], ['ก้านวัน', 'ธาตุหลักของวัน'], ['ก้านยาม', 'ธาตุหลักของเวลา']
];
const G0 = '\u0001', G1 = '\u0002';   // เครื่องหมายชั่วคราว (หลัง escape แล้วค่อยเปลี่ยนเป็น <span>)
export function gloss(text) {
  let t = String(text || '');
  for (const [w, th] of GLOSS) {
    const i = t.indexOf(w);
    if (i < 0) continue;
    const at = i + w.length;
    let j = at;
    while (t[j] === '*') j++;   // คำในตัวหนา **เจียไช้** (ใส่คำแปลไว้ในตัวหนา หัวข้อจะได้ยังเป็นหัวข้อ)
    if (/^\s?\(/.test(t.slice(j, j + 2))) continue;   // มีวงเล็บอธิบายอยู่แล้ว
    t = t.slice(0, at) + G0 + th + G1 + t.slice(at);
  }
  return t;
}
const glossHtml = s => s.replace(/\u0001([^\u0002]*)\u0002/g, ' <span class="gloss">($1)</span>');

export function renderMd(text) {
  text = gloss(text);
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
  return glossHtml(out.join('\n'));
}

// ข้อความสั้นสำหรับ meta description (ตัด markdown ออก)
export function plainSummary(text, max = 155) {
  const s = String(text || '').replace(/\*\*/g, '').replace(/^#+\s*/gm, '').replace(/^\d{1,2}\.\s*[^\n]*\n/, '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
