// หน้าดูดวงคู่ (/match/): สองวันเกิด → HoraLib().relation (apiRelation ของ hora) + คำอ่านชุด compat-dm (ทั้งสองมุม) และ compat-zod
// คำนวณในเบราว์เซอร์ทั้งหมด · จำเฉพาะดวง "คุณ" (ที่อยู่ร่วมกับหน้าแรก) และดวงอีกฝ่ายแยกไว้ในเบราว์เซอร์นี้เท่านั้น
import {esc, ELEM_CLASS, STORE, storage, toPerson, apiError, makeReader, meter, readPerson, fillPerson, wireNoTime} from './ui.js';
import {stemIcon, stemTh, BRANCH_ICON, zhDom} from './zh.js';

const form = document.getElementById('f');
const out = document.getElementById('out');
const me = storage(STORE), them = storage('hora_web:partner');
const reader = makeReader('../');
const BRANCH_ORDER = '子丑寅卯辰巳午未申酉戌亥';   // ลำดับของ key ชุด compat-zod (ตัวน้อยก่อน) — key ภายใน ไม่แสดงบนหน้า

const ELEM_REL = {
  same: 'ธาตุเดียวกัน — เข้าใจกันง่าย แต่ก็แข่งกันได้',
  a_generates_b: 'ธาตุของคุณให้กำเนิดธาตุอีกฝ่าย — คุณเป็นฝ่ายให้/ดูแล',
  b_generates_a: 'ธาตุของอีกฝ่ายให้กำเนิดธาตุคุณ — อีกฝ่ายหนุนคุณ',
  a_controls_b: 'ธาตุของคุณข่มธาตุอีกฝ่าย — คุณเป็นฝ่ายคุมเกม',
  b_controls_a: 'ธาตุของอีกฝ่ายข่มธาตุคุณ — อีกฝ่ายกดดัน/กำกับคุณ'
};
const YEAR_REL = {
  clash: ['bad', 'ปีนักษัตรชงกัน (相沖) — มุมมองชีวิตต่างกัน ต้องปรับเข้าหากัน'],
  liuhe: ['good', 'ปีนักษัตรฮะกัน (六合)'],
  sanhe: ['good', 'ปีนักษัตรอยู่กลุ่มสามฮะเดียวกัน (三合)'],
  none: ['', 'ปีนักษัตรไม่ชงไม่ฮะกัน']
};
const SENT = {good: ['good', 'ดี'], bad: ['bad', 'ระวัง'], mixed: ['mixed', 'มีทั้งสองด้าน']};

function side(label, x) {
  return `<div class="side"><div class="plabel">${label}</div><div class="stem">${stemIcon(x.dayStem)}</div>` +
    `<small><span class="el-${ELEM_CLASS[x.elem]}">ธาตุตัวเอง ${esc(stemTh(x.dayStem))}</span> · ปี${BRANCH_ICON[x.yearBranch]}${esc(x.animalTh)}</small></div>`;
}

function relationHtml(r) {
  const c = r.compare, yr = YEAR_REL[r.yearBranch.type] || YEAR_REL.none;
  const bg = c.score >= 60 ? 'bg-wood' : c.score >= 40 ? 'bg-earth' : 'bg-fire';   // ช่วงเดียวกับระดับของ compareCharts
  return `
<div class="pair">${side('คุณ', r.a)}<div class="vs">×</div>${side('อีกฝ่าย', r.b)}</div>
<div class="summary">
<p class="score"><strong>คะแนนเทียบดวง ${esc(c.score)}/100</strong> · ${esc(c.level)}</p>
${meter(c.score, bg)}
<p><strong>อีกฝ่ายเป็น ${esc(r.aViewsB.godTh)} ของคุณ</strong> — ${esc(r.aViewsB.meaning)}</p>
<p><strong>คุณเป็น ${esc(r.bViewsA.godTh)} ของอีกฝ่าย</strong> — ${esc(r.bViewsA.meaning)}</p>
<p>${esc(ELEM_REL[r.element.type] || '')}</p>
<p>ธาตุในดวง: ${esc(c.bIntoA)} · ${esc(c.aIntoB)}</p>
<p class="${yr[0]}">${esc(yr[1])}${r.yearBranch.elemTh ? ' · ได้ธาตุ' + esc(r.yearBranch.elemTh) : ''}</p>
${c.interactions.length ? `<details class="facts-box"><summary>จุดที่ดวงทั้งสองกระทบกัน (${c.interactions.length})</summary><ul class="facts">${c.interactions.map(i => {
    const s = SENT[i.sentiment] || ['', ''];
    return `<li><span class="tag ${s[0]}">${esc(s[1])}</span> ${esc(i.label)}: คุณ ${esc(i.aDesc)} · อีกฝ่าย ${esc(i.bDesc)}${i.elemTh ? ' → ธาตุ' + esc(i.elemTh) : ''}</li>`;
  }).join('')}</ul></details>` : ''}
</div>`;
}

// แนวโน้มความสัมพันธ์รายปี (relationTimeline): คะแนนพื้นฐาน ± ช่วงดวงของแต่ละคน + วัยจรที่กระทบกัน
const TREND_CLASS = {up: 'good', down: 'bad', flat: ''};
function timelineHtml(t) {
  const now = new Date().getFullYear();
  return `<section class="card timeline">
<h2>แนวโน้มความสัมพันธ์ 10 ปี</h2>
<p class="muted">คะแนนพื้นฐาน ${esc(t.base)} ปรับตามวัยจรและปีจรของทั้งสองคนในแต่ละปี</p>
<ol class="years">${t.years.map(y => `<li${y.year === now ? ' class="now"' : ''}>
<div class="yhead"><b>${y.year + 543}</b> <span class="ico" title="${esc(stemTh(y.annual[0]))}">${stemIcon(y.annual[0]) + BRANCH_ICON[y.annual[1]]}</span> <span class="tag ${TREND_CLASS[y.trend]}">${esc(y.trendTh)}</span> <b class="yscore">${esc(y.score)}</b></div>
${meter(y.score, y.score >= 60 ? 'bg-wood' : y.score >= 40 ? 'bg-earth' : 'bg-fire')}
${y.notes.length ? `<ul>${y.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
</li>`).join('')}</ol>
</section>`;
}

async function show(a, b) {
  let r;
  try {
    // name ใช้ในประโยคผลเทียบธาตุ (bIntoA/aIntoB) ของตัวคำนวณ
    r = window.HoraLib().relation({...toPerson(a), name: 'คุณ'}, {...toPerson(b), name: 'อีกฝ่าย'});
  } catch (e) {
    out.innerHTML = `<p class="error">${apiError(e)}</p>`;
    return;
  }
  const ya = r.a.yearBranch, yb = r.b.yearBranch;
  const zod = BRANCH_ORDER.indexOf(ya) <= BRANCH_ORDER.indexOf(yb) ? ya + '×' + yb : yb + '×' + ya;
  const t = window.HoraLib().relationTimeline({...toPerson(a), name: 'คุณ'}, {...toPerson(b), name: 'อีกฝ่าย'}, {years: 10});
  out.innerHTML = relationHtml(r) + timelineHtml(t) + (a.notime || b.notime ? '<p class="muted">มีฝ่ายที่ไม่ทราบเวลาเกิด: ไม่นับเสายามของฝ่ายนั้น ผลเทียบดวงอาจคลาดเคลื่อน</p>' : '') +
    '<div id="readings"><p class="muted">กำลังโหลดคำอ่าน…</p></div>';
  zhDom(out);   // ผลจากตัวคำนวณ (ชื่อจุดกระทบ · เหตุผลรายปี) ที่มีอักษรจีน → สัญลักษณ์ + คำไทย
  document.getElementById('readings').innerHTML = await reader.groupsHtml([
    {title: 'จากมุมของคุณ', items: [{set: 'compat-dm', key: r.a.dayStem + '>' + r.b.dayStem}], open: true},
    {title: 'จากมุมของอีกฝ่าย', items: [{set: 'compat-dm', key: r.b.dayStem + '>' + r.a.dayStem}]},
    {title: 'ปีนักษัตร', items: [{set: 'compat-zod', key: zod}]}
  ]);
}

wireNoTime(form, 'a_');
wireNoTime(form, 'b_');
form.addEventListener('submit', ev => {
  ev.preventDefault();
  const a = readPerson(form, 'a_'), b = readPerson(form, 'b_');
  if (!a.date || !b.date) return;
  me.set(a);
  them.set(b);
  show(a, b);
});
fillPerson(form, me.get(), 'a_');
fillPerson(form, them.get(), 'b_');
