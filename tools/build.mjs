// สร้างเว็บนิ่งลง dist/ สำหรับ GitHub Pages
//
//   node tools/build.mjs            → dist/
//   SITE_URL=https://example.com/ node tools/build.mjs   (ใช้ทำ canonical/sitemap · ค่าเริ่มต้น GitHub Pages ของ repo)
//
// ผลลัพธ์:
//   index.html                  หน้าแรก: กรอกวันเกิด → คำนวณดวงในเบราว์เซอร์ + ประกอบคำอ่านเฉพาะบุคคล + สารบัญ
//   match/ · phone/             เครื่องมือดูดวงคู่ · วิเคราะห์เบอร์โทร (คำนวณในเบราว์เซอร์ + คำอ่านชุด compat-* / phone)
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

export const SITE_NAME = 'ซินแสหมู — ดูดวงจีนปาจื้อ';
const DISCLAIMER = 'คำอ่านในเว็บนี้เขียนโดยเอไอ (ปัญญาประดิษฐ์) จากข้อมูลที่ระบบคำนวณ เป็นแนวโน้มโดยรวม ผลจริงของแต่ละคนขึ้นกับทั้งดวง ใช้เป็นความเชื่อประกอบการตัดสินใจเท่านั้น';

function layout({title, desc, body, depth = 0, canonical, root}) {
  const up = root || '../'.repeat(depth);   // 404.html ถูกเสิร์ฟจากทุก path → ใช้ URL เต็ม
  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#2b1a0f">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n<meta property="og:url" content="${esc(canonical)}">` : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700&family=Noto+Serif+Thai:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<header class="top"><a class="brand" href="${up}">🐷 ซินแสหมู ☯️ <span>ปาจื้อ</span></a>
<nav><a href="${up}#chart">ตั้งดวง</a><a href="${up}match/">ดวงคู่</a><a href="${up}phone/">เบอร์</a><a href="${up}#library">คลัง</a></nav></header>
<main>
${body}
</main>
<footer><p>${esc(DISCLAIMER)}</p><p class="muted">คำนวณดวงในเครื่องของคุณ ไม่ส่งข้อมูลวันเกิดออกไปที่ไหน</p></footer>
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

function homeBody(h, data, counts, totals) {
  return `
<section class="hero">
<h1>ดูดวงจีนสี่เสา (ปาจื้อ) ฟรี</h1>
<p>กรอกวันเวลาเกิด ระบบจะตั้งดวงสี่เสาให้ทันที แล้วประกอบคำอ่านที่ตรงกับดวงของคุณ — ธาตุตัวเอง ฤดูเกิด เสาวันเกิด 十神 ในแต่ละเสา ธาตุเสริม ดาวพิเศษ ฮะ/ชงในดวง วัยจร และดวงปีนี้</p>
</section>
<section id="chart" class="card">
<form id="f" autocomplete="off">
<label>วันเกิด <input type="date" name="date" required min="1900-01-01" max="2100-12-31"></label>
<label><span class="lab">เวลาเกิด <small class="inline"><input type="checkbox" name="notime" aria-label="ไม่ทราบเวลาเกิด"> ไม่ทราบ</small></span><input type="time" name="time"></label>
<label>เพศ <select name="gender"><option value="ชาย">ชาย</option><option value="หญิง">หญิง</option></select></label>
<button type="submit">ตั้งดวง</button>
</form>
<div id="out" aria-live="polite"></div>
</section>
<section id="library">
<h2>เครื่องมืออื่น</h2>
<ul class="sets"><li><a href="match/">ดูดวงคู่</a> — เทียบดวงสองคน คะแนนเข้ากัน + คำอ่าน 日主 × 日主</li><li><a href="phone/">วิเคราะห์เบอร์โทร</a> — คู่เลขดวงดาว + ธาตุของเบอร์เทียบดวงจีน</li></ul>
<h2>คลังคำอ่าน</h2>
<h3>${esc(SETS['dm-season'].label)} ${esc(SETS['dm-season'].labelTh)} <small class="muted">${counts['dm-season']}/${totals['dm-season']}</small></h3>
<p class="muted">แถว = ธาตุตัวเอง (ก้านของวันเกิด) · คอลัมน์ = เดือนเกิด</p>
${dmGrid(h, data['dm-season'], '')}
<h3>${esc(SETS['day-pillar'].label)} ${esc(SETS['day-pillar'].labelTh)} <small class="muted">${counts['day-pillar']}/${totals['day-pillar']}</small></h3>
${pillarGrid(h, data['day-pillar'], '')}
<h3>ชุดอื่น ๆ</h3>
<ul class="sets">${SET_ORDER.filter(x => x !== 'dm-season' && x !== 'day-pillar').map(x =>
    `<li><a href="${SETS[x].dir}/"><span class="ico">${esc(SETS[x].label)}</span> ${esc(SETS[x].labelTh)}</a> <small class="muted">${counts[x]}/${totals[x]}</small></li>`).join('')}</ul>
</section>
<script src="engine/hora.js"></script>
<script type="module" src="app.js"></script>`;
}

// ---------- เครื่องมือ (คำนวณในเบราว์เซอร์) ----------
const personFields = (p, who) => `<fieldset><legend>${who}</legend>
<label>วันเกิด <input type="date" name="${p}date" required min="1900-01-01" max="2100-12-31"></label>
<label><span class="lab">เวลาเกิด <small class="inline"><input type="checkbox" name="${p}notime" aria-label="ไม่ทราบเวลาเกิด"> ไม่ทราบ</small></span><input type="time" name="${p}time"></label>
<label>เพศ <select name="${p}gender"><option value="ชาย">ชาย</option><option value="หญิง">หญิง</option></select></label>
</fieldset>`;

export const TOOLS = {
  match: {
    title: 'ดูดวงคู่ เทียบดวงจีน 八字 สองคน', script: 'match.js',
    desc: 'เทียบดวงจีนสี่เสาของสองคน: คะแนนเข้ากัน อีกฝ่ายเป็น十神อะไรของเรา ธาตุ日主เสริมหรือข่มกัน ปีนักษัตรชงหรือฮะ พร้อมคำอ่านความเข้ากัน',
    intro: 'กรอกวันเกิดของคุณกับคนใกล้ชิด (คู่รัก หุ้นส่วน เพื่อน) ระบบจะเทียบดวงทั้งสี่เสา แล้วเปิดคำอ่านความเข้ากันของ日主ทั้งสองมุมและปีนักษัตร',
    form: () => `<form id="f" class="two" autocomplete="off">${personFields('a_', 'คุณ')}${personFields('b_', 'อีกฝ่าย')}<button type="submit">เทียบดวง</button></form>`,
    sets: ['compat-dm', 'compat-zod']
  },
  phone: {
    title: 'วิเคราะห์เบอร์โทร คู่เลขดวงดาว + ธาตุเทียบดวงจีน', script: 'phone.js',
    desc: 'วิเคราะห์เบอร์โทรศัพท์ฟรี: คะแนนคู่เลข ดาวประจำเลข คำพยากรณ์ ธาตุ河圖ของเบอร์ และเทียบกับธาตุเสริม (用神) ในดวงจีนของคุณ',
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
<p class="muted">คลังคำอ่านที่ใช้: ${t.sets.map(x => `<a href="../${SETS[x].dir}/">${esc(SETS[x].labelTh)}</a>`).join(' · ')}</p>
<script src="../engine/hora.js"></script>
<script type="module" src="../${t.script}"></script>`;
}

// ---------- หน้าคำอ่าน ----------
function factsHtml(facts) {
  return '<ul class="facts">' + String(facts || '').split('\n').filter(l => l.trim()).map(l =>
    l.startsWith('  ') ? `<li class="sub">${esc(l.trim())}</li>` : `<li>${esc(l)}</li>`).join('') + '</ul>';
}

function itemBody(setKey, key, e, nav, related) {
  const up = '../../', sib = k => '../' + slugOf(k, setKey) + '/';
  return `
<nav class="crumbs"><a href="${up}">หน้าแรก</a> › <a href="../">${esc(SETS[setKey].label + ' ' + SETS[setKey].labelTh)}</a></nav>
<article class="card reading">
<h1>${esc(e.title)}</h1>
${e.reviewed ? '<p class="badge ok">✔ ตรวจทานโดยซินแสแล้ว</p>' : '<p class="badge">เอไอเขียน · ยังไม่ได้ตรวจทาน</p>'}
<details class="facts-box"><summary>ข้อมูลที่ระบบคำนวณ (ใช้เป็นฐานของคำอ่าน)</summary>${factsHtml(e.facts)}</details>
${renderMd(e.text)}
</article>
<nav class="pager">${nav.prev ? `<a href="${sib(nav.prev)}">‹ ${esc(nav.prev)}</a>` : '<span></span>'}${nav.next ? `<a href="${sib(nav.next)}">${esc(nav.next)} ›</a>` : '<span></span>'}</nav>
${related.length ? '<section><h2>ชุดที่เกี่ยวข้อง</h2><div class="chips">' + related.map(r =>
    `<a class="chip" href="${up}${pageUrl(r.set, r.key)}"><span class="zh">${esc(r.key)}</span><small>${esc(r.label)}</small></a>`).join('') + '</div></section>' : ''}
<p class="cta"><a class="button" href="${up}#chart">ตั้งดวงของคุณ</a></p>`;
}

// สารบัญของชุด: ทุกรายการ (ที่ยังไม่มีคำอ่านแสดงจาง ๆ)
function setIndexBody(setKey, items, titleOf, content) {
  return `
<nav class="crumbs"><a href="../">หน้าแรก</a> › <a href="../#library">คลังคำอ่าน</a></nav>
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
  for (const f of ['app.js', 'ui.js', 'zh.js', 'md.js', 'slug.js', 'match.js', 'phone.js', 'style.css']) write(f, fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
  write('engine/hora.js', browserBundle());
  write('.nojekyll', '');

  const urls = [siteUrl];
  const total = SET_ORDER.reduce((n, s) => n + totals[s], 0);
  write('index.html', layout({title: SITE_NAME, desc: 'ตั้งดวงจีนสี่เสา (八字 ปาจื้อ) ฟรี คำนวณทันทีในเบราว์เซอร์ พร้อมคำอ่านเฉพาะดวงจากคลัง ' + total.toLocaleString('en-US') + ' หัวข้อ: ธาตุตัวเอง ฤดูเกิด เสาวันเกิด 十神 ธาตุเสริม ดาวพิเศษ วัยจร ดวงปี และความเข้ากัน',
    body: homeBody(h, data, counts, totals), canonical: siteUrl}));

  for (const [dir, t] of Object.entries(TOOLS)) {
    const url = siteUrl + dir + '/';
    urls.push(url);
    write(dir + '/index.html', layout({title: t.title + ' | ' + SITE_NAME, desc: t.desc, depth: 1, canonical: url, body: toolBody(t)}));
  }

  for (const s of SET_ORDER) {
    const all = LIB[s].items(), items = all.filter(k => data[s][k]);
    const indexUrl = siteUrl + SETS[s].dir + '/';
    if (items.length) urls.push(indexUrl);   // สารบัญที่ยังว่างไม่ส่งให้ search engine
    write(SETS[s].dir + '/index.html', layout({title: SETS[s].labelTh + ' | ' + SITE_NAME,
      desc: 'คำอ่าน' + SETS[s].labelTh + ' ' + all.length + ' แบบ', depth: 1, canonical: indexUrl,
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
        title: e.title + ' | ' + SITE_NAME, desc: plainSummary(e.text), depth: 2, canonical: url,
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
