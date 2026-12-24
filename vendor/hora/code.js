/**
 * ตั้งดวงจีน ซินแสหมู — Web App v3
 * เพิ่ม: ราศีแฝง · วัยจร 大運 · ปีจร · เดือนจร · วันจร · ยามจร · หาฤกษ์ดี/ร้าย
 */

// ====================== ค่าคงที่ ======================
const STEMS  = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
const BRANCH = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];

// ====================== Timezone helpers (Bangkok = UTC+7) ======================
// ทำให้ทุก date operation ใช้เวลาประเทศไทย ไม่ขึ้นกับ server timezone
const BKK_OFFSET_MS = 7 * 3600 * 1000;

// สร้าง Date object ที่แทน "วันที่/เวลา ใน Bangkok" — ค่า internal UTC จะ shift +7
function bkkDate(year, monthIdx, day, hour, minute){
  hour = hour || 0; minute = minute || 0;
  // ใช้ Date.UTC แล้วลบ 7 ชม. → ค่า UTC จะแทน "07:00 ของวันนั้นที่กรุงเทพ" = 00:00 UTC
  return new Date(Date.UTC(year, monthIdx, day, hour, minute) - BKK_OFFSET_MS);
}

// อ่าน components ของ Date ใน Bangkok timezone
function bkkY(date){ return new Date(date.getTime() + BKK_OFFSET_MS).getUTCFullYear(); }
function bkkM(date){ return new Date(date.getTime() + BKK_OFFSET_MS).getUTCMonth(); }
function bkkD(date){ return new Date(date.getTime() + BKK_OFFSET_MS).getUTCDate(); }
function bkkH(date){ return new Date(date.getTime() + BKK_OFFSET_MS).getUTCHours(); }
function bkkMin(date){ return new Date(date.getTime() + BKK_OFFSET_MS).getUTCMinutes(); }
function bkkDay(date){ return new Date(date.getTime() + BKK_OFFSET_MS).getUTCDay(); }

// "ตอนนี้" ในมุมมอง Bangkok — return Date ที่ค่า UTC ตรงกับเวลาจริง
function bkkNow(){ return new Date(); }


const STEM_ELEM   = {'甲':'木','乙':'木','丙':'火','丁':'火','戊':'土','己':'土','庚':'金','辛':'金','壬':'水','癸':'水'};
const STEM_YANG   = {'甲':true,'乙':false,'丙':true,'丁':false,'戊':true,'己':false,'庚':true,'辛':false,'壬':true,'癸':false};
const BRANCH_ELEM = {'子':'水','丑':'土','寅':'木','卯':'木','辰':'土','巳':'火','午':'火','未':'土','申':'金','酉':'金','戌':'土','亥':'水'};

const STEM_TH   = {'甲':'ไม้+','乙':'ไม้-','丙':'ไฟ+','丁':'ไฟ-','戊':'ดิน+','己':'ดิน-','庚':'ทอง+','辛':'ทอง-','壬':'น้ำ+','癸':'น้ำ-'};
const BRANCH_TH = {'子':'ชวด','丑':'ฉลู','寅':'ขาล','卯':'เถาะ','辰':'มะโรง','巳':'มะเส็ง','午':'มะเมีย','未':'มะแม','申':'วอก','酉':'ระกา','戌':'จอ','亥':'กุน'};

const ELEM_COLOR = {'木':'#2e7d32','火':'#c62828','土':'#8b4513','金':'#5c5c5c','水':'#1565c0'};
const ELEM_TH    = {'木':'ไม้','火':'ไฟ','土':'ดิน','金':'ทอง','水':'น้ำ'};
const ELEM_ABBR  = {'木':'ม','火':'ฟ','土':'ด','金':'ท','水':'น'};

const GEN  = {'木':'火','火':'土','土':'金','金':'水','水':'木'};
const CTRL = {'木':'土','火':'金','土':'水','金':'木','水':'火'};

// ราศีแฝง 藏干 (main first)
const HIDDEN = {
  '子':['癸'],
  '丑':['己','癸','辛'],
  '寅':['甲','丙','戊'],
  '卯':['乙'],
  '辰':['戊','乙','癸'],
  '巳':['丙','戊','庚'],
  '午':['丁','己'],
  '未':['己','丁','乙'],
  '申':['庚','壬','戊'],
  '酉':['辛'],
  '戌':['戊','辛','丁'],
  '亥':['壬','甲']
};

// ฉง (相冲) ระหว่างสาขา
const CLASH = {'子':'午','午':'子','丑':'未','未':'丑','寅':'申','申':'寅','卯':'酉','酉':'卯','辰':'戌','戌':'辰','巳':'亥','亥':'巳'};

// ฉงก้าน (天干相冲)
const STEM_CLASH = {'甲':'庚','庚':'甲','乙':'辛','辛':'乙','丙':'壬','壬':'丙','丁':'癸','癸':'丁'};

// ธาตุแฝง (半合三合 → ธาตุแปร): ถ้า branch นี้พบคู่ 1 ใน 2 ที่ระบุไว้ในดวง จะแปรเป็นธาตุ
// 三合: 申子辰→水, 亥卯未→木, 寅午戌→火, 巳酉丑→金
const SANHE = {
  '申':{partners:['子','辰'],elem:'水'}, '子':{partners:['申','辰'],elem:'水'}, '辰':{partners:['申','子'],elem:'水'},
  '亥':{partners:['卯','未'],elem:'木'}, '卯':{partners:['亥','未'],elem:'木'}, '未':{partners:['亥','卯'],elem:'木'},
  '寅':{partners:['午','戌'],elem:'火'}, '午':{partners:['寅','戌'],elem:'火'}, '戌':{partners:['寅','午'],elem:'火'},
  '巳':{partners:['酉','丑'],elem:'金'}, '酉':{partners:['巳','丑'],elem:'金'}, '丑':{partners:['巳','酉'],elem:'金'}
};

// 三方 (directional): 寅卯辰→木, 巳午未→火, 申酉戌→金, 亥子丑→水
const DIR_COMBO = {
  '寅':{partners:['卯','辰'],elem:'木'}, '卯':{partners:['寅','辰'],elem:'木'}, '辰':{partners:['寅','卯'],elem:'木'},
  '巳':{partners:['午','未'],elem:'火'}, '午':{partners:['巳','未'],elem:'火'}, '未':{partners:['巳','午'],elem:'火'},
  '申':{partners:['酉','戌'],elem:'金'}, '酉':{partners:['申','戌'],elem:'金'}, '戌':{partners:['申','酉'],elem:'金'},
  '亥':{partners:['子','丑'],elem:'水'}, '子':{partners:['亥','丑'],elem:'水'}, '丑':{partners:['亥','子'],elem:'水'}
};

// 五合 (Ten Heavenly Stem combinations): 甲己→土, 乙庚→金, 丙辛→水, 丁壬→木, 戊癸→火
const STEM_COMBINE = {
  '甲':{partner:'己',elem:'土'}, '己':{partner:'甲',elem:'土'},
  '乙':{partner:'庚',elem:'金'}, '庚':{partner:'乙',elem:'金'},
  '丙':{partner:'辛',elem:'水'}, '辛':{partner:'丙',elem:'水'},
  '丁':{partner:'壬',elem:'木'}, '壬':{partner:'丁',elem:'木'},
  '戊':{partner:'癸',elem:'火'}, '癸':{partner:'戊',elem:'火'}
};

// 六合 (Six Branch combinations): 子丑→土, 寅亥→木, 卯戌→火, 辰酉→金, 巳申→水, 午未→ (no transform)
const LIU_HE = {
  '子':{partner:'丑',elem:'土'}, '丑':{partner:'子',elem:'土'},
  '寅':{partner:'亥',elem:'木'}, '亥':{partner:'寅',elem:'木'},
  '卯':{partner:'戌',elem:'火'}, '戌':{partner:'卯',elem:'火'},
  '辰':{partner:'酉',elem:'金'}, '酉':{partner:'辰',elem:'金'},
  '巳':{partner:'申',elem:'水'}, '申':{partner:'巳',elem:'水'}
};

// คืนค่า transforms ของ branch:
//  strong = full sanhe (2 partners) + full directional (2 partners) + liuhe (1-to-1)
//  soft = strong + half sanhe (1 partner) + half directional (1 partner)
// strong = "transform เกิดจริง" (ใช้จัดประเภท)
// soft = "มีแรงกระทบ" (ใช้ flag warning)
function getActiveTransforms(branch, otherBranches){
  const strong = [];
  const soft = [];
  const s = SANHE[branch];
  if (s){
    const matched = s.partners.filter(p => otherBranches.indexOf(p) >= 0).length;
    if (matched >= 2){ strong.push(s.elem); soft.push(s.elem); }
    else if (matched === 1){ soft.push(s.elem); }
  }
  const d = DIR_COMBO[branch];
  if (d){
    const matched = d.partners.filter(p => otherBranches.indexOf(p) >= 0).length;
    if (matched >= 2){ strong.push(d.elem); soft.push(d.elem); }
    else if (matched === 1){ soft.push(d.elem); }
  }
  const l = LIU_HE[branch];
  if (l && otherBranches.indexOf(l.partner) >= 0){
    strong.push(l.elem);
    soft.push(l.elem);
  }
  return {strong, soft};
}

const TH_MONTHS = {'มกราคม':1,'กุมภาพันธ์':2,'มีนาคม':3,'เมษายน':4,'พฤษภาคม':5,'มิถุนายน':6,'กรกฎาคม':7,'สิงหาคม':8,'กันยายน':9,'ตุลาคม':10,'พฤศจิกายน':11,'ธันวาคม':12};
const TH_MONTHS_SHORT = ['มค','กพ','มีค','เมย','พค','มิย','กค','สค','กย','ตค','พย','ธค'];
const TH_MONTHS_NAMES = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];

// วันตัดเดือน/ปี (節氣) คำนวณจริงจากตำแหน่งดวงอาทิตย์ใน solar.js (เดิมเป็นตารางวันตายตัว คลาดได้ ±1 วัน):
//   ระบบมาตรฐาน ใช้ 節 (小寒 立春 驚蟄 …) · ระบบ 中氣 ใช้ 中氣 (大寒 雨水 春分 …) · ปีเปลี่ยนที่ 立春 ทั้ง 2 ระบบ
function monthBoundaryKind_(system){ return system === 'standard' ? '節' : '中'; }
// ขณะ 立春 (ลองจิจูดดวงอาทิตย์ 315°) ของปี ค.ศ. y — อ่านจาก cache ของ solarTerms
function lichunInstant_(y){ return solarTerms(y).find(t => t.lon === 315).date; }

// ====================== ตาราง 60 กะจื้อ ======================
const DIRS  = {"甲子":{"喜神":"東北","貴神":"東北","財神":"東南","吉神":"正北","噩神":"東南","鬼神":"東南","死神":"西南"},"乙丑":{"喜神":"西北","貴神":"正北","財神":"東南","吉神":"正北","噩神":"東南","鬼神":"東北","死神":"西南"},"丙寅":{"喜神":"西南","貴神":"正西","財神":"正西","吉神":"正北","噩神":"正南","鬼神":"西南","死神":"西南"},"丁卯":{"喜神":"正南","貴神":"西北","財神":"正西","吉神":"西南","噩神":"正南","鬼神":"正東","死神":"正東"},"戊辰":{"喜神":"東南","貴神":"東北","財神":"正北","吉神":"西南","噩神":"正南","鬼神":"正南","死神":"正東"},"己巳":{"喜神":"東北","貴神":"西南","財神":"正北","吉神":"西南","噩神":"正南","鬼神":"正北","死神":"正東"},"庚午":{"喜神":"西北","貴神":"西南","財神":"正東","吉神":"正東","噩神":"正南","鬼神":"正西","死神":"西北"},"辛未":{"喜神":"西南","貴神":"正東","財神":"正東","吉神":"正東","噩神":"西南","鬼神":"東南","死神":"西北"},"壬申":{"喜神":"正南","貴神":"正東","財神":"正南","吉神":"正東","噩神":"西南","鬼神":"東南","死神":"西北"},"癸酉":{"喜神":"東南","貴神":"東南","財神":"正南","吉神":"東南","噩神":"西南","鬼神":"東北","死神":"西北"},"甲戌":{"喜神":"東北","貴神":"東北","財神":"東南","吉神":"東南","噩神":"西南","鬼神":"東南","死神":"正北"},"乙亥":{"喜神":"西北","貴神":"西南","財神":"東南","吉神":"東南","噩神":"西南","鬼神":"東北","死神":"正北"},"丙子":{"喜神":"西南","貴神":"正西","財神":"正西","吉神":"西北","噩神":"西南","鬼神":"西南","死神":"正北"},"丁丑":{"喜神":"正南","貴神":"西北","財神":"正西","吉神":"西北","噩神":"正南","鬼神":"正東","死神":"正南"},"戊寅":{"喜神":"東南","貴神":"東北","財神":"正北","吉神":"西北","噩神":"正南","鬼神":"正南","死神":"正南"},"己卯":{"喜神":"東北","貴神":"西南","財神":"正北","吉神":"正西","噩神":"正西","鬼神":"正北","死神":"東南"},"庚辰":{"喜神":"西北","貴神":"東北","財神":"東北","吉神":"正西","噩神":"正西","鬼神":"正西","死神":"東南"},"辛巳":{"喜神":"西南","貴神":"東北","財神":"東北","吉神":"正西","噩神":"正西","鬼神":"正北","死神":"東南"},"壬午":{"喜神":"正南","貴神":"正東","財神":"正南","吉神":"東北","噩神":"西北","鬼神":"東南","死神":"正西"},"癸未":{"喜神":"東南","貴神":"正東","財神":"正南","吉神":"東北","噩神":"西北","鬼神":"東北","死神":"正西"},"甲申":{"喜神":"東北","貴神":"西南","財神":"東南","吉神":"東北","噩神":"西北","鬼神":"東南","死神":"正西"},"乙酉":{"喜神":"西北","貴神":"西南","財神":"東南","吉神":"正南","噩神":"西北","鬼神":"東北","死神":"東北"},"丙戌":{"喜神":"西南","貴神":"正西","財神":"正西","吉神":"正南","噩神":"西北","鬼神":"西南","死神":"東北"},"丁亥":{"喜神":"正南","貴神":"正西","財神":"正西","吉神":"正南","噩神":"西北","鬼神":"正東","死神":"東北"},"戊子":{"喜神":"東南","貴神":"東北","財神":"正北","吉神":"正北","噩神":"正北","鬼神":"正南","死神":"西南"},"己丑":{"喜神":"東北","貴神":"正北","財神":"正北","吉神":"正北","噩神":"正北","鬼神":"正北","死神":"西南"},"庚寅":{"喜神":"西北","貴神":"東北","財神":"正東","吉神":"正北","噩神":"正北","鬼神":"正西","死神":"西南"},"辛卯":{"喜神":"西南","貴神":"東北","財神":"正東","吉神":"西南","噩神":"正北","鬼神":"西北","死神":"正東"},"壬辰":{"喜神":"正南","貴神":"正東","財神":"正南","吉神":"西南","噩神":"正北","鬼神":"東南","死神":"正東"},"癸巳":{"喜神":"東南","貴神":"東南","財神":"正南","吉神":"西南","噩神":"在天","鬼神":"東北","死神":"正東"},"甲午":{"喜神":"東北","貴神":"西南","財神":"東南","吉神":"正東","噩神":"在天","鬼神":"東南","死神":"西北"},"乙未":{"喜神":"西北","貴神":"西南","財神":"東南","吉神":"正東","噩神":"在天","鬼神":"東北","死神":"西北"},"丙申":{"喜神":"西南","貴神":"正西","財神":"正西","吉神":"正東","噩神":"在天","鬼神":"西南","死神":"西北"},"丁酉":{"喜神":"正東","貴神":"西北","財神":"正西","吉神":"東南","噩神":"在天","鬼神":"正東","死神":"正北"},"戊戌":{"喜神":"東南","貴神":"東北","財神":"正北","吉神":"東南","噩神":"在天","鬼神":"正南","死神":"正北"},"己亥":{"喜神":"東北","貴神":"西南","財神":"正北","吉神":"東南","噩神":"在天","鬼神":"正北","死神":"正北"},"庚子":{"喜神":"西北","貴神":"東北","財神":"正東","吉神":"西北","噩神":"在天","鬼神":"正西","死神":"正南"},"辛丑":{"喜神":"西南","貴神":"東北","財神":"正東","吉神":"西北","噩神":"在天","鬼神":"西北","死神":"正南"},"壬寅":{"喜神":"正南","貴神":"正東","財神":"正南","吉神":"西北","噩神":"在天","鬼神":"東南","死神":"正南"},"癸卯":{"喜神":"東南","貴神":"正東","財神":"正南","吉神":"正西","噩神":"在天","鬼神":"東北","死神":"東南"},"甲辰":{"喜神":"東北","貴神":"西南","財神":"東南","吉神":"正西","噩神":"在天","鬼神":"東南","死神":"東南"},"乙巳":{"喜神":"西北","貴神":"正北","財神":"東南","吉神":"正西","噩神":"在天","鬼神":"東北","死神":"東南"},"丙午":{"喜神":"西南","貴神":"西北","財神":"正西","吉神":"東北","噩神":"在天","鬼神":"西南","死神":"正西"},"丁未":{"喜神":"正南","貴神":"西北","財神":"正西","吉神":"東北","噩神":"在天","鬼神":"正東","死神":"正西"},"戊申":{"喜神":"東南","貴神":"西南","財神":"正北","吉神":"東北","噩神":"在天","鬼神":"正南","死神":"正西"},"己酉":{"喜神":"東北","貴神":"西南","財神":"正北","吉神":"正南","噩神":"東北","鬼神":"正北","死神":"東北"},"庚戌":{"喜神":"西北","貴神":"西南","財神":"正東","吉神":"正南","噩神":"東北","鬼神":"正西","死神":"東北"},"辛亥":{"喜神":"西南","貴神":"正南","財神":"正東","吉神":"正南","噩神":"東北","鬼神":"西北","死神":"東北"},"壬子":{"喜神":"正南","貴神":"正東","財神":"正南","吉神":"正北","噩神":"東北","鬼神":"東南","死神":"西南"},"癸丑":{"喜神":"東南","貴神":"正東","財神":"正南","吉神":"正北","噩神":"東北","鬼神":"東北","死神":"西南"},"甲寅":{"喜神":"東北","貴神":"東北","財神":"東南","吉神":"正北","噩神":"東北","鬼神":"東南","死神":"西南"},"乙卯":{"喜神":"西北","貴神":"西南","財神":"東南","吉神":"西南","噩神":"正東","鬼神":"東北","死神":"正東"},"丙辰":{"喜神":"西南","貴神":"正西","財神":"正西","吉神":"西南","噩神":"正東","鬼神":"西南","死神":"正東"},"丁巳":{"喜神":"正南","貴神":"正西","財神":"正西","吉神":"西南","噩神":"正東","鬼神":"正東","死神":"正東"},"戊午":{"喜神":"東南","貴神":"西南","財神":"正北","吉神":"正東","噩神":"正東","鬼神":"正南","死神":"西北"},"己未":{"喜神":"東北","貴神":"西南","財神":"正北","吉神":"正東","噩神":"正東","鬼神":"正北","死神":"西北"},"庚申":{"喜神":"西北","貴神":"西南","財神":"正東","吉神":"正東","噩神":"東南","鬼神":"正西","死神":"西北"},"辛酉":{"喜神":"西南","貴神":"東北","財神":"正東","吉神":"東南","噩神":"東南","鬼神":"西北","死神":"正北"},"壬戌":{"喜神":"正南","貴神":"正東","財神":"正南","吉神":"東南","噩神":"東南","鬼神":"東南","死神":"正北"},"癸亥":{"喜神":"東南","貴神":"正東","財神":"正南","吉神":"東南","噩神":"東南","鬼神":"東北","死神":"正北"}};
const CHONG = {"甲子":{"相冲":"午","三殺":"未","三刑":"卯"},"甲戌":{"相冲":"辰","三殺":"丑","三刑":"丑未"},"甲申":{"相冲":"寅","三殺":"未","三刑":"巳"},"甲午":{"相冲":"子","三殺":"丑","三刑":"午"},"甲辰":{"相冲":"戌","三殺":"未","三刑":"辰"},"甲寅":{"相冲":"申","三殺":"丑","三刑":"巳"},"乙丑":{"相冲":"未","三殺":"辰","三刑":"戌"},"乙亥":{"相冲":"巳","三殺":"戌","三刑":"亥"},"乙酉":{"相冲":"卯","三殺":"辰","三刑":"酉"},"乙未":{"相冲":"丑","三殺":"戌","三刑":"戌"},"乙巳":{"相冲":"亥","三殺":"辰","三刑":"寅申"},"乙卯":{"相冲":"酉","三殺":"戌","三刑":"子"},"丙寅":{"相冲":"申","三殺":"丑","三刑":"巳"},"丙子":{"相冲":"午","三殺":"未","三刑":"卯"},"丙戌":{"相冲":"辰","三殺":"丑","三刑":"丑未"},"丙申":{"相冲":"寅","三殺":"未","三刑":"巳"},"丙午":{"相冲":"子","三殺":"丑","三刑":"午"},"丙辰":{"相冲":"戌","三殺":"未","三刑":"辰"},"丁卯":{"相冲":"酉","三殺":"戌","三刑":"子"},"丁丑":{"相冲":"未","三殺":"辰","三刑":"戌"},"丁亥":{"相冲":"巳","三殺":"戌","三刑":"亥"},"丁酉":{"相冲":"卯","三殺":"辰","三刑":"酉"},"丁未":{"相冲":"丑","三殺":"戌","三刑":"戌"},"丁巳":{"相冲":"亥","三殺":"辰","三刑":"寅申"},"戊辰":{"相冲":"戌","三殺":"未","三刑":"辰"},"戊寅":{"相冲":"申","三殺":"丑","三刑":"巳"},"戊子":{"相冲":"午","三殺":"未","三刑":"卯"},"戊戌":{"相冲":"辰","三殺":"丑","三刑":"丑未"},"戊申":{"相冲":"寅","三殺":"未","三刑":"巳"},"戊午":{"相冲":"子","三殺":"丑","三刑":"午"},"己巳":{"相冲":"亥","三殺":"辰","三刑":"寅申"},"己卯":{"相冲":"酉","三殺":"戌","三刑":"子"},"己丑":{"相冲":"未","三殺":"辰","三刑":"戌"},"己亥":{"相冲":"巳","三殺":"戌","三刑":"亥"},"己酉":{"相冲":"卯","三殺":"辰","三刑":"酉"},"己未":{"相冲":"丑","三殺":"戌","三刑":"戌"},"庚午":{"相冲":"子","三殺":"丑","三刑":"午"},"庚辰":{"相冲":"戌","三殺":"未","三刑":"辰"},"庚寅":{"相冲":"申","三殺":"丑","三刑":"巳"},"庚子":{"相冲":"午","三殺":"未","三刑":"卯"},"庚戌":{"相冲":"辰","三殺":"丑","三刑":"丑未"},"庚申":{"相冲":"寅","三殺":"未","三刑":"巳"},"辛未":{"相冲":"丑","三殺":"戌","三刑":"戌"},"辛巳":{"相冲":"亥","三殺":"辰","三刑":"寅申"},"辛卯":{"相冲":"酉","三殺":"戌","三刑":"子"},"辛丑":{"相冲":"未","三殺":"辰","三刑":"戌"},"辛亥":{"相冲":"巳","三殺":"戌","三刑":"亥"},"辛酉":{"相冲":"卯","三殺":"辰","三刑":"酉"},"壬申":{"相冲":"寅","三殺":"未","三刑":"巳"},"壬午":{"相冲":"子","三殺":"丑","三刑":"午"},"壬辰":{"相冲":"戌","三殺":"未","三刑":"辰"},"壬寅":{"相冲":"申","三殺":"丑","三刑":"巳"},"壬子":{"相冲":"午","三殺":"未","三刑":"卯"},"壬戌":{"相冲":"辰","三殺":"丑","三刑":"丑未"},"癸酉":{"相冲":"卯","三殺":"辰","三刑":"酉"},"癸未":{"相冲":"丑","三殺":"戌","三刑":"戌"},"癸巳":{"相冲":"亥","三殺":"辰","三刑":"寅申"},"癸卯":{"相冲":"酉","三殺":"戌","三刑":"子"},"癸丑":{"相冲":"未","三殺":"辰","三刑":"戌"},"癸亥":{"相冲":"巳","三殺":"戌","三刑":"亥"}};
const HE    = {"甲子":{"六合":"丑"},"甲戌":{"六合":"卯"},"甲申":{"六合":"巳"},"甲午":{"六合":"未"},"甲辰":{"六合":"酉"},"甲寅":{"六合":"亥"},"乙丑":{"六合":"子"},"乙亥":{"六合":"寅"},"乙酉":{"六合":"辰"},"乙未":{"六合":"午"},"乙巳":{"六合":"申"},"乙卯":{"六合":"戌"},"丙寅":{"六合":"亥"},"丙子":{"六合":"丑"},"丙戌":{"六合":"卯"},"丙申":{"六合":"巳"},"丙午":{"六合":"未"},"丙辰":{"六合":"酉"},"丁卯":{"六合":"戌"},"丁丑":{"六合":"子"},"丁亥":{"六合":"寅"},"丁酉":{"六合":"辰"},"丁未":{"六合":"午"},"丁巳":{"六合":"申"},"戊辰":{"六合":"酉"},"戊寅":{"六合":"亥"},"戊子":{"六合":"丑"},"戊戌":{"六合":"卯"},"戊申":{"六合":"巳"},"戊午":{"六合":"未"},"己巳":{"六合":"申"},"己卯":{"六合":"戌"},"己丑":{"六合":"子"},"己亥":{"六合":"寅"},"己酉":{"六合":"辰"},"己未":{"六合":"午"},"庚午":{"六合":"未"},"庚辰":{"六合":"酉"},"庚寅":{"六合":"亥"},"庚子":{"六合":"丑"},"庚戌":{"六合":"卯"},"庚申":{"六合":"巳"},"辛未":{"六合":"午"},"辛巳":{"六合":"申"},"辛卯":{"六合":"戌"},"辛丑":{"六合":"子"},"辛亥":{"六合":"寅"},"辛酉":{"六合":"辰"},"壬申":{"六合":"巳"},"壬午":{"六合":"未"},"壬辰":{"六合":"酉"},"壬寅":{"六合":"亥"},"壬子":{"六合":"丑"},"壬戌":{"六合":"卯"},"癸酉":{"六合":"辰"},"癸未":{"六合":"午"},"癸巳":{"六合":"申"},"癸卯":{"六合":"戌"},"癸丑":{"六合":"子"},"癸亥":{"六合":"寅"}};

// ====================== 十神 ======================
const TEN_GOD_INFO = {
  '比肩':{th:'ปีเกย', meaning:'ตัวเอง พี่น้อง เพื่อน อิสระ กล้าหาญ ดื้อรั้น'},
  '劫財':{th:'เกียบไช้', meaning:'คู่แข่ง เสียทรัพย์ ระวังหุ้นส่วน แต่ผลักดันตัวเองเก่ง'},
  '食神':{th:'เจี๊ยะซิ้ง', meaning:'ความสุข ผลงาน ศิลปะ ใจดี สบาย ๆ'},
  '傷官':{th:'เซียกัว', meaning:'ความสามารถเด่น ฉลาด สร้างสรรค์ ระวังปากเสีย'},
  '偏財':{th:'เพียงไช้', meaning:'โชคลาภ ทรัพย์ลอย ลงทุน เสี่ยง ใจกว้าง'},
  '正財':{th:'เจียไช้', meaning:'ทรัพย์มั่นคง รายได้ประจำ ขยัน ซื่อสัตย์'},
  '七殺':{th:'ฉิกสั้วะ', meaning:'อำนาจ ท้าทาย เด็ดขาด ถ้าคุมได้คือผู้นำ'},
  '正官':{th:'เจียกัว', meaning:'เกียรติยศ ตำแหน่ง รับผิดชอบ กฎระเบียบ'},
  '偏印':{th:'เพียงอิ่ง', meaning:'ปัญญาพิเศษ ศึกษาลึก ลางสังหรณ์'},
  '正印':{th:'เจียอิ่ง', meaning:'การศึกษา ผู้อุปถัมภ์ ความรู้ น่าเชื่อถือ'}
};

// เรื่อง/หัวข้อชีวิตที่วันนั้นเกี่ยวข้อง (จาก 十神)
const TEN_GOD_TOPIC = {
  '比肩':{icon:'👥', label:'เพื่อน/พี่น้อง'},
  '劫財':{icon:'💸', label:'คู่แข่ง/ระวังเงิน'},
  '食神':{icon:'🎨', label:'ผลงาน/ลูก'},
  '傷官':{icon:'💡', label:'ความคิด/ปากเสีย'},
  '偏財':{icon:'💰', label:'โชคลาภ/ลงทุน'},
  '正財':{icon:'💵', label:'เงิน/คู่ครอง'},
  '七殺':{icon:'⚔️', label:'อำนาจ/ศัตรู'},
  '正官':{icon:'🏛️', label:'งาน/ตำแหน่ง'},
  '偏印':{icon:'🔮', label:'ปัญญาลึก'},
  '正印':{icon:'📚', label:'เรียน/อุปถัมภ์'}
};

function tenGodKey(dayStem, otherStem){
  if (!otherStem) return null;
  const de = STEM_ELEM[dayStem], oe = STEM_ELEM[otherStem];
  const same = STEM_YANG[dayStem] === STEM_YANG[otherStem];
  if (oe === de) return same ? '比肩' : '劫財';
  if (GEN[de]  === oe) return same ? '食神' : '傷官';
  if (CTRL[de] === oe) return same ? '偏財' : '正財';
  if (CTRL[oe] === de) return same ? '七殺' : '正官';
  if (GEN[oe]  === de) return same ? '偏印' : '正印';
  return null;
}

function godTh(key){return key ? TEN_GOD_INFO[key].th : '';}

// ====================== คำนวณเสา ======================
function pillarYear(date){
  // ปีเปลี่ยนที่ขณะ 立春 จริงของปีนั้น (ก่อนขณะนั้น = ยังเป็นปีก่อน) — ไม่ใช่ 4 ก.พ. ตายตัว
  let y = bkkY(date);
  if (date.getTime() < lichunInstant_(y).getTime()) y -= 1;
  const o = ((y-1984)%60+60)%60;
  return STEMS[o%10]+BRANCH[o%12];
}
function monthBranch(date, system){
  // ราศีเดือน = ราศีของขอบเขต (節 หรือ 中氣) ล่าสุดที่ผ่านมาแล้ว ณ ขณะนั้น
  const b = boundaryBefore(date, monthBoundaryKind_(system));
  if (!b) throw new Error('หาขอบเขตเดือนไม่ได้สำหรับ ' + date);
  return b.branch;
}
function pillarMonth(date, yStem, system){
  const map = {'甲':'丙','己':'丙','乙':'戊','庚':'戊','丙':'庚','辛':'庚','丁':'壬','壬':'壬','戊':'甲','癸':'甲'};
  const ss = map[yStem], br = monthBranch(date, system);
  const bi = BRANCH.indexOf(br), sf = (bi-2+12)%12;
  return STEMS[(STEMS.indexOf(ss)+sf)%10]+br;
}
function pillarDay(date){
  const ref = Date.UTC(1900,0,1);
  const cur = Date.UTC(bkkY(date), bkkM(date), bkkD(date));
  const days = Math.round((cur-ref)/86400000);
  const idx = ((10+days)%60+60)%60;
  return STEMS[idx%10]+BRANCH[idx%12];
}
function pillarHour(date, dStem, system){
  const h = bkkH(date), mi = bkkMin(date);
  let br;
  if (system === 'standard'){
    // มาตรฐาน: 子=23-1, 丑=1-3, ...
    const tm = h*60+mi;
    if (tm>=23*60||tm<60) br='子';
    else {const idx = Math.floor((tm-60)/120)+1; br = BRANCH[idx];}
  } else {
    // ระบบ 中氣: 子=0-2, 丑=2-4, 寅=4-6, ...
    br = BRANCH[Math.floor(h/2)];
  }
  const map = {'甲':'甲','己':'甲','乙':'丙','庚':'丙','丙':'戊','辛':'戊','丁':'庚','壬':'庚','戊':'壬','癸':'壬'};
  const ss = map[dStem];
  const bi = BRANCH.indexOf(br);
  return STEMS[(STEMS.indexOf(ss)+bi)%10]+br;
}

function calc4Pillars(date, system){
  const yp = pillarYear(date);
  const mp = pillarMonth(date, yp[0], system);
  const dp = pillarDay(date);
  const hp = pillarHour(date, dp[0], system);
  return {year:yp, month:mp, day:dp, hour:hp};
}

// ====================== วัยจร 大運 ======================
function calcLuckPillars(birthDate, gender, yearStem, monthPillar, system){
  const isYang = STEM_YANG[yearStem];
  const isMale = gender === 'ชาย';
  const forward = (isYang && isMale) || (!isYang && !isMale);

  // นับวันปฏิทิน (เวลาไทย) จากวันเกิดถึงวันของ 節氣 ถัดไป (หมุนตาม) หรือย้อนไป 節氣 ก่อนหน้า (หมุนทวน)
  // ใช้ขณะเวลาจริงของ 節氣 — เกิดวันเดียวกับ 節氣 จะดูว่าเกิดก่อนหรือหลังขณะนั้น
  const kind = monthBoundaryKind_(system);
  const dayKey = x => Date.UTC(bkkY(x), bkkM(x), bkkD(x));
  let days;
  if (forward){
    const nb = boundaryAfter(birthDate, kind);
    days = Math.round((dayKey(nb.date) - dayKey(birthDate)) / 86400000);
  } else {
    const pb = boundaryBefore(birthDate, kind);
    days = Math.round((dayKey(birthDate) - dayKey(pb.date)) / 86400000);
  }
  // ระบบ 中氣 ปัดขึ้น (ceiling), มาตรฐาน ปัดปกติ (round)
  const startAge = system === 'standard' ? Math.max(1, Math.round(days/3)) : Math.max(1, Math.ceil(days/3));

  let baseIdx = 0;
  for (let i = 0; i < 60; i++){
    if (STEMS[i%10] === monthPillar[0] && BRANCH[i%12] === monthPillar[1]){baseIdx = i; break;}
  }

  const pillars = [];
  for (let i = 1; i <= 10; i++){
    const idx = forward ? (baseIdx + i) % 60 : ((baseIdx - i) % 60 + 60) % 60;
    const stem = STEMS[idx % 10], branch = BRANCH[idx % 12];
    pillars.push({
      pillar: stem+branch,
      ageStart: startAge + (i-1)*10,
      ageEnd:   startAge + i*10
    });
  }
  return {pillars, startAge, forward};
}

// ====================== สร้างข้อมูลเสาแบบเต็ม (พร้อม 十神 + ราศีแฝง) ======================
function decoratePillar(pillar, dayStem, label){
  const stem = pillar[0], branch = pillar[1];
  const se = STEM_ELEM[stem], be = BRANCH_ELEM[branch];
  const gKey = tenGodKey(dayStem, stem);
  const hidden = HIDDEN[branch].map(s=>{
    const e = STEM_ELEM[s];
    return {stem:s, elem:e, abbr:ELEM_ABBR[e], pol: STEM_YANG[s]?'+':'-', color:ELEM_COLOR[e], godTh: godTh(tenGodKey(dayStem,s))};
  });
  return {
    label, jiazi: pillar,
    stem, stemTh: STEM_TH[stem], stemElem: se, stemColor: ELEM_COLOR[se],
    branch, branchTh: BRANCH_TH[branch], branchElem: be, branchColor: ELEM_COLOR[be],
    branchElemTh: ELEM_TH[be]+(STEM_YANG[HIDDEN[branch][0]]?'+':'-'),
    god: gKey, godTh: godTh(gKey),
    hidden
  };
}

// ====================== วิเคราะห์แรงวัน ======================
function analyzeDayMaster(p){
  const dStem = p.day[0];
  const dElem = STEM_ELEM[dStem];
  const support = new Set([dElem]);
  for (const e of Object.keys(GEN)) if (GEN[e]===dElem) support.add(e);
  let s=0, dr=0;
  for (const x of [p.year,p.month,p.day,p.hour]){
    const se = STEM_ELEM[x[0]], be = BRANCH_ELEM[x[1]];
    if (support.has(se)) s++; else dr++;
    if (support.has(be)) s++; else dr++;
  }
  const mf = support.has(BRANCH_ELEM[p.month[1]]) ? 2 : -1;
  const score = s - dr + mf;
  const strong = score >= 2;
  const fav=[], unfav=[];
  if (strong){
    fav.push(GEN[dElem], CTRL[dElem]);
    for (const e of Object.keys(CTRL)) if (CTRL[e]===dElem) fav.push(e);
    unfav.push(dElem);
    for (const e of Object.keys(GEN)) if (GEN[e]===dElem) unfav.push(e);
  } else {
    fav.push(dElem);
    for (const e of Object.keys(GEN)) if (GEN[e]===dElem) fav.push(e);
    unfav.push(GEN[dElem], CTRL[dElem]);
    for (const e of Object.keys(CTRL)) if (CTRL[e]===dElem) unfav.push(e);
  }
  return {dElem, strong, score, favorable:[...new Set(fav)], unfavorable:[...new Set(unfav)]};
}

const ELEM_ADVICE = {
  '木':{colorText:'เขียว เขียวอ่อน',dir:'ตะวันออก ตอ.เฉียงใต้',num:'3, 4',career:'การศึกษา สิ่งแวดล้อม สุขภาพ ไม้ สื่อ',activity:'ปลูกต้นไม้ เดินสวน อ่านหนังสือ'},
  '火':{colorText:'แดง ส้ม ชมพู',dir:'ใต้',num:'2, 7',career:'พลังงาน อาหาร บันเทิง การตลาด ไฟฟ้า แฟชั่น',activity:'ออกกำลังกาย พบปะผู้คน พรีเซนต์'},
  '土':{colorText:'เหลือง น้ำตาล เบจ',dir:'กลาง ตอ.เฉียงเหนือ ตต.เฉียงใต้',num:'5, 8',career:'อสังหา เกษตร ประกัน ที่ปรึกษา',activity:'ทำสวน ทำอาหาร สมาธิ'},
  '金':{colorText:'ขาว เงิน ทอง',dir:'ตะวันตก ตต.เฉียงเหนือ',num:'6, 7',career:'การเงิน ทอง เครื่องจักร กฎหมาย ไอที',activity:'จัดของ วางแผนการเงิน ฟังเพลง'},
  '水':{colorText:'ดำ น้ำเงิน เทา',dir:'เหนือ',num:'1, 6',career:'สื่อสาร ท่องเที่ยว ขนส่ง วิจัย',activity:'ว่ายน้ำ เดินทาง เรียนรู้สิ่งใหม่'}
};

// ====================== ดวงจร (流) ======================
function getNatal(input){
  const month = TH_MONTHS[input.monthTh];
  if (!month) throw new Error('เดือนไม่ถูกต้อง: '+input.monthTh);
  const yearCE = parseInt(input.yearBE,10) - 543;
  const day  = parseInt(input.day,10);
  const hour = parseInt(input.hour,10);
  const min  = parseInt(input.minute,10);
  const date = bkkDate(yearCE, month-1, day, hour, min);
  const system = input.system || 'majo';
  return {date, pillars: calc4Pillars(date, system), system};
}

// ปีจร: คืนรายการปี (n ปีรอบ centerYear)
function getYearList(natal, centerYear, count){
  const dayStem = natal.pillars.day[0];
  const result = [];
  for (let i = 0; i < count; i++){
    const y = centerYear + i;
    const yp = pillarYear(bkkDate(y, 5, 15));
    const age = y - bkkY(natal.date) + 1;
    result.push({...decoratePillar(yp, dayStem, ''), label: 'ค.ศ.'+y, ageLabel: 'อายุจีน '+age, year:y, age});
  }
  return result;
}

// เดือนจร
function getMonthList(natal, centerY, centerM, count){
  const dayStem = natal.pillars.day[0];
  const sys = natal.system;
  const result = [];
  for (let i = 0; i < count; i++){
    const d = bkkDate(centerY, centerM-1+i, 15);
    const yp = pillarYear(d);
    const mp = pillarMonth(d, yp[0], sys);
    result.push({...decoratePillar(mp, dayStem, ''), label: TH_MONTHS_SHORT[bkkM(d)]+'.'+(bkkY(d)%100), year:bkkY(d), month:bkkM(d)+1});
  }
  return result;
}

// วันจร
function getDayList(natal, centerYMD, count){
  const dayStem = natal.pillars.day[0];
  const result = [];
  for (let i = 0; i < count; i++){
    const d = bkkDate(centerYMD[0], centerYMD[1]-1, centerYMD[2]+i);
    const dp = pillarDay(d);
    result.push({...decoratePillar(dp, dayStem, ''), label: bkkD(d)+' '+TH_MONTHS_SHORT[bkkM(d)]+'.'+(bkkY(d)%100), year:bkkY(d), month:bkkM(d)+1, day:bkkD(d)});
  }
  return result;
}

// ยามจร (ทุก 2 ชม.)
function getHourList(natal, centerYMDH, count){
  const dayStem = natal.pillars.day[0];
  const sys = natal.system;
  const result = [];
  let h0 = centerYMDH[3];
  // ระบบ 中氣: บล็อก 0,2,4,...,22; มาตรฐาน: บล็อก 23,1,3,...,21
  let blockStart;
  if (sys === 'standard'){
    if (h0===23||h0<1) blockStart = 23;
    else blockStart = Math.floor((h0-1)/2)*2+1;
  } else {
    blockStart = Math.floor(h0/2)*2;
  }
  let baseDay = centerYMDH[2];
  if (sys === 'standard' && blockStart===23 && h0<1) baseDay -= 1;
  for (let i = 0; i < count; i++){
    const d = bkkDate(centerYMDH[0], centerYMDH[1]-1, baseDay, blockStart + i*2, 0);
    const dp = pillarDay(d);
    const hp = pillarHour(d, dp[0], sys);
    const h1 = bkkH(d), h2 = (h1+2)%24;
    result.push({...decoratePillar(hp, dayStem, ''), label: h1+'-'+(h2===0?24:h2)+' น.', dateLabel: bkkD(d)+' '+TH_MONTHS_SHORT[bkkM(d)]+'.'+(bkkY(d)%100), year:bkkY(d), month:bkkM(d)+1, day:bkkD(d), hour:h1});
  }
  return result;
}

// ====================== หาฤกษ์ดี / ร้าย ======================
function rateLuckPillar(pillar, supportSet){
  const se = STEM_ELEM[pillar[0]], be = BRANCH_ELEM[pillar[1]];
  const s = supportSet.has(se), b = supportSet.has(be);
  if (s && b) return 'ดีที่สุด';
  if (s || b) return 'ดี';
  return 'ร้าย';
}

function getCurrentLuck(luckPillars, birthYear, date){
  const age = bkkY(date) - birthYear;
  for (const p of luckPillars){
    if (age >= p.ageStart && age < p.ageEnd) return p;
  }
  if (age < luckPillars[0].ageStart) return luckPillars[0];
  return luckPillars[luckPillars.length-1];
}

// สร้างรายการ "ช่วงเวลา" ตาม granularity
function generateCandidates(natal, gender, granularity, start, end){
  const items = [];
  const p = natal.pillars;
  const sys = natal.system;
  const birthY = bkkY(natal.date);

  if (granularity === 'luck'){
    const luck = calcLuckPillars(natal.date, gender, p.year[0], p.month, sys);
    for (const lp of luck.pillars){
      const startY = birthY + lp.ageStart;
      const endY = birthY + lp.ageEnd;
      items.push({
        pillarStr: lp.pillar, date: bkkDate(startY, 0, 1),
        sortKey: lp.ageStart,
        ageCh: lp.ageStart,
        dateLabel: 'อายุ '+lp.ageStart+'-'+lp.ageEnd+' ปี',
        startTimeLabel: 'เริ่มอายุ '+lp.ageStart+' ปี (ค.ศ.'+startY+')',
        endTimeLabel: 'ถึงอายุ '+lp.ageEnd+' ปี (ค.ศ.'+endY+')',
        granularity: 'luck'
      });
    }
    return items;
  }

  if (granularity === 'year'){
    for (let y = bkkY(start); y <= bkkY(end) && items.length < 100; y++){
      const d = bkkDate(y, 5, 15);
      items.push({
        pillarStr: pillarYear(d), date: d,
        sortKey: y,
        ageCh: y - birthY + 1,
        dateLabel: 'ปี ค.ศ.'+y,
        startTimeLabel: 'เริ่ม 1 มกราคม ค.ศ.'+y,
        endTimeLabel: 'ถึง 31 ธันวาคม ค.ศ.'+y,
        granularity: 'year'
      });
    }
    return items;
  }

  if (granularity === 'month'){
    let curY = bkkY(start), curM = bkkM(start);
    const endY = bkkY(end), endM = bkkM(end);
    while ((curY < endY || (curY === endY && curM <= endM)) && items.length < 240){
      const d = bkkDate(curY, curM, 15);
      const yp = pillarYear(d);
      items.push({
        pillarStr: pillarMonth(d, yp[0], sys), date: d,
        sortKey: curY*100 + curM,
        ageCh: curY - birthY + 1,
        dateLabel: TH_MONTHS_NAMES[curM]+' ค.ศ.'+curY,
        startTimeLabel: 'เริ่ม 1 '+TH_MONTHS_NAMES[curM]+' ค.ศ.'+curY,
        endTimeLabel: 'ถึง สิ้นเดือน '+TH_MONTHS_NAMES[curM]+' ค.ศ.'+curY,
        granularity: 'month'
      });
      curM++;
      if (curM > 11){ curM = 0; curY++; }
    }
    return items;
  }

  if (granularity === 'day'){
    let cur = bkkDate(bkkY(start), bkkM(start), bkkD(start));
    const endTime = end.getTime();
    while (cur.getTime() <= endTime && items.length < 1100){
      const d = cur;
      const dY = bkkY(d), dM = bkkM(d), dD = bkkD(d);
      const nextD = bkkDate(dY, dM, dD+1);
      items.push({
        pillarStr: pillarDay(d), date: d,
        sortKey: dY*10000 + (dM+1)*100 + dD,
        ymd: [dY, dM+1, dD],
        ageCh: dY - birthY + 1,
        dateLabel: dD+' '+TH_MONTHS_SHORT[dM]+'.ค.ศ.'+dY,
        startTimeLabel: 'เริ่ม '+dD+' '+TH_MONTHS_NAMES[dM]+' ค.ศ.'+dY+' 0:00 น.',
        endTimeLabel: 'ถึง '+bkkD(nextD)+' '+TH_MONTHS_NAMES[bkkM(nextD)]+' ค.ศ.'+bkkY(nextD)+' 0:00 น.',
        granularity: 'day'
      });
      cur = bkkDate(dY, dM, dD+1);
    }
    return items;
  }

  if (granularity === 'hour'){
    const maxEnd = new Date(start.getTime() + 120*86400000);
    const realEnd = end > maxEnd ? maxEnd : end;
    let h = bkkH(start);
    let bs;
    if (sys === 'standard'){
      if (h >= 23 || h < 1) bs = 23;
      else bs = h % 2 === 1 ? h : h - 1;
    } else {
      bs = Math.floor(h/2)*2;
    }
    let baseY = bkkY(start), baseM = bkkM(start), baseD = bkkD(start);
    if (sys === 'standard' && bs === 23 && h < 1) baseD -= 1;
    let cur = bkkDate(baseY, baseM, baseD, bs, 0);
    while (cur.getTime() <= realEnd.getTime() && items.length < 1500){
      const d = cur;
      const dp = pillarDay(d);
      const h1 = bkkH(d), h2 = (h1+2)%24;
      const dY = bkkY(d), dM = bkkM(d), dD = bkkD(d);
      items.push({
        pillarStr: pillarHour(d, dp[0], sys), date: d,
        sortKey: d.getTime(),
        hour: h1, ymd: [dY, dM+1, dD],
        timeLabel: String(h1).padStart(2,'0')+'-'+String(h2===0?24:h2).padStart(2,'0')+' น.',
        ageCh: dY - birthY + 1,
        dateLabel: h1+'-'+(h2===0?24:h2)+' น. '+dD+' '+TH_MONTHS_SHORT[dM]+'.ค.ศ.'+dY,
        startTimeLabel: 'เริ่ม '+dD+' '+TH_MONTHS_NAMES[dM]+' ค.ศ.'+dY+' '+String(h1).padStart(2,'0')+':00 น.',
        endTimeLabel: 'ถึง '+String(h2===0?24:h2).padStart(2,'0')+':00 น.',
        granularity: 'hour'
      });
      cur = new Date(cur.getTime() + 2*3600*1000);
    }
    return items;
  }
  return items;
}

function scoreAndDecorate(item, ctx){
  const {dayStem, fav, unfav, support, luckDec, natalBranches, today, birthY, p, sys} = ctx;
  const pill = item.pillarStr;
  const ds = pill[0], db = pill[1];
  const dse = STEM_ELEM[ds], dbe = BRANCH_ELEM[db];

  // 比肩 vs 劫財
  const isJieCai = (dse === STEM_ELEM[dayStem]) && (STEM_YANG[ds] !== STEM_YANG[dayStem]);
  const isBiJian = (dse === STEM_ELEM[dayStem]) && (STEM_YANG[ds] === STEM_YANG[dayStem]);

  // === บริบท: คำนวณ pillar ที่ active ณ เวลา item นี้ ===
  let curLuck = null, curYearP = null, curMonthP = null;
  if (item.granularity !== 'luck' && item.date){
    curLuck = getCurrentLuck(luckDec, birthY, item.date);
    // ไม่ include year pillar ถ้าเป็น year granularity (เพราะ item นั้นคือปี)
    if (item.granularity !== 'year'){
      curYearP = pillarYear(item.date);
    }
    // month pillar เฉพาะ day/hour granularity (ไม่ใช่ month granularity เอง)
    if (['day','hour'].indexOf(item.granularity) >= 0){
      const yp = curYearP || pillarYear(item.date);
      curMonthP = pillarMonth(item.date, yp[0], sys);
    }
  }

  // natal + current context branches (ไม่รวม branch ของ item เอง)
  // สำคัญ: HOUR level ใช้ natal-only (ไม่รวม luck/year/month/day) เพราะเวลาสั้น
  //         context รายใหญ่ไม่ dominant พอที่จะ transform
  const natalBranchArr = [p.year[1], p.month[1], p.day[1], p.hour[1]];
  const natalStemArr = [p.year[0], p.month[0], p.day[0], p.hour[0]];
  const contextBranches = natalBranchArr.slice();
  if (item.granularity !== 'hour'){
    if (curLuck && curLuck.pillar) contextBranches.push(curLuck.pillar[1]);
    if (curYearP) contextBranches.push(curYearP[1]);
    if (curMonthP) contextBranches.push(curMonthP[1]);
  }

  // transforms ของ branch: strong (full) vs soft (half+full)
  const transforms = getActiveTransforms(db, contextBranches);
  const branchStrongUnfav = transforms.strong.some(e => unfav.has(e));
  const branchSoftUnfav = transforms.soft.some(e => unfav.has(e));
  // branch strong มีธาตุ day master → "ได้แรงหนุนแน่น" cancel warning
  const branchStrongSupportsDM = transforms.strong.indexOf(STEM_ELEM[dayStem]) >= 0;
  // branch "all fav" = base fav AND ไม่มี strong unfav transform
  const branchAllFav = fav.has(dbe) && !branchStrongUnfav;

  // ตรวจ clash กับ natal
  const clashes = {};
  let hasNatalClash = false;
  ['ปี','เดือน','ดิถี','ยาม'].forEach(k=>{
    const c = CLASH[db]===natalBranches[k];
    clashes['ชงหลัก'+k] = c;
    if (c) hasNatalClash = true;
  });

  // === กฎจัดประเภท ===
  let category = 'normal';
  let score = 0;
  let warningFlag = false;

  // ตรวจ ควรระวัง (flag แยก): 比肩 ของ day master + 五合 partner ใน natal
  // Day/month/year: ใช้ soft rule (any unfav transform ไม่ว่าแรงไหน)
  // Hour: strict rule — เฉพาะ liuhe transform ไปธาตุไม่ดี (เพราะช่วงเวลาสั้น ต้องชัดเจน)
  if (isBiJian && STEM_COMBINE[ds] && natalStemArr.indexOf(STEM_COMBINE[ds].partner) >= 0){
    if (item.granularity === 'hour'){
      // strict: liuhe only
      const l = LIU_HE[db];
      if (l && natalBranchArr.indexOf(l.partner) >= 0 && unfav.has(l.elem)){
        warningFlag = true;
      }
    } else {
      // day/month/year: soft rule
      if (branchSoftUnfav && !branchStrongSupportsDM) warningFlag = true;
    }
  }

  // กฎ 1: 劫財 → WORST เสมอ
  if (isJieCai){
    category = 'worst';
    score = -3;
  }
  // กฎ 2: stem ไม่ดี → WORST ยกเว้น branch effective all-fav
  else if (unfav.has(dse)){
    if (branchAllFav){
      category = 'normal';
      score = -1;
    } else {
      category = 'worst';
      score = -3;
    }
  }
  // กฎ 3: stem ดี
  else if (fav.has(dse)){
    if (hasNatalClash){
      category = 'normal';
      score = 0;
    } else if (fav.has(dbe)){
      category = 'best';
      score = 3;
    } else if (CTRL[dbe] === STEM_ELEM[dayStem]){
      category = 'second';
      score = 1;
    } else {
      category = 'normal';
      score = 0;
    }
  }

  // clash flags ที่เหลือ (luck/year/month)
  if (item.granularity !== 'luck' && item.date){
    clashes['ชงราศีล่างวัยจร'] = CLASH[db]===curLuck.pillar[1];
    clashes['ชงราศีบนวัยจร']  = STEM_CLASH[ds]===curLuck.pillar[0];
    if (curYearP){
      clashes['ชงราศีล่างปีจร'] = CLASH[db]===curYearP[1];
      clashes['ชงราศีบนปีจร']  = STEM_CLASH[ds]===curYearP[0];
    }
    if (curMonthP){
      clashes['ชงราศีล่างเดือนจร'] = CLASH[db]===curMonthP[1];
      clashes['ชงราศีบนเดือนจร']  = STEM_CLASH[ds]===curMonthP[0];
    }
  }

  // แปรธาตุ (สำหรับ display — ใช้ strong transform ตัวแรก)
  let transformElem = BRANCH_ELEM[db];
  if (transforms.strong.length) transformElem = transforms.strong[0];
  const showTransform = unfav.has(dse) || unfav.has(dbe) || branchStrongUnfav;

  // rating วัยจร
  let luckRating;
  if (item.granularity === 'luck') luckRating = rateLuckPillar(pill, support);
  else if (curLuck) luckRating = rateLuckPillar(curLuck.pillar, support);
  else luckRating = 'กลาง';

  // diff label
  let diffLabel = '';
  if (item.granularity === 'luck'){
    diffLabel = 'อายุ '+item.ageCh+' ปีขึ้นไป';
  } else if (item.date){
    if (item.granularity === 'year'){
      const yd = bkkY(item.date) - bkkY(today);
      diffLabel = yd === 0 ? 'ปีนี้' : yd > 0 ? 'อีก '+yd+' ปี' : 'ผ่านมา '+Math.abs(yd)+' ปี';
    } else if (item.granularity === 'month'){
      const md = (bkkY(item.date)-bkkY(today))*12 + (bkkM(item.date)-bkkM(today));
      diffLabel = md === 0 ? 'เดือนนี้' : md > 0 ? 'อีก '+md+' เดือน' : 'ผ่านมา '+Math.abs(md)+' เดือน';
    } else if (item.granularity === 'hour'){
      const hdiff = Math.round((item.date.getTime()-today.getTime())/3600000);
      diffLabel = hdiff === 0 ? 'ขณะนี้' : hdiff > 0 ? 'อีก '+hdiff+' ชม.' : 'ผ่านมา '+Math.abs(hdiff)+' ชม.';
    } else {
      // เทียบ "วันที่ Bangkok" ของ item กับ today (ไม่ใช่ UTC instant)
      // เพราะ item.date คือ midnight Bangkok ของวันนั้น
      // today คือ now ใน Bangkok แต่อาจเป็นเวลาใดก็ได้ของวัน
      // → ต้องเทียบ "วันที่" เท่านั้น ไม่นับเศษเวลา
      const itemY = bkkY(item.date), itemM = bkkM(item.date), itemD = bkkD(item.date);
      const todayY = bkkY(today), todayM = bkkM(today), todayD = bkkD(today);
      const itemDayKey = Date.UTC(itemY, itemM, itemD);
      const todayDayKey = Date.UTC(todayY, todayM, todayD);
      const dd = Math.round((itemDayKey - todayDayKey) / 86400000);
      if (dd === 0) diffLabel = 'วันนี้';
      else if (dd === 1) diffLabel = 'พรุ่งนี้';
      else if (dd === -1) diffLabel = 'เมื่อวาน';
      else if (dd < 0) diffLabel = 'ผ่านมา '+Math.abs(dd)+' วัน';
      else diffLabel = 'อีก '+dd+' วัน';
    }
  }

  // decorate
  item.jiazi = pill;
  item.stem = ds; item.stemTh = STEM_TH[ds]; item.stemColor = ELEM_COLOR[dse];
  item.stemElemTh = ELEM_TH[dse]+(STEM_YANG[ds]?'หยาง':'หยิน');
  item.branch = db; item.branchTh = BRANCH_TH[db]; item.branchColor = ELEM_COLOR[dbe];
  item.branchElemTh = ELEM_TH[dbe]+(STEM_YANG[HIDDEN[db][0]]?'หยาง':'หยิน');
  item.god = tenGodKey(dayStem, ds); item.godTh = godTh(item.god);
  item.branchGod = tenGodKey(dayStem, HIDDEN[db][0]); item.branchGodTh = godTh(item.branchGod);

  // topics: รวม 十神 ของ stem + branch เป็น tags "เรื่องที่เกี่ยวข้อง"
  // sentiment = best/second → ส่งเสริม, worst → ระวัง, normal/warning → เฝ้าดู
  const topicKeys = [];
  if (item.god && TEN_GOD_TOPIC[item.god]) topicKeys.push(item.god);
  if (item.branchGod && TEN_GOD_TOPIC[item.branchGod] && item.branchGod !== item.god) topicKeys.push(item.branchGod);
  const topicSentiment = (category==='best'||category==='second') ? 'good'
                       : category==='worst' ? 'bad'
                       : warningFlag ? 'warn' : 'neutral';
  item.topics = topicKeys.map(k => ({
    god: k,
    icon: TEN_GOD_TOPIC[k].icon,
    label: TEN_GOD_TOPIC[k].label,
    sentiment: topicSentiment
  }));
  item.transformElem = transformElem; item.transformElemTh = ELEM_TH[transformElem];
  item.transformShown = showTransform;
  item.luckRating = luckRating;
  item.luckRatingColor = luckRating==='ดีที่สุด'?'#1a7a3c':luckRating==='ดี'?'#2e7d32':'#b13030';
  item.clashes = clashes;
  item.score = score;
  item.category = category;
  item.warningFlag = warningFlag;
  item.diffLabel = diffLabel;
  return item;
}

// บริบทสำหรับให้คะแนนฤกษ์ — ใช้ร่วมกันระหว่าง findLuckyDays และ getSahaDay
function buildScoreContext_(input){
  const natal = getNatal(input);
  const p = natal.pillars;
  const dayStem = p.day[0];
  const an = analyzeDayMaster(p);
  const fav = new Set(an.favorable);
  const unfav = new Set(an.unfavorable);
  const support = new Set([an.dElem]);
  for (const e of Object.keys(GEN)) if (GEN[e]===an.dElem) support.add(e);

  const luck = calcLuckPillars(natal.date, input.gender, p.year[0], p.month, natal.system);
  const luckDec = luck.pillars.map(lp => ({pillar:lp.pillar, ageStart:lp.ageStart, ageEnd:lp.ageEnd}));

  const natalBranches = {ปี:p.year[1], เดือน:p.month[1], ดิถี:p.day[1], ยาม:p.hour[1]};
  const birthY = bkkY(natal.date);
  const today = bkkNow();
  return {natal, ctx: {dayStem, fav, unfav, support, luckDec, natalBranches, today, birthY, p, sys:natal.system}};
}

// parse ISO string เป็น Date — สำคัญ: ค่าจาก datetime-local/date input คือ "เวลาที่ user เห็น"
// ซึ่งคือ Bangkok time → ต้อง parse แบบบังคับ Bangkok TZ (ว่าง = ตอนนี้)
function parseBkkISO_(s){
  if (!s) return bkkNow();
  // ถ้าเป็น ISO ที่มี Z หรือ offset ใช้ new Date ตรงๆ
  if (/[zZ]|[+-]\d\d:?\d\d$/.test(s)) return new Date(s);
  // datetime-local format: YYYY-MM-DDTHH:MM[:SS] — ตีความเป็น Bangkok
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (!m) return new Date(s);
  return bkkDate(+m[1], +m[2]-1, +m[3], +(m[4]||0), +(m[5]||0));
}

function findLuckyDays(input, granularity, startISO, endISO){
  granularity = granularity || 'day';
  const {natal, ctx} = buildScoreContext_(input);
  const today = ctx.today;
  const start = parseBkkISO_(startISO);
  const end   = parseBkkISO_(endISO);

  const items = generateCandidates(natal, input.gender, granularity, start, end);
  items.forEach(it => scoreAndDecorate(it, ctx));

  // Apps Script google.script.run ไม่ยอมรับ Date object ใน return value → ลบทิ้ง
  items.forEach(it => { delete it.date; });

  // กรองตาม category (ไม่ใช่ score) เรียงตามเวลา
  // warning เป็น flag แยก — วันสามารถอยู่ทั้ง best/second/worst/normal AND warning พร้อมกัน
  const byTime = items.slice().sort((a,b) => a.sortKey - b.sortKey);
  const best       = byTime.filter(d => d.category === 'best').slice(0, 1000);
  const secondBest = byTime.filter(d => d.category === 'second').slice(0, 1000);
  const worst      = byTime.filter(d => d.category === 'worst').slice(0, 1000);
  const warning    = byTime.filter(d => d.warningFlag).slice(0, 1000);
  // all = ทุกวันที่มี category != normal OR มี warning flag (unique)
  const all = byTime.filter(d => d.category !== 'normal' || d.warningFlag);

  const fmtFull = (d)=> bkkD(d)+' '+TH_MONTHS_NAMES[bkkM(d)]+' ค.ศ.'+bkkY(d)+' '+String(bkkH(d)).padStart(2,'0')+':'+String(bkkMin(d)).padStart(2,'0')+' น.';

  return {
    granularity,
    startLabel: granularity==='luck' ? 'ทุกวัยจร' : fmtFull(start),
    endLabel:   granularity==='luck' ? '(10 หลัก)' : fmtFull(end),
    calcDateLabel: 'คำนวณ '+bkkD(today)+' '+TH_MONTHS_NAMES[bkkM(today)]+' ค.ศ.'+bkkY(today),
    best, secondBest, worst, warning, all,
    total: items.length
  };
}

// ฤกษ์ยามซาฮะ: 12 ยามของวันที่ระบุ (YYYY-MM-DD, ว่าง = วันนี้) คืนครบทุกยามรวมยามปกติ
// (ต่างจาก findLuckyDays ที่คืนเฉพาะยามเด่น) — ใช้ทั้งการ์ดซาฮะบนหน้าเว็บและรายงาน Telegram
// ระบบ 中氣: ยาม 子 แรก = 00:00–02:00 ของวันนั้น · ระบบมาตรฐาน: ยาม 子 แรก = 23:00 คืนก่อน – 01:00
// 12 บล็อกยามของวัน day (Date เที่ยงคืนเวลาไทย) ตามระบบ system — ยังไม่ให้คะแนน (ยังมี date อยู่)
function sahaBlocks_(natal, gender, day, system){
  const start = system === 'standard' ? new Date(day.getTime() - 3600*1000) : day;
  const end = new Date(start.getTime() + 22*3600*1000); // บล็อกสุดท้ายเริ่มที่ +22 ชม. → ครบ 12 ยามพอดี
  return generateCandidates({...natal, system}, gender, 'hour', start, end);
}

// วันที่จาก 'YYYY-MM-DD' (ว่าง = วันนี้) → Date เที่ยงคืนเวลาไทย
function bkkDayFromISO_(dateISO){
  const m = String(dateISO || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  const now = bkkNow();
  return m ? bkkDate(+m[1], +m[2]-1, +m[3]) : bkkDate(bkkY(now), bkkM(now), bkkD(now));
}

function getSahaDay(input, dateISO){
  const {natal, ctx} = buildScoreContext_(input);
  const sys = natal.system;
  const day = bkkDayFromISO_(dateISO);
  const hours = sahaBlocks_(natal, input.gender, day, sys);
  hours.forEach(it => scoreAndDecorate(it, ctx));
  hours.forEach(it => { delete it.date; });

  const TH_D = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
  const dp = pillarDay(day);
  const counts = {best:0, second:0, worst:0, normal:0, warning:0};
  hours.forEach(h => { counts[h.category] = (counts[h.category]||0) + 1; if (h.warningFlag) counts.warning++; });
  return {
    system: sys,
    ymd: [bkkY(day), bkkM(day)+1, bkkD(day)],
    dateLabel: 'วัน'+TH_D[bkkDay(day)]+'ที่ '+bkkD(day)+' '+TH_MONTHS_NAMES[bkkM(day)]+' ค.ศ.'+bkkY(day),
    dayPillar: {...decoratePillar(dp, ctx.dayStem, 'วัน 日')},
    hours,
    counts
  };
}

// 節氣 ตัวถัดไปที่ตกภายใน days วันนับจากวันของ date (เวลาไทย) → {name, whenLabel, timeLabel} หรือ null
function upcomingTerm_(date, days){
  const dayStart = bkkDate(bkkY(date), bkkM(date), bkkD(date));
  const limit = dayStart.getTime() + days * 86400000;
  const list = solarTerms(bkkY(date)).concat(solarTerms(bkkY(date) + 1));
  const t = list.find(x => x.date.getTime() >= dayStart.getTime() && x.date.getTime() < limit);
  if (!t) return null;
  const dd = Math.round((Date.UTC(bkkY(t.date), bkkM(t.date), bkkD(t.date)) - Date.UTC(bkkY(date), bkkM(date), bkkD(date))) / 86400000);
  return {
    name: t.name,
    whenLabel: dd === 0 ? 'วันนี้' : dd === 1 ? 'พรุ่งนี้' : 'อีก ' + dd + ' วัน',
    timeLabel: bkkD(t.date)+' '+TH_MONTHS_SHORT[bkkM(t.date)]+'. '+String(bkkH(t.date)).padStart(2,'0')+':'+String(bkkMin(t.date)).padStart(2,'0')+' น.'
  };
}

// 節氣 รอบวันเกิด — แสดงให้ผู้ใช้ตรวจสอบได้ว่าเสาเดือน/ปีอิงจุดตัดไหน และเตือนเมื่อเกิดใกล้จุดตัด (เวลาเกิดคลาดนิดเดียวก็เปลี่ยนเสา)
function natalTermInfo_(natal){
  const kind = monthBoundaryKind_(natal.system);
  const before = boundaryBefore(natal.date, kind);
  const after = boundaryAfter(natal.date, kind);
  const lichun = lichunInstant_(bkkY(natal.date));
  const fmt = d => bkkD(d)+' '+TH_MONTHS_SHORT[bkkM(d)]+'. '+(bkkY(d)+543)+' '+String(bkkH(d)).padStart(2,'0')+':'+String(bkkMin(d)).padStart(2,'0')+' น.';
  const hoursTo = d => Math.abs(d.getTime() - natal.date.getTime()) / 3600000;
  const nearest = Math.min(hoursTo(before.date), hoursTo(after.date), hoursTo(lichun));
  return {
    kindLabel: kind === '節' ? '節氣 (ระบบมาตรฐาน)' : '中氣 (ระบบตัดเดือนที่ 中氣)',
    monthStart: before.name + ' ' + fmt(before.date),
    monthEnd: after.name + ' ' + fmt(after.date),
    lichun: '立春 ' + fmt(lichun),
    nearBoundary: nearest <= 48,
    nearestHours: Math.round(nearest)
  };
}

// ====================== Web App entry ======================
// รุ่นที่ขึ้นระบบอยู่ — หน้าเว็บแสดงใต้หัวเว็บ · getBuildStamp() อยู่ในไฟล์ BuildStamp ที่ tools/gas-deploy.mjs
// สร้างตอนขึ้นระบบ (ไม่มีใน repo) จึงต้องเช็ก typeof ก่อน — รันบนเครื่อง/ขึ้นด้วย clasp เองจะได้ build ว่าง
function getAppVersion(){
  const b = (typeof getBuildStamp === 'function') ? getBuildStamp() : null;
  return {api: HORA_API_VERSION, build: b ? String(b.id || '') : '', stamp: b ? String(b.stamp || '') : ''};
}

function doGet(e){
  // ?aistats=1 → ตัวเลขนับของตัวตรวจ 十神 (ตัวเลขรวมรายวันเท่านั้น ไม่มีข้อมูลลูกค้า)
  if (e && e.parameter && e.parameter.aistats){
    return ContentService.createTextOutput(JSON.stringify(getAICheckStats())).setMimeType(ContentService.MimeType.JSON);
  }
  // สร้าง trigger อัตโนมัติ (ถ้ายังไม่มี)
  ensureDailyTrigger_();
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('ตั้งดวงจีน ซินแสหมู')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function calculateChart(input){
  const natal = getNatal(input);
  const p = natal.pillars;
  const dayStem = p.day[0];

  // 4 เสาเกิด (เสาวันใช้ 比肩 ตามแบบในแอป)
  const decorated = {
    year:  decoratePillar(p.year,  dayStem, 'ปี 年'),
    month: decoratePillar(p.month, dayStem, 'เดือน 月'),
    day:   decoratePillar(p.day,   dayStem, 'วัน 日'),
    hour:  decoratePillar(p.hour,  dayStem, 'ยาม 時')
  };

  // วัยจร
  const luck = calcLuckPillars(natal.date, input.gender, p.year[0], p.month, natal.system);
  const luckDecorated = luck.pillars.map(lp => ({
    ...decoratePillar(lp.pillar, dayStem, lp.ageStart+'-'+lp.ageEnd),
    ageStart: lp.ageStart, ageEnd: lp.ageEnd
  }));

  // ดวงจรเริ่มต้น (ยึดวันที่วันนี้ของเซิร์ฟเวอร์ไทย)
  const now = bkkNow();
  const nowY = bkkY(now), nowM = bkkM(now)+1, nowD = bkkD(now), nowH = bkkH(now);
  const yearList  = getYearList(natal, nowY, 6);
  const monthList = getMonthList(natal, nowY, nowM, 6);
  const dayList   = getDayList(natal, [nowY, nowM, nowD], 6);
  const hourList  = getHourList(natal, [nowY, nowM, nowD, nowH], 6);

  // วิเคราะห์เพิ่มเติม (納音 空亡 神煞 สมดุลธาตุ แรง日主ถ่วงฤดูกาล) + 神煞 ที่ปีจร/วันจรปัจจุบันไปกระตุ้น
  const extra = analyzeExtra(p);
  extra.now = {
    year: {jiazi: yearList[0].jiazi, stars: shenshaForBranch(extra.shenshaTargets, yearList[0].branch)},
    day:  {jiazi: dayList[0].jiazi,  stars: shenshaForBranch(extra.shenshaTargets, dayList[0].branch)}
  };

  // วิเคราะห์
  const an = analyzeDayMaster(p);
  const favAdvice   = an.favorable.map(e => ({elem:e, elemTh:ELEM_TH[e], chipColor:ELEM_COLOR[e], ...ELEM_ADVICE[e]}));
  const unfavAdvice = an.unfavorable.map(e => ({elem:e, elemTh:ELEM_TH[e], chipColor:ELEM_COLOR[e], ...ELEM_ADVICE[e]}));

  // ทิศ + ชง/ฮะ
  const dirs = DIRS[p.day] || {};
  const chong = CHONG[p.day] || {};
  const he = HE[p.day] || {};

  return {
    name: input.name, gender: input.gender,
    birth: `${parseInt(input.day,10)} ${input.monthTh} พ.ศ. ${input.yearBE} เวลา ${String(input.hour).padStart(2,'0')}:${String(input.minute).padStart(2,'0')} น.`,
    birthYearCE: bkkY(natal.date),
    pillars: decorated,
    dayMaster: {
      stem: dayStem, elem: an.dElem, elemTh: ELEM_TH[an.dElem], color: ELEM_COLOR[an.dElem],
      strength: an.strong ? 'แข็ง (身強)' : 'อ่อน (身弱)',
      explanation: an.strong ? 'ธาตุประจำตัวได้รับการสนับสนุนจากเสาอื่น ๆ มาก → ควรระบายออกผ่านธาตุที่เราผลิตหรือข่ม' : 'ธาตุประจำตัวได้รับการสนับสนุนน้อย → ควรบำรุงด้วยธาตุเดียวกันหรือธาตุที่ผลิตเรา'
    },
    favorable: favAdvice, unfavorable: unfavAdvice,
    luck: {pillars:luckDecorated, startAge:luck.startAge, forward:luck.forward},
    fortune: {year:yearList, month:monthList, day:dayList, hour:hourList},
    fortuneCenter: {
      year: nowY,
      month: [nowY, nowM],
      day: [nowY, nowM, nowD],
      hour: [nowY, nowM, nowD, nowH]
    },
    directions: {
      good: [
        {name:'喜神 หี่ซิ้ง (ยินดี/แต่งงาน)', dir:dirs['喜神']},
        {name:'貴神 กุ่ยซิ้ง (อุปถัมภ์)', dir:dirs['貴神']},
        {name:'財神 ไฉ่ซิ้ง (โชคลาภ)', dir:dirs['財神']},
        {name:'吉神 กิ๊กซิ้ง (โชคดี)', dir:dirs['吉神']}
      ],
      bad: [
        {name:'噩神 งักซิ้ง (เลวร้าย)', dir:dirs['噩神']},
        {name:'鬼神 กุ้ยซิ้ง (วิญญาณ)', dir:dirs['鬼神']},
        {name:'死神 ซี่ซิ้ง (ความตาย)', dir:dirs['死神']}
      ]
    },
    relations: {
      chong: chong['相冲'] ? chong['相冲']+' ('+(BRANCH_TH[chong['相冲']]||'')+')' : '-',
      sansha: chong['三殺'] || '-',
      sanxing: chong['三刑'] || '-',
      he: he['六合'] ? he['六合']+' ('+(BRANCH_TH[he['六合']]||'')+')' : '-'
    },
    terms: natalTermInfo_(natal),
    extra,
    dashboard: computeDashboard_(input)
  };
}

// สร้าง dashboard สรุปวันสำคัญ 30 วันข้างหน้า
function computeDashboard_(input){
  try {
    const today = bkkNow();
    const tY = bkkY(today), tM = bkkM(today), tD = bkkD(today);
    // ใช้ bkkDate เพื่อ normalize +30 วัน (รองรับการข้ามเดือน/ปี)
    const startD = bkkDate(tY, tM, tD, 0, 0);
    const endD = bkkDate(tY, tM, tD+30, 23, 59);
    const fmt = (d) => bkkY(d)+'-'+String(bkkM(d)+1).padStart(2,'0')+'-'+String(bkkD(d)).padStart(2,'0')+'T'+String(bkkH(d)).padStart(2,'0')+':'+String(bkkMin(d)).padStart(2,'0');
    const dash = findLuckyDays(input, 'day', fmt(startD), fmt(endD));
    return {
      totalGood: dash.best.length + dash.secondBest.length,
      totalBad:  dash.worst.length,
      upcoming:  dash.all.slice(0, 8),
      rangeLabel: 'วันสำคัญใน 30 วันข้างหน้า'
    };
  } catch(e){
    return {error: String(e.message || e)};
  }
}

// ====================== ค่าลับ (Script Properties) ======================
// ห้ามฝัง API key / token ลงในโค้ดหรือ repo — ตั้งค่าที่ Apps Script editor → ⚙️ Project Settings → Script Properties
//   GEMINI_API_KEY     คีย์ Gemini API
//   TG_TOKEN_<KEY>     Telegram bot token ของผู้รับแต่ละคน (<KEY> = key ในชีตรายชื่อดวง เป็นตัวพิมพ์ใหญ่ เช่น TG_TOKEN_PRASANSAT)
//   PEOPLE_SHEET_ID    id ของชีตรายชื่อดวง (people.js ตั้งให้อัตโนมัติเมื่อสร้างชีตครั้งแรก)
//   TG_CHAT_<KEY>      Telegram chat id ของผู้รับคนนั้น
//   TG_AI              ใส่ off เพื่อหยุดแนบคำอ่าน AI ในรายงาน Telegram (ไม่ตั้ง = แนบเมื่อ AI พร้อม — ดู aiNotReady_)
//   AI_PROVIDER        local = อ่านดวงด้วยโมเดลในเครื่อง (Local AI) · ไม่ตั้ง/gemini = Gemini ตามเดิม
//   LOCAL_LLM_URL      ลิงก์เครื่องโมเดล (vLLM ผ่าน Tailscale Funnel เดียวกับ P1Chat เช่น https://<เครื่อง>.<tailnet>.ts.net)
//   LOCAL_LLM_API_KEY  รหัสลับของเครื่องโมเดล (ค่าเดียวกับ LOCAL_LLM_API_KEY ของ P1Chat)
//   LOCAL_LLM_MODEL    ชื่อโมเดล (ไม่ตั้ง = base คือโมเดลตั้งต้น · ห้ามใช้ p1-chat ซึ่งฝึกมาตอบแชทขายของ)
//   LOCAL_LLM_MAX_TOKENS  จำกัดความยาวคำตอบต่อรอบ (ไม่ตั้ง = ไม่จำกัด ใช้พื้นที่ที่เหลือในบริบทของเครื่องทั้งหมด · ถ้าตั้งแล้วเกินบริบท ระบบลดให้เอง)
//   LOCAL_LLM_CONTINUE คำตอบถูกตัดเพราะเกินบริบทของเครื่อง → ให้เขียนต่ออีกกี่รอบ (ไม่ตั้ง = เขียนต่อจนจบภายในเวลา 4 นาที · 0 = ปิด)
//   AI_FALLBACK        off = Local AI ล้มแล้วแจ้ง error เลย · ไม่ตั้ง = ใช้ Gemini แทน (ถ้ามี GEMINI_API_KEY)
function getSecret_(name){
  const v = PropertiesService.getScriptProperties().getProperty(name);
  if (!v) throw new Error('ยังไม่ได้ตั้งค่า Script Property "' + name + '" (Project Settings → Script Properties)');
  return v;
}

// ====================== Gemini AI อ่านดวง ======================
const GEMINI_MODEL = 'gemini-2.5-flash';

function callGemini_(prompt){
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent?key=' + getSecret_('GEMINI_API_KEY');
  const options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [{parts: [{text: prompt}]}],
      generationConfig: {
        temperature: 0.85,
        maxOutputTokens: 8192,
        thinkingConfig: {thinkingBudget: 0}  // ปิด thinking เพื่อให้ output ยาวเต็มที่
      }
    }),
    muteHttpExceptions: true
  };
  const response = UrlFetchApp.fetch(url, options);
  const code = response.getResponseCode();
  const text = response.getContentText();
  if (code !== 200){
    throw new Error('Gemini API error ' + code + ': ' + text.slice(0, 400));
  }
  const data = JSON.parse(text);
  if (!data.candidates || !data.candidates.length){
    throw new Error('AI ไม่มีคำตอบ: ' + text.slice(0, 300));
  }
  const candidate = data.candidates[0];
  const parts = (candidate.content && candidate.content.parts) || [];
  let out = parts.map(function(p){return p.text || '';}).join('');
  if (candidate.finishReason === 'MAX_TOKENS'){
    out += '\n\n⚠️ (คำตอบถูกตัดเพราะถึงโควต้าสูงสุด)';
  }
  if (!out) throw new Error('AI ตอบกลับแต่ว่าง: ' + JSON.stringify(candidate).slice(0, 300));
  return out;
}

// ====================== 🖥️ Local AI (โมเดลในเครื่อง) ======================
// เครื่องเดียวกับ P1Chat: vLLM บน RTX 3090 เปิด API แบบ OpenAI (POST <url>/v1/chat/completions) ออกเน็ตผ่าน Tailscale Funnel
// ทุกจุดที่อ่านดวงด้วย AI เรียก callAI_ → เลือกเครื่องตาม Script Property AI_PROVIDER
const LOCAL_AI_DEFAULT_MODEL = 'base';
const LOCAL_AI_BENCH_TOKENS = 400;   // testLocalAI วัดความเร็วด้วยคำตอบยาวเท่านี้
const LOCAL_AI_DEFAULT_MAX_TOKENS = 0;   // 0 = ไม่ส่ง max_tokens → vLLM ใช้พื้นที่ที่เหลือในบริบททั้งหมด (เครื่องของเราเอง ไม่ต้องจำกัด)

// โมเดลเล็กในเครื่องแต่งข้อมูลมากขึ้นเมื่อ temperature สูง → ค่าเริ่มต้นต่ำกว่า Gemini · ปรับได้ด้วย Script Property LOCAL_LLM_TEMPERATURE (0–2)
const LOCAL_AI_DEFAULT_TEMPERATURE = 0.4;
function localTemperature_(){
  const v = aiProp_('LOCAL_LLM_TEMPERATURE');
  const n = Number(v);
  return v !== '' && isFinite(n) && n >= 0 && n <= 2 ? n : LOCAL_AI_DEFAULT_TEMPERATURE;
}

function aiProp_(name){
  return String(PropertiesService.getScriptProperties().getProperty(name) || '').trim();
}

// 'local' | 'gemini'
function aiProvider_(){
  return aiProp_('AI_PROVIDER').toLowerCase() === 'local' ? 'local' : 'gemini';
}

// AI พร้อมใช้ไหม → '' = พร้อม · ข้อความ = เหตุผล (ใช้ตัดสินใจแนบคำอ่านในรายงาน Telegram)
function aiNotReady_(){
  if (aiProvider_() === 'local'){
    if (aiProp_('LOCAL_LLM_URL')) return '';
    return aiProp_('GEMINI_API_KEY') && aiProp_('AI_FALLBACK').toLowerCase() !== 'off' ? ''
      : 'ยังไม่ได้ตั้งค่า Script Property "LOCAL_LLM_URL"';
  }
  return aiProp_('GEMINI_API_KEY') ? '' : 'ยังไม่ได้ตั้งค่า Script Property "GEMINI_API_KEY"';
}

/**
 * เรียก AI อ่านดวงตามเครื่องที่เลือก — AI_PROVIDER=local แล้วเครื่องปิด/ต่อไม่ติด = ใช้ Gemini แทน (เว้นแต่ AI_FALLBACK=off)
 * คำตอบจาก Local AI มีบรรทัดท้ายบอกเครื่องที่ตอบ เพื่อเทียบผลระหว่างทดลอง
 */
function callAI_(prompt){
  if (aiProvider_() !== 'local') return callGemini_(prompt);
  try {
    const r = callLocalAI_(prompt);
    return r.text + '\n\n— 🖥️ ตอบโดย Local AI (' + r.model + ')';
  } catch (e){
    const why = String(e && e.message || e);
    if (aiProp_('AI_FALLBACK').toLowerCase() === 'off' || !aiProp_('GEMINI_API_KEY')) throw e;
    return callGemini_(prompt) + '\n\n— ⚠️ Local AI ใช้ไม่ได้ (' + why.slice(0, 160) + ') จึงตอบด้วย Gemini แทน';
  }
}

// ตัดส่วนที่ไม่ใช่คำตอบ (ความคิดของโมเดลบางรุ่น)
function cleanLocalAIText_(s){
  return String(s || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

// error ของ vLLM เมื่อ prompt + max_tokens เกินบริบท → {ctx, input} (null = ไม่ใช่ error แบบนี้)
//   รุ่นเก่า: "maximum context length is 4096 tokens. However, you requested 5000 tokens (2100 in the messages, 2900 in the completion)"
//   รุ่นใหม่: "maximum context length is 4096 tokens and your request has 2100 input tokens"
function parseContextLimit_(text){
  const ctx = /maximum context length is (\d+)/i.exec(text);
  const inp = /(\d+) in the messages/i.exec(text) || /has (\d+) input tokens/i.exec(text);
  return ctx && inp ? {ctx: Number(ctx[1]), input: Number(inp[1])} : null;
}

/**
 * เรียกโมเดลในเครื่องหนึ่งครั้ง → {text, model, finish}
 * ยาวเกินบริบทของเครื่อง (MAX_LEN ของ vLLM) = ลด max_tokens ให้พอดีแล้วลองใหม่หนึ่งครั้ง
 */
// คำตอบยาวเกินบริบทของเครื่อง (finish_reason = length) → ขอให้เขียนต่อจนจบ (ไม่เกิน LOCAL_LLM_CONTINUE รอบ และเวลา) แล้วต่อข้อความให้เอง
function callLocalAI_(prompt, opts){
  opts = opts || {};
  const conf = {
    base: getSecret_('LOCAL_LLM_URL').replace(/\/+$/, ''),
    model: aiProp_('LOCAL_LLM_MODEL') || LOCAL_AI_DEFAULT_MODEL,
    maxTokens: opts.maxTokens || Number(aiProp_('LOCAL_LLM_MAX_TOKENS')) || LOCAL_AI_DEFAULT_MAX_TOKENS,
    temperature: opts.temperature != null ? opts.temperature : localTemperature_()
  };
  const key = aiProp_('LOCAL_LLM_API_KEY');
  conf.headers = key ? {Authorization: 'Bearer ' + key} : {};
  const contProp = aiProp_('LOCAL_LLM_CONTINUE');
  const maxCont = opts.maxContinue != null ? opts.maxContinue : contProp === '' ? LOCAL_AI_DEFAULT_CONTINUE : Math.max(0, Math.min(LOCAL_AI_MAX_CONTINUE, Number(contProp) || 0));
  const t0 = Date.now();
  let r = localChat_(conf, [{role: 'user', content: prompt}]);
  let out = r.text, model = r.model, finish = r.finish, cont = 0, tokens = r.tokens;
  while (finish === 'length' && cont < maxCont && Date.now() - t0 < LOCAL_AI_CONTINUE_BUDGET_MS){
    try {
      r = localChat_(conf, [
        {role: 'user', content: prompt},
        {role: 'assistant', content: '…' + out.slice(-LOCAL_AI_CONTINUE_TAIL)},
        {role: 'user', content: localContinuePrompt_(out)}
      ]);
    } catch (e){
      break;   // รอบต่อล้ม → คืนส่วนที่ได้แล้วพร้อมป้ายเตือน (ไม่ทิ้งคำตอบทั้งก้อน)
    }
    cont++;
    tokens += r.tokens;
    out = joinContinuation_(out, r.text);
    finish = r.finish;
  }
  if (finish === 'length') out += '\n\n⚠️ (คำตอบถูกตัดเพราะถึงความยาวสูงสุดของเครื่อง' +
    (cont ? ' แม้ให้เขียนต่อแล้ว ' + cont + ' รอบ' : '') + ' — เพิ่ม MAX_LEN ของ vLLM เช่น 16384 จะได้คำตอบครบในรอบเดียว)';
  return {text: out, model: model, finish: finish, continued: cont, tokens: tokens};
}
const LOCAL_AI_MAX_CONTINUE = 30;               // กันวนไม่จบ (โมเดลตอบ length ซ้ำไปเรื่อย ๆ)
const LOCAL_AI_DEFAULT_CONTINUE = LOCAL_AI_MAX_CONTINUE;   // ไม่ตั้ง LOCAL_LLM_CONTINUE = เขียนต่อจนจบ (ภายในงบเวลา) · 0 = ปิด
const LOCAL_AI_CONTINUE_TAIL = 1200;            // ส่งท้ายคำตอบเดิมกี่ตัวอักษรให้โมเดลเห็นจุดที่ค้าง (ไม่ส่งทั้งก้อนเพราะบริบทเครื่องจำกัด)
const LOCAL_AI_CONTINUE_BUDGET_MS = 240000;     // ไม่เริ่มรอบใหม่ถ้าใช้เวลาไปแล้วเกินนี้ (Apps Script จำกัด 6 นาที/ครั้ง)

function localContinuePrompt_(soFar){
  const heads = [];
  String(soFar).split('\n').forEach(function(l){
    const m = l.replace(/\*\*/g, '').match(/^\s*#*\s*(\d{1,2}\.\s*[^\n—:]{1,40})/);
    if (m) heads.push(m[1].trim());
  });
  return 'คำตอบก่อนหน้าถูกตัดกลางคันเพราะความยาวจำกัด (ข้อความสุดท้ายที่เขียนไว้แสดงด้านบน)' +
    (heads.length ? ' · หัวข้อที่เขียนแล้ว: ' + heads.join(' / ') : '') +
    '\nให้เขียนต่อจากคำสุดท้ายทันทีจนครบทุกหัวข้อตามคำสั่งและข้อกำหนดเดิม ห้ามทวนสิ่งที่เขียนแล้ว ห้ามทักทายหรืออธิบายว่ากำลังเขียนต่อ';
}

// ต่อคำตอบรอบใหม่เข้ากับของเดิม: ตัดส่วนที่โมเดลทวนซ้ำท้ายเดิม · ขึ้นบรรทัดใหม่ถ้ารอบใหม่เริ่มด้วยหัวข้อ/bullet
function joinContinuation_(prev, next){
  let n = String(next || '').replace(/^…+/, '');
  const head = n.replace(/^\s+/, '');
  for (let k = Math.min(400, prev.length, head.length); k >= 12; k--){
    if (prev.endsWith(head.slice(0, k))){ n = head.slice(k); break; }
  }
  if (!n.trim()) return prev;
  if (/^\s*([-*#•]|\d{1,2}\.)/.test(n) && !/\n\s*$/.test(prev)) return prev.replace(/[ \t]+$/, '') + '\n' + n.replace(/^[ \t]*\n?/, '');
  return prev + n;
}

// ส่งคำขอ 1 ครั้ง (เกินบริบทของเครื่อง = ลด max_tokens ให้พอดีแล้วลองใหม่ 1 ครั้ง)
function localChat_(conf, messages){
  let maxTokens = conf.maxTokens;
  for (let attempt = 0; attempt < 2; attempt++){
    const response = UrlFetchApp.fetch(conf.base + '/v1/chat/completions', {
      method: 'post',
      contentType: 'application/json',
      headers: conf.headers,
      payload: JSON.stringify(Object.assign({
        model: conf.model,
        messages: messages,
        temperature: conf.temperature,
        stream: false
      }, maxTokens ? {max_tokens: maxTokens} : {})),
      muteHttpExceptions: true
    });
    const code = response.getResponseCode();
    const text = response.getContentText();
    if (code === 400 && attempt === 0){
      const lim = parseContextLimit_(text);
      if (lim){
        const room = lim.ctx - lim.input - 16;
        if (room < 256) throw new Error('Local AI: ข้อมูลดวงยาวเกินบริบทของเครื่อง (' + lim.input + '/' + lim.ctx + ' token) — เพิ่ม MAX_LEN ของ vLLM');
        maxTokens = room;
        continue;
      }
    }
    if (code === 401) throw new Error('Local AI: รหัสไม่ถูกต้อง (ตรวจ LOCAL_LLM_API_KEY)');
    if (code === 404) throw new Error('Local AI: ไม่พบโมเดล "' + conf.model + '" (ตรวจ LOCAL_LLM_MODEL) ' + text.slice(0, 200));
    if (code !== 200) throw new Error('Local AI error ' + code + ': ' + text.slice(0, 300));
    let data;
    try { data = JSON.parse(text); } catch (e){ throw new Error('Local AI ตอบไม่ใช่ JSON: ' + text.slice(0, 200)); }
    const choice = (data.choices && data.choices[0]) || {};
    const out = cleanLocalAIText_(choice.message && choice.message.content);
    if (!out) throw new Error('Local AI ตอบกลับแต่ว่าง');
    return {text: out, model: data.model || conf.model, finish: choice.finish_reason || '', tokens: Number(data.usage && data.usage.completion_tokens) || 0};
  }
  throw new Error('Local AI: ลดความยาวคำตอบแล้วยังเกินบริบทของเครื่อง');
}

/**
 * 🧪 ทดสอบเครื่อง Local AI — รันจาก Apps Script editor (เลือกฟังก์ชัน testLocalAI → Run แล้วดู Execution log)
 * คืน {ok, provider, url(แค่โดเมน), models, model, ms, sample, error} · ไม่คืนรหัสลับ
 */
function testLocalAI(){
  const out = {ok: false, provider: aiProvider_(), url: '', models: [], model: aiProp_('LOCAL_LLM_MODEL') || LOCAL_AI_DEFAULT_MODEL,
    maxModelLen: 0, ms: 0, sample: '', speed: null, advice: [], error: ''};
  try {
    const base = getSecret_('LOCAL_LLM_URL').replace(/\/+$/, '');
    out.url = base.replace(/^https?:\/\//, '').split('/')[0];
    const key = aiProp_('LOCAL_LLM_API_KEY');
    const res = UrlFetchApp.fetch(base + '/v1/models', {headers: key ? {Authorization: 'Bearer ' + key} : {}, muteHttpExceptions: true});
    if (res.getResponseCode() !== 200) throw new Error('GET /v1/models → ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 200));
    const list = JSON.parse(res.getContentText());
    out.models = (list.data || []).map(function(m){ return m.id; });
    // vLLM บอกขนาดบริบทจริง (MAX_LEN) ของแต่ละโมเดล → เช็กว่าตั้งค่าที่เครื่องมีผลแล้ว
    const me = (list.data || []).filter(function(m){ return m.id === out.model; })[0] || (list.data || [])[0] || {};
    out.maxModelLen = Number(me.max_model_len) || 0;
    const t0 = Date.now();
    const r = callLocalAI_('ตอบเป็นภาษาไทยหนึ่งประโยค: ธาตุทั้งห้าในโหราศาสตร์จีนมีอะไรบ้าง', {maxTokens: 120, temperature: 0.2, maxContinue: 0});
    out.ms = Date.now() - t0;
    out.sample = r.text;
    // วัดความเร็ว: ให้เขียนยาว ~400 token แล้วหารด้วยเวลา (รวมเวลาเครือข่าย/อ่าน prompt จึงต่ำกว่าความเร็วจริงของการ์ดเล็กน้อย)
    const t1 = Date.now();
    const b = callLocalAI_('เขียนบทความภาษาไทยอธิบายธาตุทั้งห้า (ไม้ ไฟ ดิน ทอง น้ำ) ในโหราศาสตร์จีน ธาตุละหนึ่งย่อหน้ายาว ๆ', {maxTokens: LOCAL_AI_BENCH_TOKENS, temperature: 0.7, maxContinue: 0});
    const ms = Math.max(1, Date.now() - t1);
    out.speed = {tokens: b.tokens, ms: ms, tokPerSec: b.tokens ? Math.round(b.tokens / ms * 10000) / 10 : 0};
    if (out.maxModelLen && out.maxModelLen <= 4096) out.advice.push('บริบทของเครื่องยังเป็น ' + out.maxModelLen + ' — ตั้ง MAX_LEN=16384 ใน ~/.p1-local-ai.env แล้วรีสตาร์ต vLLM (คำอ่านยาวจะได้ไม่ต้องเขียนต่อหลายรอบ)');
    if (out.speed.tokPerSec && out.speed.tokPerSec < 40) out.advice.push('ความเร็ว ' + out.speed.tokPerSec + ' token/วินาที ยังต่ำ — ลอง QUANT=fp8 (หรือ 4 บิต AWQ/GPTQ) ใน ~/.p1-local-ai.env');
    out.ok = true;
  } catch (e){
    out.error = String(e && e.message || e);
  }
  Logger.log(JSON.stringify(out, null, 2));
  return out;
}

// ====================== ข้อเท็จจริงสำหรับคำสั่ง AI ======================
// ผลสอบ Local AI: โมเดลมักคำนวณ 十神/ธาตุ/ยาม/ช่วงอายุเองแล้วผิด → ใส่ค่าที่ระบบคำนวณแล้วให้ครบ และสั่งให้อ้างอิงเท่านั้น
const AI_FACT_RULES =
  '- ใช้เฉพาะเสา ธาตุ 十神 ราศีแฝง วัยจร ปี/เดือน/วัน/ยาม สี ทิศ ตัวเลข ที่ให้ไว้ข้างบนเท่านั้น ห้ามคำนวณหรือเดา 十神 ธาตุ 神煞 ช่วงอายุ หรือวันเวลาเอง\n' +
  '- ถ้าข้อมูลข้างบนไม่มีเรื่องใด ให้พูดแบบกว้าง ๆ หรือบอกตรง ๆ ว่าข้อมูลไม่พอ ห้ามแต่งตัวเลข วันที่ ยาม หรือชื่อดาวเพิ่ม\n' +
  '- ห้ามเขียนขัดกับค่าที่ให้ไว้ (เช่น ธาตุเสริม/ธาตุระวัง ประเภทดี/ร้ายของเดือนหรือยาม)\n' +
  '- ยึดวันที่อ้างอิง (วันนี้) ที่ระบุไว้: ปี/เดือนก่อนหน้าผ่านไปแล้ว คำว่า "ข้างหน้า" หรือ "ช่วงต่อไป" ต้องเป็นช่วงหลังวันนี้เท่านั้น\n' +
  '- ยาม: เขียนทีละยามตามที่ให้ไว้ (เช่น "08-10 น., 10-12 น.") ห้ามรวบเป็นช่วงยาวและห้ามใช้คำว่า "ช่วงเวลาอื่น ๆ"\n' +
  '- อาชีพที่แนะนำต้องไม่อยู่ในบรรทัด "สายงานที่ไม่ส่งเสริม" (ถ้ามี) · พูดหลายช่วงวัยจรพร้อมกันได้ แต่ต้องบอกธาตุแยกทีละช่วงตามตาราง\n' +
  '- อาชีพ กิจกรรม อาหาร และสิ่งของ: แนะนำได้ แต่ห้ามเขียนชื่อธาตุกำกับเอง (เช่น "(ธาตุน้ำ)" หรือ "เสริมธาตุไม้") ยกเว้นคำที่อยู่ในตารางของเสริมดวงของธาตุนั้นตรง ๆ\n' +
  '- 三合 = สามราศีรวมธาตุ · 六合 = สองราศีจับคู่ · ธาตุที่ได้ให้ใช้ตามหลังลูกศร → เท่านั้น';

// ผลสอบ: โมเดลเดาชื่อวันในสัปดาห์จากตัวย่อผิด → ในคำสั่ง AI เขียนชื่อวันเต็มหน้าวันที่ ('ศ. 4 ธ.ค.' → 'วันศุกร์ 4 ธ.ค.')
const AI_DOW_FULL = {'อา': 'วันอาทิตย์', 'จ': 'วันจันทร์', 'อ': 'วันอังคาร', 'พ': 'วันพุธ', 'พฤ': 'วันพฤหัสบดี', 'ศ': 'วันศุกร์', 'ส': 'วันเสาร์'};
function aiFullWeekdays_(s){
  return String(s).replace(/(^|[\s(])(อา|พฤ|จ|อ|พ|ศ|ส)\. (?=\d{1,2} )/gm, function(m, pre, d){ return pre + AI_DOW_FULL[d] + ' '; });
}

// ทิศจีน → ไทย (ผลสอบ: โมเดลแปลทิศเองแล้วสลับทิศ)
const AI_DIR_TH = {'正北': 'เหนือ', '東北': 'ตะวันออกเฉียงเหนือ', '正東': 'ตะวันออก', '東南': 'ตะวันออกเฉียงใต้', '正南': 'ใต้', '西南': 'ตะวันตกเฉียงใต้', '正西': 'ตะวันตก', '西北': 'ตะวันตกเฉียงเหนือ'};

const AI_GOD_GROUPS = [
  ['比劫', ['比肩', '劫財']], ['食傷', ['食神', '傷官']], ['財', ['偏財', '正財']], ['官殺', ['七殺', '正官']], ['印', ['偏印', '正印']]
];

// เสาเดียวแบบครบ: ก้าน (ธาตุ 十神) · ราศี (ธาตุ) · ราศีแฝง 藏干 พร้อม 十神 ทุกตัว
function aiPillarFacts_(pillar, dayStem, isDay){
  const s = pillar[0], b = pillar[1];
  const sg = tenGodKey(dayStem, s);
  const hidden = HIDDEN[b].map(function(h){
    const g = tenGodKey(dayStem, h);
    return h + ' ธาตุ' + ELEM_TH[STEM_ELEM[h]] + ' ' + g + ' (' + godTh(g) + ')';
  });
  return pillar + ' — ก้าน ' + s + ' ' + STEM_TH[s] + (isDay ? ' (日主 ตัวเอง)' : ' · 十神 ' + sg + ' (' + godTh(sg) + ')') +
    ' · ราศี ' + b + ' ' + BRANCH_TH[b] + ' ธาตุ' + ELEM_TH[BRANCH_ELEM[b]] +
    ' · ราศีแฝง (藏干): ' + hidden.join(', ');
}

// นับ 十神 ตามกลุ่ม: ก้านบน 3 เสา (ไม่นับ 日主) + ราศีแฝงทั้ง 4 เสา
function aiGodCountLine_(pillars, dayStem){
  const top = {}, hid = {};
  [pillars.year, pillars.month, pillars.hour].forEach(function(x){ const g = tenGodKey(dayStem, x[0]); top[g] = (top[g] || 0) + 1; });
  [pillars.year, pillars.month, pillars.day, pillars.hour].forEach(function(x){
    HIDDEN[x[1]].forEach(function(h){ const g = tenGodKey(dayStem, h); hid[g] = (hid[g] || 0) + 1; });
  });
  return '十神 ตามกลุ่ม (ก้านบน 3 เสา / ราศีแฝง 4 เสา): ' + AI_GOD_GROUPS.map(function(gr){
    const t = gr[1].reduce(function(a, k){ return a + (top[k] || 0); }, 0);
    const h = gr[1].reduce(function(a, k){ return a + (hid[k] || 0); }, 0);
    return gr[0] + ' ' + t + '/' + h;
  }).join(' · ');
}

// ตารางของเสริมดวงจาก ELEM_ADVICE ตามธาตุเสริม/ธาตุระวัง (ใช้ทั้งคำอ่านดวงเกิดและคำอ่านตามช่วงเวลา)
function elemAdviceLines_(fav, unfav){
  const out = fav.map(function(e){
    const a = ELEM_ADVICE[e];
    return '  ธาตุ' + ELEM_TH[e] + ' (เสริม): สี ' + a.colorText + ' · ทิศ ' + a.dir + ' · เลข ' + a.num + ' · งาน ' + a.career + ' · กิจกรรม ' + a.activity;
  });
  if (unfav.length) out.push('  ธาตุที่ควรระวัง → สีที่ควรเลี่ยง: ' + unfav.map(function(e){ return 'ธาตุ' + ELEM_TH[e] + ' (' + ELEM_ADVICE[e].colorText + ')'; }).join(', '),
    '  ธาตุที่ควรระวัง → สายงานที่ไม่ส่งเสริม: ' + unfav.map(function(e){ return 'ธาตุ' + ELEM_TH[e] + ' (' + ELEM_ADVICE[e].career + ')'; }).join(', '));
  return out;
}

// วัยจรทุกช่วงพร้อม 十神 และธาตุเสริม/ระวัง · ทำเครื่องหมายช่วงปัจจุบัน
function aiLuckLines_(chart, currentLuck){
  const fav = chart.favorable.map(function(f){ return f.elem; });
  const unfav = chart.unfavorable.map(function(f){ return f.elem; });
  const mark = function(e){ return fav.indexOf(e) >= 0 ? 'ธาตุเสริม' : unfav.indexOf(e) >= 0 ? 'ธาตุระวัง' : 'กลาง'; };
  const dayStem = chart.dayMaster.stem;
  return chart.luck.pillars.map(function(lp){
    const bg = tenGodKey(dayStem, HIDDEN[lp.branch][0]);
    return '  อายุ ' + lp.ageStart + '–' + lp.ageEnd + ' ปี: ' + lp.jiazi +
      ' · ก้าน ' + lp.stem + ' ธาตุ' + ELEM_TH[lp.stemElem] + ' ' + lp.god + ' (' + lp.godTh + ') [' + mark(lp.stemElem) + ']' +
      ' · ราศี ' + lp.branch + ' ธาตุ' + ELEM_TH[lp.branchElem] + ' ' + bg + ' (' + godTh(bg) + ') [' + mark(lp.branchElem) + ']' +
      (lp === currentLuck ? ' ◀ ปัจจุบัน' : '');
  });
}

// สรุปวัยจร: ช่วงที่ทั้งก้านและราศีเป็นธาตุเสริม / ธาตุระวัง (ผลสอบ: โมเดลรวมหลายช่วงแล้วบอกธาตุผิด หรือแต่งช่วงอายุเอง)
function aiLuckDigest_(chart, currentLuck){
  const fav = chart.favorable.map(function(f){ return f.elem; }), unfav = chart.unfavorable.map(function(f){ return f.elem; });
  const name = function(lp){
    const e = lp.stemElem === lp.branchElem ? 'ธาตุ' + ELEM_TH[lp.stemElem] : 'ธาตุ' + ELEM_TH[lp.stemElem] + '+' + ELEM_TH[lp.branchElem];
    return 'อายุ ' + lp.ageStart + '–' + lp.ageEnd + ' ปี (' + lp.jiazi + ' ' + e + (lp === currentLuck ? ' · ปัจจุบัน' : lp.ageEnd <= currentLuck.ageStart ? ' · ผ่านไปแล้ว' : ' · ข้างหน้า') + ')';
  };
  const pick = function(set){ return chart.luck.pillars.filter(function(lp){ return set.indexOf(lp.stemElem) >= 0 && set.indexOf(lp.branchElem) >= 0; }).map(name); };
  const line = function(t, a){ return t + ': ' + (a.length ? a.join(' · ') : 'ไม่มีช่วงที่เข้าเกณฑ์ทั้งก้านและราศี — ใช้คำว่า "ผสม" ตามตาราง'); };
  return [line('ช่วงรุ่งเรือง (ก้านและราศีเป็นธาตุเสริมทั้งคู่)', pick(fav)), line('ช่วงท้าทาย (ก้านและราศีเป็นธาตุระวังทั้งคู่)', pick(unfav)),
    'ช่วงอื่นเป็นช่วงผสม · อ้างช่วงอายุตามตารางเท่านั้น ห้ามรวมหรือแบ่งช่วงเอง'];
}
// 十神 ที่ไม่มีในดวงเกิดเลย (กันโมเดลแต่งดาวที่ไม่มี) · ดาวคู่ครองตามเพศ
function aiNatalGodNotes_(pillars, dayStem, gender){
  const has = {};
  [pillars.year, pillars.month, pillars.hour].forEach(function(x){ has[tenGodKey(dayStem, x[0])] = true; });
  [pillars.year, pillars.month, pillars.day, pillars.hour].forEach(function(x){ HIDDEN[x[1]].forEach(function(h){ has[tenGodKey(dayStem, h)] = true; }); });
  const none = AI_GOD_GROUPS.reduce(function(a, g){ return a.concat(g[1]); }, []).filter(function(k){ return !has[k]; });
  return '十神 ที่ไม่มีในดวงเกิดเลย: ' + (none.length ? none.map(function(k){ return k + ' (' + godTh(k) + ')'; }).join(', ') : 'มีครบทุกตัว') +
    (gender === 'หญิง' ? '\nดาวคู่ครองของดวงผู้หญิง: 官殺 (正官/七殺) ไม่ใช่ 財' : gender === 'ชาย' ? '\nดาวคู่ครองของดวงผู้ชาย: 財 (正財/偏財) ไม่ใช่ 官殺' : '');
}

// ข้อเท็จจริงตามช่วงเวลาจาก reading.js (เดือนจรทั้งปี · 12 ยาม · รายวันของเดือน) — ไม่มี input หรือคำนวณล้ม = ไม่ใส่
function aiPeriodFacts_(input, period, dateISO){
  if (!input) return null;
  try { return buildPeriodFacts_(input, period, dateISO || ''); }
  catch (e){ return null; }
}

// เดือนจรปัจจุบัน + 6 เดือนถัดไป นับจากวันนี้ (ข้ามปีได้ · เดือนที่คร่อมสิ้นปีรวมเป็นช่วงเดียว)
function aiUpcomingMonths_(input, today){
  const todayISO = readingISO_(today);
  const all = [];
  [bkkY(today), bkkY(today) + 1].forEach(function(y){
    const f = aiPeriodFacts_(input, 'year', y + '-06-15');
    (f && f.months || []).forEach(function(m){
      const prev = all[all.length - 1];
      if (prev && prev.pillar === m.pillar){ prev.toISO = m.toISO; prev.toLabel = m.toLabel; return; }
      all.push({fromISO: m.fromISO, toISO: m.toISO, pillar: m.pillar, fromLabel: m.fromLabel, toLabel: m.toLabel, body: m.body,
        cat: m.cat, warn: m.warn, god: m.god, topics: m.topics, hits: m.hits});
    });
  });
  return all.filter(function(m){ return m.toISO >= todayISO; }).slice(0, 7);
}

function buildAIPrompt_(chart, contextType, input){
  const p = chart.pillars;
  const dm = chart.dayMaster;
  const today = bkkNow();
  const currentAge = bkkY(today) - chart.birthYearCE;
  const currentLuck = chart.luck.pillars.find(lp => currentAge >= lp.ageStart && currentAge < lp.ageEnd) || chart.luck.pillars[0];
  const curYear  = chart.fortune.year[0]  || null;
  const curMonth = chart.fortune.month[0] || null;
  const curDay   = chart.fortune.day[0]   || null;
  const np = {year: p.year.jiazi, month: p.month.jiazi, day: p.day.jiazi, hour: p.hour.jiazi};
  const transit = function(label, f){
    const hits = readingNatalHits_(np, f.jiazi);
    return label + readingPillarBrief_(f.jiazi, dm.stem) + (hits.length ? ' · ' + hits.join(', ') : ' · ไม่ชง/合 กับดวงเกิด') + '\n';
  };

  let header = 'คุณเป็น "ซินแสหมู" ผู้เชี่ยวชาญระบบ BaZi (八字四柱) ตั้งดวงจีน ช่วยอ่านดวงเป็นภาษาไทย โทนสุภาพ อบอุ่น เข้าใจง่าย ใช้คำธรรมดา ไม่ใช้ศัพท์ยากเกินไป ให้คำแนะนำที่สร้างแรงบันดาลใจและเป็นประโยชน์จริง\n\n';
  header += '━━━ ข้อมูลเจ้าของดวง ━━━\n';
  header += 'ชื่อ: ' + chart.name + '\n';
  header += 'เพศ: ' + chart.gender + '\n';
  header += 'วันเกิด: ' + chart.birth + '\n';
  header += 'อายุปัจจุบัน: ' + currentAge + ' ปี\n';
  header += 'วันนี้ (วันที่อ้างอิง เวลาไทย): ' + AI_DOW_FULL[['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'][bkkDay(today)]] + ' ' + bkkD(today) + ' ' + TH_MONTHS_NAMES[bkkM(today)] + ' พ.ศ. ' + (bkkY(today) + 543) + ' (ค.ศ. ' + bkkY(today) + ')\n\n';
  header += '━━━ สี่เสาแปดอักษร (四柱八字) ━━━\n';
  header += 'เสาปี (年柱): '    + aiPillarFacts_(p.year.jiazi,  dm.stem) + '\n';
  header += 'เสาเดือน (月柱): ' + aiPillarFacts_(p.month.jiazi, dm.stem) + '\n';
  header += 'เสาวัน (日柱): '   + aiPillarFacts_(p.day.jiazi,   dm.stem, true) + '\n';
  header += 'เสายาม (時柱): '   + aiPillarFacts_(p.hour.jiazi,  dm.stem) + '\n';
  header += aiGodCountLine_(np, dm.stem) + '\n' + aiNatalGodNotes_(np, dm.stem, chart.gender) + '\n\n';
  header += '━━━ การวิเคราะห์ธาตุ ━━━\n';
  header += 'ธาตุประจำตัว (日主): ' + dm.stem + ' ธาตุ' + dm.elemTh + ' — ' + dm.strength + '\n';
  header += dm.explanation + '\n';
  header += 'ธาตุที่เสริมดวง: ' + chart.favorable.map(function(f){return 'ธาตุ'+f.elemTh;}).join(', ') + '\n';
  header += 'ธาตุที่ควรระวัง: ' + chart.unfavorable.map(function(f){return 'ธาตุ'+f.elemTh;}).join(', ') + '\n\n';
  header += '━━━ ของเสริมดวง (สี · ทิศ · เลข ตามธาตุเสริม) ━━━\n';
  header += elemAdviceLines_(chart.favorable.map(function(f){ return f.elem; }), chart.unfavorable.map(function(f){ return f.elem; })).join('\n') + '\n';
  const goodDirs = chart.directions.good.filter(function(d){ return d.dir; });
  const badDirs = chart.directions.bad.filter(function(d){ return d.dir; });
  const dirLine = function(d){ return d.name + ' = ' + (AI_DIR_TH[d.dir] ? 'ทิศ' + AI_DIR_TH[d.dir] : 'ไม่มีทิศเฉพาะ') + ' (' + d.dir + ')'; };
  if (goodDirs.length) header += 'ทิศมงคลตามเสาวันเกิด: ' + goodDirs.map(dirLine).join(' · ') + '\n';
  if (badDirs.length) header += 'ทิศควรเลี่ยงตามเสาวันเกิด: ' + badDirs.map(dirLine).join(' · ') + '\n';
  const both = goodDirs.map(function(d){ return d.dir; }).filter(function(x, i, a){ return a.indexOf(x) === i && AI_DIR_TH[x] && badDirs.some(function(b){ return b.dir === x; }); });
  if (both.length) header += 'ทิศที่อยู่ทั้งสองรายการ (มีทั้งดีและควรระวัง ไม่ต้องแนะนำเป็นทิศมงคล): ' + both.map(function(x){ return AI_DIR_TH[x] || x; }).join(', ') + '\n';
  header += '\n';
  header += '━━━ วัยจร (大運) ทุกช่วง ━━━\n';
  header += aiLuckLines_(chart, currentLuck).join('\n') + '\n';
  if (['full', 'luck'].indexOf(contextType || 'full') >= 0) header += aiLuckDigest_(chart, currentLuck).join('\n') + '\n';
  header += '\n';
  header += '━━━ สถานการณ์ปัจจุบัน (อายุ ' + currentAge + ' ปี) ━━━\n';
  header += 'วัยจร (大運) ปัจจุบัน: ' + readingPillarBrief_(currentLuck.jiazi, dm.stem) + ' (ช่วงอายุ ' + currentLuck.ageStart + '-' + currentLuck.ageEnd + ' ปี)\n';
  if (curYear)  header += transit('ปีจรปัจจุบัน (ณ วันนี้): ', curYear);
  if (curMonth) header += transit('เดือนจรปัจจุบัน (ณ วันนี้): ', curMonth);
  if (curDay)   header += transit('วันจรวันนี้: ', curDay);
  header += '\n';
  const factPeriod = {full: 'year', year: 'year', month: 'month', day: 'day', hour: 'day'}[contextType || 'full'];
  const facts = factPeriod ? aiPeriodFacts_(input, factPeriod) : null;
  if (facts && facts.lines.length){
    header += '━━━ ข้อเท็จจริงตามช่วงเวลา (ระบบคำนวณแล้ว · ⭐ดีที่สุด ✅ดีรอง ❌ควรระวัง ⚪ปกติ · ⚠️ มีสัญญาณควรระวังซ้อน) ━━━\n';
    // รายเดือน: ไม่ใส่ตาราง 31 วัน (เหมือน buildPeriodPrompt_) ใช้สรุปที่คัดแล้วแทน
    const lines = factPeriod === 'month' ? facts.lines.filter(function(l){ return l.indexOf('  ') !== 0 && l.indexOf('รายวัน (') !== 0; }) : facts.lines;
    header += aiFullWeekdays_(lines.join('\n')) + '\n\n';
    if (facts.digest && facts.digest.length) header += '━━━ สรุปพร้อมใช้: ' + facts.label + ' (ระบบคัดและนับให้แล้ว — คัดลอกวันที่ ยาม และจำนวนจากส่วนนี้) ━━━\n' + aiFullWeekdays_(facts.digest.join('\n')) + '\n\n';
  }
  if (['full', 'year', 'luck'].indexOf(contextType || 'full') >= 0 && input){
    const ahead = aiUpcomingMonths_(input, today);
    if (ahead.length) header += '━━━ เดือนจรข้างหน้า (เดือนนี้ + 6 เดือนถัดไป นับจากวันนี้ · คัดกลุ่มให้แล้ว) ━━━\n' + readingMonthsDigest_(ahead, readingISO_(today)).join('\n') + '\n\n';
  }

  const x = chart.extra;
  if (x){
    header += '━━━ ข้อมูลวิเคราะห์เพิ่มเติม ━━━\n';
    header += '納音: ปี ' + x.nayin.year.name + ' (' + x.nayin.year.th + ') · เดือน ' + x.nayin.month.name + ' (' + x.nayin.month.th + ') · วัน ' + x.nayin.day.name + ' (' + x.nayin.day.th + ') · ยาม ' + x.nayin.hour.name + ' (' + x.nayin.hour.th + ')\n';
    header += 'สัดส่วนธาตุ เรียงจากมากไปน้อย (ถ่วงน้ำหนักราศีแฝง/月令): ' + x.elements.slice().sort((a, b) => b.pct - a.pct).map(e => 'ธาตุ' + e.elemTh + ' ' + e.pct + '%').join(' > ') + '\n';
    header += 'แรง 日主 แบบถ่วงฤดูกาล 旺相休囚死: ' + x.seasonal.state + ' (' + x.seasonal.stateTh + ') ในเดือน ' + x.seasonal.monthBranch + ' → แรงหนุน ' + x.seasonal.score + '% = ' + x.seasonal.verdict + '\n';
    header += '空亡 (ราศีว่าง) จากเสาวัน: ' + x.kongWang.day.join(' ') + (x.kongWang.hits.length ? ' → เสา' + x.kongWang.hits.map(h => h.posTh + ' (' + h.branch + ')').join(', ') + ' ตกช่องว่าง' : ' (ไม่มีเสาใดตกช่องว่าง)') + '\n';
    if (x.shensha.length) header += '神煞 ในดวงเกิด: ' + x.shensha.map(s => s.key + ' ' + s.th + ' ที่เสา' + s.hits.map(h => h.posTh).join('/') + ' — ' + s.meaning).join('; ') + '\n';
    if (x.now && x.now.year.stars.length) header += 'ปีจร ' + x.now.year.jiazi + ' กระตุ้น 神煞: ' + x.now.year.stars.map(s => s.key).join(', ') + '\n';
    if (x.now && x.now.day.stars.length)  header += 'วันจรวันนี้ ' + x.now.day.jiazi + ' กระตุ้น 神煞: ' + x.now.day.stars.map(s => s.key).join(', ') + '\n';
    header += '\n';
  }

  const questions = {
    'full':  '━━━ คำสั่งการอ่านดวง ━━━\n'+
             'โปรดอ่านดวงให้ละเอียด ครอบคลุม และเจาะลึก เหมือนซินแสจริงๆ ที่กำลังนั่งอ่านดวงต่อหน้าลูกค้า ใช้ความรู้ BaZi/八字 อย่างเต็มที่ ไม่ใช่แค่การพูดทั่วๆ ไป โดยอ้างอิงจากเสาแปดอักษร ธาตุ十神 และวัยจรของบุคคลนี้โดยตรง\n\n'+
             'แบ่งคำตอบออกเป็น 10 หัวข้อ (ใช้ **bold** สำหรับชื่อหัวข้อ) ตามนี้:\n\n'+
             '**1. ภาพรวมดวงและธาตุประจำตัว**\n'+
             '- อธิบายว่า "日主" (ตัวเอง) เป็นธาตุอะไร แข็งหรืออ่อน เพราะอะไร อ้างอิงจากเสาเดือนและธาตุที่ได้รับการเสริม/ทำลาย\n'+
             '- ดวงนี้มีลักษณะเด่นแบบไหน (เช่น ดวงรวย ดวงผู้นำ ดวงนักคิด ดวงศิลปิน) และเพราะอะไร\n'+
             '- ความสมดุลของธาตุทั้ง 5 ในดวง (ธาตุไหนเด่น ธาตุไหนขาด)\n\n'+
             '**2. บุคลิกและลักษณะนิสัย**\n'+
             '- บุคลิกภายนอกที่คนทั่วไปเห็น (3-4 ข้อ)\n'+
             '- บุคลิกภายในที่คนใกล้ชิดเห็น (3-4 ข้อ)\n'+
             '- จุดแข็งที่โดดเด่นที่สุด 3 อย่าง (พร้อมอธิบายว่ามาจากธาตุ/ก้านอะไร)\n'+
             '- จุดอ่อน/ข้อควรระวัง 3 อย่าง พร้อมวิธีพัฒนา\n'+
             '- ความสามารถพิเศษหรือพรสวรรค์ที่ซ่อนอยู่\n\n'+
             '**3. การงานและอาชีพ**\n'+
             '- สายงาน/อาชีพที่เหมาะสมที่สุด 5-7 อาชีพ (ต่อยอดจากช่อง "งาน" ของธาตุเสริมในตารางของเสริมดวง)\n'+
             '- สายงานที่ควรเลี่ยง พร้อมเหตุผล (จากบรรทัด "สายงานที่ไม่ส่งเสริม" ในตารางของเสริมดวง)\n'+
             '- บทบาทในที่ทำงานที่เหมาะ (ผู้นำ ผู้สนับสนุน ผู้เชี่ยวชาญ ฯลฯ)\n'+
             '- รูปแบบการทำงานที่ดึงศักยภาพออกมาได้สูงสุด\n'+
             '- โอกาสเติบโต/อุปสรรคในเส้นทางอาชีพ\n\n'+
             '**4. การเงินและทรัพย์**\n'+
             '- ดวงทรัพย์โดยรวม (ดี/ปานกลาง/ต้องพยายาม) อ้างอิง 财星 ในดวง\n'+
             '- รูปแบบหาเงินที่เหมาะ (เงินเดือน ธุรกิจ ลงทุน ค่านายหน้า ฯลฯ)\n'+
             '- พฤติกรรมการใช้จ่ายและข้อควรระวัง\n'+
             '- คำแนะนำการลงทุน/บริหารทรัพย์สิน\n'+
             '- ช่วงอายุที่ดวงทรัพย์รุ่งเรือง (อ้างอิงวัยจร)\n\n'+
             '**5. ความรักและคู่ครอง**\n'+
             '- บุคลิกความรัก (โรแมนติก จริงจัง สนุกสนาน อิสระ ฯลฯ)\n'+
             '- ลักษณะคู่ครองที่เหมาะสม (ธาตุ บุคลิก พื้นฐาน)\n'+
             '- รูปแบบความสัมพันธ์ที่จะมีความสุข\n'+
             '- ปัญหาที่อาจพบและวิธีรับมือ\n'+
             '- ช่วงเวลาที่อาจพบคู่/แต่งงาน (ถ้ามีสัญญาณ)\n\n'+
             '**6. ครอบครัว เพื่อน และความสัมพันธ์รอบตัว**\n'+
             '- ความสัมพันธ์กับพ่อ/แม่/พี่น้อง (อ้างอิง 印星 比劫 ในดวง)\n'+
             '- รูปแบบความสัมพันธ์กับเพื่อนและคนรอบข้าง\n'+
             '- บทบาทในครอบครัว\n\n'+
             '**7. สุขภาพ**\n'+
             '- จุดอ่อนทางสุขภาพ (อวัยวะ/ระบบใดที่ต้องดูแล อ้างอิงธาตุที่ขาดหรือเกิน)\n'+
             '- รูปแบบโรคที่ควรระวัง\n'+
             '- คำแนะนำการดูแลตัวเอง (อาหาร การออกกำลังกาย การพักผ่อน)\n'+
             '- ช่วงเวลาที่ควรระวังเป็นพิเศษ\n\n'+
             '**8. วัยจรและช่วงชีวิต**\n'+
             '- อ้างอิงตาราง "วัยจรทุกช่วง" ข้างบนเท่านั้น (ช่วงอายุ 十神 ธาตุเสริม/ระวัง)\n'+
             '- อธิบายวัยจรปัจจุบัน (เสาคืออะไร ส่งผลอย่างไร) อย่างละเอียด\n'+
             '- ช่วงอายุที่ผ่านมาเป็นอย่างไร\n'+
             '- ช่วงอายุ 1-2 หลักข้างหน้าจะเป็นอย่างไร\n'+
             '- ช่วงรุ่งเรืองที่สุดในชีวิต (อายุประมาณเท่าไหร่)\n'+
             '- ช่วงท้าทายที่ต้องผ่านให้ได้\n\n'+
             '**9. ปีจร เดือนจร และคำแนะนำช่วงนี้**\n'+
             '- วิเคราะห์ปีจรปัจจุบัน ส่งผลกับบุคคลนี้อย่างไร โอกาสและความท้าทาย\n'+
             '- เดือนจรปัจจุบัน เน้นเรื่องอะไร\n'+
             '- 3-6 เดือนข้างหน้าควรเตรียมรับมืออะไร (อ้างเดือนจากรายการ "เดือนจรข้างหน้า" ข้างบนเท่านั้น)\n'+
             '- สิ่งที่ควรเร่งทำในช่วงนี้\n'+
             '- สิ่งที่ควรชะลอ/ระวัง\n\n'+
             '**10. ของเสริมดวงและคำแนะนำเชิงปฏิบัติ**\n'+
             '- สีมงคลประจำตัว · ทิศทางที่เป็นโชค · ตัวเลขมงคล — ใช้จากตาราง "ของเสริมดวง" ข้างบนเท่านั้น\n'+
             '- เครื่องประดับ/ของใช้ที่ควรพก\n'+
             '- กิจกรรมที่เสริมดวง (สมาธิ ออกกำลัง ฯลฯ)\n'+
             '- คำคมหรือหลักคิดประจำใจที่เหมาะกับดวงนี้\n\n'+
             '━━━ ข้อกำหนดในการตอบ ━━━\n'+
             '- ใช้ภาษาไทยที่อ่านง่าย โทนซินแสที่อบอุ่นและให้คำแนะนำเชิงสร้างสรรค์\n'+
             '- แต่ละหัวข้อให้รายละเอียดอย่างน้อย 5-8 บรรทัด ไม่ตอบสั้นๆ\n'+
             '- ใช้ - หรือเลข bullet point ได้ ตามที่อธิบายไว้ในแต่ละหัวข้อ\n'+
             '- อ้างอิงเสา/ธาตุ/十神 ที่ปรากฏจริงในดวง ไม่พูดลอยๆ\n'+
             '- ให้คำแนะนำที่เป็นรูปธรรม นำไปใช้ได้จริง\n'+
             '- หลีกเลี่ยงคำเตือนทั่วไปแบบดวงทุกคนได้เหมือนกัน\n'+
             '- ใช้ข้อมูลวิเคราะห์เพิ่มเติม (納音 · 空亡 · 神煞 · สัดส่วนธาตุ · แรง 日主 ถ่วงฤดูกาล) ประกอบการอ่านด้วย ถ้าการวัดแรง 日主 สองวิธีให้ผลต่างกัน ให้อธิบายและเลือกตามที่เห็นว่าสมเหตุสมผล',

    'luck':  '━━━ คำถาม ━━━\n'+
             'โปรดอธิบาย "วัยจร" (大運) ของบุคคลนี้โดยละเอียด:\n'+
             '**วัยจรปัจจุบัน** '+currentLuck.jiazi+' หมายถึงอะไร ส่งผลอย่างไรต่อการงาน/การเงิน/สัมพันธ์\n'+
             '**ช่วงรุ่งเรือง** ช่วงชีวิตไหน (อายุเท่าไหร่) ที่ธาตุเสริม — ใช้ตามสรุปใต้ตารางวัยจร\n'+
             '**ช่วงท้าทาย** ช่วงชีวิตไหนที่ต้องระมัดระวัง — ใช้ตามสรุปใต้ตารางวัยจร\n'+
             '**คำแนะนำเฉพาะ** สำหรับวัยจรปัจจุบัน\n\n'+
             'ตอบเป็นภาษาไทย กระชับ ชัดเจน',

    'year':  '━━━ คำถาม ━━━\n'+
             'โปรดอธิบาย "ปีจร" '+(curYear?curYear.jiazi:'')+' ('+bkkY(today)+') ของบุคคลนี้:\n'+
             '**โอกาสในปีนี้** — ด้านไหนมีลุ้น\n'+
             '**สิ่งที่ต้องระวัง** — ด้านไหนควรรอบคอบ\n'+
             '**เดือนเด่น** — ช่วงเดือนไหนเป็นโอกาส/ข้อควรระวัง (ใช้เฉพาะเดือนในรายการที่คัดไว้ เขียนช่วงวันที่ให้ครบ เดือนที่ผ่านไปแล้วเล่าย้อนหลังได้แต่ห้ามแนะนำ)\n'+
             '**คำแนะนำ** สำหรับปีนี้\n\n'+
             'ตอบเป็นภาษาไทย กระชับ ชัดเจน',

    'month': '━━━ คำถาม ━━━\n'+
             'โปรดอธิบาย "เดือนจร" '+(curMonth?curMonth.jiazi:'')+' ส่งผลกับบุคคลนี้อย่างไร:\n'+
             '**พลังของเดือน** — ธาตุประจำเดือนมีผลอย่างไร\n'+
             '**สิ่งที่เหมาะทำ** — กิจกรรมที่ดีในเดือนนี้\n'+
             '**สิ่งที่ควรเลี่ยง** — สิ่งที่ไม่ควรทำ\n\n'+
             'ตอบเป็นภาษาไทย กระชับ ชัดเจน',

    'day':   '━━━ คำถาม ━━━\n'+
             'โปรดอธิบาย "วันจร" วันนี้ '+(curDay?curDay.jiazi:'')+' ของบุคคลนี้:\n'+
             '**วันนี้เหมาะกับอะไร** — กิจกรรมที่ดี\n'+
             '**ควรเลี่ยงอะไร** — สิ่งที่ไม่ควรทำ\n'+
             '**ยามในวันนี้** — ช่วงเวลาไหนดีที่สุด (เลือกจาก 12 ยามข้างบนเท่านั้น)\n\n'+
             'ตอบเป็นภาษาไทย สั้น กระชับ เหมือนคำแนะนำประจำวัน',

    'hour':  '━━━ คำถาม ━━━\n'+
             'โปรดอธิบาย "ยามจร" (ช่วง 2 ชม.) ในวันนี้ของบุคคลนี้:\n'+
             '**ยามเด่น** — ช่วงเวลาไหนเหมาะกับเรื่องสำคัญ (พบคน เซ็นสัญญา ลงทุน)\n'+
             '**ยามเงียบ** — ช่วงเวลาไหนควรพักและทบทวน\n'+
             '(เลือกจาก 12 ยามข้างบนเท่านั้น)\n\n'+
             'ตอบเป็นภาษาไทย สั้น กระชับ'
  };

  return readingFullDirections_(header) + (questions[contextType] || questions['full']) + '\n\n━━━ ข้อห้ามสำคัญ ━━━\n' + AI_FACT_RULES;
}

function interpretChart(input, contextType){
  const chart = calculateChart(input);
  const prompt = buildAIPrompt_(chart, contextType || 'full', input);
  return callAIChecked_(prompt, chart.dayMaster.stem);
}

// ====================== ตรวจ 十神 ในคำตอบ AI ======================
// ผลสอบ Local AI: โมเดลยังจับคู่เสากับ 十神 ผิด (เช่น 日主 庚 แต่เขียน "癸巳: 食神") → ตรวจด้วยโค้ด แล้วให้แก้ 1 รอบ
const AI_GOD_TH_TO_KEY = (function(){
  const m = {};
  Object.keys(TEN_GOD_INFO).forEach(function(k){ m[TEN_GOD_INFO[k].th] = k; });
  return m;
})();
const AI_GOD_RE_SRC = '(比肩|劫財|劫财|食神|傷官|伤官|偏財|偏财|正財|正财|七殺|七杀|正官|偏印|正印|ปีเกย|เกียบไช้|เจี๊ยะซิ้ง|เซียกัว|เพียงไช้|เจียไช้|ฉิกสั้วะ|เจียกัว|เพียงอิ่ง|เจียอิ่ง)';
const AI_GOD_SIMPLIFIED = {'劫财':'劫財', '伤官':'傷官', '偏财':'偏財', '正财':'正財', '七杀':'七殺'};

function aiGodKeyOf_(s){ return AI_GOD_TH_TO_KEY[s] || AI_GOD_SIMPLIFIED[s] || s; }

// หา "เสา/ก้าน/ราศี ตามด้วยชื่อ 十神" ในข้อความ แล้วเทียบกับ 十神 ที่คำนวณจาก 日主
// ก้าน = 十神 ของก้าน · ราศี = 十神 ของราศีแฝงตัวใดก็ได้ · เสา (干支) = ทั้งสองอย่าง
// คืน [{quote, token, god, expected[]}] — ว่าง = ไม่พบที่ผิด
function aiGodCheck_(text, dayStem){
  if (!text || !dayStem || !STEM_ELEM[dayStem]) return [];
  const stemC = STEMS.join(''), brC = Object.keys(HIDDEN).join('');
  const sep = '[\\s()（）:：=·,\\-–]*(?:(?:เป็น|คือ|ได้|ดาว|十神)[\\s:：]*)?';
  const re = new RegExp('([' + stemC + '][' + brC + ']|[' + stemC + brC + '])[木火土金水]?' + sep + AI_GOD_RE_SRC +
    '((?:\\s*(?:\\+|/|,|และ)\\s*' + AI_GOD_RE_SRC + ')*)', 'g');
  const out = [];
  let m;
  while ((m = re.exec(text)) !== null){
    const tok = m[1];
    const allowed = {};
    if (STEM_ELEM[tok[0]]) allowed[tenGodKey(dayStem, tok[0])] = true;
    const br = tok.length === 2 ? tok[1] : (HIDDEN[tok] ? tok : '');
    if (br) HIDDEN[br].forEach(function(h){ allowed[tenGodKey(dayStem, h)] = true; });
    const gods = [m[2]];
    // "壬子: 食神 + 正官" = ก้าน + ราศี → ตรวจทุกตัว · ก้านเดี่ยวตรวจเฉพาะตัวแรก
    if (m[3] && br) m[3].replace(new RegExp(AI_GOD_RE_SRC, 'g'), function(g){ gods.push(g); return g; });
    const expected = Object.keys(allowed);
    gods.forEach(function(g){
      const key = aiGodKeyOf_(g);
      if (!allowed[key]) out.push({quote: m[0].trim(), token: tok, god: key, expected: expected});
    });
  }
  return out;
}

// คำสั่งเขียนใหม่ = คำสั่งเดิม + รายการจุดที่ผิด (ไม่เกิน 12 จุด) พร้อม 十神 ที่ถูก
function aiGodFixPrompt_(prompt, errs){
  const fix = errs.slice(0, 12).map(function(e){
    return '- "' + e.quote + '" ผิด: ' + e.token + ' ของดวงนี้คือ ' + e.expected.map(function(k){ return k + ' (' + godTh(k) + ')'; }).join(' / ') + ' ไม่ใช่ ' + e.god;
  }).join('\n');
  return prompt + '\n\n━━━ แก้ไขร่างก่อนหน้า ━━━\n' +
    'ร่างคำตอบก่อนหน้าจับคู่ 十神 ผิดตามรายการนี้:\n' + fix + '\n' +
    'โปรดเขียนคำตอบใหม่ทั้งหมดตามคำสั่งเดิม ใช้ 十神 ตามข้อมูลที่ให้ไว้ข้างบนเท่านั้น และห้ามอ้างว่าเคยมีร่างก่อนหน้า';
}

// วันในสัปดาห์หน้าวันที่ในคำตอบ AI → แก้ให้ตรงปฏิทินจริง ('วันเสาร์ 28 ก.ย.' → 'วันอังคาร 28 ก.ย.')
// ปี: ที่เขียนไว้ในคำตอบ · ไม่มี = ปีของเดือนนั้นในคำสั่ง (ถ้าเดือนเดียวมีหลายปี ดูว่าวันที่นั้นได้ชื่อวันเดียวกันทุกปีไหม ไม่งั้นไม่แตะ)
function aiFixWeekdays_(text, prompt){
  if (!text) return text;
  const DOW = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const mo = {}, alts = [];
  TH_MONTHS_NAMES.forEach(function(n, i){ mo[n] = i; alts.push(n); });
  TH_MONTHS_SHORT.forEach(function(n, i){ mo[n] = i; alts.push(n.replace(/([ก-ฮ])$/, '\\.?$1\\.?')); });   // กค · ก.ค. · กค.
  const M = '(' + alts.join('|') + ')(?![ก-๙])';
  const mi = function(s){ return mo[s.replace(/\./g, '')]; };
  const years = {}, nowY = bkkY(bkkNow());
  String(prompt || '').replace(new RegExp(M + '\\s*(25\\d\\d)', 'g'), function(m, a, y){
    const ce = Number(y) - 543;
    if (Math.abs(ce - nowY) <= 3){ (years[mi(a)] = years[mi(a)] || {})[ce] = true; }   // ข้ามปีเกิด
    return m;
  });
  const re = new RegExp('(วัน)?(อาทิตย์|จันทร์|อังคาร|พุธ|พฤหัสบดี|พฤหัส|ศุกร์|เสาร์)(ที่)?([ \\t]*\\**[ \\t]*)(\\d{1,2})([ \\t]*)' + M + '([ \\t]*(?:พ\\.ศ\\.[ \\t]*)?(25\\d\\d))?', 'g');
  return String(text).replace(re, function(all, wan, dow, thi, gap, d, sp, mon, tail, y){
    const m = mi(mon), ys = y ? [Number(y) - 543] : Object.keys(years[m] || {}).map(Number);
    const names = {};
    ys.forEach(function(ce){ const t = bkkDate(ce, m, Number(d), 12, 0); if (bkkD(t) === Number(d)) names[DOW[bkkDay(t)]] = true; });
    const k = Object.keys(names);
    if (k.length !== 1 || k[0] === (dow === 'พฤหัส' ? 'พฤหัสบดี' : dow)) return all;
    return (wan || '') + k[0] + (thi || '') + gap + d + sp + mon + (tail || '');
  });
}

// ====================== ตรวจข้อเท็จจริงอื่นในคำตอบ AI เทียบกับคำสั่ง ======================
// ยามในคำสั่ง ('16-18 น.') → ตาราง 12 ยามของระบบนั้น (เริ่มชั่วโมงคู่ = 中氣 · คี่ = มาตรฐาน) · คำสั่งไม่มียาม = null
function aiHourGrid_(prompt){
  const m = String(prompt || '').match(/(?:^|[^\d:.])(\d\d)-(\d\d) น\./);
  if (!m) return null;
  const grid = {}, p2 = function(n){ return String(n).padStart(2, '0'); };
  for (let h = Number(m[1]) % 2; h < 24; h += 2) grid[p2(h)] = p2((h + 2) % 24);
  if (m[2] === '24' || /\d\d-24 น\./.test(prompt)) grid['22'] = '24';
  return grid;
}
const AI_HOUR_RE_SRC = '(^|[^\\d:.])(\\d{1,2})(?:[:.](\\d\\d))?[ \\t]*[-–][ \\t]*(\\d{1,2})(?:[:.](\\d\\d))?(?=[ \\t]*(?:น\\.|นาฬิกา)|(?:[ \\t]*(?:,|และ|/|·)[ \\t]*\\d{1,2}(?:[:.]\\d\\d)?[ \\t]*[-–][ \\t]*\\d{1,2}(?:[:.]\\d\\d)?)+[ \\t]*น\\.)';
// ยามที่ AI รวบ ('08-12 น.') → แยกเป็นยามจริง ('08-10, 10-12 น.') · แยกไม่ลงตัว = ไม่แตะ (ให้ aiFactCheck_ แจ้ง)
function aiFixHours_(text, prompt){
  const grid = aiHourGrid_(prompt);
  if (!text || !grid) return text;
  return String(text).replace(new RegExp(AI_HOUR_RE_SRC, 'gm'), function(all, pre, a, am, b, bm){
    if ((am && am !== '00') || (bm && bm !== '00')) return all;
    let h = a.padStart(2, '0');
    const end = Number(b) % 24, out = [];
    if (!grid[h] || Number(grid[h]) % 24 === end) return all;
    for (let i = 0; i < 8; i++){   // เกิน 8 ยาม = น่าจะพิมพ์เพี้ยน ('08-06') ให้เขียนใหม่
      if (!grid[h]) return all;
      out.push(h + '-' + grid[h]);
      if (Number(grid[h]) % 24 === end) return pre + out.join(', ');
      h = String(Number(grid[h]) % 24).padStart(2, '0');
    }
    return all;
  });
}
// คำตอบติดลูปพิมพ์ซ้ำท้ายข้อความ (★ ★ ★ … / ประโยคเดิมวน) — คาบ 1–160 ตัวอักษร ซ้ำยาวรวม ≥ 240
function aiStuck_(text){
  const t = String(text || '').replace(/\s*\n— [^\n]*$/, '').replace(/\s+$/, ''), n = t.length;   // ตัดบรรทัด '— ตอบโดย …' ที่ callAI_ ต่อท้าย
  for (let p = 1; p <= 160 && p * 4 <= n; p++){
    let k = 0;
    while (n - 1 - k - p >= 0 && t[n - 1 - k] === t[n - 1 - k - p]) k++;
    if (k >= Math.max(240, p * 3)) return true;
  }
  return false;
}
// คืน [{quote, why}] · ตรวจเฉพาะเรื่องที่คำสั่งมีข้อมูลให้เทียบ
function aiFactCheck_(text, prompt){
  const out = [], s = String(text || ''), q = String(prompt || '');
  if (!s) return out;
  if (aiStuck_(s)) out.push({quote: s.slice(-40).trim(), why: 'พิมพ์ข้อความเดิมวนซ้ำจนคำตอบไม่จบ', stuck: true});
  const seen = {}, add = function(quote, why){ quote = quote.trim(); if (!seen[quote]){ seen[quote] = true; out.push({quote: quote, why: why}); } };
  // ชื่อไทยคู่ 十神 จีน: 'ปีเกย (劫財)' (ที่ถูกคือ 比肩)
  const th = Object.keys(AI_GOD_TH_TO_KEY).join('|');
  const pair = function(all, name, god){ const k = aiGodKeyOf_(god); if (AI_GOD_TH_TO_KEY[name] !== k) add(all, name + ' คือ ' + AI_GOD_TH_TO_KEY[name] + ' ส่วน ' + k + ' คือ ' + godTh(k)); return all; };
  const zh = Object.keys(TEN_GOD_INFO).concat(Object.keys(AI_GOD_SIMPLIFIED)).join('|');
  s.replace(new RegExp('(' + th + ')[ \\t]*\\([ \\t]*(' + zh + ')[ \\t]*\\)', 'g'), pair);
  s.replace(new RegExp('(' + zh + ')[ \\t]*\\([ \\t]*(' + th + ')[ \\t]*\\)', 'g'), function(all, god, name){ return pair(all, name, god); });
  const grid = aiHourGrid_(q);
  if (grid) s.replace(new RegExp(AI_HOUR_RE_SRC, 'gm'), function(all, pre, a, am, b, bm){
    const g = grid[a.padStart(2, '0')];
    if (!g || Number(g) % 24 !== Number(b) % 24 || (am && am !== '00') || (bm && bm !== '00')) add(all.slice(pre.length) + ' น.', 'ไม่มียามนี้ ใช้ช่วงยามตามที่ให้ไว้เท่านั้น');
    return all;
  });
  // ช่วงวันที่ข้ามเดือน: ต้นและปลายต้องเป็นขอบของช่วงที่ให้ไว้
  const alts = [], mo = {};
  TH_MONTHS_NAMES.forEach(function(n, i){ mo[n] = i; alts.push(n); });
  TH_MONTHS_SHORT.forEach(function(n, i){ mo[n] = i; alts.push(n.replace(/([ก-ฮ])$/, '\\.?$1\\.?')); });
  const M = '(' + alts.join('|') + ')(?![ก-๙])', Y = '(?:[ \\t]*(?:พ\\.ศ\\.[ \\t]*)?25\\d\\d)?', W = '(?:วัน[ก-๙]+[ \\t]*(?:ที่[ \\t]*)?)?';
  const re = function(){ return new RegExp('(\\d{1,2})[ \\t]*' + M + Y + '[ \\t]*(?:[-–]|ถึง)[ \\t]*' + W + '(\\d{1,2})[ \\t]*' + M, 'g'); };
  const key = function(d, m){ return Number(d) + '/' + mo[m.replace(/\./g, '')]; };
  const from = {}, to = {};
  q.replace(re(), function(all, d1, m1, d2, m2){ from[key(d1, m1)] = to[key(d2, m2)] = true; return all; });
  if (Object.keys(from).length) s.replace(re(), function(all, d1, m1, d2, m2){
    if (!from[key(d1, m1)] || !to[key(d2, m2)]) add(all, 'ช่วงวันที่ไม่ตรงกับช่วงเดือนจร/ปีจรที่ให้ไว้');
    return all;
  });
  // ป้ายเวลาขัดกับวันนี้: '… 7 พ.ย. 2569 (ยังมาไม่ถึง)' ทั้งที่จบไปแล้ว / '… 2570 (ผ่านไปแล้ว)' ทั้งที่ยังไม่จบ
  const today = readingISO_(bkkNow()), reY = function(){ return new RegExp('(\\d{1,2})[ \\t]*' + M + Y + '[ \\t]*(?:[-–]|ถึง)[ \\t]*' + W + '(\\d{1,2})[ \\t]*' + M + '[ \\t]*(?:พ\\.ศ\\.[ \\t]*)?(25\\d\\d)', 'g'); };
  let rest = false;   // อยู่ใต้หัวข้อ/ประโยคนำ 'ช่วงที่เหลือ · นับจากวันนี้' หรือไม่
  s.split('\n').forEach(function(line){
    const r = []; line.replace(reY(), function(all, d1, m1, d2, m2, y){ r.push({q: all, end: readingISO_(bkkDate(Number(y) - 543, mo[m2.replace(/\./g, '')], Number(d2), 12, 0))}); return all; });
    // ประโยคเดียวพูดทั้งสองอย่าง ('… ผ่านไปแล้ว แต่ช่วงที่เหลือ …') = ยึดคำที่มาทีหลัง
    const lastAt = function(rx){ let k = -1; line.replace(rx, function(m){ k = arguments[arguments.length - 2]; return m; }); return k; };
    const pastAt = lastAt(/ผ่าน(?:ไป|มา|พ้น)?แล้ว|ผ่านมา|ย้อนหลัง|ผ่านพ้น/g), restAt = lastAt(/(?:ช่วง|เดือน|เวลา)[^\n]{0,12}ที่เหลือ|เหลืออยู่|(?:ตั้งแต่|นับจาก|หลังจาก)วันนี้/g), isPast = pastAt >= 0 && pastAt > restAt, isRest = restAt >= 0 && restAt > pastAt;
    if (!r.length){ if (isPast) rest = false; else if (isRest) rest = true; else if (/^\s*(?:#+|\*\*)/.test(line)) rest = false; }
    if (r.length !== 1 || (line.match(re()) || []).length !== 1) return;
    if ((rest || isRest) && !isPast && r[0].end < today) if (pastAt < 0) add(r[0].q, 'ช่วงนี้ผ่านไปแล้ว ห้ามจัดไว้ในช่วงที่เหลือหรือข้างหน้า');
    const near = line.replace(/[*_]/g, ''), past = /\((?:ช่วง(?:นี้)?)?ผ่าน(?:ไป|มา)แล้ว|^[-•\s]*(?:(?:ช่วง|เดือน)ที่)?ผ่าน(?:ไป|มา)แล้ว/.test(near), ahead = /\((?:ยังมาไม่ถึง|ยังไม่ถึง|กำลังจะมาถึง|ข้างหน้า)/.test(near);
    if (past && !ahead && r[0].end >= today) add(r[0].q, 'ช่วงนี้ยังไม่ผ่านไป ตรวจปีให้ตรงกับข้อมูล');
    if (ahead && !past && r[0].end < today) add(r[0].q, 'ช่วงนี้ผ่านไปแล้ว ห้ามเขียนว่ายังมาไม่ถึง');
  });
  // ช่วงอายุ: ต้นและปลายต้องเป็นขอบของวัยจรในตาราง
  const a0 = {}, a1 = {}; let hasAge = false;
  q.replace(/อายุ (\d+)[-–](\d+) ปี/g, function(all, a, b){ a0[a] = a1[b] = hasAge = true; return all; });
  if (hasAge) s.replace(/อายุ[ \t]*(\d{1,3})[ \t]*(?:[-–]|ถึง)[ \t]*(\d{1,3})[ \t]*ปี/g, function(all, a, b){
    if (!a0[Number(a)] || !a1[Number(b)]) add(all, 'ช่วงอายุไม่ตรงกับตารางวัยจร');
    return all;
  });
  return out;
}
function aiFixPrompt_(prompt, godErrs, factErrs){
  const facts = factErrs.slice(0, 12).map(function(e){ return '- "' + e.quote + '" ผิด: ' + e.why; }).join('\n');
  if (!godErrs.length) return prompt + '\n\n━━━ แก้ไขร่างก่อนหน้า ━━━\nร่างคำตอบก่อนหน้ามีข้อมูลไม่ตรงกับที่ให้ไว้:\n' + facts +
    '\nโปรดเขียนคำตอบใหม่ทั้งหมดตามคำสั่งเดิม คัดยาม วันที่ และช่วงอายุจากข้อมูลข้างบนเท่านั้น และห้ามอ้างว่าเคยมีร่างก่อนหน้า';
  return aiGodFixPrompt_(prompt, godErrs) + (facts ? '\nและแก้ข้อมูลเหล่านี้ให้ตรงกับที่ให้ไว้ด้วย:\n' + facts : '');
}

// เรียก AI แล้วตรวจกับข้อมูลที่คำนวณไว้ (十神 · ยาม · ช่วงวันที่ · ช่วงอายุ · พิมพ์วน) · แก้ชื่อวันและยามรวบด้วยโค้ดก่อน
// ยังผิด = ส่งรายการแก้ไขกลับไปให้เขียนใหม่ 1 รอบ แล้วเลือกคำตอบที่ผิดน้อยกว่า
function callAIChecked_(prompt, dayStem){
  const fix = function(t){ return aiFixHours_(aiFixWeekdays_(t, prompt), prompt); };
  const weigh = function(god, facts){ return god.length + facts.reduce(function(a, e){ return a + (e.stuck ? 50 : 1); }, 0); };
  const first = fix(callAI_(prompt));
  const god = aiGodCheck_(first, dayStem), facts = aiFactCheck_(first, prompt), errs = god.concat(facts);
  if (!errs.length){ aiCheckStatsBump_({checked: 1}); return first; }
  const retry = aiFixPrompt_(prompt, god, facts);
  let second;
  try {
    second = fix(callAI_(retry));
  } catch (e){
    aiCheckStatsBump_({checked: 1, flagged: 1, retried: 1, retryFailed: 1, wrongFirst: errs.length, wrongFinal: errs.length});
    return first;
  }
  const god2 = aiGodCheck_(second, dayStem), facts2 = aiFactCheck_(second, prompt), errs2 = god2.length + facts2.length;
  const useSecond = weigh(god2, facts2) < weigh(god, facts);
  aiCheckStatsBump_({checked: 1, flagged: 1, retried: 1, improved: useSecond ? 1 : 0,
    wrongFirst: errs.length, wrongFinal: useSecond ? errs2 : errs.length});
  return useSecond ? second : first;
}

// ---------- ตัวนับของตัวตรวจคำตอบ (Script Property AI_CHECK_STATS · เก็บ 60 วันล่าสุด · ตัวเลขล้วน) ----------
// checked = คำตอบที่ตรวจ · flagged = พบจุดผิด (十神 ยาม ช่วงวันที่ ช่วงอายุ พิมพ์วน) · retried = เรียก AI เขียนใหม่ · improved = ใช้คำตอบที่เขียนใหม่
// retryFailed = เรียกเขียนใหม่แล้วล้ม · wrongFirst / wrongFinal = จำนวนจุดผิด ก่อนแก้ / ในคำตอบที่ส่งจริง
// คลังคำอ่าน (library.js) นับแยกใน AI_CHECK_STATS_LIB — ไม่ปนกับคำอ่านที่ลูกค้าเห็น
const AI_CHECK_STATS_KEY = 'AI_CHECK_STATS';
const AI_CHECK_STATS_LIB_KEY = 'AI_CHECK_STATS_LIB';
const AI_CHECK_STATS_FIELDS = ['checked', 'flagged', 'retried', 'improved', 'retryFailed', 'wrongFirst', 'wrongFinal'];

function aiCheckStatsRead_(key){
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(key || AI_CHECK_STATS_KEY) || '{}') || {}; }
  catch (e){ return {}; }
}

// นับเพิ่ม (ล้มเงียบ ๆ — ตัวนับห้ามทำให้คำอ่านดวงล้ม) · ใช้ LockService กันนับทับกันเมื่อมีหลายคำขอพร้อมกัน
// lockHeld = ผู้เรียกถือ script lock อยู่แล้ว (libraryTick) → ไม่ขอซ้ำ
function aiCheckStatsBump_(delta, key, lockHeld){
  key = key || AI_CHECK_STATS_KEY;
  let lock = null;
  try {
    if (!lockHeld && typeof LockService !== 'undefined'){ lock = LockService.getScriptLock(); if (!lock.tryLock(3000)) lock = null; }
    const now = bkkNow();
    const day = bkkY(now) + '-' + String(bkkM(now) + 1).padStart(2, '0') + '-' + String(bkkD(now)).padStart(2, '0');
    const s = aiCheckStatsRead_(key);
    const row = s[day] || {};
    AI_CHECK_STATS_FIELDS.forEach(function(f){ row[f] = (row[f] || 0) + (delta[f] || 0); });
    s[day] = row;
    const keep = {};
    Object.keys(s).sort().slice(-60).forEach(function(k){ keep[k] = s[k]; });
    PropertiesService.getScriptProperties().setProperty(key, JSON.stringify(keep));
  } catch (e){
    // ไม่นับรอบนี้
  } finally {
    if (lock) try { lock.releaseLock(); } catch (e2){}
  }
}

// อ่านตัวนับ: รายวัน (ใหม่ก่อน) + รวม — เปิดดูได้ที่ <web app>/exec?aistats=1 หรือกด Run ในหน้า editor
function getAICheckStats(){
  const one = function(key){
    const s = aiCheckStatsRead_(key);
    const total = {};
    AI_CHECK_STATS_FIELDS.forEach(function(f){ total[f] = 0; });
    const days = Object.keys(s).sort().reverse().map(function(d){
      const row = {date: d};
      AI_CHECK_STATS_FIELDS.forEach(function(f){ row[f] = s[d][f] || 0; total[f] += row[f]; });
      return row;
    });
    return {total: total, days: days};
  };
  const out = one(AI_CHECK_STATS_KEY);
  out.library = one(AI_CHECK_STATS_LIB_KEY);
  return out;
}

// ====================== เทียบดวง (Synastry) ======================
function compareCharts(inputA, inputB){
  const natalA = getNatal(inputA);
  const natalB = getNatal(inputB);
  const pA = natalA.pillars;
  const pB = natalB.pillars;
  const dsA = pA.day[0], dsB = pB.day[0];
  const dElemA = STEM_ELEM[dsA], dElemB = STEM_ELEM[dsB];
  const anA = analyzeDayMaster(pA);
  const anB = analyzeDayMaster(pB);
  const favA = new Set(anA.favorable), unfavA = new Set(anA.unfavorable);
  const favB = new Set(anB.favorable), unfavB = new Set(anB.unfavorable);

  // 1. ความสัมพันธ์ 日主 (ten god)
  const bToA = tenGodKey(dsA, dsB);  // B's day stem as seen by A
  const aToB = tenGodKey(dsB, dsA);
  const godInfoBToA = bToA ? TEN_GOD_INFO[bToA] : null;
  const godInfoAToB = aToB ? TEN_GOD_INFO[aToB] : null;

  // 2. Element balance — นับว่าแต่ละฝ่ายเติมธาตุดี/ร้ายให้อีกฝ่ายกี่ตัว
  const pillarKeys = ['year','month','day','hour'];
  const bElemsIntoA = {support:[], hurt:[]};
  const aElemsIntoB = {support:[], hurt:[]};
  for (const k of pillarKeys){
    const se = STEM_ELEM[pB[k][0]], be = BRANCH_ELEM[pB[k][1]];
    if (favA.has(se)) bElemsIntoA.support.push({pos:k, type:'stem', stem:pB[k][0], elem:se});
    if (unfavA.has(se)) bElemsIntoA.hurt.push({pos:k, type:'stem', stem:pB[k][0], elem:se});
    if (favA.has(be)) bElemsIntoA.support.push({pos:k, type:'branch', branch:pB[k][1], elem:be});
    if (unfavA.has(be)) bElemsIntoA.hurt.push({pos:k, type:'branch', branch:pB[k][1], elem:be});

    const se2 = STEM_ELEM[pA[k][0]], be2 = BRANCH_ELEM[pA[k][1]];
    if (favB.has(se2)) aElemsIntoB.support.push({pos:k, type:'stem', stem:pA[k][0], elem:se2});
    if (unfavB.has(se2)) aElemsIntoB.hurt.push({pos:k, type:'stem', stem:pA[k][0], elem:se2});
    if (favB.has(be2)) aElemsIntoB.support.push({pos:k, type:'branch', branch:pA[k][1], elem:be2});
    if (unfavB.has(be2)) aElemsIntoB.hurt.push({pos:k, type:'branch', branch:pA[k][1], elem:be2});
  }

  // 3. Pillar-pair interactions (ตรวจทุกคู่ 16 คู่)
  const posTH = {year:'ปี', month:'เดือน', day:'วัน', hour:'ยาม'};
  const interactions = [];
  for (const ka of pillarKeys){
    for (const kb of pillarKeys){
      const pa = pA[ka], pb = pB[kb];
      const saName = STEM_TH[pa[0]], sbName = STEM_TH[pb[0]];
      const baName = BRANCH_TH[pa[1]], bbName = BRANCH_TH[pb[1]];

      // 天干五合 (Stem Combination)
      if (STEM_COMBINE[pa[0]] && STEM_COMBINE[pa[0]].partner === pb[0]){
        const elem = STEM_COMBINE[pa[0]].elem;
        interactions.push({
          type: 'stem_combine',
          label: '天干五合 (รวมก้านสวรรค์)',
          icon: '🔗',
          aDesc: 'เสา'+posTH[ka]+' ก้าน '+pa[0]+'('+saName+')',
          bDesc: 'เสา'+posTH[kb]+' ก้าน '+pb[0]+'('+sbName+')',
          elem: elem, elemTh: ELEM_TH[elem],
          sentiment: (favA.has(elem) && favB.has(elem)) ? 'good' :
                     (unfavA.has(elem) || unfavB.has(elem)) ? 'mixed' : 'neutral',
          meaning: 'ก้านสวรรค์รวมกันกลายเป็นธาตุ'+ELEM_TH[elem]+' — สะท้อนความผูกพันลึก ความคล้ายคลึงในวิสัยทัศน์'
        });
      }
      // 天干相冲 (Stem Clash)
      if (STEM_CLASH[pa[0]] === pb[0]){
        interactions.push({
          type: 'stem_clash',
          label: '天干相冲 (ก้านชน)',
          icon: '⚔️',
          aDesc: 'เสา'+posTH[ka]+' ก้าน '+pa[0]+'('+saName+')',
          bDesc: 'เสา'+posTH[kb]+' ก้าน '+pb[0]+'('+sbName+')',
          sentiment: 'bad',
          meaning: 'ก้านชนกัน — ความเห็นต่าง เรื่องหลักการ ความคิดปะทะ'
        });
      }
      // 地支相冲 (Branch Clash)
      if (CLASH[pa[1]] === pb[1]){
        interactions.push({
          type: 'branch_clash',
          label: '地支相冲 (ราศีชง)',
          icon: '💥',
          aDesc: 'เสา'+posTH[ka]+' ราศี '+pa[1]+'('+baName+')',
          bDesc: 'เสา'+posTH[kb]+' ราศี '+pb[1]+'('+bbName+')',
          sentiment: 'bad',
          meaning: 'ราศีชงกัน — การเปลี่ยนแปลง เคลื่อนไหว ไม่นิ่ง หรือ กระทบกันตรงๆ'
        });
      }
      // 六合 (Liu He)
      if (LIU_HE[pa[1]] && LIU_HE[pa[1]].partner === pb[1]){
        const elem = LIU_HE[pa[1]].elem;
        interactions.push({
          type: 'liuhe',
          label: '地支六合 (ราศีฮะ)',
          icon: '💞',
          aDesc: 'เสา'+posTH[ka]+' ราศี '+pa[1]+'('+baName+')',
          bDesc: 'เสา'+posTH[kb]+' ราศี '+pb[1]+'('+bbName+')',
          elem: elem, elemTh: ELEM_TH[elem],
          sentiment: (favA.has(elem) && favB.has(elem)) ? 'good' :
                     (unfavA.has(elem) || unfavB.has(elem)) ? 'mixed' : 'neutral',
          meaning: 'ราศีผสานสร้างธาตุ'+ELEM_TH[elem]+' — ความผูกพันเชิงอารมณ์ ความเข้าใจกัน'
        });
      }
    }
  }

  // 4. Triggered combinations — sanhe/directional ที่สมบูรณ์เมื่อรวม 2 ดวง
  const branchesA = pillarKeys.map(k => pA[k][1]);
  const branchesB = pillarKeys.map(k => pB[k][1]);
  const combined = [...branchesA, ...branchesB];
  const triggered = [];
  const sanheGroups = [
    {set:['申','子','辰'], elem:'水', name:'申子辰 (น้ำ)'},
    {set:['亥','卯','未'], elem:'木', name:'亥卯未 (ไม้)'},
    {set:['寅','午','戌'], elem:'火', name:'寅午戌 (ไฟ)'},
    {set:['巳','酉','丑'], elem:'金', name:'巳酉丑 (ทอง)'}
  ];
  const dirGroups = [
    {set:['寅','卯','辰'], elem:'木', name:'寅卯辰 (ไม้ตะวันออก)'},
    {set:['巳','午','未'], elem:'火', name:'巳午未 (ไฟทิศใต้)'},
    {set:['申','酉','戌'], elem:'金', name:'申酉戌 (ทองตะวันตก)'},
    {set:['亥','子','丑'], elem:'水', name:'亥子丑 (น้ำทิศเหนือ)'}
  ];
  const checkGroup = (group, type) => {
    const inA = group.set.filter(b => branchesA.includes(b));
    const inB = group.set.filter(b => branchesB.includes(b));
    const allPresent = group.set.every(b => combined.includes(b));
    if (allPresent && inA.length < 3 && inB.length < 3){
      // ไม่ครบในดวงเดียว แต่สมบูรณ์เมื่อรวม
      triggered.push({
        type: type,
        label: (type==='sanhe'?'三合 (สามฮะ) — ':'三会 (สามรวม) — ')+group.name,
        icon: type==='sanhe' ? '✨' : '🌟',
        elem: group.elem, elemTh: ELEM_TH[group.elem],
        fromA: inA, fromB: inB,
        sentiment: (favA.has(group.elem) && favB.has(group.elem)) ? 'good' :
                   (unfavA.has(group.elem) || unfavB.has(group.elem)) ? 'mixed' : 'neutral',
        meaning: 'เมื่อดวง 2 คนมาอยู่ด้วยกัน เกิดพลังธาตุ'+ELEM_TH[group.elem]+'รวมตัวเต็ม — ส่งเสริมหรือกระทบตามธาตุที่ต้องการ'
      });
    }
  };
  sanheGroups.forEach(g => checkGroup(g, 'sanhe'));
  dirGroups.forEach(g => checkGroup(g, 'dir'));

  // 5. Score + level
  const netA = bElemsIntoA.support.length - bElemsIntoA.hurt.length;
  const netB = aElemsIntoB.support.length - aElemsIntoB.hurt.length;
  const intGood = interactions.filter(i => i.sentiment === 'good').length;
  const intBad = interactions.filter(i => i.sentiment === 'bad').length;
  const intMixed = interactions.filter(i => i.sentiment === 'mixed').length;
  const trigGood = triggered.filter(t => t.sentiment === 'good').length;
  const trigBad = triggered.filter(t => t.sentiment === 'mixed').length;

  // คะแนน 0-100
  let rawScore = 50 + (netA + netB) * 3 + intGood * 5 - intBad * 5 - intMixed * 1 + trigGood * 6 - trigBad * 4;
  rawScore = Math.max(0, Math.min(100, rawScore));

  let level, levelColor, levelIcon;
  if (rawScore >= 75){ level='เข้ากันดีมาก ส่งเสริมกันและกัน'; levelColor='#1a7a3c'; levelIcon='💚'; }
  else if (rawScore >= 60){ level='เข้ากันได้ดี'; levelColor='#2e7d32'; levelIcon='💛'; }
  else if (rawScore >= 40){ level='ปานกลาง — มีทั้งดีและต้องปรับ'; levelColor='#e68a00'; levelIcon='🧡'; }
  else if (rawScore >= 25){ level='ท้าทาย — ต้องเข้าใจกันมากขึ้น'; levelColor='#b13030'; levelIcon='❤️'; }
  else { level='ขัดแย้งสูง — ต้องระมัดระวัง'; levelColor='#8a0000'; levelIcon='🖤'; }

  // Helper: wrap pillar for display
  const decorate = (p, dayStem, name) => ({
    year: decoratePillar(p.year, dayStem, 'ปี 年'),
    month: decoratePillar(p.month, dayStem, 'เดือน 月'),
    day: decoratePillar(p.day, dayStem, 'วัน 日'),
    hour: decoratePillar(p.hour, dayStem, 'ยาม 時')
  });

  return {
    chartA: {
      name: inputA.name,
      gender: inputA.gender,
      birth: inputA.day+' '+inputA.monthTh+' พ.ศ.'+inputA.yearBE+' '+String(inputA.hour).padStart(2,'0')+':'+String(inputA.minute).padStart(2,'0'),
      pillars: decorate(pA, dsA),
      dayMaster: {
        stem: dsA, elem: dElemA, elemTh: ELEM_TH[dElemA], color: ELEM_COLOR[dElemA],
        strength: anA.strong ? 'แข็ง (身强)' : 'อ่อน (身弱)'
      },
      favorable: anA.favorable.map(e => ({elem:e, elemTh:ELEM_TH[e], color:ELEM_COLOR[e]})),
      unfavorable: anA.unfavorable.map(e => ({elem:e, elemTh:ELEM_TH[e], color:ELEM_COLOR[e]}))
    },
    chartB: {
      name: inputB.name,
      gender: inputB.gender,
      birth: inputB.day+' '+inputB.monthTh+' พ.ศ.'+inputB.yearBE+' '+String(inputB.hour).padStart(2,'0')+':'+String(inputB.minute).padStart(2,'0'),
      pillars: decorate(pB, dsB),
      dayMaster: {
        stem: dsB, elem: dElemB, elemTh: ELEM_TH[dElemB], color: ELEM_COLOR[dElemB],
        strength: anB.strong ? 'แข็ง (身强)' : 'อ่อน (身弱)'
      },
      favorable: anB.favorable.map(e => ({elem:e, elemTh:ELEM_TH[e], color:ELEM_COLOR[e]})),
      unfavorable: anB.unfavorable.map(e => ({elem:e, elemTh:ELEM_TH[e], color:ELEM_COLOR[e]}))
    },
    dayMasterRelation: {
      aViewsB: {
        god: bToA, th: godTh(bToA),
        meaning: godInfoBToA ? godInfoBToA.meaning : '',
        label: inputA.name+' มอง '+inputB.name+' เป็น'
      },
      bViewsA: {
        god: aToB, th: godTh(aToB),
        meaning: godInfoAToB ? godInfoAToB.meaning : '',
        label: inputB.name+' มอง '+inputA.name+' เป็น'
      }
    },
    elementBalance: {
      bIntoA: {
        ...bElemsIntoA,
        net: netA,
        verdict: netA >= 2 ? (inputB.name+' ช่วยเสริม '+inputA.name+' ได้ดี') :
                 netA >= 0 ? (inputB.name+' เป็นกลางต่อ '+inputA.name) :
                 (inputB.name+' อาจทำให้ '+inputA.name+' เหนื่อย/เสียพลัง')
      },
      aIntoB: {
        ...aElemsIntoB,
        net: netB,
        verdict: netB >= 2 ? (inputA.name+' ช่วยเสริม '+inputB.name+' ได้ดี') :
                 netB >= 0 ? (inputA.name+' เป็นกลางต่อ '+inputB.name) :
                 (inputA.name+' อาจทำให้ '+inputB.name+' เหนื่อย/เสียพลัง')
      }
    },
    interactions: interactions,
    triggered: triggered,
    overall: {
      score: Math.round(rawScore),
      level: level,
      levelColor: levelColor,
      levelIcon: levelIcon,
      intGood, intBad, intMixed, trigGood, trigBad
    }
  };
}

function buildCompareAIPrompt_(data){
  const A = data.chartA, B = data.chartB;
  let s = 'คุณเป็น "ซินแสหมู" ผู้เชี่ยวชาญ BaZi (八字四柱) วิเคราะห์ความสัมพันธ์ระหว่างดวง 2 คนเป็นภาษาไทย โทนอบอุ่น เป็นกันเอง ใช้ภาษาเข้าใจง่าย\n\n';
  s += '━━━ ดวงคนที่ 1 ━━━\n';
  s += 'ชื่อ: '+A.name+' ('+A.gender+')\n';
  s += 'เกิด: '+A.birth+'\n';
  s += 'สี่เสา: '+A.pillars.year.jiazi+' '+A.pillars.month.jiazi+' '+A.pillars.day.jiazi+' '+A.pillars.hour.jiazi+'\n';
  s += '日主: '+A.dayMaster.stem+' ธาตุ'+A.dayMaster.elemTh+' ('+A.dayMaster.strength+')\n';
  s += 'ธาตุเสริม: '+A.favorable.map(f=>f.elemTh).join(',')+'\n';
  s += 'ธาตุระวัง: '+A.unfavorable.map(f=>f.elemTh).join(',')+'\n\n';

  s += '━━━ ดวงคนที่ 2 ━━━\n';
  s += 'ชื่อ: '+B.name+' ('+B.gender+')\n';
  s += 'เกิด: '+B.birth+'\n';
  s += 'สี่เสา: '+B.pillars.year.jiazi+' '+B.pillars.month.jiazi+' '+B.pillars.day.jiazi+' '+B.pillars.hour.jiazi+'\n';
  s += '日主: '+B.dayMaster.stem+' ธาตุ'+B.dayMaster.elemTh+' ('+B.dayMaster.strength+')\n';
  s += 'ธาตุเสริม: '+B.favorable.map(f=>f.elemTh).join(',')+'\n';
  s += 'ธาตุระวัง: '+B.unfavorable.map(f=>f.elemTh).join(',')+'\n\n';

  s += '━━━ ผลการวิเคราะห์เบื้องต้น ━━━\n';
  s += 'คะแนนเข้ากัน: '+data.overall.score+'/100 ('+data.overall.level+')\n';
  s += A.name+' มอง '+B.name+' เป็น: '+data.dayMasterRelation.aViewsB.th+' ('+data.dayMasterRelation.aViewsB.god+') — '+data.dayMasterRelation.aViewsB.meaning+'\n';
  s += B.name+' มอง '+A.name+' เป็น: '+data.dayMasterRelation.bViewsA.th+' ('+data.dayMasterRelation.bViewsA.god+') — '+data.dayMasterRelation.bViewsA.meaning+'\n';
  s += 'Element: '+data.elementBalance.bIntoA.verdict+'\n';
  s += 'Element: '+data.elementBalance.aIntoB.verdict+'\n';
  if (data.interactions.length){
    s += 'ปฏิกิริยา ('+data.interactions.length+' จุด):\n';
    data.interactions.forEach(i => { s += ' - '+i.label+': '+i.aDesc+' × '+i.bDesc+(i.elemTh?' → ธาตุ'+i.elemTh:'')+'\n'; });
  }
  if (data.triggered.length){
    s += 'Triggered combinations:\n';
    data.triggered.forEach(t => { s += ' - '+t.label+' (ธาตุ'+t.elemTh+')\n'; });
  }
  s += '\n━━━ คำสั่ง ━━━\n';
  s += 'ช่วยวิเคราะห์ความสัมพันธ์ 2 คนนี้แบบละเอียด เจาะลึก เหมือนซินแสจริงๆ แบ่งเป็น 7 หัวข้อ (ใช้ **bold**):\n\n';
  s += '**1. ภาพรวมความสัมพันธ์** — ทั้ง 2 คนเข้ากันได้ดีแค่ไหน ในแง่ไหน เป็นเพราะอะไร (อ้างอิงจากธาตุ 日主 แต่ละฝ่าย และการเสริม/ทำลายกัน)\n\n';
  s += '**2. '+A.name+' มอง '+B.name+'** — อีกฝ่ายเป็นอะไรในสายตา (เช่น ที่พึ่ง ความท้าทาย คู่แข่ง ผู้ให้) อธิบายว่าส่งผลอย่างไรในชีวิตจริง 4-5 ประโยค\n\n';
  s += '**3. '+B.name+' มอง '+A.name+'** — กลับกัน 4-5 ประโยค\n\n';
  s += '**4. เรื่องที่เข้ากันได้ดี** — 3-5 เรื่องที่จะไปด้วยกันได้ลื่นไหล (อ้างอิงจากธาตุเสริม/ปฏิกิริยาดี)\n\n';
  s += '**5. เรื่องที่ต้องระวัง/ปรับตัว** — 3-5 จุดเสี่ยงที่อาจทะเลาะหรือเข้าใจกันยาก (อ้างอิงจาก ชง/ธาตุระวัง)\n\n';
  s += '**6. คำแนะนำเชิงปฏิบัติ** — 5 ข้อเฉพาะเจาะจงที่ทั้ง 2 คนทำได้เพื่อปรับเข้าหากัน (เช่น การสื่อสาร การแบ่งบทบาท การใช้สี/ทิศที่เสริม)\n\n';
  s += '**7. สรุปในประโยคเดียว** — ถ้าเป็นคู่รัก/เพื่อน/หุ้นส่วน จะเป็นความสัมพันธ์แบบไหน ควรเดินต่ออย่างไร\n\n';
  s += 'ตอบเป็นภาษาไทยที่ลื่นไหล สุภาพ ไม่ใช่ bullet สั้นๆ แต่ประโยคสมบูรณ์ที่เข้าใจง่าย';
  return s;
}

function interpretCompareCharts(inputA, inputB){
  const data = compareCharts(inputA, inputB);
  const prompt = buildCompareAIPrompt_(data);
  return callAI_(prompt);
}

// API สำหรับเลื่อนหน้าดวงจร
function shiftFortune(input, type, center, delta){
  const natal = getNatal(input);
  if (type==='year'){
    const c = center + delta;
    return {list: getYearList(natal, c, 6), center: c};
  }
  if (type==='month'){
    const d = bkkDate(center[0], center[1]-1+delta, 15);
    const c = [bkkY(d), bkkM(d)+1];
    return {list: getMonthList(natal, c[0], c[1], 6), center: c};
  }
  if (type==='day'){
    const d = bkkDate(center[0], center[1]-1, center[2]+delta);
    const c = [bkkY(d), bkkM(d)+1, bkkD(d)];
    return {list: getDayList(natal, c, 6), center: c};
  }
  if (type==='hour'){
    const d = bkkDate(center[0], center[1]-1, center[2], center[3]+delta*2);
    const c = [bkkY(d), bkkM(d)+1, bkkD(d), bkkH(d)];
    return {list: getHourList(natal, c, 6), center: c};
  }
  throw new Error('unknown type: '+type);
}

// (ตัด _test() ของ hora ออก — ฟังก์ชันทดลองส่วนตัว)

// ====================== Telegram Daily Report ======================
// ผู้รับรายงาน = คนในชีตรายชื่อดวงที่ติ๊ก telegram (ดู tgPeople_ ใน people.js)
// token/chat id ของแต่ละคนไม่อยู่ในโค้ด → อ่านจาก Script Properties TG_TOKEN_<KEY> / TG_CHAT_<KEY> (ดู tgCreds_)

// อ่าน token/chat id ของผู้รับจาก Script Properties (ไม่เก็บในโค้ด)
function tgCreds_(person){
  const k = String(person.key).toUpperCase();
  return {token: getSecret_('TG_TOKEN_' + k), chatId: getSecret_('TG_CHAT_' + k)};
}

// Telegram รับข้อความได้ไม่เกิน 4096 ตัวอักษร → ตัดเป็นหลายข้อความตามบรรทัด (แท็ก HTML อยู่ในบรรทัดเดียวกันเสมอ)
const TG_MAX_CHARS = 4000;
function splitTelegram_(text){
  const parts = [];
  let cur = '';
  String(text).split('\n').forEach(line => {
    while (line.length > TG_MAX_CHARS){ // บรรทัดเดียวยาวเกิน (ไม่ควรเกิด) → ตัดแข็ง
      if (cur){ parts.push(cur); cur = ''; }
      parts.push(line.slice(0, TG_MAX_CHARS));
      line = line.slice(TG_MAX_CHARS);
    }
    if (cur && cur.length + 1 + line.length > TG_MAX_CHARS){ parts.push(cur); cur = line; }
    else cur = cur ? cur + '\n' + line : line;
  });
  if (cur) parts.push(cur);
  return parts;
}

function sendTelegram_(text, token, chatId){
  splitTelegram_(text).forEach(part => sendTelegramOne_(part, token, chatId));
}

function sendTelegramOne_(text, token, chatId){
  const url = 'https://api.telegram.org/bot' + token + '/sendMessage';
  const payload = {
    chat_id: chatId,
    text: text,
    parse_mode: 'HTML'
  };
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  // Telegram ตอบไม่ใช่ 200 (token ผิด/ถูก revoke, chat id ผิด, ข้อความยาวเกิน) → โยน error ให้ผู้เรียกเห็น
  // ไม่ใส่ token ในข้อความ error เพราะจะโผล่ใน log และหน้าเว็บ
  const code = res.getResponseCode();
  if (code !== 200){
    throw new Error('Telegram API error ' + code + ': ' + res.getContentText().slice(0, 300));
  }
}

// สร้างรายงานสำหรับวันที่ระบุ (YYYY-MM-DD) — ถ้าว่างใช้วันนี้
function buildDailyReportForDate_(personInput, dateISO){
  const target = parseDateISO_(dateISO);
  return buildDailyReport_(personInput, target);
}

function parseDateISO_(dateISO){
  if (!dateISO || dateISO === '') return null;
  const m = dateISO.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  return bkkDate(+m[1], +m[2]-1, +m[3], 7, 0);
}

// สร้างรายงานประจำวัน — รับ personInput + targetDate (optional)
function buildDailyReport_(personInput, targetDate){
  const today = targetDate || bkkNow();
  const tY = bkkY(today), tM = bkkM(today), tD = bkkD(today);
  const TH_D = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'];
  const dayName = TH_D[bkkDay(today)];

  const natal = getNatal(personInput);
  const p = natal.pillars;
  const dayStem = p.day[0];
  const an = analyzeDayMaster(p);

  // เสาวันนี้
  const dp = pillarDay(today);
  const dStem = dp[0], dBranch = dp[1];
  const dStemE = STEM_ELEM[dStem], dBranchE = BRANCH_ELEM[dBranch];
  const god = tenGodKey(dayStem, dStem);
  const godName = god ? TEN_GOD_INFO[god].th : '';
  const godMeaning = god ? TEN_GOD_INFO[god].meaning : '';

  // เสาเดือน + เสาปี
  const yp = pillarYear(today);
  const mp = pillarMonth(today, yp[0], natal.system);

  // วัยจรปัจจุบัน
  const luck = calcLuckPillars(natal.date, personInput.gender, p.year[0], p.month, natal.system);
  const currentAge = tY - bkkY(natal.date);
  const curLuck = luck.pillars.find(lp => currentAge >= lp.ageStart && currentAge < lp.ageEnd) || luck.pillars[0];

  // ฤกษ์ยามซาฮะวันนี้ — 12 ยามตามระบบที่เลือก (ตัวเดียวกับการ์ดซาฮะบนหน้าเว็บ)
  const pad = n => String(n).padStart(2,'0');
  const saha = getSahaDay(personInput, tY+'-'+pad(tM+1)+'-'+pad(tD));

  // แยกยามดี/ยามร้าย (เรียงตามเวลา)
  const bestHours = saha.hours.filter(h => h.category === 'best' || h.category === 'second');
  const worstHours = saha.hours.filter(h => h.category === 'worst');
  const warnHours = saha.hours.filter(h => h.warningFlag);

  // Score วันนี้ (ใช้ dashboard logic)
  const dashStart = tY+'-'+pad(tM+1)+'-'+pad(tD)+'T00:00';
  const dashEnd = tY+'-'+pad(tM+1)+'-'+pad(tD)+'T23:59';
  const dayScore = findLuckyDays(personInput, 'day', dashStart, dashEnd);
  const todayItem = (dayScore.all && dayScore.all[0]) || null;
  const todayCat = todayItem ? todayItem.category : 'normal';
  const todayWarn = todayItem ? todayItem.warningFlag : false;

  // รวม topics
  const goodTopics = [];
  const badTopics = [];
  if (todayItem && todayItem.topics){
    todayItem.topics.forEach(t => {
      if (todayCat === 'best' || todayCat === 'second') goodTopics.push(t);
      else if (todayCat === 'worst') badTopics.push(t);
      else if (todayWarn) badTopics.push(t);
    });
  }

  // === สร้างข้อความ ===
  let catIcon, catLabel;
  if (todayCat === 'best')       { catIcon = '⭐'; catLabel = 'ดีที่สุด'; }
  else if (todayCat === 'second'){ catIcon = '✅'; catLabel = 'ดีรองลงมา'; }
  else if (todayCat === 'worst') { catIcon = '❌'; catLabel = 'ร้ายที่สุด'; }
  else                            { catIcon = '⚪'; catLabel = 'ปกติ'; }
  if (todayWarn){ catIcon += '⚠️'; catLabel += ' (ระวัง)'; }

  let msg = '';
  msg += '☯ <b>ซินแสหมู — รายงานดวงล่วงหน้า</b>\n';
  msg += '━━━━━━━━━━━━━━━━━\n';
  msg += '📅 วัน'+dayName+'ที่ '+tD+' '+TH_MONTHS_NAMES[tM]+' ค.ศ.'+tY+'\n';
  msg += '👤 '+personInput.name+' · อายุจีน '+(tY - bkkY(natal.date) + 1)+' ปี\n\n';

  // เสาวันนี้
  msg += '🏛️ <b>เสาวันนี้:</b> '+dp+' ('+STEM_TH[dStem]+' '+BRANCH_TH[dBranch]+')\n';
  msg += '🔮 <b>十神:</b> '+godName+' ('+god+')\n';
  msg += '💬 '+godMeaning+'\n';

  // 建除 · 神煞 ที่วันนี้กระตุ้น · 空亡 · 節氣 ที่ใกล้เข้ามา
  const dx = dayExtras(p, shenshaTargets_(p), today);
  msg += '📜 <b>建除:</b> '+dx.officer.name+' ('+dx.officer.th+') — เหมาะ: '+dx.officer.good+' · เลี่ยง: '+dx.officer.avoid+'\n';
  dx.stars.forEach(s => { msg += s.icon+' <b>'+s.key+'</b> '+s.th+' — '+s.meaning+'\n'; });
  if (dx.kong) msg += '🕳️ วันนี้ตก <b>空亡</b> ของดวง — เรื่องที่เริ่มวันนี้มักไม่เป็นรูปธรรม เลี่ยงเริ่มเรื่องใหญ่\n';
  const term = upcomingTerm_(today, 3);
  if (term) msg += '🌗 <b>節氣:</b> '+term.name+' '+term.whenLabel+' ('+term.timeLabel+') — พลังเดือนเปลี่ยน\n';
  msg += '\n';

  // ภาพรวมวันนี้
  msg += catIcon+' <b>ภาพรวมวันนี้: '+catLabel+'</b>\n\n';

  // === เรื่องที่ส่งเสริม ===
  msg += '✅ <b>เรื่องที่ส่งเสริม</b>\n';
  if (todayCat === 'best' || todayCat === 'second'){
    if (goodTopics.length){
      goodTopics.forEach(t => { msg += '  '+t.icon+' '+t.label+'\n'; });
    }
    msg += '\n💡 <b>คำแนะนำวันดี:</b>\n';
    msg += '  • เหมาะแก่การ<b>เริ่มต้นสิ่งใหม่</b> ลงทุน เซ็นสัญญา\n';
    msg += '  • พบปะผู้ใหญ่ ขอคำปรึกษา ขยายเครือข่าย\n';
    msg += '  • ตัดสินใจเรื่องสำคัญได้ด้วยความมั่นใจ\n';
    if (an.favorable.length){
      msg += '  • เสริมดวงด้วยสี: '+an.favorable.map(e => ELEM_ADVICE[e].colorText).join(', ')+'\n';
    }
  } else if (todayCat === 'normal' && !todayWarn){
    msg += '  ⚪ วันปกติ — ไม่ดีไม่ร้ายเป็นพิเศษ\n';
    msg += '\n💡 <b>คำแนะนำ:</b>\n';
    msg += '  • ทำงานตามปกติ ไม่ต้องเสี่ยงมาก\n';
    msg += '  • เลือกยามที่ดี (ดูด้านล่าง) สำหรับเรื่องสำคัญ\n';
  } else {
    msg += '  ⚪ วันนี้ไม่มีเรื่องส่งเสริมเด่น\n';
    msg += '\n💡 <b>สิ่งที่ควรทำ:</b>\n';
    msg += '  • เน้น<b>รักษาสิ่งที่มี</b> ไม่เริ่มต้นใหม่\n';
    msg += '  • ทำบุญ สวดมนต์ สมาธิ เพื่อเสริมพลังบวก\n';
    if (an.favorable.length){
      msg += '  • สวมใส่สี: '+an.favorable.map(e => ELEM_ADVICE[e].colorText).join(', ')+'\n';
    }
    msg += '  • เลือก<b>ยามดี</b> (ดูด้านล่าง) สำหรับกิจกรรมสำคัญ\n';
  }
  msg += '\n';

  // === เรื่องที่ระวัง ===
  msg += '❌ <b>เรื่องที่ระวัง</b>\n';
  if (todayCat === 'worst' || todayWarn){
    if (badTopics.length){
      badTopics.forEach(t => { msg += '  '+t.icon+' '+t.label+'\n'; });
    }
    // คำแนะนำเฉพาะ 十神
    msg += '\n🛡️ <b>วิธีแก้/ลดผลกระทบ:</b>\n';
    if (god === '劫財'){
      msg += '  • ระวังเรื่อง<b>เงิน</b> ไม่ให้ยืม ไม่ลงทุนใหม่\n';
      msg += '  • ระวังคนใกล้ชิดหยิบยืม/ขอส่วนแบ่ง\n';
      msg += '  • เก็บรักษาทรัพย์ ไม่ใช้จ่ายฟุ่มเฟือย\n';
    } else if (god === '七殺'){
      msg += '  • ระวังเรื่อง<b>อำนาจ/คู่แข่ง</b> หลีกเลี่ยงการขัดแย้ง\n';
      msg += '  • อ่อนน้อมถ่อมตน ไม่ท้าทายผู้มีอำนาจ\n';
      msg += '  • วางแผนรับมือมากกว่าโจมตี\n';
    } else if (god === '傷官'){
      msg += '  • ระวัง<b>คำพูด</b> อาจทำให้เสียหาย\n';
      msg += '  • คิดก่อนพูด หลีกเลี่ยงการวิจารณ์\n';
      msg += '  • ใช้ความคิดสร้างสรรค์ในทางที่ดี\n';
    } else if (god === '偏印'){
      msg += '  • ระวัง<b>ความคิดมาก</b>เกินไป อาจวิตกกังวล\n';
      msg += '  • ไม่ตัดสินใจจากอารมณ์ ขอคำปรึกษาคนรอบข้าง\n';
    } else {
      msg += '  • ชะลอเรื่องสำคัญไว้ก่อน ถ้าเลื่อนได้\n';
      msg += '  • ระมัดระวังเรื่องการเงินและสัญญา\n';
      msg += '  • เลี่ยงการทะเลาะ/เผชิญหน้า\n';
    }
    if (an.unfavorable.length){
      msg += '  • เลี่ยงสี: '+an.unfavorable.map(e => ELEM_ADVICE[e].colorText).join(', ')+'\n';
    }
  } else {
    msg += '  ⚪ ไม่มีเรื่องร้ายเด่นวันนี้\n';
  }
  msg += '\n';

  // === ฤกษ์ยามซาฮะ ===
  msg += '🕐 <b>ฤกษ์ยามซาฮะวันนี้</b>\n';
  msg += '━━━━━━━━━━━━━━━━━\n';

  if (bestHours.length){
    msg += '⭐ <b>ยามดี:</b>\n';
    bestHours.forEach(h => {
      const m = (h.dateLabel||'').match(/^(\d+)-(\d+)/);
      const timeStr = m ? m[0]+' น.' : h.dateLabel;
      const topicStr = (h.topics||[]).map(t => t.icon).join('');
      msg += '  ✅ '+timeStr+' '+h.jiazi+' ('+h.godTh+') '+topicStr+'\n';
    });
    msg += '\n';
  }

  if (worstHours.length){
    msg += '❌ <b>ยามร้าย:</b>\n';
    worstHours.forEach(h => {
      const m = (h.dateLabel||'').match(/^(\d+)-(\d+)/);
      const timeStr = m ? m[0]+' น.' : h.dateLabel;
      const topicStr = (h.topics||[]).map(t => t.icon).join('');
      msg += '  ❌ '+timeStr+' '+h.jiazi+' ('+h.godTh+') '+topicStr+'\n';
    });
    msg += '\n';
  }

  if (warnHours.length){
    msg += '⚠️ <b>ยามระวัง:</b>\n';
    warnHours.forEach(h => {
      const m = (h.dateLabel||'').match(/^(\d+)-(\d+)/);
      const timeStr = m ? m[0]+' น.' : h.dateLabel;
      msg += '  ⚠️ '+timeStr+' '+h.jiazi+' ('+h.godTh+')\n';
    });
    msg += '\n';
  }

  // สรุปยาม
  const normalCount = 12 - bestHours.length - worstHours.length;
  msg += '📊 สรุป: ⭐'+bestHours.length+' ยามดี · ❌'+worstHours.length+' ยามร้าย · ⚪'+normalCount+' ปกติ\n\n';

  // === บริบท ===
  msg += '📌 <b>บริบทปัจจุบัน</b>\n';
  msg += '  วัยจร: '+curLuck.pillar+' (อายุ '+curLuck.ageStart+'-'+curLuck.ageEnd+')\n';
  msg += '  ปีจร: '+yp+' · เดือนจร: '+mp+'\n';
  msg += '  เสาวัน: '+dp+'\n\n';

  msg += '☯ <i>ซินแสหมู — ตั้งดวงจีน</i>';

  return msg;
}

// ส่งรายงานประจำวัน — เรียกจาก trigger ทุก 3 ทุ่ม (รายงานดวงวันพรุ่งนี้) (ส่งทุกคน)
// รอบ 1 ส่งรายงานปกติให้ครบทุกคนก่อน · รอบ 2 แนบคำอ่าน AI (reading.js) — AI ช้า/ล้มจึงไม่กระทบรายงานปกติ
// AI หยุดเรียกเมื่อใช้เวลาเกิน TG_AI_BUDGET_MS เพื่อไม่ชนเพดาน 6 นาทีของ Apps Script
const TG_AI_BUDGET_MS = 4.5 * 60 * 1000;
function sendDailyReport(){
  const t0 = Date.now();
  // คำนวณ "พรุ่งนี้" ใน Bangkok timezone
  const now = bkkNow();
  const tomorrow = bkkDate(bkkY(now), bkkM(now), bkkD(now) + 1, 7, 0);

  const ok = [];
  tgPeople_().forEach(person => {
    try {
      const msg = buildDailyReport_(person.input, tomorrow);
      const creds = tgCreds_(person);
      sendTelegram_(msg, creds.token, creds.chatId);
      // คืนวันอาทิตย์ (พรุ่งนี้วันจันทร์) ส่งสรุปทั้งสัปดาห์เป็นข้อความแยก
      if (bkkDay(tomorrow) === 1) sendTelegram_(buildWeeklySummary_(person.input, tomorrow), creds.token, creds.chatId);
      Logger.log('✅ Sent tomorrow report to ' + person.input.name);
      ok.push({person, creds});
    } catch(e){
      Logger.log('❌ Error sending to ' + person.input.name + ': ' + e.message);
    }
  });

  const off = tgAIOff_();
  if (off){ if (ok.length) Logger.log('ℹ️ ไม่ได้แนบคำอ่าน AI: ' + off); return; }
  ok.forEach(({person, creds}) => {
    const r = sendTgReadings_(person, tomorrow, creds, t0 + TG_AI_BUDGET_MS);
    if (r.sent.length) Logger.log('🤖 Sent AI reading (' + r.sent.join(', ') + ') to ' + person.input.name);
    if (r.failed.length) Logger.log('❌ AI reading failed for ' + person.input.name + ': ' + r.failed.join('; '));
    if (r.skipped.length) Logger.log('⏱️ AI reading skipped (time budget) for ' + person.input.name + ': ' + r.skipped.join(', '));
  });
}

// ตรวจสอบและสร้าง trigger อัตโนมัติ (ถ้ายังไม่มี)
function ensureDailyTrigger_(){
  try {
    const triggers = ScriptApp.getProjectTriggers();
    const exists = triggers.some(t => t.getHandlerFunction() === 'sendDailyReport');
    if (!exists){
      ScriptApp.newTrigger('sendDailyReport')
        .timeBased()
        .everyDays(1)
        .atHour(21)
        .nearMinute(0)
        .inTimezone('Asia/Bangkok')
        .create();
      Logger.log('✅ Auto-created daily trigger: 21:00 (9PM) Bangkok time');
    }
  } catch(e){
    // ถ้าไม่มีสิทธิ์สร้าง trigger (ยังไม่ authorize) ข้ามไปก่อน
    Logger.log('⚠️ Cannot auto-create trigger: ' + e.message);
  }
}

// ตั้ง trigger ด้วยมือ (ลบเก่า + สร้างใหม่)
function setupDailyTrigger(){
  // ลบ trigger เก่า (ถ้ามี)
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    if (t.getHandlerFunction() === 'sendDailyReport') ScriptApp.deleteTrigger(t);
  });
  // สร้าง trigger ใหม่: ทุกวัน 21:00-21:59 Bangkok time
  ScriptApp.newTrigger('sendDailyReport')
    .timeBased()
    .everyDays(1)
    .atHour(21)
    .nearMinute(0)
    .inTimezone('Asia/Bangkok')
    .create();
  Logger.log('✅ Daily trigger created: 21:00 (9PM) Bangkok time');
}

// ทดสอบส่ง report ทันที (ทุกคน)
function testDailyReport(){
  sendDailyReport();
}

// ส่งรายงานสำหรับวันที่ระบุ — เรียกจาก frontend
// personKey = key ในชีตรายชื่อดวง | 'all' · withAI = true → แนบคำอ่าน AI แบบเดียวกับ trigger (ไม่ส่ง = ไม่แนบ)
// คืน 'OK' หรือ 'OK — <หมายเหตุคำอ่าน AI>' (รายงานปกติส่งสำเร็จแล้ว แต่ AI ส่งไม่ครบ/ไม่ได้แนบ)
function sendDailyReportForDate(personKey, dateISO, withAI){
  const t0 = Date.now();
  const people = tgPeople_();
  const targets = personKey === 'all' ? people : people.filter(p => p.key === personKey);
  if (!targets.length) throw new Error('ไม่พบข้อมูลคน: ' + personKey);
  const errors = [];
  const ok = [];
  // วันที่รายงาน (ว่าง = วันนี้) — ใช้ร่วมกับคำอ่าน AI
  const target = parseDateISO_(dateISO) || bkkDate(bkkY(bkkNow()), bkkM(bkkNow()), bkkD(bkkNow()), 7, 0);
  targets.forEach(person => {
    try {
      const msg = buildDailyReportForDate_(person.input, dateISO);
      const creds = tgCreds_(person);
      sendTelegram_(msg, creds.token, creds.chatId);
      // เลือกวันจันทร์ → ส่งสรุปสัปดาห์ด้วย (เหมือนรายงานคืนวันอาทิตย์)
      if (parseDateISO_(dateISO) && bkkDay(target) === 1) sendTelegram_(buildWeeklySummary_(person.input, target), creds.token, creds.chatId);
      ok.push({person, creds});
    } catch(e){
      errors.push(person.input.name + ': ' + (e.message || String(e)));
    }
  });
  if (errors.length) throw new Error('ส่งไม่สำเร็จ: ' + errors.join('; '));
  if (withAI !== true) return 'OK';
  const off = tgAIOff_();
  if (off) return 'OK — ไม่ได้แนบคำอ่าน AI: ' + off;
  const notes = [];
  ok.forEach(({person, creds}) => {
    const r = sendTgReadings_(person, target, creds, t0 + TG_AI_BUDGET_MS);
    if (r.failed.length) notes.push(person.input.name + ' AI ไม่สำเร็จ: ' + r.failed.join('; '));
    if (r.skipped.length) notes.push(person.input.name + ' ข้าม (หมดเวลา): ' + r.skipped.join(', '));
  });
  return notes.length ? 'OK — ' + notes.join(' · ') : 'OK';
}
