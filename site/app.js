// หน้าแรก: ตั้งดวงในเบราว์เซอร์ด้วย HoraLib (engine/hora.js) แล้วดึงคำอ่านพื้นดวงที่ตรงกับดวงมาแสดง
// ข้อมูลวันเกิดไม่ถูกส่งไปไหน — จำค่าที่กรอกล่าสุดไว้ในเบราว์เซอร์นี้เท่านั้น (localStorage)
import {escapeHtml as esc, renderMd} from './md.js';

const STORE = 'hora_web:last';
const form = document.getElementById('f');
const out = document.getElementById('out');
const ELEM_CLASS = {'木': 'wood', '火': 'fire', '土': 'earth', '金': 'metal', '水': 'water'};

const store = {
  get() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { return null; } },
  set(v) { try { localStorage.setItem(STORE, JSON.stringify(v)); } catch {} }
};

const dataCache = {};
async function loadSet(set) {
  if (!dataCache[set]) {
    dataCache[set] = fetch('data/' + set + '.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  }
  return dataCache[set];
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

async function readingBlock(set, key, heading) {
  const data = await loadSet(set);
  const e = data[key];
  if (!e) return `<section class="card reading"><h2>${esc(heading)}</h2><p class="muted">คำอ่านชุดนี้กำลังจัดทำ</p></section>`;
  return `<section class="card reading"><h2>${esc(heading)}</h2><p class="muted">${esc(e.title)}</p>${renderMd(e.text)}<p><a href="${esc(e.url)}">เปิดหน้าคำอ่านนี้ ›</a></p></section>`;
}

async function show(v) {
  let chart;
  try {
    // ไม่ส่ง system = ค่าเริ่มต้นของตัวคำนวณ (ตัดเดือนที่ 中氣) · 'standard' = ตัดเดือนที่ 節氣
    chart = window.HoraLib().chart(Object.assign({birthDate: v.date, birthTime: v.notime ? '' : v.time, gender: v.gender},
      v.system === 'jieqi' ? {system: 'standard'} : {}));
  } catch (e) {
    out.innerHTML = `<p class="error">${esc(e.message.replace(/^Hora API:\s*/, ''))}</p>`;
    return;
  }
  const P = chart.pillars, dm = chart.dayMaster, timeKnown = chart.person.timeKnown;
  const dmKey = P.day.stem + '-' + P.month.branch;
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
  const blocks = await Promise.all([
    readingBlock('dm-season', dmKey, 'ธาตุตัวเอง × ฤดูเกิด (日主 ' + P.day.stem + ' เดือน ' + P.month.branch + ')'),
    readingBlock('day-pillar', P.day.jiazi, 'เสาวันเกิด (日柱 ' + P.day.jiazi + ')')
  ]);
  document.getElementById('readings').innerHTML = blocks.join('');
}

form.notime.addEventListener('change', () => { form.time.disabled = form.notime.checked; });
form.addEventListener('submit', ev => {
  ev.preventDefault();
  const v = {date: form.date.value, time: form.time.value, notime: form.notime.checked, gender: form.gender.value, system: form.system.value};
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
  form.system.value = last.system === 'jieqi' ? 'jieqi' : 'zhongqi';
}
