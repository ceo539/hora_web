// สร้างเว็บนิ่งลง dist/ สำหรับ GitHub Pages
//
//   node tools/build.mjs            → dist/
//   SITE_URL=https://example.com/ node tools/build.mjs   (ใช้ทำ canonical/sitemap · ค่าเริ่มต้น GitHub Pages ของ repo)
//
// ผลลัพธ์:
//   index.html                  หน้าแรก: กรอกวันเกิด → คำนวณดวงในเบราว์เซอร์ + ประกอบคำอ่านเฉพาะบุคคล + สารบัญ
//   match/ · phone/             เครื่องมือดูดวงคู่ · วิเคราะห์เบอร์โทร (คำนวณในเบราว์เซอร์ + คำอ่านชุด compat-* / phone)
//   line/                       บริการดวงรายวันทางไลน์ (สมาชิกรายเดือน · ลิงก์เพิ่มเพื่อนที่ LINE_URL)
//   about/ · contact/           เกี่ยวกับเรา · ติดต่อเรา (ช่องทางที่ CONTACT)
//   <dir>/                      สารบัญของแต่ละชุด (13 ชุด · โฟลเดอร์ตาม SET_DIRS ใน site/slug.js)
//   <dir>/<slug>/               หน้าคำอ่าน (หน้าละชิ้น · เฉพาะชิ้นที่มีคำอ่านแล้ว)
//   engine/hora.js              ตัวคำนวณดวง (จาก vendor/hora)
//   data/<set>/<slug>.json      คำอ่านย่อ (ชื่อ + ข้อความ) ให้หน้าแรกดึงเฉพาะชิ้นที่ตรงกับดวง
//   sitemap.xml · robots.txt · 404.html · .nojekyll
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT, SETS, SET_ORDER, loadHora, readContent, browserBundle, slugOf, pageUrl, dataUrl, horaCommit} from './lib.mjs';
import {escapeHtml as esc, renderMd, plainSummary} from '../site/md.js';
import {zhHtml, stemIcon, stemTh, BRANCH_ICON} from '../site/zh.js';

export const SITE_NAME = 'ซินแสจู — ดูดวงจีนสี่เสา';
// บริการดวงรายวันทางไลน์: ลิงก์เพิ่มเพื่อนของบัญชีไลน์ทางการ (เช่น https://lin.ee/xxxx) · ว่าง = ปุ่มขึ้น "เปิดรับสมาชิกเร็ว ๆ นี้"
export const LINE_URL = process.env.LINE_URL || '';
export const PLAN = {trialDays: 45, price: 49};
// ช่องทางติดต่อ (หน้าติดต่อเรา): แสดงเฉพาะช่องที่ใส่ค่าไว้ · repo สาธารณะ → ใส่เฉพาะข้อมูลที่ตั้งใจเผยแพร่
export const CONTACT = {
  line: LINE_URL,
  email: process.env.CONTACT_EMAIL || '',
  facebook: process.env.FACEBOOK_URL || ''
};
// เมนูหลัก: [key, ข้อความ, ที่อยู่ (สัมพัทธ์จากรากเว็บ)]
const MENU = [
  ['line', 'ดวงรายวัน', 'line/'],   // บริการหลัก → อันดับแรกเสมอ
  ['home', 'ดูดวงฟรี', ''], ['match', 'ดวงคู่', 'match/'], ['phone', 'เบอร์มงคล', 'phone/'],
  ['library', 'คลังคำอ่าน', 'library/'],
  ['about', 'เกี่ยวกับเรา', 'about/'], ['contact', 'ติดต่อเรา', 'contact/']
];
const lineButton = (text = 'เพิ่มเพื่อนไลน์ · ทดลองฟรี ' + PLAN.trialDays + ' วัน') => LINE_URL
  ? `<a class="button line" href="${esc(LINE_URL)}" target="_blank" rel="noopener">${esc(text)}</a>`
  : '<span class="button off" aria-disabled="true">เปิดรับสมาชิกเร็ว ๆ นี้</span>';
// กล่องชวนสมัคร (ใช้ซ้ำในหน้าแรก หน้าคำอ่าน)
const promo = up => `<section class="card promo">
<div><p class="kicker">ดวงรายวันจากซินแสจู</p>
<h2>รู้ก่อนทุกเช้า วันนี้ควรทำอะไร ควรเลี่ยงอะไร</h2>
<p>ดวงประจำวันที่คำนวณจากดวงสี่เสาของคุณเอง ส่งตรงทางไลน์ทุกเช้า ช่วยวางแผนชีวิตในแต่ละวัน</p></div>
<div class="promo-price"><p><b>ทดลองฟรี ${PLAN.trialDays} วัน</b><br><small>จากนั้นเดือนละ ${PLAN.price} บาท</small></p>
<a class="button line" href="${up}line/">สมัครดวงรายวัน</a></div>
</section>`;
const DISCLAIMER = 'คำอ่านในเว็บนี้เป็นแนวโน้มโดยรวม ผลจริงของแต่ละคนขึ้นกับทั้งดวง ใช้เป็นความเชื่อประกอบการตัดสินใจเท่านั้น';

let SITE_URL = '';   // ตั้งใน build() · ใช้ทำที่อยู่เต็มของรูปตอนแชร์ลิงก์
const LOGO = up => `<img class="logo" src="${up}logo.webp" alt="" width="56" height="56">`;
// ชื่อแบรนด์ (ตัวอักษรทองจากโลโก้)
const NAME = up => `<img class="name" src="${up}logo-word.webp" alt="ซินแสจู ดูดวงศาสตร์จีน ดูรายวัน" width="94" height="52">`;
function layout({title, desc, body, depth = 0, canonical, root, here = ''}) {
  const up = root || '../'.repeat(depth);   // 404.html ถูกเสิร์ฟจากทุก path → ใช้ URL เต็ม
  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f7f0e2">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n<meta property="og:url" content="${esc(canonical)}">` : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:image" content="${SITE_URL}og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<link rel="icon" type="image/png" href="${up}favicon.png">
<link rel="apple-touch-icon" href="${up}icon-180.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<header class="top"><a class="brand" href="${up}" aria-label="ซินแสจู หน้าแรก">${LOGO(up)}${NAME(up)}</a>
${here === 'line' ? '' : `<a class="top-line" href="${up}line/">☀️ ดวงรายวัน <b>ฟรี ${PLAN.trialDays} วัน</b></a>`}
<input type="checkbox" id="menu-t" class="menu-t" aria-label="เปิดเมนู"><label for="menu-t" class="menu-b" aria-hidden="true"><i></i><i></i><i></i></label>
<nav class="menu" aria-label="เมนูหลัก">${MENU.map(([k, t, u]) =>
    `<a href="${up}${u}"${k === here ? ' aria-current="page"' : ''}${k === 'line' ? ' class="nav-line"' : ''}>${t}</a>`).join('')}</nav></header>
<main>
${body}
</main>
<footer><div class="foot">
<div><p class="foot-brand">${LOGO(up)}<img class="word" src="${up}logo-word.webp" alt="ซินแสจู ดูดวงศาสตร์จีน ดูรายวัน" width="145" height="80"></p><p>ดูดวงจีนสี่เสาฟรี และดวงรายวันส่งตรงทางไลน์ ช่วยวางแผนชีวิตในแต่ละวัน</p></div>
<div><p class="foot-h">ดูดวง</p><a href="${up}">ดูดวงฟรี</a><a href="${up}match/">ดวงคู่</a><a href="${up}phone/">เบอร์มงคล</a><a href="${up}library/">คลังคำอ่าน</a></div>
<div><p class="foot-h">ซินแสจู</p><a href="${up}line/">ดวงรายวันทางไลน์</a><a href="${up}about/">เกี่ยวกับเรา</a><a href="${up}contact/">ติดต่อเรา</a></div>
</div>
<p class="muted">${esc(DISCLAIMER)}</p></footer>
${here === 'line' ? '' : `<a class="fab-line" href="${up}line/"><i aria-hidden="true">☀️</i><span>ดวงรายวันทางไลน์<small>ทดลองฟรี ${PLAN.trialDays} วัน</small></span></a>`}
<nav class="tabbar" aria-label="เมนูลัด"><a class="dark" href="${up}#chart"><i aria-hidden="true">☯️</i>ดูดวงฟรี</a>${here === 'line' ? `<a class="mid on" aria-current="page" href="${up}line/"><i aria-hidden="true">☀️</i>สมัครดวงรายวัน</a>` : `<a class="mid" href="${up}line/"><i aria-hidden="true">☀️</i>ดวงรายวันทางไลน์</a>`}</nav>
</body>
</html>
`;
}

// ---------- สารบัญ ----------
const MONTH_ORDER = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];

function dmGrid(h, content, up) {
  const STEMS = h.get('STEMS'), BRANCH_TH = h.get('BRANCH_TH');
  const head = '<tr><th></th>' + MONTH_ORDER.map(b => `<th><span class="ico">${BRANCH_ICON[b]}</span><small>${esc(BRANCH_TH[b])}</small></th>`).join('') + '</tr>';
  const rows = STEMS.map(s => '<tr><th><span class="ico">' + stemIcon(s) + '</span><small>' + esc(stemTh(s)) + '</small></th>' + MONTH_ORDER.map(b => {
    const k = s + '-' + b;
    return content[k] ? `<td><a href="${up}${pageUrl('dm-season', k)}" title="${esc(content[k].title)}">อ่าน</a></td>` : '<td class="muted">·</td>';
  }).join('') + '</tr>').join('\n');
  return `<div class="scroll"><table class="grid"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}

function pillarGrid(h, content, up) {
  const STEMS = h.get('STEMS'), BRANCH = h.get('BRANCH'), BRANCH_TH = h.get('BRANCH_TH');
  const items = [];
  for (let i = 0; i < 60; i++) {
    const k = STEMS[i % 10] + BRANCH[i % 12];
    items.push(content[k]
      ? `<a class="chip" href="${up}${pageUrl('day-pillar', k)}"><span class="ico">${stemIcon(k[0]) + BRANCH_ICON[k[1]]}</span><small>${esc(stemTh(k[0]))}</small><small>${esc(BRANCH_TH[k[1]])}</small></a>`
      : `<span class="chip off"><span class="ico">${stemIcon(k[0]) + BRANCH_ICON[k[1]]}</span><small>${esc(stemTh(k[0]))}</small><small>${esc(BRANCH_TH[k[1]])}</small></span>`);
  }
  return '<div class="chips">' + items.join('') + '</div>';
}

// คำอธิบายสั้นของแต่ละชุด (หน้าคลังคำอ่านแบบแถว)
const SET_DESC = {
  'dm-season': 'เกิดฤดูไหน ธาตุตัวเองแข็งหรืออ่อน นิสัยพื้นฐานเปลี่ยนไปอย่างไร',
  'day-pillar': 'ภาพรวมนิสัย ความรัก การงาน ตามเสาวันเกิดทั้ง 60 แบบ',
  'dm': 'ธาตุตัวเองทั้ง 10 แบบ ตัวตน จุดแข็ง จุดที่ต้องระวัง',
  'god-pos': 'สิบเทพในแต่ละเสา ญาติ เพื่อน เงิน งาน ในแต่ละช่วงชีวิต',
  'yongshen': 'ธาตุที่เสริมดวงและธาตุที่ควรระวัง ใช้เลือกสี ทิศ อาชีพ',
  'nayin': 'ธาตุชีวิตตามปีเกิด 30 แบบ ภาพเปรียบของชีวิต',
  'shensha': 'ดาวอุปถัมภ์ ดาวเสน่ห์ ดาวเดินทาง และดาวพิเศษอื่นในดวง',
  'inter': 'ฮะ ชง ไห่ เฮ้ง พัว ระหว่างเสาในดวง ส่งผลกับชีวิตด้านไหน',
  'luck': 'วัยจรทีละสิบปี ช่วงไหนรุ่ง ช่วงไหนควรตั้งรับ',
  'compat-dm': 'ความเข้ากันของธาตุตัวเองสองคน ทั้งคู่รัก หุ้นส่วน เพื่อน',
  'compat-zod': 'ความเข้ากันของปีนักษัตรสองคน ฮะ ชง หรือส่งเสริมกัน',
  'phone': 'ความหมายของคู่เลขในเบอร์โทร ดีหรือร้าย เสริมด้านไหน',
  'flow-year': 'ดวงแต่ละปีสำหรับธาตุตัวเองของคุณ ปีไหนดี ปีไหนต้องระวัง'
};

function homeBody(h, data, counts, totals) {
  const total = SET_ORDER.reduce((n, s) => n + totals[s], 0);
  const slides = [
    ['slide-brown', 'ดวงรายปี', 'ปีนี้ดวงคุณขึ้นหรือลง', 'ตั้งดวงแล้วเลือกดูได้ทุกปี พร้อมวัยจรสิบปีของคุณ', '#chart', 'ดูดวงปีของฉัน', '🗓️'],
    ['slide-green', 'ดวงคู่', 'เข้ากันแค่ไหน ดูได้ใน 1 นาที', 'คะแนนความเข้ากัน และแนวโน้มความสัมพันธ์สิบปีข้างหน้า', 'match/', 'เทียบดวงคู่', '💞']
  ];
  const icons = [
    // ไอคอนเหรียญทอง (site/icons/*.webp) · ลอยมีเงา · ชี้/แตะแล้วขยับ
    ['daily', 'ดวงรายวัน', 'line/', 'hot'], ['chart', 'ดูดวงฟรี', '#chart'], ['match', 'ดวงคู่', 'match/'], ['phone', 'เบอร์มงคล', 'phone/'],
    ['year', 'ดวงรายปี', SETS['flow-year'].dir + '/'], ['useful', 'ธาตุเสริม', SETS.yongshen.dir + '/'], ['nayin', 'ธาตุชีวิต', SETS.nayin.dir + '/'], ['library', 'คลังคำอ่าน', 'library/']
  ];
  // จุดสร้างความเชื่อมั่น: ใช้ข้อเท็จจริงของเว็บเท่านั้น (ไม่มีรีวิว/ยอดผู้ใช้ที่แต่งขึ้น)
  const trust = [
    ['📚', 'คลังความรู้ดวงจีน', `ครบ ${SET_ORDER.length} หมวด อ่านฟรีทุกหน้า`],
    ['🏮', 'ศาสตร์ดวงจีนแท้', 'อ่านง่าย ใช้ได้จริงทุกวัน'],
    ['🎯', 'เฉพาะดวงของคุณ', 'คำอ่านเลือกตามดวงจริง ไม่เหมารวม'],
    ['🎁', `ทดลองฟรี ${PLAN.trialDays} วัน`, 'ยกเลิกได้ทุกเมื่อ']
  ];
  const steps = [
    ['1', 'กรอกวันเวลาเกิด', 'วัน เดือน ปี และเวลาเกิด (ถ้าไม่ทราบเวลาก็ดูได้)'],
    ['2', 'อ่านดวงสี่เสาของคุณ', 'ธาตุตัวเอง ธาตุเสริม ดาวพิเศษ ดวงรายปี ฟรีทั้งหมด'],
    ['3', 'รับดวงรายวันทางไลน์', `ทุกเช้าจากดวงของคุณเอง ทดลองฟรี ${PLAN.trialDays} วัน`]
  ];
  const faq = [
    ['ดูดวงคู่และเบอร์มงคลได้ไหม', 'ได้ เลือกเมนูดวงคู่เพื่อดูความเข้ากันของสองคน หรือเมนูเบอร์มงคลเพื่อดูความหมายของเบอร์โทรเทียบกับดวงของคุณ ใช้ได้ฟรีทุกเมนู'],
    ['ไม่ทราบเวลาเกิด ดูดวงได้ไหม', 'ได้ ติ๊กช่อง "ไม่ทราบ" ที่เวลาเกิด แล้วกดดูดวงได้ทันที ถ้าทราบเวลาเกิดภายหลัง กรอกใหม่ได้ทุกเมื่อ'],
    ['ดูดวงบนเว็บเสียค่าใช้จ่ายไหม', `ไม่เสีย ดูดวงสี่เสา ดวงคู่ เบอร์มงคล และคลังคำอ่านได้ฟรีทุกหน้า ไม่ต้องสมัคร มีค่าบริการเฉพาะดวงรายวันทางไลน์ หลังทดลองฟรี ${PLAN.trialDays} วัน`],
    ['ดวงรายวันทางไลน์ต่างจากดวงทั่วไปอย่างไร', `ดวงรายวันของซินแสจูดูจากดวงของคุณเอง จึงเป็นของคุณคนเดียว ไม่ใช่ดวงเหมารวมตามปีเกิด ทดลองฟรี ${PLAN.trialDays} วัน จากนั้นเดือนละ ${PLAN.price} บาท ยกเลิกได้ทุกเมื่อ`]
  ];
  // ภาพปก 3 ภาพ: พื้นหลังกว้างไม่มีตัวอักษร (site/cover/*.webp) + ข้อความจริงบนเว็บ (ไม่ถูกตัด อ่านคมทุกจอ) · ไลน์มาก่อนเสมอ
  const covers = [
    ['line', 'line/', 'ดวงรายวันทางไลน์', `ดูดวงรายวันฟรี ${PLAN.trialDays} วัน`, `รู้ล่วงหน้าทุกเช้า จากนั้นเดือนละ ${PLAN.price} บาท`, 'สมัครเลย'],
    ['chart', '#chart', 'ดูดวงฟรี ไม่ต้องสมัคร', 'รู้ชะตาล่วงหน้า', 'วางแผนชีวิตง่ายขึ้น กรอกวันเกิดรู้ผลทันที', 'เช็กดวงเลย'],
    ['phone', 'phone/', 'เบอร์มงคล', 'เบอร์มงคล เสริมดวง', 'การงาน การเงิน ความรัก ตามดวงของคุณ', 'เช็กเบอร์ฟรี']
  ];
  return `
<section class="slider cover" aria-label="ภาพปก" aria-roledescription="สไลด์">
<div class="slides">${covers.map(([k, u, kick, t, d, btn], i) => `<a class="cover-slide" href="${u}"><img class="cover-art" src="cover/${k}.webp" srcset="cover/${k}-s.webp 960w, cover/${k}.webp 1920w" sizes="100vw" width="1920" height="815" alt=""${i ? ' loading="lazy"' : ' fetchpriority="high"'}><span class="cover-text"><span class="cover-kick">${kick}</span><b class="cover-h">${t}</b><span class="cover-d">${d}</span><span class="cover-btn">${btn} ›</span></span></a>`).join('')}</div>
<div class="dots">${covers.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>
</section>
<section class="card icons" aria-label="บริการทั้งหมด">
<div class="icon-grid">${icons.map(([i, t, u, c]) => `<a href="${u}"${c ? ` class="${c}"` : ''}><i class="coin" aria-hidden="true"><img src="icons/${i}.webp" alt="" width="80" height="80"></i>${t}</a>`).join('')}</div>
</section>
${lineHero()}
<section class="trust-band" aria-label="ทำไมต้องซินแสจู"><p class="kicker">มาตรฐานของเรา</p><h2>ดวงของคุณ<br>คำนวณจริง ไม่เหมารวม</h2><div class="trust">${trust.map(([i, t, d]) => `<p><i aria-hidden="true">${i}</i><span><b>${t}</b><small>${d}</small></span></p>`).join('')}</div></section>
<section id="chart" class="card chart-card">
<p class="kicker">ดูดวงฟรี · ไม่ต้องสมัคร</p>
<h2>ดูดวงวันเดือนปีเกิด ฟรี</h2>
<p class="muted">กรอกชื่อ วันเกิด และเวลาเกิด รู้ตัวตน ความรัก การงาน การเงิน และสุขภาพของคุณทันที ไม่ต้องสมัคร</p>
${birthForm({topic: 'all', button: 'ดูดวงฟรี'})}
<div id="out" aria-live="polite"></div>
</section>
<section class="card"><p class="kicker">ดูดวงตามเรื่อง</p><h2>อยากรู้เรื่องไหน เลือกได้เลย</h2>${topicChips('')}</section>
<section class="slider" aria-label="แนะนำบริการ">
<div class="slides">${slides.map(([c, k, t, d, u, b, i]) => `<a class="slide ${c}" href="${u}"><span class="slide-ico" aria-hidden="true">${i}</span><span class="kicker">${k}</span><b>${esc(t)}</b><span>${esc(d)}</span><span class="btn-s">${b} ›</span></a>`).join('')}</div>
<div class="dots">${slides.map((_, i) => `<i${i ? '' : ' class="on"'}></i>`).join('')}</div>
</section>
<section id="today" class="card today">
<p class="kicker">ปฏิทิน · อัปเดตทุกวัน</p>
<div class="h2row"><h2>ปฏิทินมงคลวันนี้</h2><small class="muted" id="today-date"></small></div>
<div id="today-body"><p class="muted">กำลังคำนวณ…</p></div>
</section>
<section class="card">
<p class="kicker">คลังคำอ่าน · อ่านฟรีทุกหน้า</p>
<div class="h2row"><h2>ความรู้ดวงจีน ครบทุกหมวด</h2><a href="library/">ดูทั้งหมด ›</a></div>
<p class="muted">คำอ่านดวงจีนครบ ${SET_ORDER.length} หมวด อ่านได้ฟรีทุกหน้า</p>
${libraryRows(['day-pillar', 'dm-season', 'flow-year', 'shensha'], counts, totals, '')}
</section>
<section class="card how">
<p class="kicker">เริ่มต้น</p>
<div class="h2row"><h2>ใช้งานง่าย 3 ขั้นตอน</h2></div>
<ol class="how-steps">${steps.map(([n, t, d]) => `<li><i aria-hidden="true">${n}</i><b>${t}</b><small>${d}</small></li>`).join('')}</ol>
</section>
<section class="card faq">
<p class="kicker">ถามตอบ</p>
<div class="h2row"><h2>คำถามที่พบบ่อย</h2></div>
${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
</section>
<script src="engine/hora.js"></script>
<script type="module" src="app.js"></script>
<script type="module" src="topic.js"></script>`;
}

// ส่วนเด่นที่สุดของหน้าแรก: ดวงรายวันทางไลน์ (บริการหลักของซินแสจู)
function lineHero() {
  const perks = [['☀️', 'ดวงทุกเช้า', 'ส่งตรงทางไลน์'], ['🎨', 'สีและทิศมงคล', 'เฉพาะดวงคุณ'], ['⏰', 'ช่วงเวลาดี', 'นัดเรื่องสำคัญ'], ['⚠️', 'เตือนวันชง', 'รู้ก่อน เลี่ยงได้']];
  return `<section class="line-hero" aria-label="ดวงรายวันทางไลน์">
<div class="lh-main">
<p class="lh-badge">🎁 ทดลองฟรี ${PLAN.trialDays} วัน</p>
<h1>ดูดวงรายวัน รู้ล่วงหน้า<br><em>ปรับไลฟ์สไตล์ชีวิตได้ทุกวัน</em></h1>
<p class="lh-sub">รู้ก่อนออกจากบ้าน วันนี้ควรทำอะไร ควรเลี่ยงอะไร เฉพาะดวงของคุณเอง ไม่ใช่ดวงเหมารวมตามปีเกิด</p>
<ul class="lh-perks">${perks.map(([i, t, d]) => `<li><i aria-hidden="true">${i}</i><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ul>
<p class="lh-cta"><a class="button line big" href="line/">สมัครดวงรายวัน ฟรี ${PLAN.trialDays} วัน</a><span class="lh-price">จากนั้นเดือนละ ${PLAN.price} บาท · ยกเลิกได้</span></p>
</div>
<div class="chat lh-chat" aria-hidden="true"><p class="lh-from">${LOGO('')}<b>ซินแสจู</b><small>ส่งทุกเช้า</small></p>
<p class="bubble"><b>☀️ ดวงวันนี้ของคุณ</b><br>ธาตุของวันเสริมดวงคุณ เหมาะเริ่มงานใหม่และเจรจา<br>✅ ควรทำ: นัดคุยงาน<br>⚠️ ควรเลี่ยง: ใช้เงินก้อนใหญ่ช่วงบ่าย<br>🎨 สีมงคล: ฟ้า ดำ</p>
<p class="muted"><small>ตัวอย่างข้อความ</small></p>
</div>
</section>`;
}

// แถวหมวด (ไอคอน · ชื่อ · คำอธิบาย · จำนวน)
function libraryRows(keys, counts, totals, up) {
  return '<ul class="rows">' + keys.map(x => `<li><a href="${up}${SETS[x].dir}/"><i aria-hidden="true">${esc(SETS[x].label)}</i><span><b>${esc(SETS[x].labelTh)}</b><small>${esc(SET_DESC[x])}</small></span><em>${counts[x]}${counts[x] < totals[x] ? '/' + totals[x] : ''} แบบ</em></a></li>`).join('') + '</ul>';
}

// หน้าคลังคำอ่าน: เครื่องมือ + ทุกหมวดเป็นแถว + ตารางลัดสองชุดหลัก
const LIBRARY_PAGE = {title: 'คลังคำอ่านดวงจีน', desc: 'คลังคำอ่านดวงจีนสี่เสา ฟรี แยกหมวด: เสาวันเกิด ธาตุตัวเอง สิบเทพ ธาตุเสริม ดาวพิเศษ วัยจร ดวงปีจร ความเข้ากัน และคู่เลขเบอร์โทร'};
function libraryBody(h, data, counts, totals) {
  const total = SET_ORDER.reduce((n, s) => n + totals[s], 0);
  const tools = [['☯️', 'ดูดวงฟรี สี่เสา', 'ตั้งดวงจากวันเวลาเกิด พร้อมคำอ่านเฉพาะดวง', '../#chart'], ['💞', 'ดวงคู่', 'คะแนนเข้ากัน และแนวโน้มความสัมพันธ์สิบปี', '../match/'],
    ['📱', 'เบอร์มงคล', 'คู่เลขในเบอร์ และธาตุของเบอร์เทียบดวงคุณ', '../phone/'], ['☀️', 'ดวงรายวันทางไลน์', 'ดวงทุกเช้าจากดวงของคุณ ทดลองฟรี ' + PLAN.trialDays + ' วัน', '../line/']];
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a></nav>
<section class="hero"><p class="kicker">คลังคำอ่าน</p><h1>${esc(LIBRARY_PAGE.title)}</h1><p>ความรู้ดวงจีนครบ ${SET_ORDER.length} หมวด อ่านฟรีทุกหน้า หรือตั้งดวงที่หน้าแรกเพื่อให้ระบบเลือกคำอ่านที่ตรงกับดวงคุณ</p></section>
<div class="stats"><div><small>หมวด</small><b>${SET_ORDER.length}</b></div><div><small>เครื่องมือ</small><b>${tools.length}</b></div></div>
<h2 class="sec">เครื่องมือดูดวง <small>คำนวณทันที</small></h2>
<ul class="rows card">${tools.map(([i, t, d, u]) => `<li><a href="${u}"><i aria-hidden="true">${i}</i><span><b>${esc(t)}</b><small>${esc(d)}</small></span></a></li>`).join('')}</ul>
<h2 class="sec">หมวดคำอ่าน <small>${SET_ORDER.length} หมวด</small></h2>
<div class="card">${libraryRows(SET_ORDER, counts, totals, '../')}</div>
<h2 class="sec">ทางลัด: ${esc(SETS['dm-season'].labelTh)}</h2>
<section class="card"><p class="muted">แถว = ธาตุตัวเอง (ก้านของวันเกิด) · คอลัมน์ = เดือนเกิด</p>
${dmGrid(h, data['dm-season'], '../')}</section>
<h2 class="sec">ทางลัด: ${esc(SETS['day-pillar'].labelTh)}</h2>
<section class="card">${pillarGrid(h, data['day-pillar'], '../')}</section>`;
}

// ---------- ฟอร์มดูดวง: ชื่อ นามสกุล วันเกิด เวลาเกิด เพศ (ใช้ทั้งหน้าแรกและหน้าดูดวงตามเรื่อง) ----------
const birthForm = ({topic, root = '', year = '', here = '', button}) => `<form id="f" class="birth" data-topic="${topic}" data-root="${root}"${year ? ` data-year="${year}"` : ''} data-here="${here}" autocomplete="off">
<label>ชื่อ <input name="name" required maxlength="40" autocomplete="given-name"></label>
<label>นามสกุล <input name="surname" maxlength="40" autocomplete="family-name"></label>
<label>วันเกิด <input type="date" name="date" required min="1900-01-01" max="2100-12-31"></label>
<label><span class="lab">เวลาเกิด <small class="inline"><input type="checkbox" name="notime" aria-label="ไม่ทราบเวลาเกิด"> ไม่ทราบ</small></span><input type="time" name="time"></label>
<label>เพศ <select name="gender"><option value="ชาย">ชาย</option><option value="หญิง">หญิง</option></select></label>
<button type="submit">${button}</button>
</form>`;

// ปีที่หน้าเรื่องใช้อ่าน "ดวงปีนี้" (ตรงกับ topicYear ใน site/topic.js) · ตั้งตอน build
const TOPIC_YEAR = (d => d.getMonth() >= 10 ? d.getFullYear() + 1 : d.getFullYear())(new Date());
const BE = y => y + 543;
// หน้าดูดวงตามเรื่อง: ตั้งตามคำที่คนค้นใน Google มาก (ไม่บอกศาสตร์/วิธีคำนวณ · ไม่มีดวงรายวัน)
export const TOPIC_PAGES = {
  love: {h1: 'ดูดวงความรัก ตามวันเดือนปีเกิด', title: 'ดูดวงความรัก เนื้อคู่ ตามวันเดือนปีเกิด ฟรี', button: 'ดูดวงความรัก',
    intro: y => `กรอกชื่อ วันเกิด และเวลาเกิด รู้นิสัยความรักของคุณ คู่ครองแบบไหนที่เหมาะ และความรักปี ${BE(y)} ฟรี ไม่ต้องสมัคร`},
  career: {h1: 'ดูดวงการงาน ตามวันเดือนปีเกิด', title: y => `ดูดวงการงาน ${BE(y)} ตามวันเดือนปีเกิด ฟรี`, button: 'ดูดวงการงาน',
    intro: y => `รู้ว่างานแบบไหนเหมาะกับคุณ จุดเด่นด้านการทำงาน และการงานปี ${BE(y)} เฉพาะดวงของคุณ ฟรี ไม่ต้องสมัคร`},
  money: {h1: 'ดูดวงการเงิน โชคลาภ', title: 'ดูดวงการเงิน โชคลาภ ตามวันเดือนปีเกิด ฟรี', button: 'ดูดวงการเงิน',
    intro: y => `รู้นิสัยการเงินของคุณ การเงินและโชคลาภปี ${BE(y)} พร้อมสี ทิศ และเลขเสริมดวง ฟรี ไม่ต้องสมัคร`},
  health: {h1: 'ดูดวงสุขภาพ ตามวันเดือนปีเกิด', title: 'ดูดวงสุขภาพ ตามวันเดือนปีเกิด ฟรี', button: 'ดูดวงสุขภาพ',
    intro: y => `รู้ว่าดวงของคุณควรดูแลสุขภาพเรื่องไหนเป็นพิเศษ และสุขภาพปี ${BE(y)} ฟรี ไม่ต้องสมัคร`},
  'year-2570': {topic: 'year', year: 2027, h1: 'ดูดวงปี 2570 ตามวันเดือนปีเกิด', title: 'ดูดวงปี 2570 ตามวันเดือนปีเกิด ฟรี ดวงปีหน้า', button: 'ดูดวงปี 2570',
    intro: () => 'ดวงปี 2570 เฉพาะคุณ ทั้งภาพรวม การงาน การเงิน ความรัก สุขภาพ และคำแนะนำตลอดปี กรอกชื่อ วันเกิด และเวลาเกิด ดูได้ฟรี ไม่ต้องสมัคร'}
};
const TOPIC_CHIPS = [['love/', '💗 ดูดวงความรัก'], ['career/', '💼 ดูดวงการงาน'], ['money/', '💰 ดูดวงการเงิน'], ['health/', '🩺 ดูดวงสุขภาพ'], ['year-2570/', '🗓️ ดูดวงปี 2570'], ['match/', '💞 ดูดวงคู่ สมพงษ์']];
const topicChips = (up, skip = '') => `<p class="chips">${TOPIC_CHIPS.filter(([u]) => u !== skip + '/').map(([u, t]) => `<a href="${up}${u}">${t}</a>`).join('')}</p>`;

function topicBody(dir, t) {
  const y = t.year || TOPIC_YEAR;
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a></nav>
<section class="hero"><h1>${esc(t.h1)}</h1><p>${esc(t.intro(y))}</p></section>
<section class="card chart-card">
${birthForm({topic: t.topic || dir, root: '../', year: y, here: dir, button: t.button})}
<div id="out" aria-live="polite"></div>
</section>
<section class="card"><h2>ดูดวงเรื่องอื่น ฟรี</h2>${topicChips('../', dir)}</section>
${promo('../')}
<script src="../engine/hora.js"></script>
<script type="module" src="../topic.js"></script>`;
}

// ---------- เครื่องมือ (คำนวณในเบราว์เซอร์) ----------
const personFields = (p, who) => `<fieldset><legend>${who}</legend>
<label>วันเกิด <input type="date" name="${p}date" required min="1900-01-01" max="2100-12-31"></label>
<label><span class="lab">เวลาเกิด <small class="inline"><input type="checkbox" name="${p}notime" aria-label="ไม่ทราบเวลาเกิด"> ไม่ทราบ</small></span><input type="time" name="${p}time"></label>
<label>เพศ <select name="${p}gender"><option value="ชาย">ชาย</option><option value="หญิง">หญิง</option></select></label>
</fieldset>`;

export const TOOLS = {
  match: {
    title: 'ดูดวงคู่ สมพงษ์ ตามวันเดือนปีเกิด ฟรี', script: 'match.js',
    desc: 'ดูดวงคู่รัก ดวงสมพงษ์ ตามวันเดือนปีเกิด ฟรี: คะแนนความเข้ากัน จุดที่เสริมกัน จุดที่ต้องระวัง และแนวโน้มความสัมพันธ์',
    intro: 'กรอกวันเกิดของคุณกับคนใกล้ชิด (คู่รัก หุ้นส่วน เพื่อน) รู้คะแนนความเข้ากัน จุดที่เสริมกัน และจุดที่ต้องระวัง ฟรี ไม่ต้องสมัคร',
    form: () => `<form id="f" class="two" autocomplete="off">${personFields('a_', 'คุณ')}${personFields('b_', 'อีกฝ่าย')}<button type="submit">เทียบดวง</button></form>`,
    sets: ['compat-dm', 'compat-zod']
  },
  phone: {
    title: 'วิเคราะห์เบอร์โทร คู่เลขดวงดาว + ธาตุเทียบดวงจีน', script: 'phone.js',
    desc: 'เช็คเบอร์มงคลฟรี: คะแนนคู่เลข ความหมายของเบอร์ และเบอร์นี้เสริมดวงตามวันเดือนปีเกิดของคุณหรือไม่',
    intro: 'กรอกเบอร์โทร (ดู 8 หลักท้าย) ระบบจะให้คะแนนคู่เลขทีละคู่ และถ้าคุณตั้งดวงไว้ที่หน้าแรกแล้ว จะเทียบธาตุของเบอร์กับธาตุเสริมในดวงให้ด้วย',
    form: () => `<form id="f" autocomplete="off">
<label>เบอร์โทร <input type="tel" name="number" inputmode="tel" placeholder="เช่น 081-234-5678" required maxlength="20"></label>
<label class="check"><input type="checkbox" name="chart" checked> เทียบกับดวงของฉัน <small class="muted">(ดวงที่ตั้งไว้ในเครื่องนี้)</small></label>
<button type="submit">วิเคราะห์</button></form>`,
    sets: ['phone']
  }
};

function toolBody(t) {
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a></nav>
<section class="hero"><h1>${esc(t.title)}</h1><p>${esc(t.intro)}</p></section>
<section class="card">
${t.form()}
<div id="out" aria-live="polite"></div>
</section>
<script src="../engine/hora.js"></script>
<script type="module" src="../${t.script}"></script>`;
}

// ---------- หน้าคำอ่าน ----------

function itemBody(setKey, key, e, nav, related) {
  const up = '../../', sib = k => '../' + slugOf(k, setKey) + '/';
  return `
<nav class="crumbs"><a href="${up}">หน้าแรก</a> › <a href="../">${esc(SETS[setKey].label + ' ' + SETS[setKey].labelTh)}</a></nav>
<article class="card reading">
<h1>${esc(e.title)}</h1>
${e.reviewed ? '<p class="badge ok">✔ ตรวจทานโดยซินแสแล้ว</p>' : ''}
${renderMd(e.text)}
</article>
<nav class="pager">${nav.prev ? `<a href="${sib(nav.prev)}">‹ ${esc(nav.prev)}</a>` : '<span></span>'}${nav.next ? `<a href="${sib(nav.next)}">${esc(nav.next)} ›</a>` : '<span></span>'}</nav>
${related.length ? '<section><h2>ชุดที่เกี่ยวข้อง</h2><div class="chips">' + related.map(r =>
    `<a class="chip" href="${up}${pageUrl(r.set, r.key)}"><span class="zh">${esc(r.key)}</span><small>${esc(r.label)}</small></a>`).join('') + '</div></section>' : ''}
<p class="cta"><a class="button" href="${up}#chart">ตั้งดวงของคุณ</a></p>
${promo(up)}`;
}

// ---------- เกี่ยวกับเรา · ติดต่อเรา ----------
const ABOUT_PAGE = {title: 'เกี่ยวกับซินแสจู', desc: 'ซินแสจู เว็บดูดวงจีนสี่เสา ฟรี ตั้งดวงทันทีจากวันเวลาเกิด พร้อมคลังคำอ่านและบริการดวงรายวันทางไลน์'};
function aboutBody(total) {
  const offers = [
    ['☯️', 'ดูดวงฟรี', 'ตั้งดวงสี่เสาจากวันเวลาเกิด พร้อมคำอ่านพื้นดวง ธาตุเสริม ดาวพิเศษ วัยจร และดวงรายปี', ''],
    ['💞', 'ดวงคู่', 'เทียบดวงสองคน คะแนนความเข้ากัน และแนวโน้มความสัมพันธ์สิบปีข้างหน้า', 'match/'],
    ['📱', 'เบอร์มงคล', 'วิเคราะห์คู่เลขในเบอร์โทร และเทียบธาตุของเบอร์กับดวงของคุณ', 'phone/'],
    ['☀️', 'ดวงรายวันทางไลน์', 'ดวงประจำวันจากดวงของคุณเอง ส่งทุกเช้า ทดลองฟรี ' + PLAN.trialDays + ' วัน', 'line/']
  ];
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a></nav>
<section class="hero"><p class="kicker">เกี่ยวกับเรา</p><h1>ซินแสจู ดูดวงจีนที่เข้าใจง่าย ใช้ได้จริงทุกวัน</h1>
<p>เราเชื่อว่าดวงจีนไม่ใช่เรื่องไกลตัว ถ้าอ่านเข้าใจ ก็ใช้วางแผนชีวิตได้ตั้งแต่เรื่องงาน การเงิน ความรัก ไปจนถึงการเลือกวันทำเรื่องสำคัญ</p></section>
<section class="card"><h2>เราทำอะไร</h2>
<ul class="feats">${offers.map(([i, t, d, u]) => `<li><span class="ico">${i}</span><div><a href="../${u}"><b>${esc(t)}</b></a><br><small class="muted">${esc(d)}</small></div></li>`).join('')}</ul>
</section>
<section class="card"><h2>สิ่งที่ควรรู้</h2>
<p>คำอ่านเป็นแนวโน้มโดยรวม ผลจริงของแต่ละคนขึ้นกับทั้งดวง ใช้เป็นความเชื่อประกอบการตัดสินใจ ไม่ใช่คำแนะนำทางการแพทย์ กฎหมาย หรือการเงิน</p></section>
<p class="cta"><a class="button" href="../#chart">ลองดูดวงฟรี</a> <a class="button ghost" href="../contact/">ติดต่อเรา</a></p>`;
}

const CONTACT_PAGE = {title: 'ติดต่อซินแสจู', desc: 'ช่องทางติดต่อซินแสจู สอบถามเรื่องดวง บริการดวงรายวันทางไลน์ หรือแจ้งปัญหาการใช้งานเว็บ'};
function contactBody() {
  const ways = [];
  if (CONTACT.line) ways.push(['💬', 'ไลน์', 'ทางที่ตอบเร็วที่สุด · สมัครดวงรายวันได้ที่นี่', `<a class="button line" href="${esc(CONTACT.line)}" target="_blank" rel="noopener">เพิ่มเพื่อนไลน์</a>`]);
  if (CONTACT.facebook) ways.push(['📘', 'เฟซบุ๊ก', 'ติดตามข่าวสารและดวงประจำสัปดาห์', `<a class="button ghost" href="${esc(CONTACT.facebook)}" target="_blank" rel="noopener">ไปที่เพจ</a>`]);
  if (CONTACT.email) ways.push(['✉️', 'อีเมล', 'ติดต่อเรื่องธุรกิจหรือแจ้งปัญหา', `<a class="button ghost" href="mailto:${esc(CONTACT.email)}">ส่งอีเมล</a>`]);
  const topics = ['สอบถามบริการดวงรายวัน การสมัคร การชำระเงิน', 'แจ้งคำอ่านที่ผิดหรือไม่ชัดเจน', 'แจ้งปัญหาการใช้งานเว็บ', 'ติดต่อร่วมงานหรือโฆษณา'];
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a></nav>
<section class="hero"><p class="kicker">ติดต่อเรา</p><h1>${esc(CONTACT_PAGE.title)}</h1>
<p>มีคำถามเรื่องดวง บริการดวงรายวัน หรือพบปัญหาการใช้งาน ทักมาได้เลย</p></section>
<section class="card"><h2>ช่องทางติดต่อ</h2>
${ways.length ? '<ul class="ways">' + ways.map(([i, t, d, b]) => `<li><span class="ico">${i}</span><div><b>${t}</b><br><small class="muted">${esc(d)}</small></div>${b}</li>`).join('') + '</ul>'
    : '<p class="muted">ช่องทางติดต่อกำลังจะเปิดเร็ว ๆ นี้</p>'}
</section>
<section class="card"><h2>เรื่องที่ติดต่อได้</h2>
<ul class="sets">${topics.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
<p class="muted">ไม่ต้องส่งวันเกิดมาเพื่อดูดวงทั่วไป ดูดวงฟรีบนเว็บได้ทันทีที่ <a href="../#chart">หน้าแรก</a></p>
</section>`;
}

// ---------- บริการดวงรายวันทางไลน์ ----------
const LINE_PAGE = {
  title: 'ดวงรายวันทางไลน์ ทุกเช้า ทดลองฟรี ' + PLAN.trialDays + ' วัน',
  desc: 'ดวงจีนประจำวันที่คำนวณจากดวงสี่เสาของคุณเอง ส่งทางไลน์ทุกเช้า: ภาพรวมของวัน เรื่องที่ควรทำ ควรเลี่ยง สีมงคล ช่วงเวลาดี ทดลองฟรี ' + PLAN.trialDays + ' วัน จากนั้นเดือนละ ' + PLAN.price + ' บาท'
};
function lineBody() {
  const feats = [
    ['☀️', 'ภาพรวมของวัน', 'ธาตุของวันนั้นเสริมหรือข่มธาตุตัวเองของคุณ วันนี้เหมาะจะรุกหรือควรตั้งรับ'],
    ['✅', 'ควรทำ · ควรเลี่ยง', 'เรื่องงาน เงิน ความรัก และการเจรจา ที่ดวงวันนั้นส่งเสริมหรือไม่เหมาะ'],
    ['🎨', 'สีมงคล · ทิศมงคล', 'สีเสื้อและทิศที่เข้ากับธาตุเสริมในดวงของคุณสำหรับวันนั้น'],
    ['⏰', 'ช่วงเวลาดี', 'ยามที่ส่งเสริมดวงคุณ เหมาะนัดหมายหรือเริ่มเรื่องสำคัญ'],
    ['⚠️', 'เตือนวันชง', 'บอกล่วงหน้าเมื่อวันนั้นชงกับปีเกิดหรือเสาวันเกิดของคุณ']
  ];
  const steps = ['ตั้งดวงฟรีบนเว็บนี้ ดูพื้นดวงของตัวเองก่อน', 'เพิ่มเพื่อนไลน์ซินแสจู', 'ส่งวันเวลาเกิดให้ซินแสจู ตั้งดวงของคุณครั้งเดียว', 'รับดวงรายวันทุกเช้า อ่านจบในหนึ่งนาที'];
  const faq = [
    ['ทดลองฟรีนานแค่ไหน', 'สมัครครั้งแรกใช้ฟรี ' + PLAN.trialDays + ' วัน หลังจากนั้นถ้าอยากรับดวงต่อ เสียค่าสมาชิกเดือนละ ' + PLAN.price + ' บาท'],
    ['ดวงรายวันต่างจากดวงทั่วไปอย่างไร', 'ไม่ใช่ดวงตามปีนักษัตรแบบเหมารวม แต่เทียบพลังของแต่ละวันกับดวงสี่เสาเฉพาะของคุณ คนเกิดปีเดียวกันจึงได้คำแนะนำไม่เหมือนกัน'],
    ['ไม่ทราบเวลาเกิดได้ไหม', 'ได้ ใช้แค่วันเดือนปีเกิดก็ตั้งดวงได้ ถ้าทราบเวลาเกิดจะละเอียดขึ้น'],
    ['ข้อมูลวันเกิดของฉันใช้ทำอะไร', 'ใช้ตั้งดวงเพื่อส่งดวงรายวันให้คุณเท่านั้น']
  ];
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a></nav>
<section class="hero"><p class="kicker">บริการสมาชิก</p><h1>${esc(LINE_PAGE.title)}</h1>
<p>วางแผนชีวิตในแต่ละวันด้วยดวงจีนของคุณเอง ซินแสจูเทียบพลังของวันนั้นกับดวงสี่เสาเฉพาะตัวของคุณ แล้วส่งสรุปสั้น ๆ ทางไลน์ทุกเช้า</p></section>
<section class="card plan">
<div class="plan-main">
<p class="kicker">ค่าสมาชิก</p>
<p class="price"><b>${PLAN.price}</b> บาท <small>/ เดือน</small></p>
<p class="muted">ตกวันละไม่ถึง ${Math.ceil(PLAN.price / 30)} บาท</p>
<p class="trial">🎁 สมัครครั้งแรก ทดลองฟรี ${PLAN.trialDays} วัน</p>
${lineButton()}
</div>
<div class="chat" aria-label="ตัวอย่างข้อความดวงรายวัน">
<p class="bubble"><b>☀️ ดวงวันนี้ของคุณ</b><br>วันนี้ธาตุน้ำแรง เสริมธาตุไม้ของคุณ เหมาะเริ่มงานใหม่และเจรจา<br>✅ ควรทำ: นัดคุยงาน ขอความช่วยเหลือจากผู้ใหญ่<br>⚠️ ควรเลี่ยง: ตัดสินใจเรื่องเงินก้อนใหญ่ช่วงบ่าย<br>🎨 สีมงคล: ฟ้า ดำ · ⏰ ช่วงดี: เช้า</p>
<p class="muted"><small>ตัวอย่างข้อความ · เนื้อหาจริงคำนวณจากดวงของแต่ละคน</small></p>
</div>
</section>
<section class="card"><h2>ทุกเช้าจะได้รับ</h2>
<ul class="feats">${feats.map(([i, t, d]) => `<li><span class="ico">${i}</span><div><b>${esc(t)}</b><br><small class="muted">${esc(d)}</small></div></li>`).join('')}</ul>
</section>
<section class="card"><h2>เริ่มใช้งานง่าย ๆ</h2>
<ol class="steps">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
<p class="cta">${lineButton()}</p>
</section>
<section class="card"><h2>คำถามที่พบบ่อย</h2>
${faq.map(([q, a]) => `<details class="faq"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n')}
</section>
<p class="cta"><a class="button" href="../#chart">ตั้งดวงฟรีก่อน</a></p>`;
}

// สารบัญของชุด: ทุกรายการ (ที่ยังไม่มีคำอ่านแสดงจาง ๆ)
function setIndexBody(setKey, items, titleOf, content) {
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a> › <a href="../library/">คลังคำอ่าน</a></nav>
<section class="card">
<h1><span class="ico">${esc(SETS[setKey].label)}</span> ${esc(SETS[setKey].labelTh)}</h1>
<p class="muted">มีคำอ่านแล้ว ${items.filter(k => content[k]).length} จาก ${items.length} ชิ้น</p>
<ul class="toc">${items.map(k => content[k]
    ? `<li><a href="${slugOf(k, setKey)}/">${esc(content[k].title)}</a></li>`
    : `<li class="muted">${esc(titleOf(k))}</li>`).join('')}</ul>
</section>
<p class="cta"><a class="button" href="../#chart">ตั้งดวงของคุณ</a></p>`;
}

export function build({out = path.join(ROOT, 'dist'), contentDir, siteUrl = process.env.SITE_URL || 'https://ceo539.github.io/hora_web/'} = {}) {
  SITE_URL = siteUrl;
  if (!siteUrl.endsWith('/')) siteUrl += '/';
  const h = loadHora();
  const LIB = h.get('LIB_SETS');
  const data = {}, counts = {}, totals = {};
  SET_ORDER.forEach(s => {
    const all = readContent(s, contentDir), items = LIB[s].items();
    data[s] = {};
    items.forEach(k => { if (all[k] && all[k].text && all[k].status !== 'hidden') data[s][k] = all[k]; });
    counts[s] = Object.keys(data[s]).length;
    totals[s] = items.length;
  });

  fs.rmSync(out, {recursive: true, force: true});
  // หน้า HTML ทุกหน้า: อักษรจีนในข้อความที่ผู้ใช้เห็น → สัญลักษณ์ + คำไทย (site/zh.js)
  const write = (rel, text) => { if (rel.endsWith('.html')) text = zhHtml(text); const p = path.join(out, rel); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, text); };
  for (const f of ['app.js', 'topic.js', 'ui.js', 'zh.js', 'md.js', 'slug.js', 'match.js', 'phone.js', 'style.css']) write(f, fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
  for (const d of ['icons', 'cover']) {
    fs.mkdirSync(path.join(out, d), {recursive: true});
    for (const f of fs.readdirSync(path.join(ROOT, 'site', d))) fs.copyFileSync(path.join(ROOT, 'site', d, f), path.join(out, d, f));
  }
  for (const f of ['icon-180.png', 'og.jpg', 'favicon.png', 'logo.webp', 'logo-word.webp']) fs.copyFileSync(path.join(ROOT, 'site', f), path.join(out, f));   // รูป (ไบนารี)
  write('engine/hora.js', browserBundle());
  write('.nojekyll', '');

  const urls = [siteUrl];
  const total = SET_ORDER.reduce((n, s) => n + totals[s], 0);
  write('index.html', layout({title: 'ดูดวงรายวัน รู้ล่วงหน้า ปรับไลฟ์สไตล์ชีวิตได้ทุกวัน | ซินแสจู', desc: `ดูดวงรายวันเฉพาะดวงของคุณ ส่งตรงทางไลน์ทุกเช้า รู้ล่วงหน้าว่าวันนี้ควรทำอะไร ควรเลี่ยงอะไร ปรับไลฟ์สไตล์ชีวิตได้ทุกวัน ทดลองฟรี ${PLAN.trialDays} วัน พร้อมดูดวงวันเดือนปีเกิดฟรี`,
    body: homeBody(h, data, counts, totals), canonical: siteUrl, here: 'home'}));

  for (const [dir, t] of Object.entries(TOPIC_PAGES)) {
    const url = siteUrl + dir + '/', y = t.year || TOPIC_YEAR;
    urls.push(url);
    write(dir + '/index.html', layout({title: (typeof t.title === 'function' ? t.title(y) : t.title) + ' | ซินแสจู', desc: t.intro(y), depth: 1, canonical: url, here: dir, body: topicBody(dir, t)}));
  }
  for (const [dir, t] of Object.entries(TOOLS)) {
    const url = siteUrl + dir + '/';
    urls.push(url);
    write(dir + '/index.html', layout({title: t.title + ' | ' + SITE_NAME, desc: t.desc, depth: 1, canonical: url, here: dir, body: toolBody(t)}));
  }

  urls.push(siteUrl + 'line/');
  write('line/index.html', layout({title: LINE_PAGE.title + ' | ' + SITE_NAME, desc: LINE_PAGE.desc, depth: 1, canonical: siteUrl + 'line/', here: 'line', body: lineBody()}));
  urls.push(siteUrl + 'library/');
  write('library/index.html', layout({title: LIBRARY_PAGE.title + ' | ' + SITE_NAME, desc: LIBRARY_PAGE.desc, depth: 1, canonical: siteUrl + 'library/', here: 'library', body: libraryBody(h, data, counts, totals)}));
  urls.push(siteUrl + 'about/', siteUrl + 'contact/');
  write('about/index.html', layout({title: ABOUT_PAGE.title + ' | ' + SITE_NAME, desc: ABOUT_PAGE.desc, depth: 1, canonical: siteUrl + 'about/', here: 'about', body: aboutBody(total)}));
  write('contact/index.html', layout({title: CONTACT_PAGE.title + ' | ' + SITE_NAME, desc: CONTACT_PAGE.desc, depth: 1, canonical: siteUrl + 'contact/', here: 'contact', body: contactBody()}));

  for (const s of SET_ORDER) {
    const all = LIB[s].items(), items = all.filter(k => data[s][k]);
    const indexUrl = siteUrl + SETS[s].dir + '/';
    if (items.length) urls.push(indexUrl);   // สารบัญที่ยังว่างไม่ส่งให้ search engine
    write(SETS[s].dir + '/index.html', layout({title: SETS[s].labelTh + ' | ' + SITE_NAME,
      desc: 'คำอ่าน' + SETS[s].labelTh + ' ' + all.length + ' แบบ', depth: 1, canonical: indexUrl, here: 'library',
      body: setIndexBody(s, all, k => LIB[s].title(k), data[s])}));
    items.forEach((k, i) => {
      const e = data[s][k];
      // หน้าแรกดึงทีละชิ้นตามดวง → ใส่แค่ชื่อ + ข้อความ (ไม่ต้องมีข้อเท็จจริง/สถิติ)
      write(dataUrl(s, k), JSON.stringify({title: e.title, text: e.text, reviewed: !!e.reviewed, url: pageUrl(s, k)}));
      const related = [];
      if (s === 'dm-season') {
        // เสาวันเกิดที่ก้านเดียวกัน (มีคำอ่านแล้ว)
        Object.keys(data['day-pillar']).filter(p => p[0] === k[0]).slice(0, 6).forEach(p => related.push({set: 'day-pillar', key: p, label: '日柱'}));
      } else if (s === 'day-pillar') {
        Object.keys(data['dm-season']).filter(d => d[0] === k[0]).slice(0, 6).forEach(d => related.push({set: 'dm-season', key: d, label: 'เดือน ' + d[2]}));
      }
      const url = siteUrl + pageUrl(s, k);
      urls.push(url);
      write(pageUrl(s, k) + 'index.html', layout({
        title: e.title + ' | ' + SITE_NAME, desc: plainSummary(e.text), depth: 2, canonical: url, here: 'library',
        body: itemBody(s, k, e, {prev: items[i - 1], next: items[i + 1]}, related)
      }));
    });
  }

  write('404.html', layout({title: 'ไม่พบหน้านี้ | ' + SITE_NAME, desc: 'ไม่พบหน้านี้', root: siteUrl,
    body: `<section class="card"><h1>ไม่พบหน้านี้</h1><p><a href="${esc(siteUrl)}">กลับหน้าแรก</a></p></section>`}));
  write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map(u => '<url><loc>' + esc(u) + '</loc></url>').join('\n') + '\n</urlset>\n');
  write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: ' + siteUrl + 'sitemap.xml\n');
  return {out, counts, totals, pages: urls.length, hora: horaCommit()};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = build();
  console.log('สร้าง ' + r.out + ' · ' + r.pages + ' หน้า · ' + SET_ORDER.map(s => s + ' ' + r.counts[s] + '/' + r.totals[s]).join(' · ') + ' · hora ' + r.hora);
}
