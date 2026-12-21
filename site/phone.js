// หน้าวิเคราะห์เบอร์โทร (/phone/): เลข 8 หลักท้าย → HoraLib().phone (analyzePhone ของ hora) + คำอ่านชุดคู่เลขเบอร์
// ติ๊ก "เทียบกับดวงของฉัน" = ใช้ดวงที่กรอกล่าสุดในหน้าแรก (เก็บในเบราว์เซอร์นี้) เทียบธาตุ 河圖 ของเบอร์กับ 用神/忌神
// เบอร์และวันเกิดไม่ถูกส่งไปไหน · ไม่จำเบอร์ที่กรอก
import {esc, ELEM_CLASS, ELEM_TH_CLASS, STORE, storage, toPerson, apiError, makeReader, meter} from './ui.js';
import {zhDom} from './zh.js';

const form = document.getElementById('f');
const out = document.getElementById('out');
const me = storage(STORE);
const reader = makeReader('../');
const GRADE_CLASS = {great: 'good', good: 'good', mid: 'mixed', weak: 'mixed', minor: 'bad', bad: 'bad'};
const BAND_BG = {great: 'bg-wood', good: 'bg-wood', mid: 'bg-earth', weak: 'bg-earth', bad: 'bg-fire'};

function baziHtml(z) {
  const roles = z.roles.map(x => `<div class="bar"><span>${esc(x.roleTh)}</span>${meter(x.pct, 'bg-' + (ELEM_TH_CLASS[x.elemTh] || ''))}<b>${x.pct}%</b>` +
    `<small class="${x.fav ? 'good' : 'bad'}">ธาตุ${esc(x.elemTh)} ${x.fav ? 'เสริม' : 'ระวัง'}</small></div>`).join('');
  return `<section class="card">
<h2>เทียบกับดวงของคุณ</h2>
<p><strong>${esc(z.verdict)}</strong> · ความเหมาะ ${'★'.repeat(z.fit.stars)}${'☆'.repeat(Math.max(0, 5 - z.fit.stars))} ${esc(z.fit.label)}</p>
<p class="muted">ธาตุตัวเอง ${esc(z.dayElemTh)} · ธาตุเสริม ${z.favorable.map(esc).join(' · ')} · ธาตุระวัง ${z.unfavorable.map(esc).join(' · ')}</p>
<div class="bars roles">${roles}</div>
${z.insights.map(i => `<p class="${i.level === 'warn' ? 'bad' : ''}">${esc(i.text)}</p>`).join('')}
<p>เลขที่เสริมดวง: <strong>${z.digitsGood.map(esc).join(' ')}</strong> · เลขที่ควรเลี่ยง: ${z.digitsAvoid.map(esc).join(' ')}</p>
</section>`;
}

async function show(number, useChart) {
  const saved = me.get();
  let r;
  try {
    r = window.HoraLib().phone(number, useChart && saved && saved.date ? toPerson(saved) : null);
  } catch (e) {
    out.innerHTML = `<p class="error">${apiError(e)}</p>`;
    return;
  }
  const d = r.digits;
  out.innerHTML = `
<div class="digits">${[...d].map(c => `<span>${esc(c)}</span>`).join('')}</div>
<div class="summary">
<p class="score"><strong>คะแนน ${esc(r.score)}</strong> · ${esc(r.band.th)} — ${esc(r.band.note)}${r.gender ? ' · ' + esc(r.gender.th) : ''}</p>
${meter(Math.max(0, r.score) / 10, BAND_BG[r.band.key])}
${r.band.warn ? `<p class="bad">${esc(r.band.warn)}</p>` : ''}
<p>ดาวเด่น: ${r.stars.slice(0, 3).map(s => `${s.icon} ${esc(s.star)} (${esc(s.digit)})`).join(' · ')}</p>
</div>
<div class="scroll"><table class="grid pairs"><thead><tr><th>คู่ที่</th>${r.pairs.map(x => `<th>${x.repeat ? 'ซ้ำ' : x.pos}</th>`).join('')}</tr></thead>
<tbody><tr><th>เลข</th>${r.pairs.map(x => `<td class="zh">${esc(x.pair)}</td>`).join('')}</tr>
<tr><th>ผล</th>${r.pairs.map(x => `<td class="${GRADE_CLASS[x.grade]}">${esc(x.gradeTh)}</td>`).join('')}</tr></tbody></table></div>
<h2>คำพยากรณ์ตามน้ำหนักคู่เลข</h2>
<ul class="preds">${r.predictions.map(p => `<li><span class="tag ${GRADE_CLASS[p.grade]}">${p.pct}%</span> <strong>${esc(p.pair)}</strong> ${esc(p.label)} <small class="muted">${esc(p.stars)} · ${esc(p.gradeTh)}</small></li>`).join('')}</ul>
<h2>ธาตุของเบอร์</h2>
<div class="bars">${r.elements.map(e => `<div class="bar"><span>${esc(e.elemTh)}</span>${meter(e.pct, 'bg-' + ELEM_CLASS[e.elem])}<b>${e.pct}%</b></div>`).join('')}</div>
${r.bazi ? baziHtml(r.bazi) : (saved && saved.date ? '' : '<p class="muted">อยากรู้ว่าเบอร์นี้เข้ากับดวงไหม: <a href="../#chart">ตั้งดวงที่หน้าแรก</a> แล้วกลับมาติ๊ก "เทียบกับดวงของฉัน"</p>')}
<div id="readings"><p class="muted">กำลังโหลดคำอ่าน…</p></div>`;
  zhDom(out);   // ข้อความจากตัวคำนวณ (เช่น 財多身弱 ในคำแนะนำ) → สัญลักษณ์ + คำไทย
  // ชิ้นคำอ่านของคู่เลขแต่ละชนิด เรียงตามน้ำหนักคำพยากรณ์ (คู่ซ้ำท้ายรวมอยู่แล้ว)
  document.getElementById('readings').innerHTML = await reader.groupsHtml([
    {title: 'ความหมายคู่เลขในเบอร์นี้', items: r.predictions.map(p => ({set: 'phone', key: 'เลข' + p.key}))}
  ]);
}

const saved = me.get();
if (!(saved && saved.date)) { form.chart.checked = false; form.chart.disabled = true; }
form.addEventListener('submit', ev => {
  ev.preventDefault();
  if (form.number.value.trim()) show(form.number.value, form.chart.checked);
});
