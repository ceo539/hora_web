// หน้าแรก: ตั้งดวงในเบราว์เซอร์ด้วย HoraLib (engine/hora.js) แล้วดึงชิ้นคำอ่านที่ตรงกับดวงมาประกอบเป็นคำอ่านเฉพาะบุคคล
// ชิ้นไหนตรงกับดวง = HoraLib().libraryKeys() (libChartKeys_ ของ hora) · ข้อความอยู่ที่ data/<set>/<slug>.json
// ข้อมูลวันเกิดไม่ถูกส่งไปไหน — จำค่าที่กรอกล่าสุดไว้ในเบราว์เซอร์นี้เท่านั้น (localStorage)
import {escapeHtml as esc, renderMd} from './md.js';
import {dataUrl} from './slug.js';

const STORE = 'hora_web:last';
const form = document.getElementById('f');
const out = document.getElementById('out');
const ELEM_CLASS = {'木': 'wood', '火': 'fire', '土': 'earth', '金': 'metal', '水': 'water'};

const store = {
  get() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { return null; } },
  set(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch {} }
};

// กลุ่มของคำอ่านบนหน้า (ลำดับการแสดง) · open = เปิดไว้ตั้งแต่แรก
const GROUPS = [
  {title: 'พื้นดวง', sets: ['dm', 'dm-season', 'day-pillar'], open: true},
  {title: 'ธาตุเสริม · ธาตุที่ต้องระวัง', sets: ['yongshen']},
  {title: '十神 ในแต่ละเสา', sets: ['god-pos']},
  {title: 'ดาวพิเศษ (神煞)', sets: ['shensha']},
  {title: 'ฮะ · ชง · ไห่ · เฮ้ง · พัว ในดวง', sets: ['inter']},
  {title: 'ธาตุชีวิต (納音) ปีเกิด', sets: ['nayin']},
  {title: 'วัยจร (大運) ตอนนี้', sets: ['luck']},
  {title: 'ดวงปีนี้ (流年)', sets: ['flow-year']}
];

const dataCache = {};
function loadOne(set, key) {
  const url = dataUrl(set, key);
  if (!dataCache[url]) dataCache[url] = fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null);
  return dataCache[url];
}

function pillarCell(label, p, show) {
  if (!show) return `<div class="pillar unknown"><div class="plabel">${label}</div><div class="stem">?</div><div class="branch">?</div><small>ไม่ทราบเวลา</small></div>`;
  return `<div class="pillar">
<div class="plabel">${label}</div>
<div class="god">${esc(p.godTh)}</div>
<div class="stem el-${ELEM_CLASS[p.stemElem]}" title="${esc(p.stemTh)}">${esc(p.stem)}</div>
<div class="branch el-${ELEM_CLASS[p.branchElem]}" title="${esc(p.animalTh)}">${esc(p.branch)}</div>
<small>${esc(p.stemTh)} · ${esc(p.animalTh)}</small>
<div class="hidden">${p.hidden.map(x => `<span class="el-${ELEM_CLASS[x.elem]}" title="${esc(x.godTh)}">${esc(x.stem)}</span>`).join('')}</div>
<small class="muted">${esc(p.nayin.th)}</small>
</div>`;
}

function elemBars(chart) {
  return '<div class="bars">' + chart.elements.map(e =>
    `<div class="bar"><span>${esc(e.elemTh)}</span><i class="el-${ELEM_CLASS[e.elem]}" style="width:${Math.max(2, e.pct)}%"></i><b>${e.pct}%</b></div>`).join('') + '</div>';
}

function readingHtml(e, open) {
  return `<details class="card reading"${open ? ' open' : ''}><summary>${esc(e.title)}</summary><div class="body">${renderMd(e.text)}<p><a href="${esc(e.url)}">เปิดหน้าคำอ่านนี้ ›</a></p></div></details>`;
}

// ประกอบคำอ่านทั้งหมดของดวง: ดึงเฉพาะชิ้นที่ตรงกับดวง (ชิ้นที่ยังไม่มีข้อความ = นับเป็น "กำลังจัดทำ")
async function readingsHtml(keys) {
  const got = await Promise.all(keys.map(k => loadOne(k.set, k.key).then(e => ({...k, e}))));
  let missing = 0;
  const parts = GROUPS.map(g => {
    const items = got.filter(x => g.sets.includes(x.set));
    const have = items.filter(x => x.e);
    missing += items.length - have.length;
    if (!have.length) return '';
    return `<section class="group"><h2>${esc(g.title)}</h2>${have.map((x, i) => readingHtml(x.e, g.open || i === 0 && have.length === 1)).join('')}</section>`;
  }).join('');
  return (parts || '<p class="muted">คำอ่านกำลังจัดทำ</p>') +
    (missing ? `<p class="muted">อีก ${missing} หัวข้อที่ตรงกับดวงนี้กำลังจัดทำ</p>` : '');
}

async function show(v) {
  let chart;
  try {
    // ใช้ระบบเดียว: ค่าเริ่มต้นของตัวคำนวณ (เดือนตัดที่ 中氣 · ยาม 子 00–02 น.) — ไม่ส่ง system
    chart = window.HoraLib().chart({birthDate: v.date, birthTime: v.notime ? '' : v.time, gender: v.gender});
  } catch (e) {
    out.innerHTML = `<p class="error">${esc(e.message.replace(/^Hora API:\s*/, ''))}</p>`;
    return;
  }
  const P = chart.pillars, dm = chart.dayMaster, timeKnown = chart.person.timeKnown;
  out.innerHTML = `
<div class="pillars">${pillarCell('ยาม 時', P.hour, timeKnown)}${pillarCell('วัน 日', P.day, true)}${pillarCell('เดือน 月', P.month, true)}${pillarCell('ปี 年', P.year, true)}</div>
<div class="summary">
<p><strong>日主 (ธาตุตัวเอง):</strong> <span class="zh">${esc(dm.stem)}</span> ธาตุ${esc(dm.elemTh)}${dm.yinYang === '+' ? 'หยาง' : 'หยิน'} · ${esc(dm.strengthTh)} · ในฤดูเกิด ${esc(dm.seasonal.state)} ${esc(dm.seasonal.stateTh)}</p>
<p><strong>ธาตุที่เป็นคุณ:</strong> ${chart.favorable.map(e => esc(e.elemTh)).join(' · ') || '-'} &nbsp; <strong>ธาตุที่ควรระวัง:</strong> ${chart.unfavorable.map(e => esc(e.elemTh)).join(' · ') || '-'}</p>
<p><strong>ปีนักษัตร:</strong> ${esc(chart.zodiac.animalTh)} · <strong>วัยจร 大運</strong> เริ่มอายุ ${esc(chart.luck.startAge)} ปี</p>
${elemBars(chart)}
${timeKnown ? '' : '<p class="muted">ไม่ทราบเวลาเกิด: ไม่แสดงเสายาม และสัดส่วนธาตุ/ความแข็งอ่อนอาจคลาดเคลื่อน</p>'}
</div>
<div id="readings"><p class="muted">กำลังโหลดคำอ่าน…</p></div>`;
  const keys = window.HoraLib().libraryKeys(chart, new Date().getFullYear());
  document.getElementById('readings').innerHTML = await readingsHtml(keys);
}

form.notime.addEventListener('change', () => { form.time.disabled = form.notime.checked; });
form.addEventListener('submit', ev => {
  ev.preventDefault();
  const v = {date: form.date.value, time: form.time.value, notime: form.notime.checked, gender: form.gender.value};
  if (!v.date) return;
  store.set(v);
  show(v);
});

const last = store.get();
if (last && last.date) {
  form.date.value = last.date;
  form.time.value = last.time || '';
  form.notime.checked = !!last.notime;
  form.time.disabled = !!last.notime;
  form.gender.value = last.gender || 'ชาย';
}
