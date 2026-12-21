// หน้าแรก: ตั้งดวงในเบราว์เซอร์ด้วย HoraLib (engine/hora.js) แล้วดึงชิ้นคำอ่านที่ตรงกับดวงมาประกอบเป็นคำอ่านเฉพาะบุคคล
// ชิ้นไหนตรงกับดวง = HoraLib().libraryKeys() (libChartKeys_ ของ hora) · ข้อความอยู่ที่ data/<set>/<slug>.json
// ข้อมูลวันเกิดไม่ถูกส่งไปไหน — จำค่าที่กรอกล่าสุดไว้ในเบราว์เซอร์นี้เท่านั้น (localStorage)
import {esc, ELEM_CLASS, STORE, storage, toPerson, apiError, makeReader, readPerson, fillPerson, wireNoTime, retime} from './ui.js';
import {stemIcon, stemTh, BRANCH_ICON, BRANCH_TH, STEM_INFO, zhDom} from './zh.js';

const form = document.getElementById('f');
const out = document.getElementById('out');
const store = storage(STORE);
const reader = makeReader('');

// กลุ่มของคำอ่านบนหน้า (ลำดับการแสดง) · open = เปิดไว้ตั้งแต่แรก
const GROUPS = [
  {title: 'พื้นดวง', sets: ['dm', 'dm-season', 'day-pillar'], open: true},
  {title: 'ธาตุเสริม · ธาตุที่ต้องระวัง', sets: ['yongshen']},
  {title: 'สิบเทพในแต่ละเสา', sets: ['god-pos']},
  {title: 'ดาวพิเศษ', sets: ['shensha']},
  {title: 'ฮะ · ชง · ไห่ · เฮ้ง · พัว ในดวง', sets: ['inter']},
  {title: 'ธาตุชีวิตปีเกิด', sets: ['nayin']}
];
// วัยจร (大運) + ปีจร (流年) แยกไปอยู่ส่วน "ดวงรายปี" ที่เลือกปีได้
const YEAR_SETS = [
  {title: 'วัยจรของปีนั้น', sets: ['luck']},
  {title: 'ดวงปีจร', sets: ['flow-year']}
];
const YEARS_BACK = 10, YEARS_AHEAD = 30;

// แถบวัยจรทั้งชีวิต: ช่วงอายุ · กะจื้อ · 十神 (ก้านของวัยจรเทียบ日主) — ช่วงของปีที่เลือกเป็นตัวเข้ม
function luckStrip(chart, birthYear, year) {
  const age = year - birthYear;
  return '<div class="luck-strip">' + chart.luck.pillars.map(l =>
    `<button type="button" class="luck${age >= l.ageStart && age < l.ageEnd ? ' on' : ''}" data-year="${birthYear + l.ageStart}" title="ปี ${birthYear + l.ageStart}–${birthYear + l.ageEnd - 1}">` +
    `<small>อายุ ${l.ageStart}–${l.ageEnd - 1}</small><span class="ico">${stemIcon(l.jiazi[0]) + BRANCH_ICON[l.jiazi[1]]}</span><small>${esc(l.godTh)}</small></button>`).join('') + '</div>';
}

// ส่วนดวงรายปี: เลือกปี (หรือกดช่วงวัยจร) → คำอ่าน 大運 + 流年 ของปีนั้น
function yearSection(chart) {
  const box = document.getElementById('years');
  const birthYear = Number(String(chart.person.birthDate).slice(0, 4)), now = new Date().getFullYear();
  const from = Math.max(birthYear, now - YEARS_BACK), to = now + YEARS_AHEAD;
  let token = 0;
  async function render(year) {
    year = Math.min(to, Math.max(from, year));
    const my = ++token, age = year - birthYear;
    const opts = [];
    for (let y = from; y <= to; y++) opts.push(`<option value="${y}"${y === year ? ' selected' : ''}>${y + 543} (ค.ศ. ${y}) · อายุ ${y - birthYear}${y === now ? ' · ปีนี้' : ''}</option>`);
    box.innerHTML = `<h2>ดวงรายปี</h2>
${luckStrip(chart, birthYear, year)}
<div class="year-pick"><button type="button" data-step="-1" aria-label="ปีก่อนหน้า"${year <= from ? ' disabled' : ''}>‹</button>
<select aria-label="เลือกปี พ.ศ.">${opts.join('')}</select>
<button type="button" data-step="1" aria-label="ปีถัดไป"${year >= to ? ' disabled' : ''}>›</button></div>
${age < chart.luck.startAge ? `<p class="muted">อายุ ${age} ปี ยังไม่เข้าวัยจรแรก (เริ่มอายุ ${esc(chart.luck.startAge)} ปี)</p>` : ''}
<div class="year-readings"><p class="muted">กำลังโหลดคำอ่าน…</p></div>`;
    zhDom(box);
    box.querySelector('select').addEventListener('change', e => render(Number(e.target.value)));
    box.querySelectorAll('[data-step]').forEach(b => b.addEventListener('click', () => render(year + Number(b.dataset.step))));
    box.querySelectorAll('[data-year]').forEach(b => b.addEventListener('click', () => render(Math.max(Number(b.dataset.year), Math.min(year, Number(b.dataset.year) + 9)))));
    const keys = window.HoraLib().libraryKeys(chart, year).map(k => k.set === 'flow-year' ? {...k, map: e => retime(e, year)} : k);
    const html = await reader.groupsHtml(YEAR_SETS.map(g => ({...g, items: keys.filter(k => g.sets.includes(k.set)), open: true})));
    if (my === token) box.querySelector('.year-readings').innerHTML = html;   // กดเปลี่ยนปีเร็ว ๆ → แสดงเฉพาะปีล่าสุด
  }
  render(now);
}

// เสาหนึ่ง: ก้าน = ไอคอนธาตุ · ราศี = ไอคอนนักษัตร (เว็บไม่แสดงอักษรจีน) · ก้านแฝงเป็นไอคอนธาตุ
function pillarCell(label, p, show) {
  if (!show) return `<div class="pillar unknown"><div class="plabel">${label}</div><div class="stem">?</div><div class="branch">?</div><small>ไม่ทราบเวลา</small></div>`;
  return `<div class="pillar">
<div class="plabel">${label}</div>
<div class="god">${esc(p.godTh)}</div>
<div class="stem" title="${esc(stemTh(p.stem))}">${stemIcon(p.stem)}</div>
<small class="el-${ELEM_CLASS[p.stemElem]}">${esc(stemTh(p.stem))}</small>
<div class="branch" title="${esc(BRANCH_TH[p.branch])}">${BRANCH_ICON[p.branch]}</div>
<small class="el-${ELEM_CLASS[p.branchElem]}">${esc(p.animalTh)}</small>
<div class="hidden" title="ก้านแฝง">${p.hidden.map(x => `<span class="el-${ELEM_CLASS[x.elem]}" title="${esc(stemTh(x.stem) + ' · ' + x.godTh)}">${stemIcon(x.stem)}</span>`).join('')}</div>
<small class="muted">${esc(p.nayin.th)}</small>
</div>`;
}

function elemBars(chart) {
  return '<div class="bars">' + chart.elements.map(e =>
    `<div class="bar"><span>${esc(e.elemTh)}</span><i class="el-${ELEM_CLASS[e.elem]}" style="width:${Math.max(2, e.pct)}%"></i><b>${e.pct}%</b></div>`).join('') + '</div>';
}

async function show(v) {
  let chart;
  try {
    // ใช้ระบบเดียว: ค่าเริ่มต้นของตัวคำนวณ (เดือนตัดที่ 中氣 · ยาม 子 00–02 น.) — ไม่ส่ง system
    chart = window.HoraLib().chart(toPerson(v));
  } catch (e) {
    out.innerHTML = `<p class="error">${apiError(e)}</p>`;
    return;
  }
  const P = chart.pillars, dm = chart.dayMaster, timeKnown = chart.person.timeKnown;
  out.innerHTML = `
<div class="pillars">${pillarCell('ยาม', P.hour, timeKnown)}${pillarCell('วัน', P.day, true)}${pillarCell('เดือน', P.month, true)}${pillarCell('ปี', P.year, true)}</div>
<div class="summary">
<p><strong>ธาตุตัวเอง:</strong> ${stemIcon(dm.stem)} ธาตุ${esc(dm.elemTh)}${dm.yinYang === '+' ? 'หยาง' : 'หยิน'} · ${esc(dm.strengthTh)} · ในฤดูเกิด ${esc(dm.seasonal.stateTh)}</p>
<p><strong>ธาตุที่เป็นคุณ:</strong> ${chart.favorable.map(e => esc(e.elemTh)).join(' · ') || '-'} &nbsp; <strong>ธาตุที่ควรระวัง:</strong> ${chart.unfavorable.map(e => esc(e.elemTh)).join(' · ') || '-'}</p>
<p><strong>ปีนักษัตร:</strong> ${BRANCH_ICON[chart.pillars.year.branch]} ${esc(chart.zodiac.animalTh)} · <strong>วัยจร</strong> เริ่มอายุ ${esc(chart.luck.startAge)} ปี</p>
${elemBars(chart)}
${timeKnown ? '' : '<p class="muted">ไม่ทราบเวลาเกิด: ไม่แสดงเสายาม และสัดส่วนธาตุ/ความแข็งอ่อนอาจคลาดเคลื่อน</p>'}
</div>
<p class="next">ต่อจากดวงนี้: <a href="match/">ดูดวงคู่กับคนใกล้ชิด ›</a> · <a href="phone/">เทียบเบอร์โทรกับดวง ›</a></p>
<div class="daily"><p><b>☀️ อยากรู้ว่าแต่ละวัน ดวงนี้ควรทำอะไร?</b><br>ซินแสจูส่งดวงรายวันที่คำนวณจากดวงนี้ให้ทางไลน์ทุกเช้า ทดลองฟรี 45 วัน</p><a class="button line" href="line/">รับดวงรายวัน ฟรี 45 วัน</a></div>
<div id="readings"><p class="muted">กำลังโหลดคำอ่าน…</p></div>
<section id="years" class="group"></section>`;
  zhDom(out);   // ข้อความจากตัวคำนวณที่ยังมีอักษรจีน (เช่น ความแข็งอ่อน) → สัญลักษณ์ + คำไทย
  yearSection(chart);
  const keys = window.HoraLib().libraryKeys(chart);   // ไม่ส่งปี = เฉพาะพื้นดวง (ไม่รวม 大運/流年)
  document.getElementById('readings').innerHTML = await reader.groupsHtml(GROUPS.map(g => ({...g, items: keys.filter(k => g.sets.includes(k.set))})));
}

wireNoTime(form);
form.addEventListener('submit', ev => {
  ev.preventDefault();
  const v = readPerson(form);
  if (!v.date) return;
  store.set(v);
  show(v);
});
fillPerson(form, store.get());

// ---------- ปฏิทินมงคลวันนี้ (คำนวณในเบราว์เซอร์ · ตามเวลาไทย) ----------
// สีของธาตุประจำวัน (ธาตุของก้านวัน)
const ELEM_COLOR = {'木': 'เขียว', '火': 'แดง ชมพู', '土': 'เหลือง น้ำตาล', '金': 'ขาว เทา ทอง', '水': 'ดำ น้ำเงิน'};
const TH_DAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const pillarTh = p => stemIcon(p[0]) + stemTh(p[0]) + BRANCH_ICON[p[1]] + BRANCH_TH[p[1]];
function today() {
  const box = document.getElementById('today-body');
  if (!box) return;
  // วันที่ตามเวลาไทย (ไม่ขึ้นกับเขตเวลาของเครื่อง)
  const now = new Date(Date.now() + 7 * 3600e3);
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1, d = now.getUTCDate(), wd = now.getUTCDay();
  let a;
  try { a = HoraLib().almanac(y, m, d); } catch (e) { box.innerHTML = '<p class="muted">คำนวณปฏิทินไม่ได้</p>'; return; }
  document.getElementById('today-date').textContent = 'วัน' + TH_DAY[wd];
  const el = STEM_INFO[a.day[0]][0];
  box.innerHTML = `<div class="cal"><div class="cal-d"><b>${d}</b>${TH_MON[m - 1]} ${y + 543}</div>
<div class="cal-t">ปี ${esc(pillarTh(a.year))}<br><strong>วัน ${esc(pillarTh(a.day))}</strong><br><small class="muted">ดาวประจำวัน: ${esc(a.officer.th)}</small></div></div>
<div class="yj"><p class="y"><b>ดี</b>${esc(a.officer.good)}</p><p class="j"><b>เลี่ยง</b>${esc(a.officer.avoid)}</p></div>
<p class="today-note">⚠️ วันนี้ชงคนเกิดปี ${BRANCH_ICON[a.clash]}${esc(BRANCH_TH[a.clash])} · 🎨 สีของธาตุประจำวัน: ${esc(ELEM_COLOR[el])}</p>
<div class="today-more"><p>นี่คือดวงของวันแบบรวม ๆ อยากรู้ว่าวันนี้ดีหรือร้ายสำหรับ<b>ดวงของคุณเอง</b>?</p><a class="button line" href="line/">รับดวงรายวันทางไลน์</a></div>`;
}
today();

// ---------- สไลด์ (ภาพปก + แนะนำบริการ): ปัดได้ · เลื่อนเองทุก 6 วินาที (พอให้อ่านข้อความบนภาพทัน) · จุดบอกหน้า ----------
// หยุดเลื่อนเองเมื่อเมาส์ชี้ · โฟกัสแป้นพิมพ์ · นิ้วแตะ (แตะแล้วรอ 10 วินาทีค่อยเลื่อนต่อ) · ผู้ใช้ตั้งลดการเคลื่อนไหวจะไม่เลื่อนเอง
document.querySelectorAll('.slider').forEach(box => {
  const track = box.querySelector('.slides'), dots = box.querySelectorAll('.dots i');
  if (!track || dots.length < 2) return;
  const at = () => Math.round(track.scrollLeft / track.clientWidth);
  const go = i => track.scrollTo({left: i * track.clientWidth, behavior: 'smooth'});
  const mark = () => dots.forEach((x, i) => x.classList.toggle('on', i === at()));
  track.addEventListener('scroll', () => requestAnimationFrame(mark), {passive: true});
  dots.forEach((x, i) => x.addEventListener('click', () => go(i)));
  let hold = false, until = 0;
  box.addEventListener('mouseenter', () => { hold = true; });
  box.addEventListener('mouseleave', () => { hold = false; });
  box.addEventListener('focusin', () => { hold = true; });
  box.addEventListener('focusout', () => { hold = false; });
  track.addEventListener('touchstart', () => { until = Date.now() + 10000; }, {passive: true});
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  setInterval(() => {
    if (hold || Date.now() < until || document.hidden) return;
    go((at() + 1) % dots.length);
  }, 6000);
});
