// ====================== วิเคราะห์เพิ่มเติม: 納音 · 空亡 · 神煞 · สมดุลธาตุ · แรง 日主 ถ่วงฤดูกาล ======================
// ข้อมูลชั้นลึกที่ซินแสใช้ประกอบการอ่าน — เป็นข้อมูล "เพิ่ม" แสดงคู่กับการวิเคราะห์เดิมและส่งให้ AI
// ไม่เปลี่ยนกฎจัดประเภทฤกษ์/ธาตุเสริม-ระวังเดิม (analyzeDayMaster) เพื่อให้ผลเดิมที่ผู้ใช้คุ้นเคยคงที่
// ใช้ค่าคงที่ร่วมจาก code.js: STEMS BRANCH STEM_ELEM BRANCH_ELEM HIDDEN GEN CTRL ELEM_TH STEM_YANG

// ---------- 納音 (นาอิม) — 60 กะจื้อ จับคู่ทีละ 2 เป็น 30 ชื่อ ----------
const NAYIN_NAMES = [
  ['海中金','ทองในทะเล'],     ['爐中火','ไฟในเตา'],        ['大林木','ไม้ป่าใหญ่'],     ['路旁土','ดินริมทาง'],      ['劍鋒金','ทองคมดาบ'],
  ['山頭火','ไฟยอดเขา'],      ['澗下水','น้ำลำธาร'],       ['城頭土','ดินกำแพงเมือง'],  ['白蠟金','ทองขี้ผึ้งขาว'],  ['楊柳木','ไม้หลิว'],
  ['泉中水','น้ำพุ'],         ['屋上土','ดินบนหลังคา'],    ['霹靂火','ไฟฟ้าผ่า'],       ['松柏木','ไม้สนไซเปรส'],    ['長流水','น้ำไหลยาว'],
  ['砂中金','ทองในทราย'],     ['山下火','ไฟเชิงเขา'],      ['平地木','ไม้ที่ราบ'],      ['壁上土','ดินบนผนัง'],      ['金箔金','ทองคำเปลว'],
  ['覆燈火','ไฟตะเกียง'],     ['天河水','น้ำทางช้างเผือก'],['大驛土','ดินทางหลวง'],     ['釵釧金','ทองปิ่นปักผม'],   ['桑柘木','ไม้หม่อน'],
  ['大溪水','น้ำธารใหญ่'],    ['沙中土','ดินในทราย'],      ['天上火','ไฟบนฟ้า'],        ['石榴木','ไม้ทับทิม'],      ['大海水','น้ำมหาสมุทร']
];

// ลำดับกะจื้อ 0–59 (甲子=0 … 癸亥=59)
function jiaziIndex_(pillar){
  const si = STEMS.indexOf(pillar[0]), bi = BRANCH.indexOf(pillar[1]);
  if (si < 0 || bi < 0 || (si % 2) !== (bi % 2)) throw new Error('กะจื้อไม่ถูกต้อง: ' + pillar);
  for (let i = si; i < 60; i += 10) if (i % 12 === bi) return i;
  throw new Error('กะจื้อไม่ถูกต้อง: ' + pillar);
}

function nayin(pillar){
  const [name, th] = NAYIN_NAMES[Math.floor(jiaziIndex_(pillar) / 2)];
  const elem = name[name.length - 1];
  return {name, th, elem, elemTh: ELEM_TH[elem]};
}

// ---------- 空亡 (ราศีว่าง) — 2 ราศีที่ไม่มีก้านจับคู่ใน 旬 (รอบ 10) ของกะจื้อนั้น ----------
function kongWang(pillar){
  const start = jiaziIndex_(pillar) - (jiaziIndex_(pillar) % 10);
  return [BRANCH[(start + 10) % 12], BRANCH[(start + 11) % 12]];
}

// ---------- 神煞 (ดาวพิเศษ) ----------
const SANHE_GROUP = {'申':'水','子':'水','辰':'水', '亥':'木','卯':'木','未':'木', '寅':'火','午':'火','戌':'火', '巳':'金','酉':'金','丑':'金'};
// ตารางตามกลุ่ม 三合 ของราศีอ้างอิง (ปี/วัน): กลุ่ม水=申子辰 木=亥卯未 火=寅午戌 金=巳酉丑
const BY_GROUP = {
  '桃花': {'水':'酉','木':'子','火':'卯','金':'午'},
  '驛馬': {'水':'寅','木':'巳','火':'申','金':'亥'},
  '華蓋': {'水':'辰','木':'未','火':'戌','金':'丑'},
  '將星': {'水':'子','木':'卯','火':'午','金':'酉'}
};
const HONG_LUAN = {'子':'卯','丑':'寅','寅':'丑','卯':'子','辰':'亥','巳':'戌','午':'酉','未':'申','申':'未','酉':'午','戌':'巳','亥':'辰'};
const GU_GUA = {'亥':['寅','戌'],'子':['寅','戌'],'丑':['寅','戌'], '寅':['巳','丑'],'卯':['巳','丑'],'辰':['巳','丑'], '巳':['申','辰'],'午':['申','辰'],'未':['申','辰'], '申':['亥','未'],'酉':['亥','未'],'戌':['亥','未']};

const SHENSHA_DEFS = [
  {key:'天乙貴人', th:'เทียนอี่กุ้ยเหริน', icon:'🙏', basis:'dayStem', good:true,
   map:{'甲':['丑','未'],'戊':['丑','未'],'庚':['丑','未'],'乙':['子','申'],'己':['子','申'],'丙':['亥','酉'],'丁':['亥','酉'],'辛':['寅','午'],'壬':['卯','巳'],'癸':['卯','巳']},
   meaning:'ดาวผู้อุปถัมภ์ — มีผู้ใหญ่/คนช่วยเหลือ พลิกร้ายเป็นดีได้ง่าย'},
  {key:'文昌貴人', th:'บุ่งเชียง', icon:'📖', basis:'dayStem', good:true,
   map:{'甲':['巳'],'乙':['午'],'丙':['申'],'丁':['酉'],'戊':['申'],'己':['酉'],'庚':['亥'],'辛':['子'],'壬':['寅'],'癸':['卯']},
   meaning:'ดาวปัญญา/การศึกษา — เรียนรู้เร็ว ถนัดงานเขียน งานวิชาการ'},
  {key:'祿神', th:'ลกซิ้ง', icon:'🍚', basis:'dayStem', good:true,
   map:{'甲':['寅'],'乙':['卯'],'丙':['巳'],'丁':['午'],'戊':['巳'],'己':['午'],'庚':['申'],'辛':['酉'],'壬':['亥'],'癸':['子']},
   meaning:'ดาวโภคทรัพย์ — มีกินมีใช้ หาเงินได้ด้วยตัวเอง'},
  {key:'羊刃', th:'เอี๊ยะยิ่ม', icon:'🔪', basis:'dayStem', good:false,
   map:{'甲':['卯'],'乙':['辰'],'丙':['午'],'丁':['未'],'戊':['午'],'己':['未'],'庚':['酉'],'辛':['戌'],'壬':['子'],'癸':['丑']},
   meaning:'ดาวคมมีด — ใจร้อน เด็ดขาด แรงเกินพอดี ระวังอุบัติเหตุ/ผ่าตัด แต่สู้งานหนักได้'},
  {key:'桃花', th:'ท้อฮวย (ดอกท้อ)', icon:'🌸', basis:'group', good:true,
   meaning:'ดาวเสน่ห์ — มีเสน่ห์ ดึงดูดเพศตรงข้าม งานบริการ/บันเทิงดี ระวังเรื่องชู้สาว'},
  {key:'驛馬', th:'เอี๊ยะเบ้ (ม้าเดินทาง)', icon:'🐎', basis:'group', good:true,
   meaning:'ดาวเดินทาง — ชีวิตเคลื่อนไหว ย้ายที่ เดินทาง ค้าขายต่างถิ่น'},
  {key:'華蓋', th:'ฮั้วไก่ (ฉัตร)', icon:'☂️', basis:'group', good:true,
   meaning:'ดาวศิลปะ/ศาสนา — ชอบสันโดษ คิดลึก ถนัดศิลปะ ปรัชญา ธรรมะ'},
  {key:'將星', th:'เจี่ยงแช (ดาวแม่ทัพ)', icon:'🎖️', basis:'group', good:true,
   meaning:'ดาวผู้นำ — มีบารมี สั่งการได้ เหมาะงานบริหาร'},
  {key:'紅鸞', th:'อั่งลั้ง', icon:'💞', basis:'yearBranch', good:true,
   meaning:'ดาวสมรส/มงคล — เรื่องรักและงานมงคล'},
  {key:'天喜', th:'เทียนฮี้', icon:'🎉', basis:'yearBranch', good:true,
   meaning:'ดาวความยินดี — ข่าวดี งานฉลอง ลูกหลาน'},
  {key:'孤辰', th:'โกวซิ้ง', icon:'🧍', basis:'yearBranch', good:false,
   meaning:'ดาวโดดเดี่ยว — ชอบอยู่คนเดียว ความสัมพันธ์ห่างเหิน'},
  {key:'寡宿', th:'กั้วซิ้ว', icon:'🏚️', basis:'yearBranch', good:false,
   meaning:'ดาวเดียวดาย — เหงา ระวังความสัมพันธ์ในครอบครัว'},
  {key:'魁罡', th:'คุยกัง', icon:'⚡', basis:'dayPillar', good:true,
   meaning:'เสาวัน 庚辰/庚戌/壬辰/戊戌 — บุคลิกเด็ดขาด ฉลาด มีอำนาจ แต่ชีวิตขึ้นลงแรง'}
];

// ราศีเป้าหมายของ 神煞 แต่ละตัวสำหรับดวงนี้ (คืน {key → [branch,…]}) — ใช้ทั้งตรวจดวงเกิดและตรวจปีจร/วันจร
function shenshaTargets_(p){
  const dayStem = p.day[0], yearBr = p.year[1], dayBr = p.day[1];
  const out = {};
  SHENSHA_DEFS.forEach(d => {
    let t = [];
    if (d.basis === 'dayStem') t = d.map[dayStem] || [];
    else if (d.basis === 'group'){
      // ใช้ทั้งราศีปีและราศีวันเป็นฐาน (ธรรมเนียมที่ใช้กันทั่วไป)
      t = [...new Set([BY_GROUP[d.key][SANHE_GROUP[yearBr]], BY_GROUP[d.key][SANHE_GROUP[dayBr]]])];
    } else if (d.basis === 'yearBranch'){
      if (d.key === '紅鸞') t = [HONG_LUAN[yearBr]];
      else if (d.key === '天喜') t = [BRANCH[(BRANCH.indexOf(HONG_LUAN[yearBr]) + 6) % 12]];
      else if (d.key === '孤辰') t = [GU_GUA[yearBr][0]];
      else if (d.key === '寡宿') t = [GU_GUA[yearBr][1]];
    }
    out[d.key] = t;
  });
  return out;
}

const POS_TH = {year:'ปี', month:'เดือน', day:'วัน', hour:'ยาม'};

// 神煞 ที่ปรากฏในดวงเกิด (เฉพาะที่พบ) + รายการเป้าหมายทั้งหมดไว้ตรวจกับปีจร/วันจร
function analyzeShensha(p){
  const targets = shenshaTargets_(p);
  const found = [];
  SHENSHA_DEFS.forEach(d => {
    if (d.basis === 'dayPillar'){
      if (['庚辰','庚戌','壬辰','戊戌'].indexOf(p.day) >= 0){
        found.push({key:d.key, th:d.th, icon:d.icon, good:d.good, meaning:d.meaning, basisLabel:'เสาวัน '+p.day, targets:[], hits:[{pos:'day', posTh:'วัน', branch:p.day[1]}]});
      }
      return;
    }
    const t = targets[d.key];
    const hits = [];
    ['year','month','day','hour'].forEach(k => { if (t.indexOf(p[k][1]) >= 0) hits.push({pos:k, posTh:POS_TH[k], branch:p[k][1]}); });
    if (hits.length){
      const basisLabel = d.basis === 'dayStem' ? '日干 '+p.day[0] : d.basis === 'group' ? 'ราศีปี '+p.year[1]+'/วัน '+p.day[1] : 'ราศีปี '+p.year[1];
      found.push({key:d.key, th:d.th, icon:d.icon, good:d.good, meaning:d.meaning, basisLabel, targets:t, hits});
    }
  });
  return {found, targets};
}

// 神煞 ที่ราศี (เช่น ราศีปีจร/วันจร) ไปตรงกับเป้าหมายของดวงนี้
function shenshaForBranch(targets, branch){
  return SHENSHA_DEFS.filter(d => (targets[d.key] || []).indexOf(branch) >= 0).map(d => ({key:d.key, th:d.th, icon:d.icon, good:d.good, meaning:d.meaning}));
}

// ---------- สมดุลธาตุ + แรง 日主 แบบถ่วงฤดูกาล (旺相休囚死) ----------
// น้ำหนัก: ก้านละ 1 · ราศีแฝง หลัก .7 กลาง .2 เศษ .1 (ราศีเดียวคิด 1) · เสาเดือน (月令) ×1.5
const HIDDEN_WEIGHTS = {1:[1], 2:[0.7, 0.3], 3:[0.7, 0.2, 0.1]};
const SEASON_WEIGHT = {'旺':1.0, '相':0.8, '休':0.5, '囚':0.3, '死':0.2};
const SEASON_TH = {'旺':'รุ่งเรือง (ธาตุเดียวกับฤดู)', '相':'ได้แรงหนุน (ฤดูผลิตให้)', '休':'พักผ่อน (ผลิตให้ฤดู)', '囚':'ถูกจองจำ (ไปข่มฤดู)', '死':'อ่อนแรง (ถูกฤดูข่ม)'};

// สถานะของธาตุ elem ในเดือนที่มีราศี monthBranch
function seasonState(elem, monthBranch){
  const s = BRANCH_ELEM[monthBranch];
  if (elem === s) return '旺';
  if (GEN[s] === elem) return '相';
  if (GEN[elem] === s) return '休';
  if (CTRL[elem] === s) return '囚';
  return '死';
}

function elementDistribution(p){
  const w = {'木':0, '火':0, '土':0, '金':0, '水':0};
  ['year','month','day','hour'].forEach(k => {
    const mult = k === 'month' ? 1.5 : 1; // 月令: ราศีเดือนมีน้ำหนักมากกว่า
    w[STEM_ELEM[p[k][0]]] += 1;
    const hid = HIDDEN[p[k][1]];
    const hw = HIDDEN_WEIGHTS[hid.length];
    hid.forEach((s, i) => { w[STEM_ELEM[s]] += hw[i] * mult; });
  });
  const total = Object.values(w).reduce((a, b) => a + b, 0);
  return ['木','火','土','金','水'].map(e => ({elem:e, elemTh:ELEM_TH[e], color:ELEM_COLOR[e], weight:Math.round(w[e] * 100) / 100, pct:Math.round(w[e] / total * 100)}));
}

// แรง 日主 แบบถ่วงฤดูกาล: แรงหนุน (ธาตุตัวเอง + ธาตุที่ผลิตเรา) เทียบแรงถ่าย (ผลิตออก/ข่ม/ถูกข่ม) ถ่วงด้วย 旺相休囚死
function seasonalStrength(p){
  const dElem = STEM_ELEM[p.day[0]];
  const dist = elementDistribution(p);
  const state = seasonState(dElem, p.month[1]);
  let support = 0, drain = 0;
  const rows = dist.map(d => {
    const st = seasonState(d.elem, p.month[1]);
    const eff = d.weight * SEASON_WEIGHT[st];
    const isSupport = d.elem === dElem || GEN[d.elem] === dElem;
    if (isSupport) support += eff; else drain += eff;
    return {elem:d.elem, elemTh:d.elemTh, pct:d.pct, state:st, effective:Math.round(eff * 100) / 100, role:isSupport ? 'หนุน' : 'ถ่าย'};
  });
  const score = Math.round(support / (support + drain) * 100);
  const verdict = score >= 55 ? 'แข็ง' : score <= 45 ? 'อ่อน' : 'ก้ำกึ่ง';
  return {dElem, dElemTh:ELEM_TH[dElem], monthBranch:p.month[1], state, stateTh:SEASON_TH[state], score, verdict, support:Math.round(support * 100) / 100, drain:Math.round(drain * 100) / 100, rows};
}

// ---------- รวมทุกอย่างสำหรับ calculateChart ----------
function analyzeExtra(p){
  const kw = kongWang(p.day);
  const kwYear = kongWang(p.year);
  const voidHits = ['year','month','hour'].filter(k => kw.indexOf(p[k][1]) >= 0).map(k => ({pos:k, posTh:POS_TH[k], branch:p[k][1]}));
  const ss = analyzeShensha(p);
  return {
    nayin: {year:nayin(p.year), month:nayin(p.month), day:nayin(p.day), hour:nayin(p.hour)},
    kongWang: {day:kw, year:kwYear, hits:voidHits},
    shensha: ss.found,
    shenshaTargets: ss.targets,
    elements: elementDistribution(p),
    seasonal: seasonalStrength(p)
  };
}

// ---------- 建除十二神 (ดาวประจำวัน 12 ตัวตามปฏิทินจีน) ----------
// ลำดับวนตามราศีวันเทียบราศีเดือน: วันที่ราศีตรงกับราศีเดือน = 建 แล้วไล่ 除 滿 平 …
// ใช้เดือนตาม 節 (ระบบมาตรฐาน) เสมอตามธรรมเนียมปฏิทิน และนับวันที่มี 節 เป็นเดือนใหม่
// (ผลคือวัน 節 ได้ดาวซ้ำกับวันก่อนหน้า ตรงตามกฎ "節日重複" ของปฏิทินจีน)
const JIANCHU_NAMES = ['建','除','滿','平','定','執','破','危','成','收','開','閉'];
const JIANCHU_INFO = {
  '建': {th:'เริ่มต้น',   good:'เริ่มงาน เดินทาง รับตำแหน่ง',              avoid:'ขุดดิน ย้ายบ้าน'},
  '除': {th:'ขจัด',      good:'ทำความสะอาด รักษาโรค ทิ้งของเก่า',           avoid:'แต่งงาน เดินทางไกล'},
  '滿': {th:'เต็ม',      good:'เปิดร้าน ทำบุญ เก็บสะสม',                   avoid:'รับตำแหน่ง ฟ้องร้อง'},
  '平': {th:'ราบเรียบ',   good:'ซ่อมแซม ปรับปรุง เจรจาไกล่เกลี่ย',            avoid:'เรื่องใหญ่ที่ต้องการผลชัด'},
  '定': {th:'มั่นคง',     good:'แต่งงาน เซ็นสัญญา วางรากฐาน',               avoid:'ฟ้องร้อง เดินทาง'},
  '執': {th:'ยึดถือ',     good:'จัดระเบียบ ทำสัญญา ทวงหนี้',                 avoid:'ย้ายบ้าน เดินทาง เปิดร้าน'},
  '破': {th:'แตกหัก',    good:'รื้อถอน รักษาโรค',                          avoid:'งานมงคลทุกชนิด'},
  '危': {th:'อันตราย',    good:'สวดมนต์ งานที่ต้องระวังสูง',                  avoid:'ขึ้นที่สูง เดินทางทางน้ำ งานมงคลใหญ่'},
  '成': {th:'สำเร็จ',     good:'งานมงคลทุกชนิด แต่งงาน เปิดร้าน ย้ายบ้าน',     avoid:'ฟ้องร้อง'},
  '收': {th:'เก็บเกี่ยว',  good:'ทวงหนี้ เก็บเกี่ยว ซื้อของเข้าคลัง',            avoid:'เปิดร้าน งานศพ'},
  '開': {th:'เปิด',       good:'เปิดร้าน เริ่มงาน แต่งงาน เดินทาง',            avoid:'งานศพ ขุดดิน'},
  '閉': {th:'ปิด',       good:'เก็บของ ปิดบัญชี ซ่อมรอยรั่ว',                avoid:'เปิดร้าน เดินทาง รักษาโรค'}
};

// ดาว 建除 ของวันที่มี day (Date ใดก็ได้ภายในวันนั้น เวลาไทย)
function jianChu(day){
  const endOfDay = bkkDate(bkkY(day), bkkM(day), bkkD(day), 23, 59);
  const mb = monthBranch(endOfDay, 'standard');
  const db = pillarDay(day)[1];
  const name = JIANCHU_NAMES[(BRANCH.indexOf(db) - BRANCH.indexOf(mb) + 12) % 12];
  return {name, th: JIANCHU_INFO[name].th, good: JIANCHU_INFO[name].good, avoid: JIANCHU_INFO[name].avoid};
}

// ข้อมูลเสริมของวันหนึ่งเทียบกับดวงนี้: ดาว 建除 · 神煞 ที่ราศีวันไปกระตุ้น · วันตก 空亡 ของดวงหรือไม่
// targets = ผลจาก shenshaTargets_(p) (คำนวณครั้งเดียวต่อดวงแล้วส่งเข้ามา)
function dayExtras(p, targets, day){
  const db = pillarDay(day)[1];
  return {
    officer: jianChu(day),
    stars: shenshaForBranch(targets, db),
    kong: kongWang(p.day).indexOf(db) >= 0
  };
}
