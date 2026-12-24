// ====================== Hora API v1 — สัญญาคงที่สำหรับโปรแกรมอื่น ======================
// โปรแกรมอื่นของบริษัท (เช่น payroll) เรียกใช้ผ่านไฟล์ HoraLib.gs ที่สร้างด้วย `npm run bundle`
//   HoraLib().chart(person) · HoraLib().relation(a, b) · HoraLib().daySummary(birthDate) · HoraLib().promptContext(person)
//   HoraLib().relationTimeline(a, b, {fromYear, years}) — ความสัมพันธ์รายปีตามวัยจร/ปีจร
//   HoraLib().bossFit(boss, staff) — นายคุมลูกน้องได้ไหม · ลูกน้องส่งเสริมนายไหม · เป็นขาเป็นไม้ได้ไหม · ไว้ใจได้ไหม · ชงไหม
//   HoraLib().rightHand([boss1, boss2], candidate) — มือขวาของนายทุกคน (เป็นขาเป็นไม้ + ไว้ใจได้ + ไม่มีเสาใดชง)
//
// กติกาของสัญญา (สำคัญ):
//   - ฟิลด์ที่ประกาศในเอกสารนี้ "ห้ามลบหรือเปลี่ยนความหมาย" ภายใน API เวอร์ชันเดียวกัน — เพิ่มฟิลด์ใหม่ได้
//   - ถ้าจำเป็นต้องเปลี่ยนแบบไม่เข้ากัน ให้เพิ่ม HORA_API_VERSION แล้วแจ้งโปรแกรมที่ใช้อยู่
//   - test/api.test.js ล็อกรูปแบบไว้ด้วย snapshot (test/fixtures/api-*.json)
//   - ฟังก์ชันใน API คำนวณล้วน ๆ: ไม่อ่าน Script Properties ไม่แตะชีต ไม่เรียกเครือข่าย → ใช้จากโปรแกรมไหนก็ได้
//
// person (ข้อมูลเข้า):
//   {name?, gender?, birthDate, birthTime?, system?}
//   birthDate  'YYYY-MM-DD' — ปี ค.ศ. (ถ้าปี > 2400 ถือเป็น พ.ศ. และแปลงให้)
//   birthTime  'HH:mm' — ว่าง/ไม่ส่ง = ไม่ทราบเวลาเกิด → ใช้ 12:00 และ timeKnown = false
//   gender     'ชาย' | 'หญิง' (รับ 'male'/'female'/'M'/'F' ด้วย) — ไม่ส่ง = 'ชาย' และ genderKnown = false (มีผลแค่ทิศวัยจร)
//   system     'majo' (ระบบ 中氣 — ค่าเริ่มต้น) | 'standard'
const HORA_API_VERSION = 1;
const HORA_ELEM_ORDER = ['木','火','土','金','水']; // ลำดับธาตุ 0–4 ที่โปรแกรมอื่นมักใช้เป็นดัชนี

// แปลง person → input ภายในของ hora (เดือนไทย/ปี พ.ศ.) พร้อมค่าที่ normalize แล้ว
function apiNormalizePerson_(person){
  if (!person || typeof person !== 'object') throw new Error('Hora API: ต้องส่ง person เป็น object');
  const m = String(person.birthDate || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) throw new Error('Hora API: birthDate ต้องเป็น YYYY-MM-DD ได้ ' + person.birthDate);
  let y = +m[1];
  const mo = +m[2], d = +m[3];
  if (y > 2400) y -= 543; // ปี พ.ศ.
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) throw new Error('Hora API: วันเกิดไม่ถูกต้อง ' + person.birthDate);
  const t = String(person.birthTime || '').match(/^(\d{1,2}):(\d{2})/);
  const timeKnown = !!t && +t[1] < 24 && +t[2] < 60;
  const hour = timeKnown ? +t[1] : 12, minute = timeKnown ? +t[2] : 0;
  const g = String(person.gender || '').trim().toLowerCase();
  const female = ['หญิง','female','f','w','woman','นาง','นางสาว'].indexOf(g) >= 0;
  const male = ['ชาย','male','m','man','นาย'].indexOf(g) >= 0;
  const system = person.system === 'standard' ? 'standard' : 'majo';
  const pad = n => String(n).padStart(2, '0');
  return {
    norm: {
      name: String(person.name || ''), gender: female ? 'หญิง' : 'ชาย', genderKnown: female || male,
      birthDate: y + '-' + pad(mo) + '-' + pad(d), birthTime: pad(hour) + ':' + pad(minute), timeKnown, system
    },
    input: {name: String(person.name || ''), gender: female ? 'หญิง' : 'ชาย', day: d, monthTh: TH_MONTHS_NAMES[mo - 1], yearBE: y + 543, hour, minute, system}
  };
}

function apiElem_(e){ return {elem: e, elemTh: ELEM_TH[e], elemIdx: HORA_ELEM_ORDER.indexOf(e)}; }

function apiPillar_(pillar, dayStem, isDay){
  const s = pillar[0], b = pillar[1];
  const god = isDay ? null : tenGodKey(dayStem, s);
  return {
    jiazi: pillar, stem: s, branch: b,
    stemIdx: STEMS.indexOf(s), branchIdx: BRANCH.indexOf(b),
    stemElem: STEM_ELEM[s], stemElemTh: ELEM_TH[STEM_ELEM[s]], stemYinYang: STEM_YANG[s] ? '+' : '-', stemTh: STEM_TH[s],
    branchElem: BRANCH_ELEM[b], branchElemTh: ELEM_TH[BRANCH_ELEM[b]], animalTh: BRANCH_TH[b],
    god, godTh: isDay ? '日主' : godTh(god),
    hidden: HIDDEN[b].map(h => ({stem: h, elem: STEM_ELEM[h], elemTh: ELEM_TH[STEM_ELEM[h]], god: tenGodKey(dayStem, h), godTh: godTh(tenGodKey(dayStem, h))})),
    nayin: nayin(pillar)
  };
}

// ดวงเต็มของคนหนึ่ง — ใช้แสดงผลและส่งต่อให้ AI
function apiChart(person){
  const {norm, input} = apiNormalizePerson_(person);
  const natal = getNatal(input);
  const p = natal.pillars;
  const ds = p.day[0];
  const an = analyzeDayMaster(p);
  const luck = calcLuckPillars(natal.date, input.gender, p.year[0], p.month, natal.system);
  const x = analyzeExtra(p);
  const elems = x.elements;
  return {
    apiVersion: HORA_API_VERSION,
    person: norm,
    pillars: {year: apiPillar_(p.year, ds), month: apiPillar_(p.month, ds), day: apiPillar_(p.day, ds, true), hour: apiPillar_(p.hour, ds)},
    eightChars: [p.year, p.month, p.day, p.hour].join(' '),
    dayMaster: Object.assign({stem: ds, stemIdx: STEMS.indexOf(ds), yinYang: STEM_YANG[ds] ? '+' : '-'}, apiElem_(an.dElem), {
      strong: an.strong,                          // วิธีนับแบบเดิมของ hora (ใช้กำหนดธาตุเสริม/ระวัง)
      strengthTh: an.strong ? 'แข็ง (身強)' : 'อ่อน (身弱)',
      seasonal: {state: x.seasonal.state, stateTh: x.seasonal.stateTh, score: x.seasonal.score, verdict: x.seasonal.verdict}
    }),
    favorable: an.favorable.map(apiElem_),
    unfavorable: an.unfavorable.map(apiElem_),
    zodiac: {branch: p.year[1], branchIdx: BRANCH.indexOf(p.year[1]), animalTh: BRANCH_TH[p.year[1]]},
    elements: elems.map(e => ({elem: e.elem, elemTh: e.elemTh, elemIdx: HORA_ELEM_ORDER.indexOf(e.elem), pct: e.pct})),
    luck: {
      startAge: luck.startAge, forward: luck.forward,
      pillars: luck.pillars.map(l => ({jiazi: l.pillar, ageStart: l.ageStart, ageEnd: l.ageEnd, godTh: godTh(tenGodKey(ds, l.pillar[0]))}))
    },
    kongWang: x.kongWang,
    shensha: x.shensha.map(s => ({key: s.key, th: s.th, icon: s.icon, good: s.good, meaning: s.meaning, positions: s.hits.map(h => h.posTh)})),
    terms: natalTermInfo_(natal)
  };
}

// ธาตุวันเกิด (日主) อย่างเดียว — ไม่ต้องใช้เวลาเกิด ใช้ในตาราง/รายการคนจำนวนมาก
function apiDaySummary(birthDate){
  const {norm, input} = apiNormalizePerson_({birthDate: birthDate});
  const dp = pillarDay(bkkDate(input.yearBE - 543, TH_MONTHS[input.monthTh] - 1, input.day));
  const s = dp[0];
  return Object.assign({apiVersion: HORA_API_VERSION, birthDate: norm.birthDate, dayPillar: dp, stem: s, stemIdx: STEMS.indexOf(s), yinYang: STEM_YANG[s] ? '+' : '-'}, apiElem_(STEM_ELEM[s]));
}

// ความสัมพันธ์ "A มอง B" ระหว่างสองดวง — 十神 · ธาตุ 日主 · ราศีปีเกิด · ผลเทียบดวงแบบเต็มของ hora
function apiRelation(personA, personB){
  const a = apiNormalizePerson_(personA), b = apiNormalizePerson_(personB);
  const pa = getNatal(a.input).pillars, pb = getNatal(b.input).pillars;
  const dsA = pa.day[0], dsB = pb.day[0];
  const eA = STEM_ELEM[dsA], eB = STEM_ELEM[dsB];
  const gAB = tenGodKey(dsA, dsB), gBA = tenGodKey(dsB, dsA);
  let elemType;
  if (eA === eB) elemType = 'same';
  else if (GEN[eA] === eB) elemType = 'a_generates_b';
  else if (GEN[eB] === eA) elemType = 'b_generates_a';
  else if (CTRL[eA] === eB) elemType = 'a_controls_b';
  else elemType = 'b_controls_a';
  // ราศีปีเกิด: ชง (相冲) ก่อน → ฮะ (六合) → สามฮะ (三合) → ปกติ
  const ya = pa.year[1], yb = pb.year[1];
  let yearType = 'none', yearElem = null;
  if (CLASH[ya] === yb) yearType = 'clash';
  else if (LIU_HE[ya] && LIU_HE[ya].partner === yb){ yearType = 'liuhe'; yearElem = LIU_HE[ya].elem; }
  else if (SANHE[ya] && SANHE[ya].partners.indexOf(yb) >= 0){ yearType = 'sanhe'; yearElem = SANHE[ya].elem; }
  const cmp = compareCharts(a.input, b.input);
  return {
    apiVersion: HORA_API_VERSION,
    a: {dayStem: dsA, stemIdx: STEMS.indexOf(dsA), elem: eA, elemTh: ELEM_TH[eA], yearBranch: ya, animalTh: BRANCH_TH[ya], dayBranch: pa.day[1]},
    b: {dayStem: dsB, stemIdx: STEMS.indexOf(dsB), elem: eB, elemTh: ELEM_TH[eB], yearBranch: yb, animalTh: BRANCH_TH[yb], dayBranch: pb.day[1]},
    aViewsB: {god: gAB, godTh: godTh(gAB), meaning: gAB ? TEN_GOD_INFO[gAB].meaning : ''},
    bViewsA: {god: gBA, godTh: godTh(gBA), meaning: gBA ? TEN_GOD_INFO[gBA].meaning : ''},
    element: {type: elemType, aElem: eA, bElem: eB},
    yearBranch: {type: yearType, a: ya, b: yb, elem: yearElem, elemTh: yearElem ? ELEM_TH[yearElem] : null},
    compare: {
      score: cmp.overall.score, level: cmp.overall.level,
      interactions: cmp.interactions.map(i => ({type: i.type, label: i.label, aDesc: i.aDesc, bDesc: i.bDesc, sentiment: i.sentiment, elemTh: i.elemTh || null})),
      triggered: cmp.triggered.map(t => ({label: t.label, elemTh: t.elemTh, sentiment: t.sentiment})),
      bIntoA: cmp.elementBalance.bIntoA.verdict, aIntoB: cmp.elementBalance.aIntoB.verdict
    }
  };
}

// ====================== ไทม์ไลน์ความสัมพันธ์ตามวัยจร (大運) และปีจร (流年) ======================
// คะแนนพื้นฐาน = compare.score ของ apiRelation (ดวงกำเนิด ไม่เปลี่ยนตามเวลา) แล้วปรับรายปีด้วย 3 อย่าง
//   (1) ช่วงดวงของแต่ละคน = วัยจร + ½×ปีจร (วัยจรคือฉากหลัง 10 ปี ปีจรเป็นแรงกระตุ้นรายปี)
//       แต่ละเสาเข้าทางธาตุเสริม (+) หรือธาตุระวัง (−) ของคนนั้น (−2…+2)
//       ราศีคิดตามราศีแฝง (藏干) ถ่วงน้ำหนัก ถ้าราศีรวมกับดวงกำเนิดครบ (สามฮะ/สามรวม/ฮะ) ใช้ธาตุที่แปรแทน
//   (2) วัยจรชงราศีวัน (日支) ของใคร −1 · ปีจรชง −½ = ช่วงที่คนนั้นไม่นิ่ง
//   (3) ข้ามคน: วัยจรของฝ่ายหนึ่ง กับ เสาวันของอีกฝ่าย และวัยจรกับวัยจร — ชง/ก้านชน (−) ฮะ/รวมก้าน (+)
// score = base + 2×(ช่วงดวง A + ช่วงดวง B) + 4×ข้ามคน (ตัดที่ 0–100) · ห่างจาก base ≥ 8 = ดีขึ้น/แย่ลง
// (1)–(2) เป็นสภาพของแต่ละคน ส่วน (3) เป็นเรื่องของคู่นี้โดยตรง — หน้าจอควรแสดงแยกให้เห็นด้วย
const TL_HIDDEN_W_ = {1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1]};
const TL_TREND_ = {up: 'ดีขึ้น', down: 'แย่ลง', flat: 'ทรงตัว'};

// ค่าของธาตุหนึ่งต่อคนหนึ่ง: ธาตุเสริม +1 · ธาตุระวัง −1 · อื่น 0
function tlElemVal_(p, e){ return p.fav.has(e) ? 1 : p.unfav.has(e) ? -1 : 0; }

// เสาจร (วัยจรหรือปีจร) หนึ่งเสา ส่งผลต่อคนหนึ่งเท่าไร (−2…+2)
function tlPillarVal_(p, pillar){
  const stem = tlElemVal_(p, STEM_ELEM[pillar[0]]);
  const tr = getActiveTransforms(pillar[1], p.branches).strong;
  let branch;
  if (tr.length) branch = tr.reduce((s, e) => s + tlElemVal_(p, e), 0) / tr.length;
  else {
    const hs = HIDDEN[pillar[1]], w = TL_HIDDEN_W_[hs.length];
    branch = hs.reduce((s, h, i) => s + w[i] * tlElemVal_(p, STEM_ELEM[h]), 0);
  }
  return Math.round((stem + branch) * 100) / 100;
}

// ปฏิกิริยาของเสาจร x กับเสา y (เสาวันหรือวัยจรของอีกฝ่าย): ชง/ก้านชน −1 · ฮะ/รวมก้าน +1
function tlCross_(x, y){
  const out = [];
  if (CLASH[x[1]] === y[1]) out.push(-1);
  if (LIU_HE[x[1]] && LIU_HE[x[1]].partner === y[1]) out.push(1);
  if (STEM_CLASH[x[0]] === y[0]) out.push(-1);
  if (STEM_COMBINE[x[0]] && STEM_COMBINE[x[0]].partner === y[0]) out.push(1);
  return out.reduce((s, v) => s + v, 0);
}

function tlPerson_(person, label){
  const {norm, input} = apiNormalizePerson_(person);
  const natal = getNatal(input);
  const P = natal.pillars;
  const an = analyzeDayMaster(P);
  const luck = calcLuckPillars(natal.date, input.gender, P.year[0], P.month, natal.system);
  const birthYear = bkkY(natal.date);
  const p = {
    label: label, norm: norm, pillars: P, birthYear: birthYear,
    fav: new Set(an.favorable), unfav: new Set(an.unfavorable),
    branches: [P.year[1], P.month[1], P.day[1], P.hour[1]]
  };
  p.luck = luck.pillars.map(l => {
    const v = tlPillarVal_(p, l.pillar);
    return {jiazi: l.pillar, yearStart: birthYear + l.ageStart, yearEnd: birthYear + l.ageEnd - 1,
      ageStart: l.ageStart, ageEnd: l.ageEnd, value: v, ratingTh: v >= 1 ? 'ดี' : v <= -1 ? 'ระวัง' : 'กลาง'};
  });
  // วัยจรของปี y — กติกาเดียวกับ getCurrentLuck (อายุ = ปี − ปีเกิด)
  p.luckOf = y => {
    const age = y - birthYear;
    for (const l of p.luck) if (age >= l.ageStart && age < l.ageEnd) return l;
    return age < p.luck[0].ageStart ? p.luck[0] : p.luck[p.luck.length - 1];
  };
  return p;
}

function apiRelationTimeline(personA, personB, opts){
  opts = opts || {};
  const fromYear = opts.fromYear ? +opts.fromYear : bkkY(bkkNow());
  const n = Math.max(1, Math.min(30, opts.years ? +opts.years : 10));
  const nameA = String((personA && personA.name) || 'A'), nameB = String((personB && personB.name) || 'B');
  const A = tlPerson_(personA, nameA), B = tlPerson_(personB, nameB);
  const base = apiRelation(personA, personB).compare.score;
  const years = [];
  for (let y = fromYear; y < fromYear + n; y++){
    const annual = pillarYear(bkkDate(y, 5, 15));
    const notes = [];
    const side = (p) => {
      const l = p.luckOf(y);
      const luckV = l.value, annualV = tlPillarVal_(p, annual);
      let state = luckV + annualV / 2;
      if (CLASH[l.jiazi[1]] === p.pillars.day[1]){ state -= 1; notes.push('วัยจร ' + l.jiazi + ' ชงราศีวันของ ' + p.label); }
      if (CLASH[annual[1]] === p.pillars.day[1]){ state -= 0.5; notes.push('ปีจร ' + annual + ' ชงราศีวันของ ' + p.label); }
      if (luckV >= 1) notes.push(p.label + ' อยู่วัยจรดี (' + l.jiazi + ')');
      else if (luckV <= -1) notes.push(p.label + ' อยู่วัยจรที่ต้องระวัง (' + l.jiazi + ')');
      return {luck: l.jiazi, luckRatingTh: l.ratingTh, luckValue: luckV, annualValue: annualV, state: Math.round(state * 100) / 100};
    };
    const a = side(A), b = side(B);
    const la = A.luckOf(y).jiazi, lb = B.luckOf(y).jiazi;
    const cAB = tlCross_(la, B.pillars.day), cBA = tlCross_(lb, A.pillars.day), cLL = tlCross_(la, lb);
    if (cAB < 0) notes.push('วัยจรของ ' + nameA + ' ชนเสาวันของ ' + nameB); else if (cAB > 0) notes.push('วัยจรของ ' + nameA + ' ฮะกับเสาวันของ ' + nameB);
    if (cBA < 0) notes.push('วัยจรของ ' + nameB + ' ชนเสาวันของ ' + nameA); else if (cBA > 0) notes.push('วัยจรของ ' + nameB + ' ฮะกับเสาวันของ ' + nameA);
    if (cLL < 0) notes.push('วัยจรของทั้งคู่ชนกัน'); else if (cLL > 0) notes.push('วัยจรของทั้งคู่ฮะกัน');
    const cross = cAB + cBA + cLL;
    const score = Math.max(0, Math.min(100, Math.round(base + 2 * (a.state + b.state) + 4 * cross)));
    const delta = score - base;
    const trend = delta >= 8 ? 'up' : delta <= -8 ? 'down' : 'flat';
    years.push({year: y, annual: annual, score: score, delta: delta, trend: trend, trendTh: TL_TREND_[trend], a: a, b: b, cross: cross, notes: notes});
  }
  const who = (p) => ({name: p.label, genderKnown: p.norm.genderKnown, timeKnown: p.norm.timeKnown, current: p.luckOf(fromYear), luck: p.luck});
  return {apiVersion: HORA_API_VERSION, base: base, fromYear: fromYear, years: years, a: who(A), b: who(B)};
}

// ====================== นาย–ลูกน้อง: คุมได้ไหม · ส่งเสริมไหม · เป็นขาเป็นไม้ได้ไหม (ผู้บริหารสั่ง 16 ต.ค. 2569) ======================
// apiBossFit(boss, staff) — คำนวณ 2 ด้านแยกกัน ทุกข้อมีเหตุผลและแต้มกำกับ (เริ่ม 50 · ตัดที่ 0–100)
//  ① คุมได้ไหม (control) — ใครข่มใคร:
//     ก. 十神 ของลูกน้องในสายตานาย: 財 = นายข่มลูกน้อง (คุมได้ตามธรรมชาติ) · 官殺 = ลูกน้องข่มนาย (คุมยาก) · 比劫 = เสมอกัน ไม่เกรง
//        · 印 = ลูกน้องหนุนนาย (ยอมรับนาย) · 食傷 = นายต้องป้อนให้ (ลูกน้องพึ่งนาย)
//     ข. แรง 日主: นายแข็งรับ 財 ได้ (身旺任財) · นายอ่อนเจอ 財/官殺 แบกไม่ไหว · ลูกน้องแข็งมาก = หัวแข็ง
//     ค. นิสัยต่อผู้บังคับบัญชาในดวงลูกน้อง: 正官 เคารพกฎ · 傷官 บนก้าน ต่อต้าน (傷官見官 หนักกว่า) · 比劫 มาก ถือตัว · 羊刃/魁罡 หัวแข็ง
//     ง. ราศี/ก้านวันระหว่างกัน: ชง 刑 害 (−) · ฮะ 六合 รวมก้าน (+) · ปีเกิดชง/ฮะ
//  ② ส่งเสริมไหม (support) — ลูกน้องเติมธาตุที่นายต้องการไหม:
//     ก. ธาตุ 日主 ลูกน้องเป็นธาตุเสริม/ธาตุระวังของนาย · ข. อักษรทั้ง 8 ของลูกน้อง (ราศีถ่วงราศีแฝง) เติมธาตุเสริม−ธาตุระวังของนาย
//     ค. บทบาท: 財 ที่นายต้องการ = ทำเงินให้ · 劫財 = แย่งผลประโยชน์ · ง. นิสัยทำงาน: 食神 ผลงาน · 正財 ซื่อสัตย์ · 劫財 บนก้าน ใช้เงินเปลือง
//     จ. ธาตุที่ครบเมื่อรวมดวงกัน (三合/三會 ของ compareCharts) ดี/ร้ายต่อคู่นี้
//  ผลรวม "เป็นขาเป็นไม้": คุมได้ ≥65 + ส่งเสริม ≥55 = ดีมาก ฯลฯ (ดู BF_VERDICT_) · ไม่ทราบเวลาเกิด = เสายามใช้ 12:00 (approx)
const BF_HARM_ = {'子':'未','未':'子','丑':'午','午':'丑','寅':'巳','巳':'寅','卯':'辰','辰':'卯','申':'亥','亥':'申','酉':'戌','戌':'酉'};
const BF_XING_ = [['寅','巳'],['巳','申'],['申','寅'],['丑','戌'],['戌','未'],['未','丑'],['子','卯'],['辰','辰'],['午','午'],['酉','酉'],['亥','亥']];
// ก. 十神 ของ 日主 ลูกน้อง ในสายตานาย → แต้มคุมได้ + คำอธิบาย + วิธีใช้คน
const BF_ROLE_ = {
  '正財': {c: 25, t: 'นายข่มลูกน้องแบบหยิน-หยางต่างกัน (正財) — ลูกน้องยอมรับอำนาจนายตามธรรมชาติ ทำงานสม่ำเสมอ', how: 'มอบงานประจำที่ชัดเจน วัดผลเป็นรอบ ให้ความมั่นคง'},
  '偏財': {c: 18, t: 'นายข่มลูกน้องแบบหยิน-หยางเดียวกัน (偏財) — คุมได้ แต่ต้องจูงใจด้วยผลตอบแทน/โอกาส', how: 'ให้เป้าหมายและค่าตอบแทนตามผลงาน (incentive) ตามงานใกล้ชิด'},
  '正印': {c: 8, t: 'ลูกน้องหนุนนาย (正印) — เคารพ ห่วงใย ยอมรับคำสั่ง แต่บางทีคิดแทนนาย', how: 'ให้ดูแลงานเอกสาร/ระบบ/ความเรียบร้อย ฟังคำเตือนของเขา'},
  '偏印': {c: 3, t: 'ลูกน้องหนุนนายแบบเฉพาะตัว (偏印) — ช่วยได้แต่มีวิธีคิดของตัวเอง', how: 'ให้งานเฉพาะทาง/งานที่ต้องคิดวิเคราะห์ อธิบายเหตุผลก่อนสั่ง'},
  '食神': {c: 4, t: 'นายถ่ายทอดให้ลูกน้อง (食神) — ลูกน้องพึ่งพานาย รับคำสอนดี แต่นายต้องคอยป้อนงาน', how: 'สอนงานเป็นขั้นตอน ชมเมื่อทำดี'},
  '傷官': {c: -4, t: 'นายถ่ายทอดให้ลูกน้องแบบหยิน-หยางต่างกัน (傷官) — ลูกน้องฉลาดแต่ชอบทำตามวิธีตัวเอง นายเหนื่อยคุม', how: 'ให้งานสร้างสรรค์/แก้ปัญหา อย่าตำหนิต่อหน้าคนอื่น กำหนดขอบเขตให้ชัด'},
  '比肩': {c: -6, t: 'ธาตุเดียวกัน (比肩) — มองนายเป็นเพื่อนร่วมงานมากกว่าเจ้านาย ไม่ค่อยเกรง', how: 'ให้รับผิดชอบงานเป็นชิ้น มีอิสระในวิธีทำ คุยแบบหุ้นส่วน'},
  '劫財': {c: -12, t: 'ธาตุเดียวกันหยิน-หยางต่างกัน (劫財) — แข่งกับนาย ไม่ยอมรับง่าย ระวังแย่งลูกค้า/ผลประโยชน์', how: 'อย่าให้ถือเงินหรือฐานลูกค้า ตรวจสอบเป็นระยะ'},
  '正官': {c: -18, t: 'ลูกน้องข่มนาย (正官 ของนาย) — มีอิทธิพลเหนือนาย นายมักเกรงใจ สั่งยาก', how: 'ให้ตำแหน่งที่มีกติกาชัด ตกลงหน้าที่เป็นลายลักษณ์อักษร'},
  '七殺': {c: -28, t: 'ลูกน้องข่มนายแรง (七殺 ของนาย) — กดดัน ท้าทายอำนาจนาย คุมยากที่สุด', how: 'อย่าให้อำนาจคุมคนหรือเงิน ถ้าจำเป็นต้องมีคนกลางคุม'}
};
const BF_VERDICT_ = {
  ideal: 'เป็นขาเป็นไม้ได้ดีมาก — นายคุมได้และช่วยเสริมดวงนาย',
  good: 'เป็นขาเป็นไม้ได้ — ช่วยงานได้ดี ต้องวางกติกาให้ชัด',
  obedient: 'คุมได้ แต่ไม่ค่อยเสริมดวงนาย — เหมาะงานตามคำสั่งทั่วไป',
  talent: 'ช่วยเสริมดวงนายแต่คุมยาก — ใช้ให้ถูกงาน ให้อิสระและวัดผลที่งาน',
  normal: 'ปานกลาง — ใช้งานได้ตามหน้าที่ ไม่ใช่มือขวา',
  avoid: 'ไม่เหมาะเป็นขาเป็นไม้ — คุมยากและไม่เสริมดวงนาย'
};
function bfLevel_(v, cut){ for (const c of cut) if (v >= c[0]) return c; return cut[cut.length - 1]; }
// นับ 十神 ในดวงคนหนึ่ง (ก้านปี/เดือน/ยาม + ราศีแฝงตัวหลักของ 4 ราศี) — {god: [ตำแหน่ง]}
function bfGods_(P){
  const ds = P.day[0], out = {}, posTh = {year: 'ปี', month: 'เดือน', day: 'วัน', hour: 'ยาม'};
  const add = (g, w) => { if (g) (out[g] = out[g] || []).push(w); };
  ['year', 'month', 'hour'].forEach(k => add(tenGodKey(ds, P[k][0]), 'ก้าน' + posTh[k]));
  ['year', 'month', 'day', 'hour'].forEach(k => add(tenGodKey(ds, HIDDEN[P[k][1]][0]), 'ราศี' + posTh[k]));
  return out;
}
function bfStems_(P){ return [P.year[0], P.month[0], P.hour[0]]; }
// ชง (地支相冲) ทุกเสาของลูกน้องกับทุกเสาของนาย (ผู้บริหารกำหนด 16 ต.ค. 2569: "ไม่มีเสาใดของผู้สมัครชงกับเจ้าของ")
// ไม่ทราบเวลาเกิด = ไม่นับเสายามของคนนั้น (เสายาม 12:00 เป็นค่าสมมติ)
const BF_POS_ = ['year', 'month', 'day', 'hour'], BF_POS_TH_ = {year: 'ปี', month: 'เดือน', day: 'วัน', hour: 'ยาม'};
function bfClash_(S, sTime, B, bTime){
  const sp = BF_POS_.filter(k => k !== 'hour' || sTime), bp = BF_POS_.filter(k => k !== 'hour' || bTime), list = [];
  sp.forEach(a => bp.forEach(b => { if (CLASH[S[a][1]] === B[b][1]) list.push({staffPos: a, bossPos: b, staff: S[a][1], boss: B[b][1],
    text: 'เสา' + BF_POS_TH_[a] + 'ของลูกน้อง (' + S[a][1] + ' ' + BRANCH_TH[S[a][1]] + ') ชงเสา' + BF_POS_TH_[b] + 'ของนาย (' + B[b][1] + ' ' + BRANCH_TH[B[b][1]] + ')'}); }));
  return {none: list.length === 0, count: list.length, list: list, checkedStaff: sp, checkedBoss: bp,
    avoidBranches: [...new Set(bp.map(b => CLASH[B[b][1]]))]};
}
// ③ ไว้ใจได้ไหม (trust) — ดาวในดวงลูกน้องที่บอกความซื่อตรง/วินัย กับดาวที่บอกการแย่งผลประโยชน์/ต่อต้าน/ระแวง + บทบาทต่อนาย
function bfTrust_(S, sx, G, stemsS, role, clash){
  const T = [], push = (pts, text) => T.push({points: pts, text: text, group: 'trust', sentiment: pts > 0 ? 'good' : pts < 0 ? 'bad' : 'neutral'});
  if (G['正官']) push(6, 'มี 正官 (' + G['正官'].join(', ') + ') — มีวินัย รับผิดชอบ รักษาคำพูด');
  if (G['正印']) push(5, 'มี 正印 (' + G['正印'].join(', ') + ') — ซื่อตรง กตัญญู ไม่คิดคด');
  if (G['正財']) push(4, 'มี 正財 (' + G['正財'].join(', ') + ') — ซื่อสัตย์เรื่องเงิน');
  if (G['食神']) push(3, 'มี 食神 (' + G['食神'].join(', ') + ') — จริงใจ ไม่เจ้าเล่ห์');
  if (stemsS.indexOf('劫財') >= 0) push(-10, '劫財 บนก้าน — แย่งผลประโยชน์ เรื่องเงินไว้ใจยาก');
  else if (G['劫財']) push(-4, 'มี 劫財 ในราศี (' + G['劫財'].join(', ') + ') — ระวังเรื่องผลประโยชน์ส่วนตัว');
  if (stemsS.indexOf('傷官') >= 0) push(G['正官'] ? -12 : -6, '傷官 บนก้าน' + (G['正官'] ? ' และมี 正官 (傷官見官)' : '') + ' — ไม่ยอมรับกติกา พูดไม่คิด');
  if (G['偏印'] && G['食神']) push(-5, 'มี 偏印 คู่กับ 食神 (梟神奪食) — ระแวง เปลี่ยนใจง่าย');
  if (G['七殺'] && !G['正印'] && !G['偏印']) push(-6, 'มี 七殺 แต่ไม่มี 印 มาคุม (殺無制) — ใจร้อน ตัดสินใจเสี่ยง');
  sx.shensha.forEach(z => { if (z.key === '天乙貴人') push(3, 'มี 天乙貴人 — มีคุณธรรม คนช่วยเหลือ');
    if (z.key === '羊刃') push(-4, 'มี 羊刃 — ใจร้อน เด็ดขาดเกิน'); if (z.key === '魁罡') push(-3, 'เสาวัน 魁罡 — หัวแข็ง ไม่ยอมใคร'); });
  if (role === '劫財') push(-10, 'นายมองลูกน้องเป็น 劫財 — แย่งทรัพย์/ลูกค้าของนาย');
  else if (role === '正印') push(5, 'นายมองลูกน้องเป็น 正印 — ปกป้องนาย');
  else if (role === '正財') push(3, 'นายมองลูกน้องเป็น 正財 — ดูแลทรัพย์ของนายอย่างซื่อสัตย์');
  if (!clash.none) push(-Math.min(15, 5 * clash.count), 'ชงกับนาย ' + clash.count + ' คู่เสา — ขัดแย้ง/ไม่ลงรอยในระยะยาว');
  const sc = Math.max(0, Math.min(100, 50 + T.reduce((a, x) => a + x.points, 0)));
  const lv = bfLevel_(sc, [[65, 'high', 'ไว้ใจได้'], [50, 'mid', 'ไว้ใจได้พอสมควร'], [0, 'low', 'ต้องตรวจสอบ']]);
  return {score: sc, level: lv[1], levelTh: lv[2], reasons: T};
}
function apiBossFit(bossPerson, staffPerson){
  const bn = apiNormalizePerson_(bossPerson), sn = apiNormalizePerson_(staffPerson);
  const bNat = getNatal(bn.input), sNat = getNatal(sn.input);
  const B = bNat.pillars, S = sNat.pillars, bds = B.day[0], sds = S.day[0];
  const bAn = analyzeDayMaster(B), sAn = analyzeDayMaster(S);
  const bSea = analyzeExtra(B).seasonal, sx = analyzeExtra(S), sSea = sx.seasonal;
  const fav = new Set(bAn.favorable), unfav = new Set(bAn.unfavorable);
  const ev = e => fav.has(e) ? 1 : unfav.has(e) ? -1 : 0;
  const role = tenGodKey(bds, sds), back = tenGodKey(sds, bds), R = BF_ROLE_[role];
  const isCai = role === '正財' || role === '偏財', isGuan = role === '正官' || role === '七殺';
  const bossStrong = bSea.score >= 55 || (bSea.score > 40 && bAn.strong), bossWeak = !bossStrong;
  const C = [], Sp = [];
  const push = (arr, pts, text, group) => arr.push({points: pts, text: text, group: group, sentiment: pts > 0 ? 'good' : pts < 0 ? 'bad' : 'neutral'});
  // ① คุมได้ไหม
  push(C, R.c, R.t, 'role');
  if (isCai && bossStrong) push(C, 8, 'นายดวงแข็ง (' + bSea.score + '%) รับ 財 ได้ (身旺任財) — คุมคนนี้ไหว', 'strength');
  if (isCai && bossWeak) push(C, -10, 'นายดวงอ่อน (' + bSea.score + '%) เจอ 財 แบกไม่ไหว (財多身弱) — ยิ่งให้อำนาจยิ่งคุมยาก', 'strength');
  if (isGuan && bossWeak) push(C, -8, 'นายดวงอ่อน (' + bSea.score + '%) ซ้ำด้วยลูกน้องเป็น 官殺 — ถูกกดดันง่าย', 'strength');
  if (sSea.score >= 75) push(C, -8, 'ลูกน้องดวงแข็งมาก (' + sSea.score + '%) — มั่นใจในตัวเองสูง หัวแข็ง', 'strength');
  else if (sSea.score <= 30) push(C, 4, 'ลูกน้องดวงอ่อน (' + sSea.score + '%) — ว่าง่าย ทำตามคำแนะนำ', 'strength');
  const G = bfGods_(S), stemsS = bfStems_(S).map(x => tenGodKey(sds, x));
  if (G['正官']) push(C, 5, 'ดวงลูกน้องมี 正官 (' + G['正官'].join(', ') + ') — เคารพกฎระเบียบและผู้บังคับบัญชา', 'trait');
  else if (G['七殺']) push(C, 2, 'ดวงลูกน้องมี 七殺 (' + G['七殺'].join(', ') + ') — เกรงอำนาจ ทำตามเมื่อถูกกำกับ', 'trait');
  if (stemsS.indexOf('傷官') >= 0) push(C, G['正官'] ? -12 : -8, '傷官 บนก้านของลูกน้อง' + (G['正官'] ? ' และมี 正官 ด้วย (傷官見官)' : '') + ' — ปากจัด ต่อต้านคำสั่งที่ไม่เห็นด้วย', 'trait');
  const peers = (G['比肩'] || []).length + (G['劫財'] || []).length;
  if (peers >= 3) push(C, -6, 'ดวงลูกน้องมี 比劫 ' + peers + ' ตำแหน่ง — ถือตัว ทำตามใจตัวเอง', 'trait');
  sx.shensha.filter(z => z.key === '羊刃' || z.key === '魁罡').forEach(z => push(C, -6, 'ลูกน้องมี ' + z.key + ' (' + z.th + ') — เด็ดขาด หัวแข็ง', 'trait'));
  const db = B.day[1], ds2 = S.day[1], yb = B.year[1], ys = S.year[1];
  if (CLASH[db] === ds2) push(C, -10, 'ราศีวันชงกัน (' + db + '–' + ds2 + ') — ความคิดสวนทาง ขัดแย้งในงานประจำวัน', 'branch');
  else if (LIU_HE[db] && LIU_HE[db].partner === ds2) push(C, 6, 'ราศีวันฮะกัน (' + db + '–' + ds2 + ') — เข้าขา ทำงานด้วยกันราบรื่น', 'branch');
  if (BF_HARM_[db] === ds2) push(C, -4, 'ราศีวันเป็น 六害 (' + db + '–' + ds2 + ') — ระแวง/เข้าใจผิดกันง่าย', 'branch');
  if (BF_XING_.some(x => (x[0] === db && x[1] === ds2) || (x[1] === db && x[0] === ds2))) push(C, -4, 'ราศีวันเป็น 刑 (' + db + '–' + ds2 + ') — มีเรื่องกระทบกระทั่ง', 'branch');
  if (STEM_CLASH[bds] === sds) push(C, -6, 'ก้านวันชนกัน (' + bds + '–' + sds + ') — มุมมองต่างกันแรง', 'branch');
  else if (STEM_COMBINE[bds] && STEM_COMBINE[bds].partner === sds) push(C, 4, 'ก้านวันรวมกัน (' + bds + '+' + sds + ') — ผูกพันกัน', 'branch');
  if (CLASH[yb] === ys) push(C, -6, 'ปีเกิดชงกัน (' + BRANCH_TH[yb] + '–' + BRANCH_TH[ys] + ')', 'branch');
  else if ((LIU_HE[yb] && LIU_HE[yb].partner === ys) || (SANHE[yb] && SANHE[yb].partners.indexOf(ys) >= 0)) push(C, 4, 'ปีเกิดฮะกัน (' + BRANCH_TH[yb] + '–' + BRANCH_TH[ys] + ')', 'branch');
  // ② ส่งเสริมไหม
  const se = STEM_ELEM[sds];
  if (fav.has(se)) push(Sp, 12, 'ธาตุวันเกิดของลูกน้อง (' + ELEM_TH[se] + ') เป็นธาตุเสริมของนาย', 'element');
  else if (unfav.has(se)) push(Sp, -12, 'ธาตุวันเกิดของลูกน้อง (' + ELEM_TH[se] + ') เป็นธาตุระวังของนาย', 'element');
  let net = 0;
  ['year', 'month', 'hour'].forEach(k => { net += ev(STEM_ELEM[S[k][0]]); });
  ['year', 'month', 'day', 'hour'].forEach(k => { const hs = HIDDEN[S[k][1]], w = TL_HIDDEN_W_[hs.length]; net += hs.reduce((a, h, i) => a + w[i] * ev(STEM_ELEM[h]), 0); });
  net = Math.round(net * 10) / 10;
  const np = Math.max(-20, Math.min(20, Math.round(net * 4)));
  if (np) push(Sp, np, 'อักษรอื่นในดวงลูกน้องเติมธาตุ' + (np > 0 ? 'เสริม' : 'ระวัง') + 'ของนายมากกว่า (สุทธิ ' + (net > 0 ? '+' : '') + net + ')', 'element');
  if (isCai) push(Sp, fav.has(se) ? 8 : 2, 'ลูกน้องเป็น 財 ของนาย — ' + (fav.has(se) ? 'เป็นทรัพย์ที่นายต้องการ ทำเงิน/ผลงานให้ได้' : 'เป็นทรัพย์แต่นายไม่ได้ขาดธาตุนี้'), 'role');
  else if (role === '食神' || role === '傷官') push(Sp, fav.has(se) ? 5 : -3, 'ลูกน้องเป็นผลงาน (' + role + ') ของนาย — ' + (fav.has(se) ? 'ไอเดีย/ผลงานช่วยนาย' : 'นายต้องเสียแรงป้อนให้'), 'role');
  else if (role === '正印' || role === '偏印') push(Sp, fav.has(se) ? 8 : -4, 'ลูกน้องหนุนนาย (' + role + ') — ' + (fav.has(se) ? 'นายต้องการแรงหนุนนี้' : 'นายดวงแข็งอยู่แล้ว หนุนมากไปทำให้นายเฉื่อย'), 'role');
  else if (role === '劫財') push(Sp, -8, 'ลูกน้องเป็น 劫財 ของนาย — แย่งทรัพย์/ผลประโยชน์', 'role');
  if (G['食神']) push(Sp, 4, 'ดวงลูกน้องมี 食神 — ขยัน มีผลงานออกมาให้เห็น', 'trait');
  if (G['正財']) push(Sp, 3, 'ดวงลูกน้องมี 正財 — ซื่อสัตย์ รู้ค่าเงิน', 'trait');
  if (stemsS.indexOf('劫財') >= 0) push(Sp, -5, '劫財 บนก้านของลูกน้อง — ใช้เงินเปลือง/หาผลประโยชน์เข้าตัว', 'trait');
  const cmp = compareCharts(bn.input, sn.input);
  cmp.triggered.forEach(t => { if (t.sentiment === 'good') push(Sp, 5, 'รวมดวงแล้วครบ ' + t.label + ' (' + t.elemTh + ') — ดีต่อทั้งคู่', 'combo'); else if (t.sentiment === 'bad') push(Sp, -5, 'รวมดวงแล้วครบ ' + t.label + ' (' + t.elemTh + ') — เป็นธาตุระวัง', 'combo'); });
  const clash = bfClash_(S, sn.norm.timeKnown, B, bn.norm.timeKnown), trust = bfTrust_(S, sx, G, stemsS, role, clash);
  const tot = arr => Math.max(0, Math.min(100, 50 + arr.reduce((a, x) => a + x.points, 0)));
  const cs = tot(C), ss = tot(Sp);
  const cl = bfLevel_(cs, [[65, 'high', 'คุมได้'], [45, 'mid', 'คุมได้บางส่วน'], [0, 'low', 'คุมยาก']]);
  const sl = bfLevel_(ss, [[70, 'high', 'ส่งเสริมมาก'], [55, 'good', 'ส่งเสริม'], [45, 'mid', 'กลาง ๆ'], [0, 'low', 'บั่นทอน']]);
  const sup = ss >= 55, ctl = cs >= 65;
  const vk = ctl && sup ? 'ideal' : cs >= 45 && sup ? 'good' : ctl && ss < 45 ? 'obedient' : cs < 45 && sup ? 'talent' : cs < 45 && ss < 45 ? 'avoid' : 'normal';
  const person = (n, nat, an, sea) => ({name: n.norm.name, dayPillar: nat.pillars.day, dayStem: nat.pillars.day[0], elem: STEM_ELEM[nat.pillars.day[0]], elemTh: ELEM_TH[STEM_ELEM[nat.pillars.day[0]]],
    yinYang: STEM_YANG[nat.pillars.day[0]] ? '+' : '-', strong: an.strong, seasonalScore: sea.score, favorableTh: an.favorable.map(e => ELEM_TH[e]), unfavorableTh: an.unfavorable.map(e => ELEM_TH[e]),
    timeKnown: n.norm.timeKnown, genderKnown: n.norm.genderKnown});
  const advice = [R.how];
  if (isCai && bossWeak) advice.push('นายดวงอ่อน: อย่ามอบอำนาจเงิน/คน มากเกินไป ให้มีระบบตรวจสอบ');
  if (CLASH[db] === ds2) advice.push('ราศีวันชงกัน: สื่อสารเป็นลายลักษณ์อักษร หลีกเลี่ยงการตัดสินใจตอนอารมณ์');
  if (stemsS.indexOf('傷官') >= 0) advice.push('มี 傷官: ให้พื้นที่เสนอความคิด แต่ตกลงเรื่องการตัดสินใจขั้นสุดท้ายให้ชัด');
  return {
    apiVersion: HORA_API_VERSION,
    boss: person(bn, bNat, bAn, bSea), staff: person(sn, sNat, sAn, sSea),
    bossSeesStaff: {god: role, godTh: godTh(role), meaning: role ? TEN_GOD_INFO[role].meaning : ''},
    staffSeesBoss: {god: back, godTh: godTh(back), meaning: back ? TEN_GOD_INFO[back].meaning : ''},
    control: {score: cs, level: cl[1], levelTh: cl[2], reasons: C},
    support: {score: ss, level: sl[1], levelTh: sl[2], reasons: Sp},
    verdict: {key: vk, th: BF_VERDICT_[vk], fit: vk === 'ideal' || vk === 'good'},
    trust: trust, clash: clash,
    // มือขวา = เป็นขาเป็นไม้ได้ + ไว้ใจได้ (≥55) + ไม่มีเสาใดชงกับนาย
    rightHand: (vk === 'ideal' || vk === 'good') && trust.score >= 55 && clash.none,
    advice: advice,
    approx: !bn.norm.timeKnown || !sn.norm.timeKnown
  };
}

// มือขวา: หาคนทำงานแทนนายได้หลายคนพร้อมกัน (ผู้บริหารสั่ง 16 ต.ค. 2569: ทำงานแทนเจ้าของ 1 และ 2 · ไว้ใจได้ · ไม่ชงกับเจ้าของ)
// apiRightHand(bosses[], candidate, opts) — ใช้ bossFit กับนายทุกคน · passAll = ผ่านกับนายทุกคน
//   เพิ่ม (ผู้บริหารสั่ง 16 ต.ค. 2569: "นำปีจรและวัยจรมาคำนวณด้วย … ในประวัติทราบเฉพาะ วัน เดือน ปี 3 เสา ซึ่งมีโอกาสทำให้ดวงพลิก"):
//   luck = วัยจร (大運) ของผู้สมัครตอนนี้ส่งเสริมนายไหม (ดู rhLuck_) · ปีจร (流年) 3 ปีข้างหน้า
//   bosses[].luckPass = ไว้ใจได้ (≥55) + ไม่ชง + วัยจรส่งเสริมนายคนนั้น → passWithLuck = ผ่านแบบเดิม หรือ ผ่านด้วยวัยจร
//   withLuck = {passAll, passAny, anyNc} นับรวมคนที่ผ่านด้วยวัยจร · anyNc = มือขวาคนใดคนหนึ่ง + ไม่ชงกับนายทุกคน
//   opts.hours = true และไม่ทราบเวลาเกิด → hours: ลองครบ 12 ยาม นับว่าผ่านกี่ยาม (ผ่าน ≥ hours.min = นิ่ง ไม่พลิกตามเวลาเกิด)
//     ชงในการลอง 12 ยามนับเฉพาะ 3 เสาที่รู้ (ปี เดือน วัน) — เจ้าของ 2 คนมีราศีรวม 6 ราศี ราศียามของผู้สมัครจึงชงแน่ 6 ใน 12 ยาม
//     ถ้านับเสายามด้วยจะไม่มีใครผ่านเกินครึ่ง → ยามที่จะชงแจ้งแยกใน hours.clashBranches (ไว้ถามเวลาเกิดตอนสัมภาษณ์)
//     ความไว้ใจในแต่ละยามจึงหักแต้มชงตาม 3 เสาเดียวกัน (rhTrust3_)
//   opts.year = ปีที่ดูวัยจร (ไม่ส่ง = ปีนี้)
function rhBoss_(b, candidate){
  const f = apiBossFit(b, candidate);
  return {name: f.boss.name, pass: f.rightHand, verdict: f.verdict, control: {score: f.control.score, levelTh: f.control.levelTh},
    support: {score: f.support.score, levelTh: f.support.levelTh}, trust: f.trust, clash: f.clash, bossSeesStaff: f.bossSeesStaff, advice: f.advice};
}
// ธงรวมของนายทุกคน — pass = ผ่านแบบเดิม · lp = ผ่านด้วยวัยจร
function rhFlags_(L, lp){
  const p = (x, i) => x.pass || (lp && lp[i]);
  const passAll = L.length > 0 && L.every(x => x.pass), passAny = L.some(x => x.pass), clashFree = L.every(x => x.clash.none);
  const wAll = L.length > 0 && L.every(p), wAny = L.some(p);
  return {passAll: passAll, passAny: passAny, clashFree: clashFree, anyNc: passAny && clashFree,
    withLuck: {passAll: wAll, passAny: wAny, anyNc: wAny && clashFree}};
}
function apiRightHand(bosses, candidate, opts){
  opts = opts || {};
  const B = (bosses || []).filter(b => b && b.birthDate);
  const L = B.map(b => rhBoss_(b, candidate));
  const luck = B.length ? rhLuck_(B, candidate, opts.year ? +opts.year : bkkY(bkkNow())) : null;
  const lp = L.map((x, i) => !!(luck && luck.bosses[i].supports) && x.trust.score >= 55 && x.clash.none);
  L.forEach((x, i) => { x.luckSupports = !!(luck && luck.bosses[i].supports); x.luckPass = lp[i]; x.passWithLuck = x.pass || lp[i]; });
  const F = rhFlags_(L, lp), passAll = F.passAll, passAny = F.passAny, clashFree = F.clashFree;
  const why = x => !x.clash.none ? 'ชง ' + x.clash.count + ' คู่เสา' : !x.verdict.fit ? x.verdict.th.split(' — ')[0] : x.trust.score < 55 ? 'ความไว้ใจ ' + x.trust.score : '';
  const summaryTh = !L.length ? 'ยังไม่ได้ตั้งวันเกิดเจ้าของ' : passAll ? 'มือขวาได้ทั้ง ' + L.length + ' คน — คุมได้ ส่งเสริม ไว้ใจได้ ไม่ชง'
    : L.map(x => (x.name || 'นาย') + ': ' + (x.pass ? 'ผ่าน' : 'ไม่ผ่าน (' + why(x) + ')')).join(' · ');
  const sn = apiNormalizePerson_(candidate).norm;
  let hours = null;
  if (opts.hours && !sn.timeKnown && B.length){
    const clashBr = new Set();
    const list = RH_HOURS_.map(t => {
      const c = Object.assign({}, candidate, {birthTime: t}), H = B.map((b, i) => {
        const x = rhBoss_(b, c), base = L[i], ts = rhTrust3_(x.trust, base.clash);
        x.clash.list.forEach(z => { if (z.staffPos === 'hour') clashBr.add(z.staff); });
        return {pass: x.verdict.fit && ts >= 55 && base.clash.none, trustScore: ts, clash: base.clash};
      });
      const hp = H.map((x, i) => !!luck.bosses[i].supports && x.trustScore >= 55 && x.clash.none), f = rhFlags_(H, hp);
      return {time: t, branch: getNatal(apiNormalizePerson_(c).input).pillars.hour[1], passAll: f.passAll, passAny: f.passAny, clashFree: f.clashFree, anyNc: f.anyNc, withLuck: f.withLuck};
    });
    const cnt = (g) => { const o = {}; ['passAll', 'passAny', 'clashFree', 'anyNc'].forEach(k => { o[k] = list.filter(x => (g ? (k === 'clashFree' ? x[k] : x.withLuck[k]) : x[k])).length; }); return o; };
    hours = {n: list.length, min: RH_MIN_HOURS_, natal: cnt(false), withLuck: cnt(true), list: list,
      clashBranches: RH_HOURS_.map((t, i) => list[i].branch).filter(b => clashBr.has(b))};
  }
  return {apiVersion: HORA_API_VERSION, passAll: passAll, passAny: passAny, clashFree: clashFree, summaryTh: summaryTh, bosses: L,
    anyNc: F.anyNc, withLuck: F.withLuck, luck: luck, hours: hours};
}
// ความไว้ใจที่หักแต้มชงตามเสาที่รู้ (3 เสา) แทนชงของยามที่สมมติ
function rhTrust3_(trust, clash3){
  const pts = trust.reasons.filter(x => x.text.indexOf('ชงกับนาย') !== 0).reduce((a, x) => a + x.points, 0) - (clash3.none ? 0 : Math.min(15, 5 * clash3.count));
  return Math.max(0, Math.min(100, 50 + pts));
}
// 12 ยาม — เวลา xx:30 ตกยามเดียวกันทั้ง 2 ระบบ (majo ยาม 子 = 00–02 · standard ยาม 子 = 23–01)
const RH_HOURS_ = ['00:30','02:30','04:30','06:30','08:30','10:30','12:30','14:30','16:30','18:30','20:30','22:30'], RH_MIN_HOURS_ = 7;
// วัยจร (大運) ของผู้สมัครปีนั้น ส่งเสริมนายไหม — เสาวัยจรเข้าทางธาตุเสริมของนาย (tlPillarVal_ ≥ 1) และไม่ชน/ชงเสาวันของนาย
//   ไม่ทราบเพศ = วัยจรหมุนได้ 2 ทาง → คิดทั้ง 2 ทาง นับว่าส่งเสริมเมื่อส่งเสริมทั้งคู่ (กันพลาด)
//   ปีจร (流年) 3 ปี: ชงราศีวันของผู้สมัคร = ปีที่ผู้สมัครไม่นิ่ง · เข้าทางธาตุเสริมของนาย = ปีที่ผู้สมัครช่วยนายได้มาก
function rhLuck_(bosses, candidate, year){
  const sn = apiNormalizePerson_(candidate).norm;
  const C = (sn.genderKnown ? [candidate.gender] : ['ชาย', 'หญิง']).map(g => tlPerson_(Object.assign({}, candidate, {gender: g}), 'ผู้สมัคร'));
  const P = bosses.map(b => tlPerson_(b, String(b.name || '')));
  const cur = C.map(c => c.luckOf(year));
  const cand = C[0], lc = cur[0];
  const perBoss = P.map((p, bi) => {
    const one = cur.map(l => { const v = tlPillarVal_(p, l.jiazi), x = tlCross_(l.jiazi, p.pillars.day); return {v: v, x: x, ok: v >= 1 && x >= 0}; });
    const ok = one.every(o => o.ok), o = one[0];
    const text = (ok ? 'วัยจรของผู้สมัครส่งเสริม ' : 'วัยจรของผู้สมัครยังไม่ส่งเสริม ') + (p.label || ('นาย ' + (bi + 1))) + ' (' + cur.map(l => l.jiazi).join(' / ') + ' · '
      + one.map(z => (z.v > 0 ? '+' : '') + z.v).join(' / ') + (one.some(z => z.x < 0) ? ' · ชน/ชงเสาวันของนาย' : one.some(z => z.x > 0) ? ' · ฮะกับเสาวันของนาย' : '') + ')';
    return {name: p.label, value: o.v, cross: o.x, supports: ok, values: one.map(z => z.v), text: text};
  });
  const annual = [0, 1, 2].map(k => {
    const y = year + k, a = pillarYear(bkkDate(y, 5, 15)), dc = CLASH[a[1]] === cand.pillars.day[1];
    const help = P.map(p => tlPillarVal_(p, a));
    return {year: y, jiazi: a, candDayClash: dc, bossValues: help,
      text: 'ปีจร ' + y + ' ' + a + (dc ? ' ชงราศีวันของผู้สมัคร (ปีที่ผู้สมัครไม่นิ่ง)' : '') };
  });
  return {year: year, genderKnown: sn.genderKnown,
    current: {jiazi: lc.jiazi, yearStart: lc.yearStart, yearEnd: lc.yearEnd, ageStart: lc.ageStart, ageEnd: lc.ageEnd, selfValue: lc.value, selfTh: lc.ratingTh,
      alt: C.length > 1 ? {jiazi: cur[1].jiazi, yearStart: cur[1].yearStart, yearEnd: cur[1].yearEnd} : null},
    bosses: perBoss, supportAny: perBoss.some(x => x.supports), supportAll: perBoss.length > 0 && perBoss.every(x => x.supports), annual: annual};
}

// 十神 ของก้าน other เทียบ 日主 dayStem — {key, th, meaning}
function apiTenGod(dayStem, otherStem){
  const k = tenGodKey(dayStem, otherStem);
  return {key: k, th: godTh(k), meaning: k ? TEN_GOD_INFO[k].meaning : ''};
}

// ข้อความสรุปดวงสำหรับใส่ใน prompt ของ AI ในโปรแกรมอื่น (ภาษาไทย หลายบรรทัด)
function apiPromptContext(person){
  const c = apiChart(person);
  const P = c.pillars;
  const line = (lbl, pp) => lbl + ': ' + pp.jiazi + ' (' + pp.stemTh + ' ' + pp.animalTh + ') · 十神 ' + pp.godTh + ' · 納音 ' + pp.nayin.name;
  const out = [
    line('เสาปี (年柱)', P.year), line('เสาเดือน (月柱)', P.month), line('เสาวัน (日柱)', P.day), line('เสายาม (時柱)', P.hour) + (c.person.timeKnown ? '' : ' — ไม่ทราบเวลาเกิด (ใช้ 12:00)'),
    '日主: ' + c.dayMaster.stem + ' ธาตุ' + c.dayMaster.elemTh + c.dayMaster.yinYang + ' · วิธีนับ: ' + c.dayMaster.strengthTh + ' · ถ่วงฤดูกาล ' + c.dayMaster.seasonal.state + ' = ' + c.dayMaster.seasonal.verdict + ' (' + c.dayMaster.seasonal.score + '%)',
    'ธาตุเสริม: ' + c.favorable.map(e => e.elemTh).join(', ') + ' · ธาตุระวัง: ' + c.unfavorable.map(e => e.elemTh).join(', '),
    'สัดส่วนธาตุ: ' + c.elements.map(e => e.elemTh + ' ' + e.pct + '%').join(', '),
    '空亡: ' + c.kongWang.day.join(' ') + (c.shensha.length ? ' · 神煞: ' + c.shensha.map(s => s.key + '(' + s.positions.join('/') + ')').join(', ') : ''),
    'วัยจร: เริ่มอายุ ' + c.luck.startAge + ' ปี ' + (c.luck.forward ? 'หมุนตาม' : 'หมุนทวน') + ' · ' + c.luck.pillars.slice(0, 6).map(l => l.ageStart + '-' + l.ageEnd + ' ' + l.jiazi).join(', ')
  ];
  return out.join('\n');
}

// ชุดฟังก์ชันที่ HoraLib.gs เปิดให้โปรแกรมอื่นใช้ (tools/bundle.mjs เรียกตัวนี้ตอนท้าย bundle)
function horaPublicApi_(){
  return {
    apiVersion: HORA_API_VERSION,
    chart: apiChart,
    relation: apiRelation,
    relationTimeline: apiRelationTimeline,
    bossFit: apiBossFit,
    rightHand: apiRightHand,
    daySummary: apiDaySummary,
    tenGod: apiTenGod,
    promptContext: apiPromptContext
  };
}
