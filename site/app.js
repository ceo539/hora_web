// หน้าแรก: ปฏิทินมงคลวันนี้ + สไลด์ · ผลดูดวงหน้าแรกอยู่ที่ topic.js (data-topic="all")
import {esc} from './ui.js';
import {BRANCH_ICON, BRANCH_TH, STEM_INFO} from './zh.js';

// ---------- ปฏิทินมงคลวันนี้ (คำนวณในเบราว์เซอร์ · ตามเวลาไทย) ----------
// สีของธาตุประจำวัน (ธาตุของก้านวัน)
const ELEM_COLOR = {'木': 'เขียว', '火': 'แดง ชมพู', '土': 'เหลือง น้ำตาล', '金': 'ขาว เทา ทอง', '水': 'ดำ น้ำเงิน'};
const TH_DAY = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
const TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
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
<div class="cal-t"><strong>วัน${TH_DAY[wd]}</strong><br><small class="muted">ปฏิทินมงคลประจำวัน (ภาพรวม)</small></div></div>
<div class="yj"><p class="y"><b>ดี</b>${esc(a.officer.good)}</p><p class="j"><b>เลี่ยง</b>${esc(a.officer.avoid)}</p></div>
<p class="today-note">⚠️ วันนี้ชงคนเกิดปี ${BRANCH_ICON[a.clash]}${esc(BRANCH_TH[a.clash])} · 🎨 สีมงคลของวัน: ${esc(ELEM_COLOR[el])}</p>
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
