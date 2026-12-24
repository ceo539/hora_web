// ที่อยู่หน้า (slug พินอิน/อังกฤษ) ของแต่ละชิ้นคำอ่าน — ใช้ร่วมกันทั้งตอน build (Node) และหน้าเว็บ (ดึง data/<set>/<slug>.json)
// key ของแต่ละชุดมาจาก hora/src/library.js (LIB_SETS) · 戊 = wu (ก้าน) / 午 = wu (ราศี) ไม่ชนกันเพราะอยู่คนละตำแหน่งเสมอ

const STEM_PY = {'甲': 'jia', '乙': 'yi', '丙': 'bing', '丁': 'ding', '戊': 'wu', '己': 'ji', '庚': 'geng', '辛': 'xin', '壬': 'ren', '癸': 'gui'};
const BRANCH_PY = {'子': 'zi', '丑': 'chou', '寅': 'yin', '卯': 'mao', '辰': 'chen', '巳': 'si', '午': 'wu', '未': 'wei', '申': 'shen', '酉': 'you', '戌': 'xu', '亥': 'hai'};
const GOD_PY = {'比肩': 'bi-jian', '劫財': 'jie-cai', '食神': 'shi-shen', '傷官': 'shang-guan', '偏財': 'pian-cai', '正財': 'zheng-cai',
  '七殺': 'qi-sha', '正官': 'zheng-guan', '偏印': 'pian-yin', '正印': 'zheng-yin'};
const POS_PY = {'年': 'year', '月': 'month', '日': 'day', '時': 'hour'};
const ELEM_PY = {'木': 'wood', '火': 'fire', '土': 'earth', '金': 'metal', '水': 'water'};
const STAR_PY = {'天乙貴人': 'tian-yi', '文昌貴人': 'wen-chang', '祿神': 'lu-shen', '羊刃': 'yang-ren', '桃花': 'tao-hua', '驛馬': 'yi-ma',
  '華蓋': 'hua-gai', '將星': 'jiang-xing', '紅鸞': 'hong-luan', '天喜': 'tian-xi', '孤辰': 'gu-chen', '寡宿': 'gua-su', '魁罡': 'kui-gang'};
const REL_PY = {'合': 'he', '沖': 'chong', '害': 'hai', '破': 'po', '刑': 'xing', '自刑': 'zi-xing', '干合': 'gan-he', '干沖': 'gan-chong',
  '三合': 'san-he', '三會': 'san-hui'};
const STEMS = Object.keys(STEM_PY), BRANCHES = Object.keys(BRANCH_PY);
// ลำดับ 納音 30 ชื่อ (ตรงกับ NAYIN_NAMES ของ hora — test/build.test.mjs ตรวจ) → slug = กะจื้อคู่ของชื่อนั้น
export const NAYIN_ORDER = ['海中金', '爐中火', '大林木', '路旁土', '劍鋒金', '山頭火', '澗下水', '城頭土', '白蠟金', '楊柳木',
  '泉中水', '屋上土', '霹靂火', '松柏木', '長流水', '砂中金', '山下火', '平地木', '壁上土', '金箔金',
  '覆燈火', '天河水', '大驛土', '釵釧金', '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水'];

// ชุด → โฟลเดอร์ของหน้า
export const SET_DIRS = {
  'dm-season': 'day-master', 'day-pillar': 'day-pillar', 'dm': 'day-stem', 'god-pos': 'ten-gods', 'yongshen': 'useful-element',
  'nayin': 'nayin', 'shensha': 'stars', 'inter': 'interactions', 'luck': 'luck-pillar', 'compat-dm': 'match-day-master',
  'compat-zod': 'match-zodiac', 'phone': 'phone-pair', 'flow-year': 'year-forecast',
  'strength': 'chart-strength', 'god-branch': 'ten-gods-branch', 'compat-day': 'match-day-branch', 'flow-month': 'month-forecast'
};

function py(map, k) {
  if (!Object.prototype.hasOwnProperty.call(map, k)) throw new Error('key ไม่ถูกต้อง: ' + k);
  return map[k];
}
const pillar = p => {
  if ([...p].length !== 2) throw new Error('key ไม่ถูกต้อง: ' + p);
  return py(STEM_PY, p[0]) + '-' + py(BRANCH_PY, p[1]);
};
const chars = (map, s) => [...s].map(c => py(map, c)).join('-');
// 'ชนิด:ค่า@ตำแหน่ง' (รูปแบบเดียวกับ libKey_ ของ hora)
function parts(key) {
  const at = key.indexOf('@'), head = at >= 0 ? key.slice(0, at) : key, c = head.indexOf(':');
  return {type: c >= 0 ? head.slice(0, c) : '', val: c >= 0 ? head.slice(c + 1) : head, pos: at >= 0 ? key.slice(at + 1) : ''};
}
const two = (s, sep) => {
  const x = s.split(sep);
  if (x.length !== 2) throw new Error('key ไม่ถูกต้อง: ' + s);
  return x;
};

// ไม่ระบุชุด = เดาจากรูปแบบของสองชุดแรก (甲-寅 / 甲子) — คงไว้ให้โค้ดเดิม
export function slugOf(key, set) {
  key = String(key);
  set = set || (key.includes('-') ? 'dm-season' : 'day-pillar');
  const k = parts(key);
  switch (set) {
    case 'dm-season': { const [s, b] = two(key, '-'); return pillar(s + b); }
    case 'day-pillar': return pillar(key);
    case 'dm': return py(STEM_PY, key);
    case 'god-pos': return py(GOD_PY, k.val) + '-' + py(POS_PY, k.pos);
    case 'yongshen': return py({'用神': 'yong', '忌神': 'ji'}, k.type) + '-' + py(ELEM_PY, k.val);
    case 'nayin': {
      const i = NAYIN_ORDER.indexOf(key);
      if (i < 0) throw new Error('key ไม่ถูกต้อง: ' + key);
      return pillar(STEMS[(2 * i) % 10] + BRANCHES[(2 * i) % 12]) + '-' + pillar(STEMS[(2 * i + 1) % 10] + BRANCHES[(2 * i + 1) % 12]);
    }
    case 'shensha': return py(STAR_PY, k.val) + '-' + py(POS_PY, k.pos);
    case 'inter': {
      const isStem = k.type === '干合' || k.type === '干沖';
      return py(REL_PY, k.type) + '-' + chars(isStem ? STEM_PY : BRANCH_PY, k.val) + (k.pos ? '-' + chars(POS_PY, k.pos) : '');
    }
    case 'luck': return py(GOD_PY, k.val) + '-' + py({'0': '0', '20': '20', '40': '40', '60': '60'}, k.pos);
    case 'flow-year': return py(STEM_PY, k.val) + '-' + pillar(k.pos);
    case 'compat-dm': { const [a, b] = two(key, '>'); return py(STEM_PY, a) + '-' + py(STEM_PY, b); }
    case 'compat-zod': { const [a, b] = two(key, '×'); return py(BRANCH_PY, a) + '-' + py(BRANCH_PY, b); }
    case 'phone': {
      const d = key.replace(/^เลข/, '');
      if (!/^\d\d$/.test(d)) throw new Error('key ไม่ถูกต้อง: ' + key);
      return d;
    }
    case 'strength': return py({'身強': 'strong', '身弱': 'weak'}, k.type) + '-' + py(STEM_PY, k.val);
    case 'god-branch': {
      if (k.type !== '支') throw new Error('key ไม่ถูกต้อง: ' + key);
      return py(GOD_PY, k.val) + '-' + py(POS_PY, k.pos);
    }
    case 'compat-day': {
      if (k.type !== '夫妻') throw new Error('key ไม่ถูกต้อง: ' + key);
      const [a, b] = two(k.val, '×'); return py(BRANCH_PY, a) + '-' + py(BRANCH_PY, b);
    }
    case 'flow-month': {
      if (k.type !== '流月') throw new Error('key ไม่ถูกต้อง: ' + key);
      return py(STEM_PY, k.val) + '-' + pillar(k.pos);
    }
    default: throw new Error('ไม่รู้จักชุด ' + set);
  }
}

// ที่อยู่ของหน้า/ข้อมูล (สัมพัทธ์จากรากเว็บ)
export const pageUrl = (set, key) => SET_DIRS[set] + '/' + slugOf(key, set) + '/';
export const dataUrl = (set, key) => 'data/' + set + '/' + slugOf(key, set) + '.json';
