// สร้างเว็บนิ่งลง dist/ สำหรับ GitHub Pages
//
//   node tools/build.mjs            → dist/
//   SITE_URL=https://example.com/ node tools/build.mjs   (ใช้ทำ canonical/sitemap · ค่าเริ่มต้น GitHub Pages ของ repo)
//
// ผลลัพธ์:
//   index.html                  หน้าแรก: กรอกวันเกิด → คำนวณดวงในเบราว์เซอร์ + สารบัญคำอ่าน
//   day-master/<slug>/          日主 × 月令 (หน้าละชุด · เฉพาะชุดที่มีคำอ่านแล้ว)
//   day-pillar/<slug>/          日柱
//   engine/hora.js              ตัวคำนวณดวง (จาก vendor/hora)
//   data/<set>.json             คำอ่านย่อสำหรับหน้าแรกดึงไปแสดง
//   sitemap.xml · robots.txt · 404.html · .nojekyll
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {ROOT, SETS, SET_ORDER, loadHora, readContent, browserBundle, slugOf, horaCommit} from './lib.mjs';
import {escapeHtml as esc, renderMd, plainSummary} from '../site/md.js';

export const SITE_NAME = 'ซินแสหมู — ดูดวงจีน 八字';
const DISCLAIMER = 'คำอ่านพื้นดวงนี้เขียนโดย AI จากข้อมูลที่ระบบคำนวณ เป็นแนวโน้มของคนกลุ่มนี้โดยรวม ผลจริงของแต่ละคนขึ้นกับเสาอื่นในดวงด้วย ใช้เป็นความเชื่อประกอบการตัดสินใจเท่านั้น';

function layout({title, desc, body, depth = 0, canonical, root}) {
  const up = root || '../'.repeat(depth);   // 404.html ถูกเสิร์ฟจากทุก path → ใช้ URL เต็ม
  return `<!doctype html>
<html lang="th">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n<meta property="og:url" content="${esc(canonical)}">` : ''}
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700&family=Noto+Serif+TC:wght@600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<header class="top"><a class="brand" href="${up}">🐷 ซินแสหมู <span>八字</span></a>
<nav><a href="${up}#chart">ตั้งดวง</a><a href="${up}#library">คลังคำอ่าน</a></nav></header>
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
  const STEMS = h.get('STEMS'), STEM_TH = h.get('STEM_TH'), BRANCH_TH = h.get('BRANCH_TH');
  const head = '<tr><th></th>' + MONTH_ORDER.map(b => `<th><span class="zh">${b}</span><small>${esc(BRANCH_TH[b])}</small></th>`).join('') + '</tr>';
  const rows = STEMS.map(s => '<tr><th><span class="zh">' + s + '</span><small>' + esc(STEM_TH[s]) + '</small></th>' + MONTH_ORDER.map(b => {
    const k = s + '-' + b;
    return content[k] ? `<td><a href="${up}day-master/${slugOf(k)}/" title="${esc(content[k].title)}">อ่าน</a></td>` : '<td class="muted">·</td>';
  }).join('') + '</tr>').join('\n');
  return `<div class="scroll"><table class="grid"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
}

function pillarGrid(h, content, up) {
  const STEMS = h.get('STEMS'), BRANCH = h.get('BRANCH'), BRANCH_TH = h.get('BRANCH_TH');
  const items = [];
  for (let i = 0; i < 60; i++) {
    const k = STEMS[i % 10] + BRANCH[i % 12];
    items.push(content[k]
      ? `<a class="chip" href="${up}day-pillar/${slugOf(k)}/"><span class="zh">${k}</span><small>${esc(BRANCH_TH[k[1]])}</small></a>`
      : `<span class="chip off"><span class="zh">${k}</span><small>${esc(BRANCH_TH[k[1]])}</small></span>`);
  }
  return '<div class="chips">' + items.join('') + '</div>';
}

function homeBody(h, data, counts) {
  return `
<section class="hero">
<h1>ดูดวงจีน 八字 (ปาจื้อ) ฟรี</h1>
<p>กรอกวันเวลาเกิด ระบบจะตั้งดวงสี่เสาให้ทันที พร้อมคำอ่าน<strong>พื้นดวง</strong>จากธาตุตัวเองกับฤดูเกิด (日主 × 月令) และเสาวันเกิด (日柱)</p>
</section>
<section id="chart" class="card">
<form id="f" autocomplete="off">
<label>วันเกิด <input type="date" name="date" required min="1900-01-01" max="2100-12-31"></label>
<label><span class="lab">เวลาเกิด <small class="inline"><input type="checkbox" name="notime" aria-label="ไม่ทราบเวลาเกิด"> ไม่ทราบ</small></span><input type="time" name="time"></label>
<label>เพศ <select name="gender"><option value="ชาย">ชาย</option><option value="หญิง">หญิง</option></select></label>
<label>ระบบคำนวณ <select name="system"><option value="zhongqi">เดือนตัดที่ 中氣 · ยาม 子 00–02 น.</option><option value="jieqi">เดือนตัดที่ 節氣 · ยาม 子 23–01 น.</option></select></label>
<button type="submit">ตั้งดวง</button>
</form>
<div id="out" aria-live="polite"></div>
</section>
<section id="library">
<h2>คลังคำอ่านพื้นดวง</h2>
<h3>${esc(SETS['dm-season'].label)} — ${esc(SETS['dm-season'].labelTh)} <small class="muted">${counts['dm-season']}/120</small></h3>
<p class="muted">แถว = ธาตุตัวเอง (日主 ก้านของวันเกิด) · คอลัมน์ = เดือนเกิด (月令)</p>
${dmGrid(h, data['dm-season'], '')}
<h3>${esc(SETS['day-pillar'].label)} — ${esc(SETS['day-pillar'].labelTh)} <small class="muted">${counts['day-pillar']}/60</small></h3>
${pillarGrid(h, data['day-pillar'], '')}
</section>
<script src="engine/hora.js"></script>
<script type="module" src="app.js"></script>`;
}

// ---------- หน้าคำอ่าน ----------
function factsHtml(facts) {
  return '<ul class="facts">' + String(facts || '').split('\n').filter(l => l.trim()).map(l =>
    l.startsWith('  ') ? `<li class="sub">${esc(l.trim())}</li>` : `<li>${esc(l)}</li>`).join('') + '</ul>';
}

function itemBody(setKey, key, e, nav, related) {
  const up = '../../';
  return `
<nav class="crumbs"><a href="${up}">หน้าแรก</a> › <a href="${up}#library">คลังคำอ่าน</a> › ${esc(SETS[setKey].label)}</nav>
<article class="card reading">
<h1>${esc(e.title)}</h1>
${e.reviewed ? '<p class="badge ok">✔ ตรวจทานโดยซินแสแล้ว</p>' : '<p class="badge">AI เขียน · ยังไม่ได้ตรวจทาน</p>'}
<details class="facts-box"><summary>ข้อมูลที่ระบบคำนวณ (ใช้เป็นฐานของคำอ่าน)</summary>${factsHtml(e.facts)}</details>
${renderMd(e.text)}
</article>
<nav class="pager">${nav.prev ? `<a href="../${slugOf(nav.prev)}/">‹ ${esc(nav.prev)}</a>` : '<span></span>'}${nav.next ? `<a href="../${slugOf(nav.next)}/">${esc(nav.next)} ›</a>` : '<span></span>'}</nav>
${related.length ? '<section><h2>ชุดที่เกี่ยวข้อง</h2><div class="chips">' + related.map(r =>
    `<a class="chip" href="${up}${SETS[r.set].dir}/${slugOf(r.key)}/"><span class="zh">${esc(r.key)}</span><small>${esc(r.label)}</small></a>`).join('') + '</div></section>' : ''}
<p class="cta"><a class="button" href="${up}#chart">ตั้งดวงของคุณ</a></p>`;
}

export function build({out = path.join(ROOT, 'dist'), contentDir, siteUrl = process.env.SITE_URL || 'https://ceo539.github.io/hora_web/'} = {}) {
  if (!siteUrl.endsWith('/')) siteUrl += '/';
  const h = loadHora();
  const LIB = h.get('LIB_SETS');
  const data = {}, counts = {};
  SET_ORDER.forEach(s => {
    const all = readContent(s, contentDir);
    data[s] = {};
    LIB[s].items().forEach(k => { if (all[k] && all[k].text && all[k].status !== 'hidden') data[s][k] = all[k]; });
    counts[s] = Object.keys(data[s]).length;
  });

  fs.rmSync(out, {recursive: true, force: true});
  const write = (rel, text) => { const p = path.join(out, rel); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, text); };
  for (const f of ['app.js', 'md.js', 'style.css']) write(f, fs.readFileSync(path.join(ROOT, 'site', f), 'utf8'));
  write('engine/hora.js', browserBundle());
  write('.nojekyll', '');

  const urls = [siteUrl];
  write('index.html', layout({title: SITE_NAME, desc: 'ตั้งดวงจีนสี่เสา (八字 ปาจื้อ) ฟรี คำนวณทันทีในเบราว์เซอร์ พร้อมคำอ่านพื้นดวงตามธาตุตัวเองและฤดูเกิด 120 แบบ และเสาวันเกิด 60 แบบ',
    body: homeBody(h, data, counts), canonical: siteUrl}));

  for (const s of SET_ORDER) {
    const items = LIB[s].items().filter(k => data[s][k]);
    // หน้าแรกใช้แค่ชื่อ + ข้อความ (ไม่ต้องดึงข้อเท็จจริง/สถิติ)
    const mini = {};
    items.forEach(k => { mini[k] = {title: data[s][k].title, text: data[s][k].text, reviewed: !!data[s][k].reviewed, url: SETS[s].dir + '/' + slugOf(k) + '/'}; });
    write('data/' + s + '.json', JSON.stringify(mini));
    items.forEach((k, i) => {
      const e = data[s][k];
      const related = [];
      if (s === 'dm-season') {
        // เสาวันเกิดที่ก้านเดียวกัน (มีคำอ่านแล้ว)
        Object.keys(data['day-pillar']).filter(p => p[0] === k[0]).slice(0, 6).forEach(p => related.push({set: 'day-pillar', key: p, label: '日柱'}));
      } else {
        Object.keys(data['dm-season']).filter(d => d[0] === k[0]).slice(0, 6).forEach(d => related.push({set: 'dm-season', key: d, label: 'เดือน ' + d[2]}));
      }
      const url = siteUrl + SETS[s].dir + '/' + slugOf(k) + '/';
      urls.push(url);
      write(SETS[s].dir + '/' + slugOf(k) + '/index.html', layout({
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
  return {out, counts, pages: urls.length, hora: horaCommit()};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = build();
  console.log('สร้าง ' + r.out + ' · ' + r.pages + ' หน้า · 日主×月令 ' + r.counts['dm-season'] + '/120 · 日柱 ' + r.counts['day-pillar'] + '/60 · hora ' + r.hora);
}
