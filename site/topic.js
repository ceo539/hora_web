// หน้าดูดวงตามเรื่อง (ความรัก · การงาน · การเงิน · สุขภาพ · ดวงปี) และผลดูดวงหน้าแรก
// ผู้ใช้กรอก ชื่อ นามสกุล วันเกิด เวลาเกิด → ตั้งดวงด้วย HoraLib → ดึงคำอ่านที่ตรงกับดวง แล้วตัดมาเฉพาะหัวข้อของเรื่องนั้น
// กติกาเจ้าของ: ไม่แสดงศัพท์เทคนิค/วิธีคำนวณ · ไม่มีดวงรายวัน (ดวงรายวันเป็นบริการเสียเงินทางไลน์)
import {esc, STORE, storage, toPerson, apiError, makeReader, readPerson, fillPerson, wireNoTime, retime} from './ui.js';
import {renderMd} from './md.js';
import {zhHtml} from './zh.js';

// ปีที่ใช้อ่าน "ดวงปีนี้": ตั้งแต่ พ.ย. เป็นต้นไปคนมักหาดวงปีหน้า → ใช้ปีหน้า
export function topicYear(now = new Date()) {
  return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
}

// ตัดหัวข้อจากคำอ่าน: หัวข้อมีเลข "**2. การงาน**" ที่ชื่อตรง re → เนื้อหาจนถึงหัวข้อถัดไป
export function section(text, re) {
  const parts = String(text || '').split(/\n(?=\*\*\d+\.\s)/);
  for (const p of parts) {
    const m = p.match(/^\s*\*\*\d+\.\s*([^*\n]+)\*\*/);
    if (m && re.test(m[1])) return p.slice(p.indexOf(m[0]) + m[0].length).trim();
  }
  return '';
}

// แต่ละเรื่อง: [ชุดคำอ่าน, หัวข้อ, ชื่อการ์ด (y = ปี พ.ศ.), ตัวกรอง key]
const Y = y => 'ปี ' + (y + 543);
export const TOPICS = {
  love: [
    ['dm-season', /ความรัก/, () => 'นิสัยความรักของคุณ'],
    ['day-pillar', /ความรัก|คู่ครอง/, () => 'คู่ครองที่เหมาะกับคุณ'],
    ['flow-year', /ความรัก/, y => 'ความรักและครอบครัว ' + Y(y)]
  ],
  career: [
    ['dm-season', /การงาน|อาชีพ/, () => 'งานและอาชีพที่เหมาะกับคุณ'],
    ['day-pillar', /การงาน/, () => 'จุดเด่นด้านการงาน'],
    ['flow-year', /การงาน/, y => 'การงาน ' + Y(y)]
  ],
  money: [
    ['dm-season', /การเงิน/, () => 'นิสัยการเงินของคุณ'],
    ['flow-year', /การเงิน/, y => 'การเงินและโชคลาภ ' + Y(y)],
    ['yongshen', /สี ทิศ|เลข/, () => 'สี ทิศ และเลขเสริมดวง', k => k.startsWith('用神')]
  ],
  health: [
    ['dm-season', /สุขภาพ/, () => 'สุขภาพที่ควรดูแล'],
    ['flow-year', /สุขภาพ/, y => 'สุขภาพ ' + Y(y)],
    ['yongshen', /สุขภาพ/, () => 'เรื่องที่ควรระวังเป็นพิเศษ', k => k.startsWith('忌神')]
  ],
  year: [
    ['flow-year', /ภาพรวม/, y => 'ภาพรวม ' + Y(y)],
    ['flow-year', /การงาน/, y => 'การงาน ' + Y(y)],
    ['flow-year', /การเงิน/, y => 'การเงิน ' + Y(y)],
    ['flow-year', /ความรัก/, y => 'ความรักและครอบครัว ' + Y(y)],
    ['flow-year', /สุขภาพ/, y => 'สุขภาพ ' + Y(y)],
    ['flow-year', /คำแนะนำ/, y => 'คำแนะนำ ' + Y(y)]
  ],
  // หน้าแรก (ดูดวงวันเดือนปีเกิด): ภาพรวมทุกเรื่องจากพื้นดวง
  all: [
    ['dm-season', /ภาพรวมตัวตน/, () => 'ตัวตนของคุณ'],
    ['dm-season', /นิสัย/, () => 'นิสัย จุดแข็ง จุดอ่อน'],
    ['dm-season', /ความรัก/, () => 'ความรัก'],
    ['dm-season', /การงาน|อาชีพ/, () => 'การงาน'],
    ['dm-season', /การเงิน/, () => 'การเงิน'],
    ['dm-season', /สุขภาพ/, () => 'สุขภาพ']
  ]
};
// ลิงก์ไปเรื่องอื่น (ใต้ผล)
export const TOPIC_LINKS = [['love/', '💗 ความรัก'], ['career/', '💼 การงาน'], ['money/', '💰 การเงิน'], ['health/', '🩺 สุขภาพ'], ['year-2570/', '🗓️ ดวงปี 2570'], ['match/', '💞 ดวงคู่']];

const card = (title, md) => `<details class="card reading" open><summary>${esc(title)}</summary><div class="body">${renderMd(md)}</div></details>`;

// คำนวณดวง + ประกอบผลของเรื่อง topic ลงใน out · root = ทางกลับรากเว็บ · year = ปีที่อ่าน (ค.ศ.)
export async function renderTopic(out, v, topic, {root = '', year = topicYear(), here = ''} = {}) {
  let chart;
  try { chart = window.HoraLib().chart(toPerson(v)); }
  catch (e) { out.innerHTML = `<p class="error">${apiError(e)}</p>`; return; }
  const who = [v.name, v.surname].map(s => String(s || '').trim()).filter(Boolean).join(' ');
  out.innerHTML = `<h2 class="topic-hi">${who ? 'ดวงของคุณ' + esc(who) : 'ดวงของคุณ'}</h2><p class="muted">กำลังเปิดคำอ่าน…</p>`;
  const keys = window.HoraLib().libraryKeys(chart, year);
  const reader = makeReader(root);
  const cards = await Promise.all(TOPICS[topic].map(async ([set, re, title, only]) => {
    const k = keys.find(x => x.set === set && (!only || only(x.key)));
    if (!k) return '';
    let e = await reader.load(set, k.key);
    if (!e || !e.text) return '';
    if (set === 'flow-year') e = retime(e, year);
    const body = section(e.text, re);
    return body ? card(title(year), body) : '';
  }));
  const links = TOPIC_LINKS.filter(([u]) => u !== here + '/').map(([u, t]) => `<a href="${root}${u}">${t}</a>`).join('');
  out.innerHTML = zhHtml(`<h2 class="topic-hi">${who ? 'ดวงของคุณ' + esc(who) : 'ดวงของคุณ'}</h2>` +
    (cards.join('') || '<p class="muted">คำอ่านกำลังจัดทำ</p>') +
    `<div class="topic-more"><p><b>ดูเรื่องอื่นของดวงนี้</b></p><p class="chips">${links}</p></div>` +
    `<div class="daily"><p><b>☀️ อยากรู้ดวงของคุณทุกวัน?</b><br>ซินแสจูส่งดวงรายวันเฉพาะคุณทางไลน์ทุกเช้า</p><a class="button line" href="${root}line/">ทดลองฟรี</a></div>`);
}

// หน้าเรื่อง: <form id="f" data-topic="love" data-root="../">
export function wireTopicForm(form, out, topic, opts = {}) {
  const store = storage(STORE);
  wireNoTime(form);
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const v = readPerson(form);
    if (!v.date) return;
    store.set(v);
    renderTopic(out, v, topic, opts);
    out.scrollIntoView({behavior: 'smooth', block: 'start'});
  });
  fillPerson(form, store.get());
}

const f = document.querySelector('form[data-topic]');
if (f) wireTopicForm(f, document.getElementById('out'), f.dataset.topic, {root: f.dataset.root || '', year: Number(f.dataset.year) || topicYear(), here: f.dataset.here || ''});
