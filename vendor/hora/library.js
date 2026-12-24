// ====================== 📚 คลังคำอ่านพื้นดวง (สร้างล่วงหน้าด้วย Local AI · เก็บในชีต) ======================
// ชุดที่ 1: 日主 × 月令 = 10 × 12 = 120 แบบ (ธาตุตัวเองเกิดในฤดูไหน → นิสัยพื้นฐาน แนวโน้มดวงแข็ง/อ่อน ธาตุที่มักต้องการ)
// ชุดที่ 2: 日柱 = 60 แบบ (เสาวันเกิด → นิสัยเฉพาะตัว ตำแหน่งคู่ครอง)
// ชุดโมดูล (หน้าเว็บประกอบเป็นคำอ่านเฉพาะบุคคล): 日主 10 · 十神×ตำแหน่ง 40 · 用神/忌神 10 · 納音 30 · 神煞×ตำแหน่ง 49
//   · 刑沖合害×คู่เสา 272 · 大運×十神×ช่วงวัย 40 · ความเข้ากัน日主 100 · ปีนักษัตร 78 · คู่เลขเบอร์ 55 · 流年 日主×ปี 600
//   · ดวงแข็ง/อ่อน×日主 20 · 十神ในราศีปี/เดือน/ยาม 30 · ความเข้ากันราศีวัน 78 · 流月 日主×เดือน 600
//   รวมทุกชุด 2,192 ชิ้น — เพิ่มชุด/รายการใหม่ได้ แถวที่ขาดจะถูกเติมในชีตเองรอบถัดไป (ต้องรัน startLibraryBuild ใหม่ถ้า trigger ลบตัวเองไปแล้ว)
// ใช้เป็นฐานข้อมูลคำอ่าน/หน้าเว็บ SEO ภายหลัง — ทุกชิ้นควรมีคนตรวจก่อนใช้จริง (คอลัมน์ reviewed)
//
// วิธีใช้ (ใน Apps Script editor): รัน startLibraryBuild → สร้างชีต + ตั้งเวลา libraryTick ทุก 5 นาที แล้วเริ่มทำทันที
//   แต่ละรอบทำได้ราว 4–8 ชิ้น (Apps Script จำกัด 6 นาที/ครั้ง) · ครบทุกชิ้นแล้ว trigger ลบตัวเอง
//   ดูความคืบหน้า: libraryStatus · หยุด: stopLibraryBuild · สร้างชิ้นไหนใหม่: แก้ status ในชีตเป็น pending
// เรียก Local AI ตรง (callLocalAI_) ไม่สลับไป Gemini — เครื่องปิด = รอบนั้นหยุด รอบถัดไปลองใหม่เอง

const LIB_SHEET_PROP = 'LIBRARY_SHEET_ID';
const LIB_HEADERS = ['key', 'title', 'status', 'text', 'model', 'tokens', 'chars', 'continued', 'seconds', 'attempts', 'updated', 'error', 'facts', 'reviewed', 'godCheck'];
// godCheck = ผลตัวตรวจ 十神 (aiGodCheck_) เฉพาะชุดที่มี 日主 (libDayStemOf_) · ชิ้นที่เสร็จก่อนมีตัวตรวจ (ช่องว่าง) ถูกตรวจย้อนหลังทีละชุด
const LIB_RETRY_DEADLINE_MS = 330000; // เขียนใหม่เมื่อคาดว่าจบก่อน 5.5 นาที (Apps Script ตัดที่ 6 นาที)
const LIB_AUDIT_BUDGET_MS = 30000;    // ตรวจย้อนหลังต่อรอบไม่เกินเท่านี้ (อ่าน/เขียนชีตทีละแถว)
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
  },
  'dm': {
    tab: '日主', label: '日主 (ธาตุตัวเอง 10 แบบ)',
    items: function(){ return STEMS.slice(); },
    title: function(key){ return '日主 ' + key + ' (' + STEM_TH[key] + ' · ' + LIB_STEM_IMAGE[key] + ')'; },
    facts: function(key){ return libDmFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('สำหรับคนที่' + LIB_SETS.dm.title(key), facts, [
        ['ภาพรวมตัวตน', 'ภาพเปรียบของ ' + key + ' และธาตุ' + ELEM_TH[STEM_ELEM[key]] + (STEM_YANG[key] ? 'หยาง' : 'หยิน')],
        ['นิสัย จุดแข็ง จุดอ่อน'], ['การงานและอาชีพที่เหมาะ'], ['การเงิน'], ['ความรักและความสัมพันธ์', 'รวมถึง日主ที่ฮะ/ชงกัน'],
        ['สุขภาพ', 'อวัยวะตามธาตุ'], ['神煞 ประจำ日主นี้', 'ตามที่ให้ไว้ในข้อมูล'], ['คำแนะนำในการใช้ชีวิต']
      ], '600–900');
    }
  },
  'god-pos': {
    tab: '十神×宮位', label: '十神 × ตำแหน่งเสา (40 แบบ)',
    items: function(){
      const out = [];
      LIB_GODS.forEach(function(g){ LIB_POS_ORDER.forEach(function(p){ out.push(g + '@' + p); }); });
      return out;
    },
    title: function(key){ const k = libKey_(key); return k.val + ' (' + TEN_GOD_INFO[k.val].th + ') ที่' + LIB_POS[k.pos].th; },
    facts: function(key){ return libGodPosFacts_(key); },
    prompt: function(key, facts){
      const k = libKey_(key);
      return libPrompt_('ของ "' + LIB_SETS['god-pos'].title(key) + '" ในดวง', facts, [
        ['ความหมายของ ' + k.val + ' ที่' + LIB_POS[k.pos].th], ['ผลต่อเรื่องของตำแหน่งนี้', LIB_POS[k.pos].palace],
        ['ด้านดีที่ใช้ประโยชน์ได้'], ['ด้านที่ต้องระวัง'], ['คำแนะนำ']
      ], '300–500', 'นี่เป็นความหมายขององค์ประกอบเดียวในดวง ผลจริงขึ้นกับธาตุเสริม/ธาตุที่ต้องระวังและเสาอื่น — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'yongshen': {
    tab: '用神·忌神', label: 'ธาตุเสริม/ธาตุระวัง (10 แบบ)',
    items: function(){
      const out = [];
      ['用神', '忌神'].forEach(function(t){ LIB_ELEMS.forEach(function(e){ out.push(t + ':' + e); }); });
      return out;
    },
    title: function(key){ const k = libKey_(key); return (k.type === '用神' ? 'ธาตุเสริม (用神) ' : 'ธาตุที่ต้องระวัง (忌神) ') + 'ธาตุ' + ELEM_TH[k.val]; },
    facts: function(key){ return libYongFacts_(key); },
    prompt: function(key, facts){
      const good = libKey_(key).type === '用神';
      return libPrompt_('สำหรับคนที่ดวงมี' + LIB_SETS.yongshen.title(key), facts, good ? [
        ['ธาตุนี้ช่วยดวงอย่างไร'], ['สี ทิศ และเลขที่เสริมดวง'], ['อาชีพและสภาพแวดล้อมที่เหมาะ'],
        ['ช่วงเวลาที่มักดี', 'ฤดู/ปี/วัยจรที่ธาตุนี้เด่น'], ['คำแนะนำในชีวิตประจำวัน']
      ] : [
        ['เมื่อธาตุนี้มากเกินดวงเป็นอย่างไร'], ['สี ทิศ และสภาพแวดล้อมที่ควรเลี่ยงหรือใช้แต่น้อย'],
        ['ช่วงเวลาที่ต้องระวัง', 'ฤดู/ปี/วัยจรที่ธาตุนี้เด่น'], ['สุขภาพที่ควรดูแล'], ['วิธีถ่วงสมดุล', 'ใช้ธาตุที่ข่มหรือระบายธาตุนี้']
      ], '400–600', 'ธาตุเสริม/ธาตุระวังต่างกันในแต่ละดวง คำอ่านนี้เป็นแนวทางทั่วไปของธาตุนี้ — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'nayin': {
    tab: '納音', label: '納音 (ธาตุชีวิต 30 แบบ)',
    items: function(){ return NAYIN_NAMES.map(function(x){ return x[0]; }); },
    title: function(key){ const ny = NAYIN_NAMES.filter(function(x){ return x[0] === key; })[0]; return '納音 ' + key + ' (' + ny[1] + ')'; },
    facts: function(key){ return libNayinFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ของ ' + LIB_SETS.nayin.title(key) + ' สำหรับคนที่納音ปีเกิดเป็นแบบนี้', facts, [
        ['ภาพเปรียบของ ' + key], ['นิสัยและแนวทางชีวิต'], ['การงานและการเงิน'],
        ['ความสัมพันธ์กับ納音ธาตุอื่น', 'ตามวงจรผลิต/ข่มที่ให้ไว้'], ['คำแนะนำ']
      ], '400–600');
    }
  },
  'shensha': {
    tab: '神煞×宮位', label: '神煞 × ตำแหน่งเสา',
    items: function(){
      const out = [];
      SHENSHA_DEFS.forEach(function(d){
        (d.basis === 'dayPillar' ? ['日'] : LIB_POS_ORDER).forEach(function(p){ out.push(d.key + '@' + p); });
      });
      return out;
    },
    title: function(key){
      const k = libKey_(key), d = SHENSHA_DEFS.filter(function(x){ return x.key === k.val; })[0];
      return d.icon + ' ' + d.key + ' (' + d.th + ') ที่' + LIB_POS[k.pos].th;
    },
    facts: function(key){ return libShenshaFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ของดาว ' + LIB_SETS.shensha.title(key), facts, [
        ['ความหมายของดาวนี้'], ['เมื่ออยู่ที่' + LIB_POS[libKey_(key).pos].th, LIB_POS[libKey_(key).pos].palace],
        ['ด้านดี'], ['ด้านที่ต้องระวัง'], ['คำแนะนำ']
      ], '300–500', 'นี่เป็นความหมายของดาวดวงเดียว ผลจริงขึ้นกับทั้งดวง — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'inter': {
    tab: '刑沖合害', label: 'ฮะ/ชง/ไห่/เฮ้ง/พัว ระหว่างเสา',
    items: function(){
      const out = [];
      LIB_REL_ORDER.forEach(function(t){
        LIB_REL[t].pairs.forEach(function(pr){ LIB_PILLAR_PAIRS.forEach(function(pp){ out.push(t + ':' + pr + '@' + pp); }); });
      });
      Object.keys(LIB_TRIO).forEach(function(t){ Object.keys(LIB_TRIO[t].groups).forEach(function(g){ out.push(t + ':' + g); }); });
      return out;
    },
    title: function(key){ return libInterTitle_(key); },
    facts: function(key){ return libInterFacts_(key); },
    prompt: function(key, facts){
      const k = libKey_(key);
      return libPrompt_('ของ "' + LIB_SETS.inter.title(key) + '" ในดวง', facts, LIB_TRIO[k.type] ? [
        ['ความหมายของ' + k.type + ' ' + k.val], ['เมื่อธาตุที่ได้เป็นธาตุเสริมของดวง'], ['เมื่อธาตุที่ได้เป็นธาตุที่ต้องระวัง'], ['คำแนะนำ']
      ] : [
        ['ความหมายของความสัมพันธ์คู่นี้'], ['เมื่อเกิดระหว่าง' + LIB_POS[k.pos[0]].th + 'กับ' + LIB_POS[k.pos[1]].th, 'เรื่อง/บุคคล/ช่วงวัยที่เกี่ยวข้อง'],
        ['ด้านดีที่ใช้ประโยชน์ได้'], ['ด้านที่ต้องระวัง'], ['คำแนะนำ']
      ], '300–500', 'นี่เป็นความหมายของความสัมพันธ์คู่เดียว ผลจริงขึ้นกับธาตุเสริม/ธาตุที่ต้องระวังและเสาอื่น — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'luck': {
    tab: '大運×十神', label: 'วัยจร (大運) × 十神 × ช่วงวัย',
    items: function(){
      const out = [];
      LIB_GODS.forEach(function(g){ LIB_AGE_ORDER.forEach(function(a){ out.push('大運:' + g + '@' + a); }); });
      return out;
    },
    title: function(key){ const k = libKey_(key); return 'วัยจร (大運) ' + k.val + ' (' + TEN_GOD_INFO[k.val].th + ') ช่วง' + LIB_AGES[k.pos]; },
    facts: function(key){ return libLuckFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ของ' + LIB_SETS.luck.title(key), facts, [
        ['ภาพรวม 10 ปีนี้'], ['ถ้าธาตุของวัยจรเป็นธาตุเสริมของดวง'], ['ถ้าธาตุของวัยจรเป็นธาตุที่ต้องระวัง'],
        ['การงาน การเงิน ความรัก สุขภาพ ในช่วงวัยนี้'], ['คำแนะนำ']
      ], '400–600', 'วัยจรให้ผลต่างกันตามดวงแต่ละคน — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'compat-dm': {
    tab: '合日主', label: 'ความเข้ากัน 日主 × 日主 (100 แบบ)',
    items: function(){
      const out = [];
      STEMS.forEach(function(a){ STEMS.forEach(function(b){ out.push(a + '>' + b); }); });
      return out;
    },
    title: function(key){ return '日主 ' + key[0] + ' (' + STEM_TH[key[0]] + ') กับ日主 ' + key[2] + ' (' + STEM_TH[key[2]] + ')'; },
    facts: function(key){ return libCompatDmFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ความเข้ากันจากมุมของคน日主 ' + key[0] + ' ที่มีคนใกล้ชิดเป็น日主 ' + key[2], facts, [
        ['ภาพรวมความสัมพันธ์', 'มองจากฝ่ายเรา'], ['อีกฝ่ายเป็น十神อะไรของเรา', 'ความหมายต่อความรัก งาน และมิตรภาพ'],
        ['จุดที่เสริมกัน'], ['จุดที่ต้องระวัง'], ['คำแนะนำสำหรับฝ่ายเรา']
      ], '400–600', 'นี่เป็นการเทียบเฉพาะ日主 ความเข้ากันจริงต้องดูทั้งดวง — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'compat-zod': {
    tab: '合生肖', label: 'ความเข้ากันปีนักษัตร (78 คู่)',
    items: function(){
      const out = [];
      for (let i = 0; i < 12; i++) for (let j = i; j < 12; j++) out.push(BRANCH[i] + '×' + BRANCH[j]);
      return out;
    },
    title: function(key){ return 'ปี' + BRANCH_TH[key[0]] + ' (' + key[0] + ') กับปี' + BRANCH_TH[key[2]] + ' (' + key[2] + ')'; },
    facts: function(key){ return libCompatZodFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ความเข้ากันของคนเกิด' + LIB_SETS['compat-zod'].title(key), facts, [
        ['ภาพรวมความเข้ากัน'], ['ความรักและชีวิตคู่'], ['การทำงานและหุ้นส่วน'], ['จุดที่ต้องระวัง'], ['คำแนะนำ']
      ], '400–600', 'ปีนักษัตรเป็นการดูคร่าว ๆ ความเข้ากันจริงต้องดูทั้งดวง — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'phone': {
    tab: 'คู่เลขเบอร์', label: 'คู่เลขเบอร์โทร (55 คู่)',
    items: function(){ return Object.keys(PHONE_PAIR_POINTS).map(function(p){ return 'เลข' + p; }); },
    title: function(key){ const p = key.replace(/^เลข/, ''); return 'คู่เลข ' + p + (p[0] !== p[1] ? ' / ' + p[1] + p[0] : '') + ' · ' + PHONE_PAIR_MEANING[p].label; },
    facts: function(key){ return libPhoneFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ของ' + LIB_SETS.phone.title(key) + ' ในเบอร์โทรศัพท์ (เลขศาสตร์ดวงดาว + ธาตุ 河圖 เทียบดวงจีน)', facts, [
        ['ความหมายของคู่เลขนี้'], ['ด้านดี'], ['ด้านที่ต้องระวัง'], ['เหมาะกับใคร/อาชีพแบบไหน'], ['ธาตุของคู่เลขกับดวงจีน', 'เมื่อเป็นธาตุเสริมหรือธาตุที่ต้องระวังของเจ้าของเบอร์']
      ], '300–500', LIB_PHONE_SCOPE);
    }
  },
  'flow-year': {
    tab: '流年', label: 'ปีจร (流年) 日主 × ปี (600 แบบ)',
    items: function(){
      const out = [];
      STEMS.forEach(function(s){ for (let i = 0; i < 60; i++) out.push('流年:' + s + '@' + STEMS[i % 10] + BRANCH[i % 12]); });
      return out;
    },
    title: function(key){
      const k = libKey_(key), yr = libYearOf_(k.pos);
      return 'ปี ' + k.pos + ' (ค.ศ. ' + yr + ' · ' + BRANCH_TH[k.pos[1]] + ') สำหรับ日主 ' + k.val + ' (' + STEM_TH[k.val] + ')';
    },
    facts: function(key){ return libFlowYearFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ดวงปีจร ' + LIB_SETS['flow-year'].title(key), facts, [
        ['ภาพรวมปีนี้'], ['การงาน'], ['การเงิน'], ['ความรักและครอบครัว'], ['สุขภาพ'], ['คำแนะนำ', 'สิ่งที่ควรทำและควรเลี่ยงในปีนี้']
      ], '500–800', 'นี่เป็นดวงปีของคน日主นี้โดยรวม ผลจริงขึ้นกับธาตุเสริม/ธาตุที่ต้องระวังและราศีในดวง (เช่น ราศีปีจรชงหรือฮะกับราศีในดวง) — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'strength': {
    tab: '身強身弱', label: 'ดวงแข็ง/ดวงอ่อน × 日主 (20 แบบ)',
    items: function(){
      const out = [];
      ['身強', '身弱'].forEach(function(t){ STEMS.forEach(function(s){ out.push(t + ':' + s); }); });
      return out;
    },
    title: function(key){ const k = libKey_(key); return '日主 ' + k.val + ' (' + STEM_TH[k.val] + ') ' + (k.type === '身強' ? 'ดวงแข็ง (身強)' : 'ดวงอ่อน (身弱)'); },
    facts: function(key){ return libStrengthFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('สำหรับคนที่' + LIB_SETS.strength.title(key), facts, [
        ['ดวงแข็ง/อ่อนหมายความว่าอะไรสำหรับ日主นี้'], ['นิสัยและวิธีใช้พลังของตัวเอง'],
        ['ธาตุที่เป็นคุณและวิธีเสริม', 'สี ทิศ อาชีพ กิจกรรม ตามที่ให้ไว้ในข้อมูล'], ['ธาตุที่ต้องระวังและวิธีถ่วงสมดุล'],
        ['คำแนะนำในการใช้ชีวิต', 'การงาน การเงิน ความสัมพันธ์']
      ], '400–600', 'ความแข็ง/อ่อนนับจากทั้งดวง ผลจริงขึ้นกับเสาอื่นและวัยจรด้วย — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'god-branch': {
    tab: '十神×地支', label: '十神 ของราศีในเสาปี/เดือน/ยาม (30 แบบ)',
    items: function(){
      const out = [];
      LIB_GODS.forEach(function(g){ ['年', '月', '時'].forEach(function(p){ out.push('支:' + g + '@' + p); }); });
      return out;
    },
    title: function(key){ const k = libKey_(key); return k.val + ' (' + TEN_GOD_INFO[k.val].th + ') ใน' + LIB_POS[k.pos].branch.replace(/ \(.*\)$/, ''); },
    facts: function(key){ return libGodBranchFacts_(key); },
    prompt: function(key, facts){
      const k = libKey_(key);
      return libPrompt_('ของ "' + LIB_SETS['god-branch'].title(key) + '" ในดวง', facts, [
        ['ความหมายของ ' + k.val + ' ที่ซ่อนอยู่ในราศี', 'ต่างจากที่ปรากฏบนก้านอย่างไร'], ['ผลต่อเรื่องของตำแหน่งนี้', LIB_POS[k.pos].palace],
        ['ด้านดีที่ใช้ประโยชน์ได้'], ['ด้านที่ต้องระวัง'], ['คำแนะนำ']
      ], '300–500', 'นี่เป็นความหมายขององค์ประกอบเดียวในดวง ผลจริงขึ้นกับธาตุเสริม/ธาตุที่ต้องระวังและเสาอื่น — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'compat-day': {
    tab: '合日支', label: 'ความเข้ากันราศีวัน (ตำแหน่งคู่ครอง) 78 คู่',
    items: function(){
      const out = [];
      for (let i = 0; i < 12; i++) for (let j = i; j < 12; j++) out.push('夫妻:' + BRANCH[i] + '×' + BRANCH[j]);
      return out;
    },
    title: function(key){ const v = libKey_(key).val; return 'ราศีวัน ' + v[0] + ' (' + BRANCH_TH[v[0]] + ') กับราศีวัน ' + v[2] + ' (' + BRANCH_TH[v[2]] + ')'; },
    facts: function(key){ return libCompatDayFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ความเข้ากันของคู่ที่' + LIB_SETS['compat-day'].title(key) + ' (ราศีวัน = ตำแหน่งคู่ครองของแต่ละคน)', facts, [
        ['ภาพรวมความเข้ากันในชีวิตคู่'], ['การใช้ชีวิตร่วมกันในบ้าน', 'นิสัยในบ้าน ความต้องการทางใจ'], ['จุดที่เสริมกัน'], ['จุดที่ต้องระวัง'], ['คำแนะนำสำหรับคู่นี้']
      ], '400–600', 'ราศีวันเป็นส่วนหนึ่งของดวง ความเข้ากันจริงต้องดูทั้งดวง (ธาตุตัวเอง ธาตุเสริม วัยจร) — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  },
  'flow-month': {
    tab: '流月', label: 'เดือนจร (流月) 日主 × เดือน (600 แบบ)',
    items: function(){
      const out = [];
      STEMS.forEach(function(s){ for (let i = 0; i < 60; i++) out.push('流月:' + s + '@' + STEMS[i % 10] + BRANCH[i % 12]); });
      return out;
    },
    title: function(key){
      const k = libKey_(key);
      return 'เดือน ' + k.pos + ' (เดือน' + BRANCH_TH[k.pos[1]] + ' · ' + LIB_SEASON[k.pos[1]] + ') สำหรับ日主 ' + k.val + ' (' + STEM_TH[k.val] + ')';
    },
    facts: function(key){ return libFlowMonthFacts_(key); },
    prompt: function(key, facts){
      return libPrompt_('ดวงเดือนจร ' + LIB_SETS['flow-month'].title(key), facts, [
        ['ภาพรวมเดือนนี้'], ['การงานและการเงิน'], ['ความรักและความสัมพันธ์'], ['สุขภาพและอารมณ์'], ['คำแนะนำ', 'สิ่งที่ควรทำและควรเลี่ยงในเดือนนี้']
      ], '350–550', 'นี่เป็นดวงเดือนของคน日主นี้โดยรวม เดือนจรมีผลรองจากปีจรและวัยจร และขึ้นกับธาตุเสริม/ธาตุที่ต้องระวังของดวง — เขียนเป็นแนวโน้ม ไม่ฟันธง');
    }
  }
};
const LIB_ORDER = ['dm-season', 'day-pillar', 'dm', 'god-pos', 'yongshen', 'nayin', 'shensha', 'inter', 'luck', 'compat-dm', 'compat-zod', 'phone', 'flow-year',
  'strength', 'god-branch', 'compat-day', 'flow-month'];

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

// ====================== ชุดคำอ่านแบบโมดูล (หน้าเว็บนำหลายชิ้นมาต่อกันเป็นคำอ่านเฉพาะบุคคล) ======================
// ชิ้นสั้นกว่าชุดพื้นดวง (ราว 300–600 คำ) · ค่าคงที่ส่วนนี้เป็นตัวอักษรล้วน — ไม่อ้าง STEMS/HIDDEN ฯลฯ ที่ระดับบนสุด
// (Apps Script โหลดไฟล์ลำดับไม่แน่นอน) ตารางจาก code.js / analysis.js / phone.js ใช้ภายในฟังก์ชันเท่านั้น
// key ทุกชุดไม่ซ้ำกันข้ามชุด และไม่มี key ที่เป็นตัวเลขล้วน (ชีตจะแปลงเป็นตัวเลขแล้วจับคู่ไม่ได้)

const LIB_GODS = ['比肩', '劫財', '食神', '傷官', '偏財', '正財', '七殺', '正官', '偏印', '正印'];
const LIB_ELEMS = ['木', '火', '土', '金', '水'];
const LIB_STEM_IMAGE = {
  '甲': 'ต้นไม้ใหญ่ลำต้นตรง', '乙': 'ไม้เล็ก ไม้เลื้อย ดอกไม้ใบหญ้า', '丙': 'ดวงอาทิตย์', '丁': 'แสงเทียน ตะเกียง แสงดาว',
  '戊': 'ภูเขา กำแพงดินหนา', '己': 'ดินสวน ดินนาที่เพาะปลูกได้', '庚': 'เหล็กกล้า ขวาน ดาบที่ยังไม่ขัด', '辛': 'อัญมณี ทองรูปพรรณ เครื่องประดับ',
  '壬': 'มหาสมุทร แม่น้ำใหญ่', '癸': 'ฝน น้ำค้าง ไอหมอก'
};
const LIB_ELEM_INFO = {
  '木': {season: 'ฤดูใบไม้ผลิ', organ: 'ตับ ถุงน้ำดี เส้นเอ็น ดวงตา', virtue: 'เมตตา (仁) การเติบโต การขยาย', hetu: '3, 8'},
  '火': {season: 'ฤดูร้อน', organ: 'หัวใจ ลำไส้เล็ก ระบบเลือด', virtue: 'มารยาท (禮) ความร่าเริง ความเปิดเผย', hetu: '2, 7'},
  '土': {season: 'ปลายทุกฤดู (เดือนดิน)', organ: 'ม้าม กระเพาะอาหาร กล้ามเนื้อ', virtue: 'สัจจะ (信) ความมั่นคง ความหนักแน่น', hetu: '5, 0'},
  '金': {season: 'ฤดูใบไม้ร่วง', organ: 'ปอด ลำไส้ใหญ่ ผิวหนัง', virtue: 'คุณธรรม (義) ความเด็ดขาด ความยุติธรรม', hetu: '4, 9'},
  '水': {season: 'ฤดูหนาว', organ: 'ไต กระเพาะปัสสาวะ กระดูก หู', virtue: 'ปัญญา (智) ความลื่นไหล การปรับตัว', hetu: '1, 6'}
};
const LIB_GOD_REL = {
  '比肩': 'ธาตุเดียวกับ日主 ขั้วเดียวกัน', '劫財': 'ธาตุเดียวกับ日主 ต่างขั้ว',
  '食神': 'ธาตุที่日主ผลิต ขั้วเดียวกัน', '傷官': 'ธาตุที่日主ผลิต ต่างขั้ว',
  '偏財': 'ธาตุที่日主ข่ม ขั้วเดียวกัน', '正財': 'ธาตุที่日主ข่ม ต่างขั้ว',
  '七殺': 'ธาตุที่ข่ม日主 ขั้วเดียวกัน', '正官': 'ธาตุที่ข่ม日主 ต่างขั้ว',
  '偏印': 'ธาตุที่ผลิต日主 ขั้วเดียวกัน', '正印': 'ธาตุที่ผลิต日主 ต่างขั้ว'
};
const LIB_LIUQIN = {   // 六親 — บุคคล/เรื่องที่ 十神 แทน
  '比肩': 'พี่น้อง เพื่อนฝูง เพื่อนร่วมงาน', '劫財': 'พี่น้อง เพื่อน คู่แข่ง หุ้นส่วน',
  '食神': 'ลูก (สำหรับผู้หญิง) ลูกศิษย์ ผลงาน', '傷官': 'ลูก (สำหรับผู้หญิง) ลูกศิษย์ ผลงาน',
  '偏財': 'พ่อ · คนรัก (สำหรับผู้ชาย)', '正財': 'ภรรยา (สำหรับผู้ชาย)',
  '七殺': 'ลูกชาย (สำหรับผู้ชาย) · คนรัก/สามี (สำหรับผู้หญิง)', '正官': 'ลูก (สำหรับผู้ชาย) · สามี (สำหรับผู้หญิง)',
  '偏印': 'แม่เลี้ยง ผู้อุปถัมภ์ ครูนอกระบบ', '正印': 'แม่ ผู้อุปถัมภ์ ครู'
};
const LIB_POS = {   // 宮位 — ความหมายของแต่ละเสา
  '年': {th: 'เสาปี', stem: 'ก้านปี', branch: 'ราศีปี', palace: 'บรรพบุรุษ ครอบครัวเดิม สังคมภายนอก', age: 'วัยเด็ก (ราว 1–16 ปี)'},
  '月': {th: 'เสาเดือน', stem: 'ก้านเดือน', branch: 'ราศีเดือน (月令)', palace: 'พ่อแม่ พี่น้อง การงานและสภาพแวดล้อมหลัก (月令 มีกำลังมากที่สุดในดวง)', age: 'วัยรุ่นถึงวัยสร้างตัว (ราว 17–32 ปี)'},
  '日': {th: 'เสาวัน', stem: 'ก้านวัน = 日主 (ตัวเราเอง)', branch: 'ราศีวัน (日支)', palace: 'ตัวเราเองและคู่ครอง (日支 = 夫妻宮)', age: 'วัยกลางคน (ราว 33–48 ปี)'},
  '時': {th: 'เสายาม', stem: 'ก้านยาม', branch: 'ราศียาม', palace: 'ลูกหลาน ลูกน้อง ผลงาน บั้นปลายชีวิต', age: 'วัยหลัง (ราว 49 ปีขึ้นไป)'}
};
const LIB_POS_ORDER = ['年', '月', '日', '時'];
const LIB_PILLAR_PAIRS = ['年月', '年日', '年時', '月日', '月時', '日時'];
const LIB_REL = {
  '合': {name: '地支六合', th: 'ราศีฮะ', stem: false, pairs: ['子丑', '寅亥', '卯戌', '辰酉', '巳申', '午未'],
    meaning: 'ผูกพัน ดึงดูด ร่วมมือ — สองราศีรั้งกันไว้ ข้อดีคือความกลมเกลียว ข้อเสียคืออาจติดพันจนเสียหน้าที่เดิมของตน'},
  '沖': {name: '地支六沖', th: 'ราศีชง', stem: false, pairs: ['子午', '丑未', '寅申', '卯酉', '辰戌', '巳亥'],
    meaning: 'ปะทะ เคลื่อนไหว เปลี่ยนแปลง ย้ายที่ — ราศีที่อยู่ตรงข้ามกันในวงจักรราศี'},
  '害': {name: '地支六害', th: 'ราศีไห่ (ทำร้ายกัน)', stem: false, pairs: ['子未', '丑午', '寅巳', '卯辰', '申亥', '酉戌'],
    meaning: 'ขัดใจ บั่นทอนกันแบบไม่เปิดเผย ความสัมพันธ์มีรอยร้าวเงียบ ๆ'},
  '破': {name: '地支相破', th: 'ราศีพัว (แตกร้าว)', stem: false, pairs: ['子酉', '丑辰', '寅亥', '卯午', '巳申', '未戌'],
    meaning: 'แตกร้าว สิ่งที่ลงตัวถูกรบกวน — ผลเบากว่าชง'},
  '刑': {name: '地支相刑', th: 'ราศีเฮ้ง (ลงโทษ)', stem: false, pairs: ['寅巳', '巳申', '寅申', '丑戌', '未戌', '丑未', '子卯'],
    meaning: 'ลงโทษ ขัดแย้ง กดดัน — ระวังคดีความ การบาดเจ็บ สุขภาพ หรือความขัดแย้งกับคนใกล้ตัว'},
  '自刑': {name: '地支自刑', th: 'ราศีเฮ้งตัวเอง', stem: false, pairs: ['辰辰', '午午', '酉酉', '亥亥'],
    meaning: 'ราศีเดียวกันซ้ำกัน ทำร้ายตัวเอง — คิดมาก กดดันตัวเอง พลาดเพราะตัวเอง'},
  '干合': {name: '天干五合', th: 'ก้านฮะ', stem: true, pairs: ['甲己', '乙庚', '丙辛', '丁壬', '戊癸'],
    meaning: 'ก้านฟ้าดึงดูดกัน ผูกมัด — ความร่วมมือ สัญญา ความรัก แต่อาจทำให้เสียความเป็นตัวเอง'},
  '干沖': {name: '天干相沖', th: 'ก้านชง', stem: true, pairs: ['甲庚', '乙辛', '丙壬', '丁癸'],
    meaning: 'ก้านฟ้าปะทะกัน — ความคิดขัดแย้ง เปลี่ยนใจ ความเห็นต่างที่แสดงออกชัด'}
};
const LIB_REL_ORDER = ['合', '沖', '害', '破', '刑', '自刑', '干合', '干沖'];
const LIB_XING_KIND = {
  '寅巳': '無恩之刑 (เฮ้งไร้บุญคุณ — เนรคุณหรือถูกเนรคุณ)', '巳申': '無恩之刑 (เฮ้งไร้บุญคุณ — เนรคุณหรือถูกเนรคุณ)', '寅申': '無恩之刑 (เฮ้งไร้บุญคุณ — เนรคุณหรือถูกเนรคุณ)',
  '丑戌': '恃勢之刑 (เฮ้งอาศัยอำนาจ — ถือดี ใช้อำนาจข่มกัน)', '未戌': '恃勢之刑 (เฮ้งอาศัยอำนาจ — ถือดี ใช้อำนาจข่มกัน)', '丑未': '恃勢之刑 (เฮ้งอาศัยอำนาจ — ถือดี ใช้อำนาจข่มกัน)',
  '子卯': '無禮之刑 (เฮ้งไร้มารยาท — ไม่ให้เกียรติกัน)'
};
const LIB_TRIO = {   // ครบ 3 ราศีในดวง = รวมพลังเป็นธาตุเดียว
  '三合': {th: 'สามฮะ', groups: {'申子辰': '水', '亥卯未': '木', '寅午戌': '火', '巳酉丑': '金'},
    meaning: 'สามราศีที่ห่างกัน 4 ตำแหน่งรวมพลังเป็นธาตุเดียว (เกิด–รุ่งเรือง–เก็บ) ถ้ามีครบในดวง ธาตุนี้มีกำลังมาก'},
  '三會': {th: 'สามรวม (ทิศ)', groups: {'寅卯辰': '木', '巳午未': '火', '申酉戌': '金', '亥子丑': '水'},
    meaning: 'สามราศีของฤดูเดียวกัน (ทิศเดียวกัน) รวมพลังเป็นธาตุประจำฤดู แรงกว่าสามฮะ ถ้ามีครบในดวง ธาตุนี้ครองดวง'}
};
const LIB_AGES = {
  '0': 'วัยเรียน (ต่ำกว่า 20 ปี)', '20': 'วัยสร้างตัว (20–39 ปี)', '40': 'วัยกลางคน (40–59 ปี)', '60': 'วัยเกษียณ (60 ปีขึ้นไป)'
};
const LIB_AGE_ORDER = ['0', '20', '40', '60'];
const LIB_SHENSHA_BASIS = {
  dayStem: 'ดูจาก日干 (ก้านวัน) ไปพบราศีเป้าหมายในดวง',
  group: 'ดูจากกลุ่ม三合ของราศีปีหรือราศีวัน ไปพบราศีเป้าหมายในดวง',
  yearBranch: 'ดูจากราศีปีเกิด ไปพบราศีเป้าหมายในดวง',
  dayPillar: 'เสาวันเป็น 庚辰 / 庚戌 / 壬辰 / 戊戌'
};

// ---------- ตัวช่วย ----------
function libRules_(words, scope){
  let r = LIB_RULES.replace('700–1,000', words);
  if (scope) r = r.replace(/- นี่เป็น "พื้นดวง"[^\n]*/, '- ' + scope);
  return r;
}
// prompt มาตรฐาน: หัวเรื่อง + ข้อเท็จจริง + หัวข้อ [ชื่อ, คำอธิบาย] + ข้อกำหนด
function libPrompt_(subject, facts, heads, words, scope){
  return 'คุณเป็น "ซินแสหมู" ผู้เชี่ยวชาญ BaZi (ดวงจีนสี่เสา) เขียนคำอ่าน' + subject + '\n\n' +
    '━━━ ข้อมูลที่ระบบคำนวณแล้ว ━━━\n' + facts + '\n\n' +
    '━━━ หัวข้อ ━━━\n' + heads.map(function(h, i){ return '**' + (i + 1) + '. ' + h[0] + '**' + (h[1] ? ' — ' + h[1] : ''); }).join('\n') + '\n\n' +
    libRules_(words, scope);
}
function libStemLine_(s){ return s + ' (' + STEM_TH[s] + ') ธาตุ' + ELEM_TH[STEM_ELEM[s]] + (STEM_YANG[s] ? ' หยาง' : ' หยิน'); }
function libBranchLine_(b){ return b + ' (' + BRANCH_TH[b] + ') ธาตุ' + ELEM_TH[BRANCH_ELEM[b]]; }
// ความสัมพันธ์ธาตุ a กับ b ในวงจรผลิต/ข่ม
function libElemRel_(a, b){
  if (a === b) return 'ธาตุเดียวกัน (' + ELEM_TH[a] + ')';
  if (GEN[a] === b) return ELEM_TH[a] + 'ผลิต' + ELEM_TH[b];
  if (GEN[b] === a) return ELEM_TH[b] + 'ผลิต' + ELEM_TH[a];
  if (CTRL[a] === b) return ELEM_TH[a] + 'ข่ม' + ELEM_TH[b];
  return ELEM_TH[b] + 'ข่ม' + ELEM_TH[a];
}
function libGodLines_(g){
  return [
    '十神: ' + g + ' (' + TEN_GOD_INFO[g].th + ') — ' + TEN_GOD_INFO[g].meaning,
    'ความสัมพันธ์กับ日主: ' + LIB_GOD_REL[g],
    'บุคคล/เรื่องที่แทน (六親): ' + LIB_LIUQIN[g],
    'หัวข้อชีวิตเด่น: ' + TEN_GOD_TOPIC[g].label
  ];
}
function libDmLine_(s){ return '日主 (ธาตุตัวเอง): ' + libStemLine_(s) + ' · ภาพเปรียบ: ' + LIB_STEM_IMAGE[s]; }
function libElemNames_(list){ return list.map(function(e){ return ELEM_TH[e]; }).join(', '); }
function libMother_(e){ return LIB_ELEMS.filter(function(x){ return GEN[x] === e; })[0]; }
function libKiller_(e){ return LIB_ELEMS.filter(function(x){ return CTRL[x] === e; })[0]; }
function libPairOrder_(a, b, list){ return list.indexOf(a) <= list.indexOf(b) ? a + b : b + a; }
// ราศี/ก้านคู่นี้อยู่ในความสัมพันธ์ไหนบ้าง (ไว้บอก AI ว่าคู่เดียวกันมีหลายความสัมพันธ์ซ้อน)
function libRelsOfPair_(pair, isStem){
  return LIB_REL_ORDER.filter(function(t){ return LIB_REL[t].stem === isStem && LIB_REL[t].pairs.indexOf(pair) >= 0; });
}
function libKey_(key){   // 'ชนิด:ค่า@ตำแหน่ง' → {type, val, pos}
  const at = key.indexOf('@'), head = at >= 0 ? key.slice(0, at) : key, c = head.indexOf(':');
  return {type: c >= 0 ? head.slice(0, c) : '', val: c >= 0 ? head.slice(c + 1) : head, pos: at >= 0 ? key.slice(at + 1) : ''};
}
// ปี ค.ศ. ของกะจื้อ (ช่วง 2024–2083) — 2024 = 甲辰 (ลำดับ 40)
function libYearOf_(pillar){ return 2024 + ((jiaziIndex_(pillar) - 40) % 60 + 60) % 60; }
// 神煞 ที่ดูจาก日干 ซึ่งราศีนี้เป็นเป้าหมาย
function libStemShensha_(dayStem, branch){
  return SHENSHA_DEFS.filter(function(d){ return d.basis === 'dayStem' && (d.map[dayStem] || []).indexOf(branch) >= 0; })
    .map(function(d){ return d.key + ' (' + d.th + ') — ' + d.meaning; });
}

// ---------- 日主 10 ----------
function libDmFacts_(s){
  const e = STEM_ELEM[s], info = LIB_ELEM_INFO[e];
  const lines = [
    libDmLine_(s),
    'ธาตุ' + ELEM_TH[e] + ': ' + info.season + ' · คุณธรรมประจำธาตุ ' + info.virtue + ' · อวัยวะ ' + info.organ,
    'วงจรธาตุเทียบ日主: ผลิตเรา (印) = ' + ELEM_TH[libMother_(e)] + ' · เราผลิต (食傷) = ' + ELEM_TH[GEN[e]] +
      ' · เราข่ม (財) = ' + ELEM_TH[CTRL[e]] + ' · ข่มเรา (官殺) = ' + ELEM_TH[libKiller_(e)],
    '天干五合: ' + s + ' ฮะกับ ' + STEM_COMBINE[s].partner + ' → ธาตุ' + ELEM_TH[STEM_COMBINE[s].elem]
  ];
  if (STEM_CLASH[s]) lines.push('天干相沖: ' + s + ' ชงกับ ' + STEM_CLASH[s]);
  SHENSHA_DEFS.filter(function(d){ return d.basis === 'dayStem'; }).forEach(function(d){
    lines.push(d.key + ' (' + d.th + ') ของ日主นี้อยู่ที่ราศี ' + d.map[s].map(function(b){ return b + ' (' + BRANCH_TH[b] + ')'; }).join(', ') + ' — ' + d.meaning);
  });
  return lines.join('\n');
}

// ---------- 十神 × ตำแหน่ง 40 ----------
function libGodPosFacts_(key){
  const k = libKey_(key), g = k.val, pos = LIB_POS[k.pos];
  const lines = libGodLines_(g);
  lines.push('ตำแหน่ง (宮位): ' + pos.th + ' — ' + pos.palace + ' · ช่วงวัย ' + pos.age);
  lines.push(k.pos === '日' ? 'ที่เสาวัน หมายถึง 十神 ของชี่หลักในราศีวัน (日支) เพราะก้านวันคือตัวเราเอง'
    : 'หมายถึง 十神 ของ' + pos.stem + ' (ก้านฟ้าที่เปิดเผย เห็นชัด)');
  return lines.join('\n');
}

// ---------- 用神 / 忌神 ตามธาตุ 10 ----------
function libYongFacts_(key){
  const k = libKey_(key), e = k.val, info = LIB_ELEM_INFO[e], adv = ELEM_ADVICE[e];
  return [
    (k.type === '用神' ? 'ธาตุเสริม (用神/喜神) ของดวง: ธาตุ' + ELEM_TH[e] + ' — ธาตุที่ช่วยให้ดวงสมดุล'
      : 'ธาตุที่ต้องระวัง (忌神) ของดวง: ธาตุ' + ELEM_TH[e] + ' — ธาตุที่ทำให้ดวงเสียสมดุลเมื่อมีมากหรือเข้ามาเพิ่ม'),
    'ธาตุ' + ELEM_TH[e] + ': ' + info.season + ' · ' + info.virtue + ' · อวัยวะ ' + info.organ,
    'สี: ' + adv.colorText + ' · ทิศ: ' + adv.dir + ' · เลข (河圖): ' + info.hetu,
    'อาชีพ/อุตสาหกรรมธาตุนี้: ' + adv.career + ' · กิจกรรม: ' + adv.activity,
    'ธาตุที่ผลิตธาตุนี้: ' + ELEM_TH[libMother_(e)] + ' · ธาตุที่ระบายธาตุนี้: ' + ELEM_TH[GEN[e]] + ' · ธาตุที่ข่มธาตุนี้: ' + ELEM_TH[libKiller_(e)]
  ].join('\n');
}

// ---------- 納音 30 ----------
function libNayinFacts_(name){
  const i = NAYIN_NAMES.map(function(x){ return x[0]; }).indexOf(name);
  const ps = [STEMS[(2 * i) % 10] + BRANCH[(2 * i) % 12], STEMS[(2 * i + 1) % 10] + BRANCH[(2 * i + 1) % 12]];
  const ny = nayin(ps[0]), e = ny.elem;
  return [
    '納音: ' + name + ' (' + ny.th + ') ธาตุ' + ny.elemTh,
    'กะจื้อคู่นี้: ' + ps.map(function(p){ return p + ' (' + STEM_TH[p[0]] + ' · ' + BRANCH_TH[p[1]] + ')'; }).join(' และ '),
    'ปีเกิดที่ได้納音นี้ (ปีจีนเปลี่ยนที่ 立春 ราว 4 ก.พ.): ' + ps.map(function(p){ return 1924 + jiaziIndex_(p); }).concat(ps.map(function(p){ return 1984 + jiaziIndex_(p); })).join(', '),
    'ธรรมเนียมดู納音จากเสาปีเกิด (年柱) เป็นหลัก — บอกภาพรวม "ธาตุชีวิต" ของคนรุ่นนั้น',
    'ธาตุ納音ที่ผลิตเรา: ' + ELEM_TH[libMother_(e)] + ' · ที่เราผลิต: ' + ELEM_TH[GEN[e]] + ' · ที่ข่มเรา: ' + ELEM_TH[libKiller_(e)] + ' · ที่เราข่ม: ' + ELEM_TH[CTRL[e]]
  ].join('\n');
}

// ---------- 神煞 × ตำแหน่ง ----------
function libShenshaFacts_(key){
  const k = libKey_(key), d = SHENSHA_DEFS.filter(function(x){ return x.key === k.val; })[0], pos = LIB_POS[k.pos];
  return [
    '神煞: ' + d.key + ' (' + d.th + ') — ' + (d.good ? 'ดาวคุณ' : 'ดาวที่ต้องระวัง') + ' · ' + d.meaning,
    'วิธีหา: ' + LIB_SHENSHA_BASIS[d.basis],
    'พบที่: ' + pos.th + ' (' + pos.branch + ') — ' + pos.palace + ' · ช่วงวัย ' + pos.age
  ].join('\n');
}

// ---------- 刑沖合害 × คู่เสา ----------
function libInterFacts_(key){
  const k = libKey_(key);
  if (LIB_TRIO[k.type]){
    const t = LIB_TRIO[k.type], e = t.groups[k.val];
    return [
      k.type + ' (' + t.th + '): ' + k.val.split('').map(libBranchLine_).join(' · ') + ' → รวมเป็นธาตุ' + ELEM_TH[e],
      'ความหมาย: ' + t.meaning,
      'มีเพียง 2 ใน 3 ราศี = ' + (k.type === '三合' ? '半合 (ฮะครึ่ง) แรงรองลงมา' : 'ยังไม่ครบทิศ แรงน้อยกว่ามาก'),
      'ธาตุ' + ELEM_TH[e] + ' ที่เพิ่มขึ้นเป็นคุณหรือโทษ ขึ้นกับว่าเป็นธาตุเสริมหรือธาตุที่ต้องระวังของดวง'
    ].join('\n');
  }
  const r = LIB_REL[k.type], a = k.val[0], b = k.val[1], pa = LIB_POS[k.pos[0]], pb = LIB_POS[k.pos[1]];
  const line = r.stem ? libStemLine_ : libBranchLine_;
  const lines = [
    'ความสัมพันธ์: ' + r.name + ' (' + r.th + ') ' + (a === b ? line(a) + ' ซ้ำกัน 2 ตำแหน่ง' : line(a) + ' กับ ' + line(b)),
    'ความหมาย: ' + r.meaning
  ];
  if (k.type === '合') lines.push(LIU_HE[a] ? 'ฮะแล้วแปรเป็นธาตุ' + ELEM_TH[LIU_HE[a].elem] : '午未 ฮะกันแน่นแฟ้น — ระบบนี้ไม่นับเป็นธาตุแปร');
  if (k.type === '干合') lines.push('ฮะแล้วแปรเป็นธาตุ' + ELEM_TH[STEM_COMBINE[a].elem] + ' (แปรจริงเมื่อธาตุนั้นมีกำลังในดวง)');
  if (k.type === '刑') lines.push('ชนิด: ' + LIB_XING_KIND[k.val]);
  if (a !== b) lines.push('ธาตุของทั้งสอง: ' + libElemRel_((r.stem ? STEM_ELEM : BRANCH_ELEM)[a], (r.stem ? STEM_ELEM : BRANCH_ELEM)[b]));
  const also = libRelsOfPair_(k.val, r.stem).filter(function(t){ return t !== k.type; });
  if (also.length) lines.push('คู่นี้ยังเป็น ' + also.map(function(t){ return LIB_REL[t].name + ' (' + LIB_REL[t].th + ')'; }).join(' และ ') + ' ด้วย');
  lines.push('เกิดระหว่าง: ' + (r.stem ? pa.stem : pa.branch) + ' — ' + pa.palace + ' (' + pa.age + ')');
  lines.push('กับ: ' + (r.stem ? pb.stem : pb.branch) + ' — ' + pb.palace + ' (' + pb.age + ')');
  return lines.join('\n');
}
function libInterTitle_(key){
  const k = libKey_(key);
  if (LIB_TRIO[k.type]) return k.type + ' ' + k.val + ' (' + LIB_TRIO[k.type].th + ' ธาตุ' + ELEM_TH[LIB_TRIO[k.type].groups[k.val]] + ')';
  const r = LIB_REL[k.type], th = r.stem ? STEM_TH : BRANCH_TH;
  return r.name + ' ' + k.val + ' (' + th[k.val[0]] + '–' + th[k.val[1]] + ') ระหว่าง' + LIB_POS[k.pos[0]].th + '–' + LIB_POS[k.pos[1]].th;
}

// ---------- 大運 × 十神 × ช่วงวัย 40 ----------
function libLuckFacts_(key){
  const k = libKey_(key);
  return libGodLines_(k.val).concat([
    'ช่วงวัย: ' + LIB_AGES[k.pos],
    'วัยจร (大運) ช่วงละ 10 ปี — ดู十神ของก้านวัยจรเทียบ日主 · ราศีวัยจรเสริมหรือลดทอนด้วย',
    'ผลดีหรือร้ายขึ้นกับว่าธาตุของวัยจรเป็นธาตุเสริม (用神) หรือธาตุที่ต้องระวัง (忌神) ของดวงนั้น'
  ]).join('\n');
}

// ---------- 流年 = 日主 10 × ปี 60 ----------
function libFlowYearFacts_(key){
  const k = libKey_(key), s = k.val, y = k.pos, ys = y[0], yb = y[1], g = tenGodKey(s, ys), yr = libYearOf_(y), ny = nayin(y);
  const lines = [
    libDmLine_(s),
    'ปีจร (流年): ' + y + ' · ' + libStemLine_(ys) + ' · ' + libBranchLine_(yb) + ' · 納音 ' + ny.name + ' (' + ny.th + ')',
    'ตรงกับปี ค.ศ. ' + yr + ' (พ.ศ. ' + (yr + 543) + ') และทุก 60 ปี (' + (yr - 60) + ', ' + (yr + 60) + ') · ปีจีนเปลี่ยนที่ 立春 ราว 4 ก.พ.',
    'ก้านปี ' + ys + ' เทียบ日主 = ' + g + ' (' + TEN_GOD_INFO[g].th + ') — ' + TEN_GOD_INFO[g].meaning,
    'ราศีปี ' + yb + ' ราศีแฝงเทียบ日主:\n  ' + libHiddenLine_(s, yb),
    'ธาตุของปีเทียบ日主: ก้าน ' + libElemRel_(STEM_ELEM[ys], STEM_ELEM[s]) + ' · ราศี ' + libElemRel_(BRANCH_ELEM[yb], STEM_ELEM[s])
  ];
  if (STEM_COMBINE[s].partner === ys) lines.push('天干五合: ก้านปีฮะกับ日主 → ธาตุ' + ELEM_TH[STEM_COMBINE[s].elem] + ' (ปีแห่งการผูกพัน/สัญญา/ความสัมพันธ์)');
  if (STEM_CLASH[s] === ys) lines.push('天干相沖: ก้านปีชง日主 (ปีที่ความคิด/แผนถูกท้าทาย)');
  libStemShensha_(s, yb).forEach(function(x){ lines.push('ราศีปีตรงกับ ' + x); });
  return lines.join('\n');
}

// ---------- ดวงแข็ง/อ่อน × 日主 20 (ธาตุเสริม/ระวังตรงกับ analyzeDayMaster) ----------
function libStrengthFacts_(key){
  const k = libKey_(key), s = k.val, e = STEM_ELEM[s], strong = k.type === '身強';
  const fav = strong ? [GEN[e], CTRL[e], libKiller_(e)] : [e, libMother_(e)];
  const unfav = strong ? [e, libMother_(e)] : [GEN[e], CTRL[e], libKiller_(e)];
  const adv = function(x){ return 'ธาตุ' + ELEM_TH[x] + ' (สี ' + ELEM_ADVICE[x].colorText + ' · ทิศ ' + ELEM_ADVICE[x].dir + ' · อาชีพ ' + ELEM_ADVICE[x].career + ')'; };
  return [
    libDmLine_(s),
    'ความแข็ง/อ่อนของดวง: ' + (strong
      ? 'ดวงแข็ง (身強) — ธาตุ' + ELEM_TH[e] + 'ของตัวเองมีกำลังมาก (นับจากฤดูเกิด ธาตุเดียวกันและธาตุที่ผลิตเราในทั้งแปดตัวอักษร)'
      : 'ดวงอ่อน (身弱) — ธาตุ' + ELEM_TH[e] + 'ของตัวเองมีกำลังน้อย (ธาตุที่ระบาย ข่ม หรือถูกเราข่ม มีมากกว่าธาตุที่หนุนเรา)'),
    'หลักถ่วงสมดุล: ' + (strong
      ? 'ดวงแข็งต้องการระบายและใช้พลังออก — เสริมด้วย 食傷 (ธาตุที่เราผลิต) 財 (ธาตุที่เราข่ม) 官殺 (ธาตุที่ข่มเรา)'
      : 'ดวงอ่อนต้องการแรงหนุน — เสริมด้วย 印 (ธาตุที่ผลิตเรา) และ 比劫 (ธาตุเดียวกับเรา)'),
    'ธาตุที่เป็นคุณ: ' + fav.map(adv).join(' / '),
    'ธาตุที่ต้องระวัง: ' + libElemNames_(unfav),
    'อวัยวะประจำธาตุตัวเอง: ' + LIB_ELEM_INFO[e].organ
  ].join('\n');
}

// ---------- 十神 ของชี่หลักในราศี × เสาปี/เดือน/ยาม 30 (เสาวันอยู่ในชุด god-pos แล้ว) ----------
function libGodBranchFacts_(key){
  const k = libKey_(key), g = k.val, pos = LIB_POS[k.pos];
  const lines = libGodLines_(g);
  lines.push('ตำแหน่ง (宮位): ' + pos.branch + ' ของ' + pos.th + ' — ' + pos.palace + ' · ช่วงวัย ' + pos.age);
  lines.push('หมายถึง 十神 ของชี่หลักในราศี (ก้านแฝง 藏干 ตัวแรก) — พลังที่ซ่อนอยู่ ลึกและหนักแน่นกว่าก้านที่เปิดเผย แสดงออกช้ากว่าแต่ยาวนาน');
  if (k.pos === '月') lines.push('ราศีเดือน (月令) มีกำลังมากที่สุดในดวง — 十神 นี้มักเป็นแกนของโครงสร้างดวง');
  return lines.join('\n');
}

// ---------- ความเข้ากัน: ราศีวัน (日支 = 夫妻宮) 78 ----------
function libCompatDayFacts_(key){
  const v = libKey_(key).val, a = v[0], b = v[2], pair = libPairOrder_(a, b, BRANCH);
  const rels = [];
  if (a === b) rels.push('ราศีเดียวกัน' + (LIB_REL['自刑'].pairs.indexOf(pair) >= 0 ? ' และเป็น 地支自刑 (ราศีเฮ้งตัวเอง) — ' + LIB_REL['自刑'].meaning : ''));
  if (SANHE[a] && SANHE[a].partners.indexOf(b) >= 0) rels.push('三合 กลุ่มเดียวกัน (สามฮะธาตุ' + ELEM_TH[SANHE[a].elem] + ') — เข้ากันดีมาก');
  LIB_REL_ORDER.filter(function(t){ return t !== '自刑' && !LIB_REL[t].stem && LIB_REL[t].pairs.indexOf(pair) >= 0; }).forEach(function(t){
    rels.push(LIB_REL[t].name + ' (' + LIB_REL[t].th + ') — ' + LIB_REL[t].meaning);
  });
  return [
    'ราศีวันฝ่ายหนึ่ง: ' + libBranchLine_(a) + ' · ราศีแฝง ' + HIDDEN[a].map(function(h){ return h + ' (' + STEM_TH[h] + ')'; }).join(' '),
    'ราศีวันอีกฝ่าย: ' + libBranchLine_(b) + ' · ราศีแฝง ' + HIDDEN[b].map(function(h){ return h + ' (' + STEM_TH[h] + ')'; }).join(' '),
    'ราศีวัน (日支) = 夫妻宮 ตำแหน่งคู่ครอง — บอกนิสัยในบ้าน ความต้องการในชีวิตคู่ และสิ่งที่คาดหวังจากคู่',
    'ธาตุราศี: ' + libElemRel_(BRANCH_ELEM[a], BRANCH_ELEM[b]),
    'ความสัมพันธ์ราศี: ' + (rels.length ? rels.join(' · ') : 'ไม่มีฮะ/ชง/ไห่/เฮ้ง/พัว — เป็นกลาง'),
    'ราศีวันละเอียดกว่าปีนักษัตรในเรื่องชีวิตคู่ — ความเข้ากันจริงดูธาตุตัวเองและธาตุเสริมของทั้งสองดวงประกอบ'
  ].join('\n');
}

// ---------- 流月 = 日主 10 × เดือน 60 ----------
function libFlowMonthFacts_(key){
  const k = libKey_(key), s = k.val, m = k.pos, ms = m[0], mb = m[1], g = tenGodKey(s, ms);
  const lines = [
    libDmLine_(s),
    'เดือนจร (流月): ' + m + ' · ' + libStemLine_(ms) + ' · ' + libBranchLine_(mb) + ' · ' + LIB_SEASON[mb],
    'เดือนจีนเปลี่ยนตามปฏิทินสุริยคติจีน (ราวกลางถึงปลายเดือนสากล) · เดือนนี้ใช้ก้าน ' + ms + ' ในปีที่ก้านปีเข้าชุดกัน (ทุก 5 ปี)',
    'ก้านเดือน ' + ms + ' เทียบ日主 = ' + g + ' (' + TEN_GOD_INFO[g].th + ') — ' + TEN_GOD_INFO[g].meaning,
    'ราศีเดือน ' + mb + ' ราศีแฝงเทียบ日主:\n  ' + libHiddenLine_(s, mb),
    'ธาตุของเดือนเทียบ日主: ก้าน ' + libElemRel_(STEM_ELEM[ms], STEM_ELEM[s]) + ' · ราศี ' + libElemRel_(BRANCH_ELEM[mb], STEM_ELEM[s]) +
      ' · สถานะธาตุ' + ELEM_TH[STEM_ELEM[s]] + 'ในเดือนนี้: ' + seasonState(STEM_ELEM[s], mb) + ' — ' + SEASON_TH[seasonState(STEM_ELEM[s], mb)]
  ];
  if (STEM_COMBINE[s].partner === ms) lines.push('天干五合: ก้านเดือนฮะกับ日主 → ธาตุ' + ELEM_TH[STEM_COMBINE[s].elem] + ' (เดือนแห่งการผูกพัน/ตกลง)');
  if (STEM_CLASH[s] === ms) lines.push('天干相沖: ก้านเดือนชง日主 (เดือนที่แผนถูกท้าทาย)');
  libStemShensha_(s, mb).forEach(function(x){ lines.push('ราศีเดือนตรงกับ ' + x); });
  return lines.join('\n');
}

// ---------- ความเข้ากัน: 日主 × 日主 100 (มุมมองของฝ่ายแรก) ----------
function libCompatDmFacts_(key){
  const a = key[0], b = key[2], gab = tenGodKey(a, b), gba = tenGodKey(b, a);
  const lines = [
    'ฝ่ายเรา: ' + libDmLine_(a),
    'อีกฝ่าย: ' + libDmLine_(b),
    'ธาตุ: ' + libElemRel_(STEM_ELEM[a], STEM_ELEM[b]),
    'อีกฝ่ายเป็น ' + gab + ' (' + TEN_GOD_INFO[gab].th + ') ของเรา — ' + TEN_GOD_INFO[gab].meaning + ' · แทน ' + LIB_LIUQIN[gab],
    'เราเป็น ' + gba + ' (' + TEN_GOD_INFO[gba].th + ') ของอีกฝ่าย — ' + TEN_GOD_INFO[gba].meaning
  ];
  if (STEM_COMBINE[a].partner === b) lines.push('天干五合: ' + a + b + ' ฮะกัน → ธาตุ' + ELEM_TH[STEM_COMBINE[a].elem] + ' (ดึงดูดกันโดยธรรมชาติ)');
  if (STEM_CLASH[a] === b) lines.push('天干相沖: ' + a + b + ' ชงกัน (มุมมองต่างกันชัด)');
  lines.push('นี่เป็นการเทียบเฉพาะ日主 — ความเข้ากันจริงดูทั้งดวง (ราศีวัน ธาตุเสริม วัยจร) ประกอบ');
  return lines.join('\n');
}

// ---------- ความเข้ากัน: ปีนักษัตร 78 ----------
function libCompatZodFacts_(key){
  const a = key[0], b = key[2];
  const pair = libPairOrder_(a, b, BRANCH);
  const rels = [];
  if (a === b) rels.push('ราศีเดียวกัน (ปีนักษัตรเดียวกัน)');
  if (SANHE[a] && SANHE[a].partners.indexOf(b) >= 0) rels.push('三合 กลุ่มเดียวกัน (สามฮะธาตุ' + ELEM_TH[SANHE[a].elem] + ') — เข้ากันดีมาก');
  LIB_REL_ORDER.filter(function(t){ return !LIB_REL[t].stem && LIB_REL[t].pairs.indexOf(pair) >= 0; }).forEach(function(t){
    rels.push(LIB_REL[t].name + ' (' + LIB_REL[t].th + ') — ' + LIB_REL[t].meaning);
  });
  return [
    'ฝ่ายหนึ่ง: ปี' + BRANCH_TH[a] + ' (' + libBranchLine_(a) + ')',
    'อีกฝ่าย: ปี' + BRANCH_TH[b] + ' (' + libBranchLine_(b) + ')',
    'ธาตุราศี: ' + libElemRel_(BRANCH_ELEM[a], BRANCH_ELEM[b]),
    'ความสัมพันธ์ราศี: ' + (rels.length ? rels.join(' · ') : 'ไม่มีฮะ/ชง/ไห่/เฮ้ง/พัว — เป็นกลาง'),
    'ปีนักษัตร (ราศีปี) เป็นการดูคร่าว ๆ ระดับนิสัยกลุ่มและสังคม — ความเข้ากันจริงดูราศีวัน (คู่ครอง) และ日主 ประกอบ'
  ].join('\n');
}

// ---------- คู่เลขเบอร์โทร 55 ----------
function libPhoneFacts_(key){
  const p = key.replace(/^เลข/, ''), pts = PHONE_PAIR_POINTS[p], m = PHONE_PAIR_MEANING[p];
  const star = function(d){ const s = PHONE_STARS[d]; return d + ' = ดาว' + s.star + ' (ด้านดี: ' + s.plus + ' · ด้านลบ: ' + s.minus + ') ธาตุ' + ELEM_TH[PHONE_HETU[d]] + ' ตาม 河圖'; };
  const lines = [
    'คู่เลข ' + p + ' (สลับเป็น ' + p[1] + p[0] + ' ความหมายเดียวกัน)' + (p[0] === p[1] ? ' · เลขเบิ้ล' : ''),
    'แต้ม: ' + pts + ' · ระดับ ' + phoneGrade_(pts).th + (pts < 0 ? ' (คู่ร้าย)' : ' (คู่ดี)'),
    star(p[0])
  ];
  if (p[1] !== p[0]) lines.push(star(p[1]));
  lines.push('ธาตุของคู่เลข: ' + libElemRel_(PHONE_HETU[p[0]], PHONE_HETU[p[1]]));
  if (m) lines.push('ความหมายหลัก: ' + m.label + ' — ' + m.text);
  lines.push('เทียบดวงจีน: เลขที่เป็นธาตุเสริมของดวงช่วยหนุน เลขที่เป็นธาตุที่ต้องระวังลดทอน');
  return lines.join('\n');
}

const LIB_PHONE_SCOPE = 'คู่เลขเป็นส่วนหนึ่งของเบอร์ ผลรวมขึ้นกับคู่อื่นและตำแหน่งในเบอร์ — เขียนเป็นแนวโน้ม ไม่ฟันธง';

// ---------- ชิ้นคำอ่านที่ตรงกับดวงหนึ่ง ----------
/**
 * คืนรายการชิ้นคำอ่าน [{set, key, why}] ที่ตรงกับดวง — ให้หน้าเว็บ (hora_web) ดึงไปประกอบเป็นคำอ่านเฉพาะบุคคล
 * @param chart ผลของ HoraLib().chart() (apiChart)
 * @param year  ปี ค.ศ. ที่ดูปีจร/วัยจร (ไม่ส่ง = ไม่มีชุด 流年/大運)
 * @param monthPillar กะจื้อของเดือนที่ดูเดือนจร เช่น '丙寅' (ไม่ส่ง = ไม่มีชุด 流月)
 * ไม่ทราบเวลาเกิด (person.timeKnown = false) → ไม่ใช้เสายามเลย
 */
function libChartKeys_(chart, year, monthPillar){
  const out = [], seen = {};
  const add = function(set, key, why){ if (!seen[set + '|' + key]){ seen[set + '|' + key] = 1; out.push({set: set, key: key, why: why}); } };
  const P = {'年': chart.pillars.year.jiazi, '月': chart.pillars.month.jiazi, '日': chart.pillars.day.jiazi, '時': chart.pillars.hour.jiazi};
  const pos = chart.person.timeKnown === false ? ['年', '月', '日'] : LIB_POS_ORDER.slice();
  const EN = {year: '年', month: '月', day: '日', hour: '時'}, ds = P['日'][0];
  add('dm', ds, '日主');
  add('dm-season', ds + '-' + P['月'][1], '日主 × 月令');
  add('day-pillar', P['日'], '日柱');
  pos.forEach(function(k){
    add('god-pos', tenGodKey(ds, k === '日' ? HIDDEN[P['日'][1]][0] : P[k][0]) + '@' + k, '十神ที่' + LIB_POS[k].th);
  });
  chart.favorable.forEach(function(e){ add('yongshen', '用神:' + e.elem, 'ธาตุเสริม'); });
  chart.unfavorable.forEach(function(e){ add('yongshen', '忌神:' + e.elem, 'ธาตุที่ต้องระวัง'); });
  add('nayin', nayin(P['年']).name, '納音ปีเกิด');
  const p4 = {year: P['年'], month: P['月'], day: P['日'], hour: P['時']};
  analyzeShensha(p4).found.forEach(function(f){
    f.hits.forEach(function(h){ if (pos.indexOf(EN[h.pos]) >= 0) add('shensha', f.key + '@' + EN[h.pos], '神煞'); });
  });
  for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++){
    const a = P[pos[i]], b = P[pos[j]], pp = pos[i] + pos[j];
    libRelsOfPair_(libPairOrder_(a[1], b[1], BRANCH), false).forEach(function(t){ add('inter', t + ':' + libPairOrder_(a[1], b[1], BRANCH) + '@' + pp, 'ราศี'); });
    libRelsOfPair_(libPairOrder_(a[0], b[0], STEMS), true).forEach(function(t){ add('inter', t + ':' + libPairOrder_(a[0], b[0], STEMS) + '@' + pp, 'ก้าน'); });
  }
  const brs = pos.map(function(k){ return P[k][1]; });
  Object.keys(LIB_TRIO).forEach(function(t){
    Object.keys(LIB_TRIO[t].groups).forEach(function(g){
      if (g.split('').every(function(b){ return brs.indexOf(b) >= 0; })) add('inter', t + ':' + g, t);
    });
  });
  if (chart.dayMaster && typeof chart.dayMaster.strong === 'boolean') add('strength', (chart.dayMaster.strong ? '身強:' : '身弱:') + ds, 'ดวงแข็ง/อ่อน');
  pos.forEach(function(k){
    if (k !== '日') add('god-branch', '支:' + tenGodKey(ds, HIDDEN[P[k][1]][0]) + '@' + k, '十神ในราศี' + LIB_POS[k].th);
  });
  if (monthPillar) add('flow-month', '流月:' + ds + '@' + monthPillar, 'เดือนจร ' + monthPillar);
  if (year){
    const age = year - Number(String(chart.person.birthDate).slice(0, 4));
    const L = chart.luck.pillars.filter(function(l){ return age >= l.ageStart && age < l.ageEnd; })[0];
    if (L) add('luck', '大運:' + tenGodKey(ds, L.jiazi[0]) + '@' + (age < 20 ? '0' : age < 40 ? '20' : age < 60 ? '40' : '60'), 'วัยจร ' + L.jiazi);
    const o = ((year - 1984) % 60 + 60) % 60;
    add('flow-year', '流年:' + ds + '@' + STEMS[o % 10] + BRANCH[o % 12], 'ปีจร ' + year);
  }
  return out;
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
// อ่านแบบเบา: rows มีแค่ key/title/status/attempts (ไม่อ่านคอลัมน์ text ที่ยาวหลายพันตัวอักษร × 2,192 แถวทุกรอบ)
// ต้องใช้ทั้งแถว → libFullRow_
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
  } else if (sh.getLastRow() >= 1){
    // ชีตเดิมก่อนเพิ่มคอลัมน์ใหม่ (godCheck) → เติมหัวคอลัมน์ให้ครบ
    const top = sh.getRange(1, 1, 1, LIB_HEADERS.length).getValues()[0];
    if (LIB_HEADERS.some(function(h, i){ return String(top[i]) !== h; })) sh.getRange(1, 1, 1, LIB_HEADERS.length).setValues([LIB_HEADERS]);
  }
  const last = sh.getLastRow(), n = last - 1;
  const rows = [];
  if (n > 0){
    const head = sh.getRange(2, 1, n, LIB_COL.status + 1).getValues();
    const att = sh.getRange(2, LIB_COL.attempts + 1, n, 1).getValues();
    const gc = sh.getRange(2, LIB_COL.godCheck + 1, n, 1).getValues();
    head.forEach(function(h, i){
      const r = LIB_HEADERS.map(function(){ return ''; });
      r[LIB_COL.key] = h[LIB_COL.key]; r[LIB_COL.title] = h[LIB_COL.title]; r[LIB_COL.status] = h[LIB_COL.status];
      r[LIB_COL.attempts] = att[i][0];
      r[LIB_COL.godCheck] = gc[i][0];
      rows.push(r);
    });
  }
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

function libFullRow_(tab, i){ return tab.sheet.getRange(i + 2, 1, 1, LIB_HEADERS.length).getValues()[0]; }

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

// ---------- ตัวตรวจ 十神 ----------
// 日主 ของชิ้น — เฉพาะชุดที่คำอ่านผูกกับ 日主 ตัวเดียว (ชุดอื่น เช่น 十神×宮位 / ความเข้ากัน 2 日主 ไม่มีฐานเทียบ → '')
function libDayStemOf_(setKey, key){
  key = String(key);
  if (setKey === 'dm-season' || setKey === 'day-pillar') return key[0];
  if (setKey === 'dm') return key;
  if (setKey === 'flow-year') return libKey_(key).val;
  return '';
}

// ตรวจคำอ่านกับ 日主 · ผิด = เขียนใหม่ 1 รอบถ้าเวลาพอ แล้วใช้ร่างที่ผิดน้อยกว่า
// คืน {res, note} · นับใน AI_CHECK_STATS_LIB (libraryTick ถือ script lock อยู่แล้ว)
function libGodCheckFix_(prompt, res, dayStem, opts, t0, spentMs){
  const errs = aiGodCheck_(res.text, dayStem);
  if (!errs.length){ aiCheckStatsBump_({checked: 1}, AI_CHECK_STATS_LIB_KEY, true); return {res: res, note: 'ผ่าน'}; }
  const n = errs.length;
  const delta = {checked: 1, flagged: 1, wrongFirst: n, wrongFinal: n};
  let note;
  if (Date.now() - t0 + spentMs * 1.3 > LIB_RETRY_DEADLINE_MS){
    note = 'ผิด ' + n + ' จุด (เวลาไม่พอเขียนใหม่)';
  } else {
    delta.retried = 1;
    try {
      const res2 = callLocalAI_(aiGodFixPrompt_(prompt, errs), opts);
      const n2 = aiGodCheck_(res2.text, dayStem).length;
      if (n2 < n){
        delta.improved = 1; delta.wrongFinal = n2;
        res2.tokens = (res2.tokens || 0) + (res.tokens || 0);
        res = res2;
        note = 'ผิด ' + n + ' → เขียนใหม่เหลือ ' + n2;
      } else {
        note = 'ผิด ' + n + ' → เขียนใหม่ยังผิด ' + n2 + ' (ใช้ร่างแรก)';
      }
    } catch (e){
      delta.retryFailed = 1;
      note = 'ผิด ' + n + ' → เขียนใหม่ล้ม (ใช้ร่างแรก)';
    }
  }
  aiCheckStatsBump_(delta, AI_CHECK_STATS_LIB_KEY, true);
  return {res: res, note: note};
}

// ชิ้นที่เสร็จแล้วแต่ยังไม่เคยตรวจ (godCheck ว่าง) → อ่านข้อความแล้วตรวจ · ผิด = กลับไป pending ให้สร้างใหม่ (ผ่านตัวตรวจ)
// ไม่เรียก AI · จำกัดเวลาต่อรอบ (LIB_AUDIT_BUDGET_MS) ที่เหลือทำรอบถัดไป
function libAuditDone_(setKey, tab, t0){
  const a0 = Date.now();
  tab.rows.forEach(function(lite, i){
    if (String(lite[LIB_COL.status]) !== 'done' || String(lite[LIB_COL.godCheck] || '') !== '') return;
    const ds = libDayStemOf_(setKey, lite[LIB_COL.key]);
    if (!ds || Date.now() - a0 > LIB_AUDIT_BUDGET_MS || Date.now() - t0 > LIB_START_BUDGET_MS) return;
    const r = libFullRow_(tab, i);
    const n = aiGodCheck_(String(r[LIB_COL.text]), ds).length;
    if (n){
      r[LIB_COL.status] = 'pending';
      r[LIB_COL.attempts] = 0;
      r[LIB_COL.error] = 'ตรวจย้อนหลัง: 十神 ผิด ' + n + ' จุด → สร้างใหม่';
    } else {
      r[LIB_COL.godCheck] = 'ผ่าน (ตรวจย้อนหลัง)';
    }
    tab.sheet.getRange(i + 2, 1, 1, LIB_HEADERS.length).setValues([r]);
    lite[LIB_COL.status] = r[LIB_COL.status]; lite[LIB_COL.attempts] = r[LIB_COL.attempts]; lite[LIB_COL.godCheck] = r[LIB_COL.godCheck];
  });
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
      libAuditDone_(setKey, tab, t0);
      const valid = {};
      set.items().forEach(function(k){ valid[k] = 1; });
      for (let i = 0; i < tab.rows.length; i++){
        const lite = tab.rows[i];
        const st = String(lite[LIB_COL.status]);
        if (st === 'done' || st === 'cut' || (st === 'error' && Number(lite[LIB_COL.attempts]) >= LIB_MAX_ATTEMPTS)) continue;
        if (!valid[String(lite[LIB_COL.key])]) continue;   // แถวที่พิมพ์เพิ่มเองในชีต
        if (Date.now() - t0 > LIB_START_BUDGET_MS){ stopped = 'time'; break outer; }
        const r = libFullRow_(tab, i);
        const key = String(r[LIB_COL.key]);
        const facts = set.facts(key);
        const t1 = Date.now();
        r[LIB_COL.facts] = facts;
        try {
          const prompt = set.prompt(key, facts);
          const opts = {temperature: 0.7, maxTokens: LIB_MAX_TOKENS, maxContinue: LIB_MAX_CONTINUE};
          let res = callLocalAI_(prompt, opts);
          const ds = libDayStemOf_(setKey, key);
          if (ds){
            const checked = libGodCheckFix_(prompt, res, ds, opts, t0, Date.now() - t1);
            res = checked.res;
            r[LIB_COL.godCheck] = checked.note;
          }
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
  const i = t.rows.map(function(x){ return String(x[LIB_COL.key]); }).indexOf(key);
  if (i < 0 || String(t.rows[i][LIB_COL.status]) !== 'done') return '';
  return String(libFullRow_(t, i)[LIB_COL.text]);
}
