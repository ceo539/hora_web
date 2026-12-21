// ของใช้ร่วมของหน้าเว็บ (หน้าแรก · ดูดวงคู่ · เบอร์โทร) — ดึงชิ้นคำอ่าน data/<set>/<slug>.json แล้วแสดงแบบพับได้
// root = ทางกลับไปรากเว็บจากหน้านั้น ('' = หน้าแรก · '../' = หน้าใต้โฟลเดอร์)
import {escapeHtml as esc, renderMd} from './md.js';
import {dataUrl} from './slug.js';

export {esc};
export const ELEM_CLASS = {'木': 'wood', '火': 'fire', '土': 'earth', '金': 'metal', '水': 'water'};
// ธาตุภาษาไทย → class สี (ใช้กับผลที่ตัวคำนวณส่งมาเป็นชื่อไทย)
export const ELEM_TH_CLASS = {'ไม้': 'wood', 'ไฟ': 'fire', 'ดิน': 'earth', 'ทอง': 'metal', 'น้ำ': 'water'};

// ดวงที่กรอกล่าสุด (เก็บในเบราว์เซอร์นี้เท่านั้น) — หน้าดูดวงคู่/เบอร์โทรใช้ต่อได้โดยไม่ต้องกรอกใหม่
export const STORE = 'hora_web:last';
export function storage(key) {
  return {
    get() { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } },
    set(v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }
  };
}
// ค่าในฟอร์ม → person ของ HoraLib (ไม่ส่ง system = ระบบเดียวตามค่าเริ่มต้นของตัวคำนวณ)
export const toPerson = v => ({birthDate: v.date, birthTime: v.notime ? '' : v.time, gender: v.gender});
export const apiError = e => esc(String(e && e.message || e).replace(/^Hora API:\s*/, ''));

export function makeReader(root = '') {
  const cache = {};
  const load = (set, key) => {
    const url = root + dataUrl(set, key);
    if (!cache[url]) cache[url] = fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null);
    return cache[url];
  };
  const card = (e, open, title) => `<details class="card reading"${open ? ' open' : ''}><summary>${esc(title || e.title)}</summary>` +
    `<div class="body">${renderMd(e.text)}<p><a href="${esc(root + e.url)}">เปิดหน้าคำอ่านนี้ ›</a></p></div></details>`;
  // groups = [{title, items: [{set, key, label?}], open?}] → HTML ทั้งหมด (ชิ้นที่ยังไม่มีข้อความ = "กำลังจัดทำ")
  async function groupsHtml(groups) {
    const got = await Promise.all(groups.map(g => Promise.all(g.items.map(x => load(x.set, x.key).then(e => ({...x, e}))))));
    let missing = 0;
    const html = groups.map((g, gi) => {
      const have = got[gi].filter(x => x.e);
      missing += got[gi].length - have.length;
      if (!have.length) return '';
      return `<section class="group"><h2>${esc(g.title)}</h2>${have.map(x => card(x.e, g.open || have.length === 1, x.label)).join('')}</section>`;
    }).join('');
    return (html || '<p class="muted">คำอ่านกำลังจัดทำ</p>') +
      (missing ? `<p class="muted">อีก ${missing} หัวข้อกำลังจัดทำ</p>` : '');
  }
  return {load, card, groupsHtml};
}

// แถบสัดส่วน 0–100 · cls = class สี
export const meter = (pct, cls = '') => `<div class="meter"><i class="${cls}" style="width:${Math.max(2, Math.min(100, pct))}%"></i></div>`;

// ฟอร์มวันเกิดชุดเดียว (ชื่อช่องมี prefix เพื่อใส่หลายคนในฟอร์มเดียวได้) — อ่าน/เติมค่า
export function readPerson(form, p = '') {
  return {date: form[p + 'date'].value, time: form[p + 'time'].value, notime: form[p + 'notime'].checked, gender: form[p + 'gender'].value};
}
export function fillPerson(form, v, p = '') {
  if (!v || !v.date) return;
  form[p + 'date'].value = v.date;
  form[p + 'time'].value = v.time || '';
  form[p + 'notime'].checked = !!v.notime;
  form[p + 'time'].disabled = !!v.notime;
  form[p + 'gender'].value = v.gender === 'หญิง' ? 'หญิง' : 'ชาย';
}
export function wireNoTime(form, p = '') {
  form[p + 'notime'].addEventListener('change', () => { form[p + 'time'].disabled = form[p + 'notime'].checked; });
}
