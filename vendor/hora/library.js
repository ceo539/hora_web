// ====================== 📚 คลังคำอ่านพื้นดวง (สร้างล่วงหน้าด้วย Local AI · เก็บในชีต) ======================
// ชุดที่ 1: 日主 × 月令 = 10 × 12 = 120 แบบ (ธาตุตัวเองเกิดในฤดูไหน → นิสัยพื้นฐาน แนวโน้มดวงแข็ง/อ่อน ธาตุที่มักต้องการ)
// ชุดที่ 2: 日柱 = 60 แบบ (เสาวันเกิด → นิสัยเฉพาะตัว ตำแหน่งคู่ครอง)
// ใช้เป็นฐานข้อมูลคำอ่าน/หน้าเว็บ SEO ภายหลัง — ทุกชิ้นควรมีคนตรวจก่อนใช้จริง (คอลัมน์ reviewed)
//
// วิธีใช้ (ใน Apps Script editor): รัน startLibraryBuild → สร้างชีต + ตั้งเวลา libraryTick ทุก 5 นาที แล้วเริ่มทำทันที
//   แต่ละรอบทำได้ราว 4–8 ชิ้น (Apps Script จำกัด 6 นาที/ครั้ง) · ครบทุกชิ้นแล้ว trigger ลบตัวเอง
//   ดูความคืบหน้า: libraryStatus · หยุด: stopLibraryBuild · สร้างชิ้นไหนใหม่: แก้ status ในชีตเป็น pending
// เรียก Local AI ตรง (callLocalAI_) ไม่สลับไป Gemini — เครื่องปิด = รอบนั้นหยุด รอบถัดไปลองใหม่เอง

const LIB_SHEET_PROP = 'LIBRARY_SHEET_ID';
const LIB_HEADERS = ['key', 'title', 'status', 'text', 'model', 'tokens', 'chars', 'continued', 'seconds', 'attempts', 'updated', 'error', 'facts', 'reviewed'];
const LIB_COL = {};
LIB_HEADERS.forEach(function(h, i){ LIB_COL[h] = i; });
const LIB_START_BUDGET_MS = 150000;   // ไม่เริ่มชิ้นใหม่หลังใช้เวลาไปเท่านี้ (ชิ้นสุดท้ายยาวสุด ~3 นาที → รวมไม่เกิน 6 นาที)
const LIB_MAX_TOKENS = 3000;          // ต่อการเรียก 1 ครั้ง (~45 วิที่ 65 tok/s) ยาวกว่านี้ให้เขียนต่อ
const LIB_MAX_CONTINUE = 3;
const LIB_MAX_ATTEMPTS = 3;           // ล้มเกินนี้ = ข้าม (status error) จนกว่าจะแก้เป็น pending เอง
const LIB_TICK_MINUTES = 5;           // รอบละ ≤ ~5.5 นาที (LockService กันรอบซ้อน) · Apps Script รับ 1/5/10/15/30
const LIB_TICK_PROP = 'LIBRARY_TICK_MINUTES';   // ช่วงเวลาของ trigger ที่ตั้งไว้ → เปลี่ยน LIB_TICK_MINUTES แล้ว trigger เดิมย้ายตามเองในรอบถัดไป
const LIB_SEASON = {
  '寅': 'ต้นฤดูใบไม้ผลิ', '卯': 'กลางฤดูใบไม้ผลิ', '辰': 'ปลายฤดูใบไม้ผลิ (เดือนดิน)',
  '巳': 'ต้นฤดูร้อน', '午': 'กลางฤดูร้อน', '未': 'ปลายฤดูร้อน (เดือนดิน)',
  '申': 'ต้นฤดูใบไม้ร่วง', '酉': 'กลางฤดูใบไม้ร่วง', '戌': 'ปลายฤดูใบไม้ร่วง (เดือนดิน)',
  '亥': 'ต้นฤดูหนาว', '子': 'กลางฤดูหนาว', '丑': 'ปลายฤดูหนาว (เดือนดิน)'
};

// ---------- รายการของแต่ละชุด ----------
const LIB_SETS = {
  'dm-season': {
    tab: '日主×月令', label: '日主 × 月令 (ธาตุตัวเอง × ฤดูเกิด)',
    items: function(){
      const out = [];
      STEMS.forEach(function(s){ BRANCH.forEach(function(b){ out.push(s + '-' + b); }); });
      return out;
    },
    title: function(key){ const s = key[0], b = key[2]; return '日主 ' + s + ' (' + STEM_TH[s] + ') เกิดเดือน ' + b + ' (' + BRANCH_TH[b] + ' · ' + LIB_SEASON[b] + ')'; },
    facts: function(key){ return libDmSeasonFacts_(key[0], key[2]); },
    prompt: function(key, facts){ return libDmSeasonPrompt_(key, facts); }
  },
  'day-pillar': {
    tab: '日柱', label: '日柱 (เสาวันเกิด 60 แบบ)',
    items: function(){
      const out = [];
      for (let i = 0; i < 60; i++) out.push(STEMS[i % 10] + BRANCH[i % 12]);
      return out;
    },
    title: function(key){ return '日柱 ' + key + ' (' + STEM_TH[key[0]] + ' · ' + BRANCH_TH[key[1]] + ')'; },
    facts: function(key){ return libDayPillarFacts_(key); },
    prompt: function(key, facts){ return libDayPillarPrompt_(key, facts); }
  }
};
const LIB_ORDER = ['dm-season', 'day-pillar'];

// ราศีแฝงพร้อม 十神 เทียบ日主
function libHiddenLine_(dayStem, branch){
  return HIDDEN[branch].map(function(h, i){
    const g = tenGodKey(dayStem, h);
    return h + ' (' + STEM_TH[h] + (i === 0 ? ' · ชี่หลัก' : '') + ') = ' + g + ' ' + TEN_GOD_INFO[g].th + ' — ' + TEN_GOD_INFO[g].meaning;
  }).join('\n  ');
}

function libDmSeasonFacts_(s, b){
  const e = STEM_ELEM[s], me = BRANCH_ELEM[b], st = seasonState(e, b);
  const strongish = st === '旺' || st === '相';
  const lines = [
    '日主 (ธาตุตัวเอง): ' + s + ' ธาตุ' + ELEM_TH[e] + (STEM_YANG[s] ? ' หยาง (+)' : ' หยิน (-)'),
    '月令 (ราศีเดือนเกิด): ' + b + ' เดือน' + BRANCH_TH[b] + ' · ' + LIB_SEASON[b] + ' · ธาตุประจำเดือน ' + ELEM_TH[me],
    'สถานะธาตุ' + ELEM_TH[e] + 'ในฤดูนี้: ' + st + ' — ' + SEASON_TH[st] +
      (strongish ? ' → 得令 (ได้ฤดู) มีแนวโน้มดวงแข็ง' : ' → 失令 (ไม่ได้ฤดู) มีแนวโน้มดวงอ่อน'),
    'ราศีแฝงในเดือนเกิด (藏干) เทียบ日主:\n  ' + libHiddenLine_(s, b)
  ];
  if (['亥', '子', '丑'].indexOf(b) >= 0) lines.push('調候 (ปรับอากาศ): เกิดฤดูหนาว — ดวงมักต้องการไฟให้ความอบอุ่น');
  if (['巳', '午', '未'].indexOf(b) >= 0) lines.push('調候 (ปรับอากาศ): เกิดฤดูร้อน — ดวงมักต้องการน้ำให้ความชุ่มชื้น');
  lines.push('ธาตุที่มักเป็นคุณ (ถ้าดวงแข็งตามแนวโน้ม): ' + (strongish
    ? ELEM_TH[GEN[e]] + ' (ระบายออก) · ' + ELEM_TH[CTRL[e]] + ' (ทรัพย์) · ' + ELEM_TH[Object.keys(CTRL).filter(function(x){ return CTRL[x] === e; })[0]] + ' (ควบคุม)'
    : ELEM_TH[e] + ' (เพื่อน/ตัวเอง) · ' + ELEM_TH[Object.keys(GEN).filter(function(x){ return GEN[x] === e; })[0]] + ' (ผู้อุปถัมภ์)'));
  return lines.join('\n');
}

function libDayPillarFacts_(p){
  const s = p[0], b = p[1], e = STEM_ELEM[s], be = BRANCH_ELEM[b], ny = nayin(p), kw = kongWang(p);
  const rel = be === e ? 'ราศีธาตุเดียวกับก้าน (坐比劫 — มั่นใจในตัวเอง)'
    : GEN[be] === e ? 'ราศีผลิตก้าน (坐印 — มีแรงหนุนในตัว)'
    : GEN[e] === be ? 'ก้านผลิตราศี (坐食傷 — ถ่ายพลังออกเป็นความคิด/ผลงาน)'
    : CTRL[e] === be ? 'ก้านข่มราศี (坐財 — ทรัพย์อยู่ใกล้ตัว)'
    : 'ราศีข่มก้าน (坐官殺 — มีแรงกดดัน/วินัยในตัว)';
  return [
    '日柱: ' + p + ' · ก้าน ' + s + ' ธาตุ' + ELEM_TH[e] + (STEM_YANG[s] ? ' หยาง' : ' หยิน') + ' · ราศี ' + b + ' (' + BRANCH_TH[b] + ') ธาตุ' + ELEM_TH[be],
    'ความสัมพันธ์ก้าน–ราศี: ' + rel,
    '日支 = 夫妻宮 (ตำแหน่งคู่ครอง) มีราศีแฝง:\n  ' + libHiddenLine_(s, b),
    '納音: ' + ny.name + ' (' + ny.th + ') ธาตุ' + ny.elemTh,
    '空亡 ของเสานี้: ' + kw.join(' ') + ' (' + kw.map(function(x){ return BRANCH_TH[x]; }).join(', ') + ')'
  ].join('\n');
}

const LIB_RULES = '━━━ ข้อกำหนด ━━━\n' +
  '- ภาษาไทย อ่านง่าย อบอุ่น ใช้หัวข้อ **ตัวหนา** ตามลำดับที่กำหนด และ - เป็น bullet ได้\n' +
  '- ศัพท์จีนอ้างเฉพาะที่ให้ไว้ในข้อมูล ห้ามแต่งก้าน/ราศี/十神/神煞 เพิ่ม และห้ามขัดกับข้อมูล\n' +
  '- นี่เป็น "พื้นดวง" ของคนกลุ่มนี้ ผลจริงของแต่ละคนขึ้นกับเสาอื่นด้วย — เขียนเป็นแนวโน้ม ไม่ฟันธง\n' +
  '- ไม่ทักทาย ไม่พูดถึงตัวเองว่าเป็น AI · ยาวราว 700–1,000 คำ · ปิดท้ายด้วยประโยคสั้น ๆ ว่าเป็นความเชื่อประกอบการตัดสินใจ';

function libDmSeasonPrompt_(key, facts){
  return 'คุณเป็น "ซินแสหมู" ผู้เชี่ยวชาญ BaZi (ดวงจีนสี่เสา) เขียนคำอ่าน "พื้นดวง" สำหรับคนที่' + LIB_SETS['dm-season'].title(key) + '\n\n' +
    '━━━ ข้อมูลที่ระบบคำนวณแล้ว ━━━\n' + facts + '\n\n' +
    '━━━ หัวข้อ ━━━\n' +
    '**1. ภาพรวมตัวตน** — ธาตุ' + ELEM_TH[STEM_ELEM[key[0]]] + 'นี้ในฤดูนี้เป็นอย่างไร (เปรียบเทียบให้เห็นภาพ)\n' +
    '**2. นิสัย จุดแข็ง จุดอ่อน**\n' +
    '**3. แนวโน้มดวงแข็ง/อ่อน และธาตุที่มักเป็นคุณ** — อธิบายจากสถานะในฤดู ราศีแฝง และ 調候 (ถ้ามี)\n' +
    '**4. การงานและอาชีพที่เหมาะ**\n**5. การเงิน**\n**6. ความรักและความสัมพันธ์**\n' +
    '**7. สุขภาพ** — อวัยวะตามธาตุที่ควรดูแล\n**8. คำแนะนำเสริมดวง** — สี ทิศ กิจกรรม ตามธาตุที่มักเป็นคุณ\n\n' + LIB_RULES;
}

function libDayPillarPrompt_(key, facts){
  return 'คุณเป็น "ซินแสหมู" ผู้เชี่ยวชาญ BaZi (ดวงจีนสี่เสา) เขียนคำอ่านสำหรับคนที่เกิดวัน' + LIB_SETS['day-pillar'].title(key) + '\n\n' +
    '━━━ ข้อมูลที่ระบบคำนวณแล้ว ━━━\n' + facts + '\n\n' +
    '━━━ หัวข้อ ━━━\n' +
    '**1. ภาพรวมของคนเกิดวัน ' + key + '** — ภาพเปรียบของก้านบนราศีนี้\n' +
    '**2. นิสัยเด่นและจุดที่ควรระวัง** — จากความสัมพันธ์ก้าน–ราศี\n' +
    '**3. ความรักและคู่ครอง** — จาก 日支 (ตำแหน่งคู่ครอง) และ 十神 ของราศีแฝง\n' +
    '**4. การงานและการเงิน**\n**5. 納音 และ 空亡 ของเสานี้** — ความหมายโดยย่อ\n**6. คำแนะนำในการใช้ชีวิต**\n\n' + LIB_RULES;
}

// ---------- ชีต ----------
function libSpreadsheet_(){
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(LIB_SHEET_PROP);
  if (id){
    try { return SpreadsheetApp.openById(id); }
    catch (e){ throw new Error('เปิดชีตคลังคำอ่านไม่ได้ (' + LIB_SHEET_PROP + '=' + id + '): ' + e.message); }
  }
  const ss = SpreadsheetApp.create('ซินแสหมู — คลังคำอ่านพื้นดวง');
  props.setProperty(LIB_SHEET_PROP, ss.getId());
  return ss;
}

// แท็บของชุด + เติมแถวที่ยังไม่มี (status pending) → คืน {sheet, rows}
function libSheet_(ss, setKey){
  const set = LIB_SETS[setKey];
  let sh = ss.getSheetByName(set.tab);
  if (!sh){
    const first = ss.getSheets()[0];
    const tabs = LIB_ORDER.map(function(k){ return LIB_SETS[k].tab; });
    // ชีตใหม่มีแท็บว่าง "Sheet1" ติดมา → ใช้เป็นแท็บแรกแทนการสร้างเพิ่ม
    sh = (first && first.getLastRow() === 0 && tabs.indexOf(first.getName()) < 0) ? first.setName(set.tab) : ss.insertSheet(set.tab);
    sh.getRange(1, 1, 1, LIB_HEADERS.length).setValues([LIB_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  const last = sh.getLastRow();
  const rows = last > 1 ? sh.getRange(2, 1, last - 1, LIB_HEADERS.length).getValues() : [];
  const have = {};
  rows.forEach(function(r){ have[String(r[0])] = 1; });
  const add = set.items().filter(function(k){ return !have[k]; }).map(function(k){
    const r = LIB_HEADERS.map(function(){ return ''; });
    r[LIB_COL.key] = k; r[LIB_COL.title] = set.title(k); r[LIB_COL.status] = 'pending'; r[LIB_COL.attempts] = 0;
    return r;
  });
  if (add.length){
    sh.getRange(rows.length + 2, 1, add.length, LIB_HEADERS.length).setValues(add);
    Array.prototype.push.apply(rows, add);
  }
  return {sheet: sh, rows: rows};
}

function libStamp_(){
  const d = bkkNow();
  const p = function(n){ return (n < 10 ? '0' : '') + n; };
  return bkkY(d) + '-' + p(bkkM(d) + 1) + '-' + p(bkkD(d)) + ' ' + p(bkkH(d)) + ':' + p(bkkMin(d));
}

// เครื่อง Local AI ยังตอบอยู่ไหม (เช็ค /v1/models สั้น ๆ) — แยก "เครื่องปิด" ออกจาก "ชิ้นนี้มีปัญหา"
function libLocalAlive_(){
  try {
    const key = aiProp_('LOCAL_LLM_API_KEY');
    const res = UrlFetchApp.fetch(getSecret_('LOCAL_LLM_URL').replace(/\/+$/, '') + '/v1/models', {
      headers: key ? {Authorization: 'Bearer ' + key} : {}, muteHttpExceptions: true
    });
    return res.getResponseCode() === 200;
  } catch (e){
    return false;
  }
}

// ---------- ทำงาน ----------
/** ▶ เริ่มสร้างคลังคำอ่าน: สร้างชีต + ตั้งเวลา libraryTick ทุก 5 นาที แล้วเริ่มรอบแรกทันที */
function startLibraryBuild(){
  const ss = libSpreadsheet_();
  LIB_ORDER.forEach(function(k){ libSheet_(ss, k); });
  libEnsureTrigger_();
  Logger.log('📚 คลังคำอ่าน: ' + ss.getUrl() + ' · ตั้งเวลา libraryTick ทุก ' + LIB_TICK_MINUTES + ' นาทีแล้ว');
  return libraryTick().status;
}

// มี trigger libraryTick ทุก LIB_TICK_MINUTES นาทีอยู่ตัวเดียว (ช่วงเวลาไม่ตรง = ลบแล้วตั้งใหม่)
function libEnsureTrigger_(){
  const props = PropertiesService.getScriptProperties();
  const mine = ScriptApp.getProjectTriggers().filter(function(t){ return t.getHandlerFunction() === 'libraryTick'; });
  if (mine.length === 1 && props.getProperty(LIB_TICK_PROP) === String(LIB_TICK_MINUTES)) return;
  mine.forEach(function(t){ ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('libraryTick').timeBased().everyMinutes(LIB_TICK_MINUTES).create();
  props.setProperty(LIB_TICK_PROP, String(LIB_TICK_MINUTES));
}

/** ⏱️ ทำชิ้นที่ยังไม่เสร็จจนใกล้หมดเวลา (trigger เรียกทุก 5 นาที) · ครบแล้วลบ trigger เอง */
function libraryTick(){
  const lock = typeof LockService !== 'undefined' ? LockService.getScriptLock() : null;
  if (lock && !lock.tryLock(1000)){ Logger.log('📚 มีรอบอื่นทำงานอยู่ — ข้าม'); return {done: 0, stopped: 'locked'}; }
  const t0 = Date.now();
  let done = 0, stopped = '';
  try {
    const ss = libSpreadsheet_();
    outer:
    for (let si = 0; si < LIB_ORDER.length; si++){
      const setKey = LIB_ORDER[si], set = LIB_SETS[setKey];
      const tab = libSheet_(ss, setKey);
      const valid = {};
      set.items().forEach(function(k){ valid[k] = 1; });
      for (let i = 0; i < tab.rows.length; i++){
        const r = tab.rows[i];
        const st = String(r[LIB_COL.status]);
        if (st === 'done' || st === 'cut' || (st === 'error' && Number(r[LIB_COL.attempts]) >= LIB_MAX_ATTEMPTS)) continue;
        if (!valid[String(r[LIB_COL.key])]) continue;   // แถวที่พิมพ์เพิ่มเองในชีต
        if (Date.now() - t0 > LIB_START_BUDGET_MS){ stopped = 'time'; break outer; }
        const key = String(r[LIB_COL.key]);
        const facts = set.facts(key);
        const t1 = Date.now();
        r[LIB_COL.facts] = facts;
        try {
          const res = callLocalAI_(set.prompt(key, facts), {temperature: 0.7, maxTokens: LIB_MAX_TOKENS, maxContinue: LIB_MAX_CONTINUE});
          r[LIB_COL.attempts] = Number(r[LIB_COL.attempts] || 0) + 1;
          r[LIB_COL.status] = res.finish === 'length' ? 'cut' : 'done';
          r[LIB_COL.text] = res.text;
          r[LIB_COL.model] = res.model;
          r[LIB_COL.tokens] = res.tokens || 0;
          r[LIB_COL.chars] = res.text.length;
          r[LIB_COL.continued] = res.continued || 0;
          r[LIB_COL.error] = '';
          done++;
        } catch (e){
          // เครื่องปิด/เน็ตหลุด = ไม่นับเป็นความผิดของชิ้นนี้ (ไม่งั้นปิดเครื่องข้ามคืนจะเผาทุกชิ้นจนข้าม)
          const alive = libLocalAlive_();
          if (alive) r[LIB_COL.attempts] = Number(r[LIB_COL.attempts] || 0) + 1;
          r[LIB_COL.status] = alive ? 'error' : (String(r[LIB_COL.status]) || 'pending');
          r[LIB_COL.error] = (alive ? '' : '[เครื่องไม่ตอบ] ') + String(e && e.message || e).slice(0, 300);
          stopped = alive ? 'error' : 'offline';
        }
        r[LIB_COL.seconds] = Math.round((Date.now() - t1) / 1000);
        r[LIB_COL.updated] = libStamp_();
        tab.sheet.getRange(i + 2, 1, 1, LIB_HEADERS.length).setValues([r]);
        if (stopped) break outer;   // ล้ม → หยุดรอบนี้ รอบถัดไปลองใหม่
      }
    }
    const s = libraryStatus();
    Logger.log('📚 รอบนี้เสร็จ ' + done + ' ชิ้น · ' + s.summary + (stopped === 'offline' ? ' · ⚠️ Local AI ไม่ตอบ (เครื่องปิด?) — รอบหน้าลองใหม่' : stopped === 'error' ? ' · ⚠️ ชิ้นนี้ล้ม — รอบหน้าลองใหม่' : ''));
    if (!s.remaining){ stopLibraryBuild(); s.running = false; }
    else if (s.running) libEnsureTrigger_();   // trigger ที่ตั้งด้วยช่วงเวลาเก่า → ย้ายเป็นช่วงใหม่
    return {done: done, stopped: stopped, status: s};
  } finally {
    if (lock) lock.releaseLock();
  }
}

/** 📊 ความคืบหน้า */
function libraryStatus(){
  const ss = libSpreadsheet_();
  let remaining = 0;
  const sets = LIB_ORDER.map(function(k){
    const t = libSheet_(ss, k);
    const c = {pending: 0, done: 0, cut: 0, error: 0};
    t.rows.forEach(function(r){
      const st = String(r[LIB_COL.status]);
      c[st] = (c[st] || 0) + 1;
      if (st === 'pending' || (st === 'error' && Number(r[LIB_COL.attempts]) < LIB_MAX_ATTEMPTS)) remaining++;
    });
    return {key: k, label: LIB_SETS[k].label, total: t.rows.length, done: c.done, cut: c.cut, pending: c.pending, error: c.error};
  });
  const out = {
    url: ss.getUrl(), remaining: remaining, sets: sets,
    running: ScriptApp.getProjectTriggers().some(function(t){ return t.getHandlerFunction() === 'libraryTick'; }),
    summary: sets.map(function(s){ return s.label + ' ' + s.done + '/' + s.total + (s.cut ? ' (ถูกตัด ' + s.cut + ')' : '') + (s.error ? ' (ล้ม ' + s.error + ')' : ''); }).join(' · ')
  };
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

/** ⏹ หยุดตั้งเวลา (ชิ้นที่เสร็จแล้วยังอยู่ในชีต) */
function stopLibraryBuild(){
  ScriptApp.getProjectTriggers().forEach(function(t){
    if (t.getHandlerFunction() === 'libraryTick') ScriptApp.deleteTrigger(t);
  });
  Logger.log('📚 หยุดตั้งเวลา libraryTick แล้ว');
}

/** อ่านคำอ่านที่สร้างแล้ว (ไว้ใช้ในคำอ่าน/หน้าเว็บภายหลัง) — คืน '' ถ้ายังไม่มี */
function getLibraryText(setKey, key){
  if (!LIB_SETS[setKey]) throw new Error('ไม่รู้จักชุด ' + setKey);
  const t = libSheet_(libSpreadsheet_(), setKey);
  const r = t.rows.filter(function(x){ return String(x[LIB_COL.key]) === key; })[0];
  return r && String(r[LIB_COL.status]) === 'done' ? String(r[LIB_COL.text]) : '';
}
