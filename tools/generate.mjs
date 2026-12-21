// สร้างคำอ่านที่ยังขาดด้วย Local AI (vLLM / OpenAI-compatible) แล้วเก็บลง content/<set>.json
//
// รันบนเครื่องที่มี Local AI (เช่น WSL ของเครื่อง RTX 3090):
//   node tools/generate.mjs                         → ทำทุกชิ้นที่ยังไม่มี (ทำต่อจากเดิมได้เสมอ)
//   node tools/generate.mjs --set day-pillar --limit 5
//   node tools/generate.mjs --set dm,flow-year       → หลายชุด (คั่นด้วยจุลภาค)
//   node tools/generate.mjs --redo 甲-寅             → สร้างชิ้นนี้ใหม่
// แล้ว commit + push content/ → GitHub Pages อัปเดตเอง
//
// ตั้งค่าด้วย env (ไม่ต้องใส่รหัสลงไฟล์):
//   LOCAL_LLM_URL      ค่าเริ่มต้น http://localhost:8000   (เรียกในเครื่องตรง ๆ ไม่ต้องผ่าน Tailscale)
//   LOCAL_LLM_MODEL    ค่าเริ่มต้น base
//   LOCAL_LLM_API_KEY  ถ้า vLLM ตั้ง --api-key ไว้
//
// ข้อเท็จจริงและ prompt มาจาก hora/src/library.js ตัวเดียวกับที่ hora (Apps Script) ใช้ → ผลแบบเดียวกัน
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadHora, readContent, writeContent, bkkStamp, SET_ORDER} from './lib.mjs';
import {thaiOnly, foreignBits} from './thai.mjs';

export const MAX_TOKENS = 3000;     // ต่อการเรียก 1 ครั้ง ยาวกว่านี้ให้เขียนต่อ (เหมือน hora)
export const MAX_CONTINUE = 3;

function parseArgs(argv) {
  const a = {set: null, limit: Infinity, redo: [], dir: undefined};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--set') { a.set = v; i++; }
    else if (k === '--limit') { a.limit = Number(v); i++; }
    else if (k === '--redo') { a.redo.push(v); i++; }
    else if (k === '--content') { a.dir = v; i++; }
    else throw new Error('ไม่รู้จัก ' + k);
  }
  return a;
}

async function chat(conf, messages) {
  const res = await fetch(conf.url + '/v1/chat/completions', {
    method: 'POST',
    headers: Object.assign({'Content-Type': 'application/json'}, conf.key ? {Authorization: 'Bearer ' + conf.key} : {}),
    body: JSON.stringify({model: conf.model, messages, temperature: 0.7, max_tokens: MAX_TOKENS, stream: false})
  });
  const body = await res.text();
  if (!res.ok) throw new Error('Local AI ' + res.status + ': ' + body.slice(0, 300));
  const j = JSON.parse(body);
  const c = (j.choices || [])[0] || {};
  return {text: (c.message && c.message.content) || '', finish: c.finish_reason || 'stop', model: j.model || conf.model,
    tokens: (j.usage && j.usage.completion_tokens) || 0};
}

// เรียกครั้งแรก + เขียนต่อเมื่อถูกตัด (ใช้ตัวช่วยต่อข้อความชุดเดียวกับ hora)
export async function readOne(hora, conf, prompt) {
  const contPrompt = hora.get('localContinuePrompt_'), join = hora.get('joinContinuation_'), clean = hora.get('cleanLocalAIText_');
  let r = await chat(conf, [{role: 'user', content: prompt}]);
  let text = clean(r.text), finish = r.finish, tokens = r.tokens, continued = 0;
  while (finish === 'length' && continued < MAX_CONTINUE) {
    r = await chat(conf, [
      {role: 'user', content: prompt},
      {role: 'assistant', content: '…' + text.slice(-1200)},
      {role: 'user', content: contPrompt(text)}
    ]);
    continued++;
    tokens += r.tokens;
    text = join(text, clean(r.text));
    finish = r.finish;
  }
  return {text, model: r.model, tokens, continued, status: finish === 'length' ? 'cut' : 'done'};
}

export async function generate(opts = {}, log = console.log) {
  const conf = {
    url: (opts.url || process.env.LOCAL_LLM_URL || 'http://localhost:8000').replace(/\/+$/, ''),
    model: opts.model || process.env.LOCAL_LLM_MODEL || 'base',
    key: opts.key !== undefined ? opts.key : process.env.LOCAL_LLM_API_KEY || ''
  };
  const hora = loadHora();
  const SETS = hora.get('LIB_SETS');
  const sets = opts.set ? String(opts.set).split(',').map(x => x.trim()).filter(Boolean) : SET_ORDER;
  sets.forEach(s => { if (!SETS[s]) throw new Error('ไม่รู้จักชุด ' + s + ' (มี ' + SET_ORDER.join(', ') + ')'); });
  const redo = new Set(opts.redo || []);
  let done = 0, todo = 0;
  for (const setKey of sets) {
    const data = readContent(setKey, opts.dir);
    todo += SETS[setKey].items().filter(k => !data[k] || redo.has(k)).length;
  }
  todo = Math.min(todo, opts.limit ?? Infinity);
  log('📚 ต้องสร้าง ' + todo + ' ชิ้น (' + sets.join(', ') + ')');
  for (const setKey of sets) {
    const set = SETS[setKey], items = set.items();
    const data = readContent(setKey, opts.dir);
    for (const key of items) {
      if (done >= (opts.limit ?? Infinity)) return done;
      if (data[key] && !redo.has(key)) continue;
      const facts = set.facts(key);
      const t0 = Date.now();
      const r = await readOne(hora, conf, set.prompt(key, facts));
      const seconds = Math.round((Date.now() - t0) / 1000);
      const text = thaiOnly(r.text);   // เว็บเป็นภาษาไทยล้วน: ตัด/แปลคำอังกฤษที่ AI ใส่มา
      const left = foreignBits(text);
      data[key] = {title: set.title(key), status: r.status, text, facts, model: r.model, tokens: r.tokens,
        continued: r.continued, seconds, updated: bkkStamp(), reviewed: false};
      writeContent(setKey, data, items, opts.dir);   // บันทึกทุกชิ้น → หยุดกลางทางก็ไม่เสียงาน
      done++;
      log('✅ [' + done + '/' + todo + '] ' + setKey + ' ' + key + ' · ' + r.text.length + ' ตัวอักษร · ' + seconds + ' วิ' + (r.status === 'cut' ? ' · ⚠️ ถูกตัด' : '') +
        (left.length ? ' · ⚠️ ยังมีคำต่างภาษา ' + left.length + ' จุด: ' + left.slice(0, 3).join(' / ') + ' (แก้มือ หรือเพิ่มคำใน tools/thai.mjs แล้วรัน node tools/thai.mjs)' : ''));
    }
  }
  return done;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = parseArgs(process.argv.slice(2));
  generate(a).then(n => console.log('เสร็จ ' + n + ' ชิ้น'), e => {
    console.error('❌ ' + e.message + (/fetch failed|ECONNREFUSED/.test(e.message + (e.cause && e.cause.code)) ? ' — Local AI เปิดอยู่ไหม? (LOCAL_LLM_URL)' : ''));
    process.exit(1);
  });
}
