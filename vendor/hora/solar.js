/**
 * solar.js — คำนวณ 24 節氣 (solar terms) ด้วยดาราศาสตร์จริง แทนตารางวันที่ตายตัวที่เคยใช้ใน code.js
 *
 * 節氣 คือขณะที่ "ลองจิจูดปรากฏเชิงสุริยวิถีของดวงอาทิตย์" (apparent geocentric ecliptic longitude)
 * เท่ากับพหุคูณของ 15° — 春分 = 0°, 清明 = 15°, … 冬至 = 270°, 小寒 = 285°, 立春 = 315°
 *
 * วิธีคำนวณ
 *   - ตำแหน่งดวงอาทิตย์: Meeus, Astronomical Algorithms (2nd ed.) บทที่ 25 แบบ "low accuracy"
 *     (ลองจิจูดเฉลี่ย L0, mean anomaly M, equation of center C, aberration, nutation)
 *     + พจน์รบกวนรายคาบ 13 พจน์ใหญ่สุดจากอนุกรม VSOP87 ที่วิธี low accuracy ตัดทิ้ง
 *     (ดวงจันทร์ ดาวพฤหัส ดาวศุกร์ ฯลฯ) ซึ่งลดความคลาดเคลื่อนจาก ~10 นาที เหลือ ~1–2 นาที
 *   - ΔT (TT − UT): พหุนามรายช่วงของ Espenak & Meeus (NASA Eclipse) แม่นระดับไม่กี่วินาทีช่วง 1900–2100
 *   - หาขณะเวลาด้วย Newton iteration บน Julian Ephemeris Day แล้วแปลง TT → UT → Date
 *
 * ความแม่น: เทียบกับเวลาที่ประกาศ (USNO / หอดูดาวฮ่องกง) ปี 2000–2026 ทุกจุดคลาดเคลื่อน < 2 นาที
 *   (RMS ≈ 1 นาที) ใช้ได้ดีช่วง ค.ศ. 1900–2100 — ข้อกำหนดของแอปคือ ±20 นาที
 *
 * ทำงานด้วย Julian Day / มิลลิวินาที UTC ล้วน ๆ ไม่พึ่ง timezone ของเครื่อง ไม่ parse string
 * ทุกฟังก์ชันคืนค่า Date ที่เป็น "ขณะเวลา UTC" — ผู้เรียกต้องแปลงเป็นเวลาไทยเองด้วย bkkY()/bkkD()/…
 * และห้ามส่ง Date ตรง ๆ ไป frontend (google.script.run ไม่รองรับ)
 *
 * ชื่อ global ในไฟล์นี้นำหน้าด้วย SOLAR_ / SUN_ / jd… เพื่อไม่ชนกับค่าคงที่ใน code.js
 */

// ====================== ค่าคงที่ ======================
const SOLAR_J2000 = 2451545.0;              // JD ของ J2000.0 (1 ม.ค. 2000 12:00 TT)
const SOLAR_JD_UNIX_EPOCH = 2440587.5;      // JD ของ 1 ม.ค. 1970 00:00 UTC
const SOLAR_DAYS_PER_DEG = 365.2422 / 360;  // ดวงอาทิตย์เคลื่อนเฉลี่ย ≈ 1.0146 วัน/องศา (ใช้ประมาณค่าเริ่มต้น)
const SOLAR_RAD = Math.PI / 180;

// นิยาม 24 節氣 เรียงตามเวลาในปีปฏิทิน (小寒 ม.ค. … 冬至 ธ.ค.)
//   lon    = ลองจิจูดดวงอาทิตย์ (องศา)
//   kind   = '節' (12 ตัวที่เริ่มเดือนในระบบมาตรฐาน) / '中' (12 中氣 ที่เริ่มเดือนในระบบตัดเดือนที่ 中氣)
//   branch = ราศีเดือนที่ 節氣 นั้นเริ่ม
const SOLAR_TERM_DEFS = [
  {name:'小寒', lon:285, kind:'節', branch:'丑'}, {name:'大寒', lon:300, kind:'中', branch:'丑'},
  {name:'立春', lon:315, kind:'節', branch:'寅'}, {name:'雨水', lon:330, kind:'中', branch:'寅'},
  {name:'驚蟄', lon:345, kind:'節', branch:'卯'}, {name:'春分', lon:0,   kind:'中', branch:'卯'},
  {name:'清明', lon:15,  kind:'節', branch:'辰'}, {name:'穀雨', lon:30,  kind:'中', branch:'辰'},
  {name:'立夏', lon:45,  kind:'節', branch:'巳'}, {name:'小滿', lon:60,  kind:'中', branch:'巳'},
  {name:'芒種', lon:75,  kind:'節', branch:'午'}, {name:'夏至', lon:90,  kind:'中', branch:'午'},
  {name:'小暑', lon:105, kind:'節', branch:'未'}, {name:'大暑', lon:120, kind:'中', branch:'未'},
  {name:'立秋', lon:135, kind:'節', branch:'申'}, {name:'處暑', lon:150, kind:'中', branch:'申'},
  {name:'白露', lon:165, kind:'節', branch:'酉'}, {name:'秋分', lon:180, kind:'中', branch:'酉'},
  {name:'寒露', lon:195, kind:'節', branch:'戌'}, {name:'霜降', lon:210, kind:'中', branch:'戌'},
  {name:'立冬', lon:225, kind:'節', branch:'亥'}, {name:'小雪', lon:240, kind:'中', branch:'亥'},
  {name:'大雪', lon:255, kind:'節', branch:'子'}, {name:'冬至', lon:270, kind:'中', branch:'子'}
];

// พจน์รบกวนรายคาบจากอนุกรม VSOP87 (Earth, L0) ที่ Meeus แบบ low accuracy ตัดทิ้ง — 13 พจน์ที่ใหญ่สุด
// รูปแบบ [แอมพลิจูด (1e-8 เรเดียน), เฟส (เรเดียน), อัตรา (เรเดียน/สหัสวรรษจูเลียน)] → บวกเข้าลองจิจูดเป็น A·cos(B + C·τ)
// ได้แก่ ดาวพฤหัส (คาบ 399 วัน) พจน์คาบยาว (~1,800 ปี) ดวงจันทร์ (29.5 วัน) ดาวศุกร์ (292/584 วัน) ฯลฯ
const SUN_PERIODIC_TERMS = [
  [3497, 2.7441, 5753.3849], [3418, 2.8289, 3.5231], [3136, 3.6277, 77713.7715], [2676, 4.4181, 7860.4194],
  [2343, 6.1352, 3930.2097], [1324, 0.7425, 11506.7698], [1273, 2.0371, 529.6910], [1199, 1.1096, 1577.3435],
  [990, 5.233, 5884.927], [902, 2.045, 26.298], [857, 3.508, 398.149], [780, 1.179, 5223.694], [753, 2.533, 5507.553]
];

// cache ระดับโมดูล — solarTerms()/monthBoundaries() ถูกเรียกซ้ำมากตอนค้นฤกษ์หลายร้อยวัน
const SOLAR_TERMS_CACHE = new Map();      // year → array 24 ตัว (instance เดิมเสมอ)
const MONTH_BOUNDARIES_CACHE = new Map(); // kind + year → array 36 ตัว (3 ปี)

// ====================== เครื่องมือ: Julian Day / มุม ======================
function jdFromUtcMs(ms){ return ms / 86400000 + SOLAR_JD_UNIX_EPOCH; }
function utcMsFromJd(jd){ return (jd - SOLAR_JD_UNIX_EPOCH) * 86400000; }

// JD ของวันปฏิทินเกรกอเรียน (Meeus 7.1) — day เป็นทศนิยมได้ (20.5 = วันที่ 20 เที่ยง UT)
function jdFromGregorian(year, month, day){
  if (month <= 2){ year -= 1; month += 12; }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

function normDeg360(x){ return ((x % 360) + 360) % 360; }   // → [0, 360)
function normDeg180(x){ return normDeg360(x + 180) - 180; }  // → [-180, 180)
function sinDeg(x){ return Math.sin(x * SOLAR_RAD); }

// ====================== ΔT = TT − UT (วินาที) ======================
// พหุนามรายช่วงของ Espenak & Meeus (NASA Eclipse "Polynomial Expressions for Delta T")
// ช่วง 2005–2050 เป็นค่าพยากรณ์ สูงกว่าค่าจริงปี 2020s ราว 5 วินาที — เล็กมากเมื่อเทียบกับความแม่นที่ต้องการ
// นอกช่วง 1860–2150 ใช้พาราโบลาระยะยาว −20 + 32u² (หยาบ แต่ไฟล์นี้ตั้งใจใช้กับ ค.ศ. 1900–2100)
function deltaT(jd){
  const y = 2000 + (jd - SOLAR_J2000) / 365.25;  // ปีทศนิยม
  let t;
  if (y < 1860 || y >= 2150){ const u = (y - 1820) / 100; return -20 + 32 * u * u; }
  if (y < 1900){ t = y - 1860; return 7.62 + 0.5737 * t - 0.251754 * t * t + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174; }
  if (y < 1920){ t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
  if (y < 1941){ t = y - 1920; return 21.20 + 0.84493 * t - 0.076100 * t * t + 0.0020936 * t ** 3; }
  if (y < 1961){ t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547; }
  if (y < 1986){ t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718; }
  if (y < 2005){ t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
  if (y < 2050){ t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
  return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
}

// ====================== ตำแหน่งดวงอาทิตย์ ======================
// ลองจิจูดปรากฏของดวงอาทิตย์ (องศา 0–360) ณ Julian Ephemeris Day (TT) — Meeus บท 25 + พจน์รบกวน
function sunApparentLongitude(jde){
  const T = (jde - SOLAR_J2000) / 36525;  // ศตวรรษจูเลียนจาก J2000.0 (TT)
  // ลองจิจูดเฉลี่ย L0 (25.2) และ mean anomaly M (25.3)
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  // equation of center C: ผลของวงโคจรรี → ลองจิจูดจริง (true longitude) = L0 + C
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinDeg(M)
          + (0.019993 - 0.000101 * T) * sinDeg(2 * M)
          + 0.000289 * sinDeg(3 * M);
  // ลองจิจูดปรากฏ = จริง − aberration (0.00569°) − nutation (0.00478°·sin Ω), Ω = ลองจิจูดโหนดขึ้นของดวงจันทร์
  const omega = 125.04 - 1934.136 * T;
  let lon = L0 + C - 0.00569 - 0.00478 * sinDeg(omega);
  // nutation พจน์รองอีก 2 พจน์ (Meeus บท 22): −1.32″·sin 2L0 + 0.21″·sin 2Ω
  lon += -0.000367 * sinDeg(2 * L0) + 0.0000583 * sinDeg(2 * omega);
  // พจน์รบกวนรายคาบ VSOP87 (τ = สหัสวรรษจูเลียน) — รวมเป็นเรเดียนแล้วแปลงเป็นองศา
  const tau = T / 10;
  let pert = 0;
  for (let i = 0; i < SUN_PERIODIC_TERMS.length; i++){
    const term = SUN_PERIODIC_TERMS[i];
    pert += term[0] * Math.cos(term[1] + term[2] * tau);
  }
  lon += pert * 1e-8 / SOLAR_RAD;
  return normDeg360(lon);
}

// ====================== ขณะเวลาของ 節氣 ======================
// Date (UTC instant) ที่ลองจิจูดดวงอาทิตย์ = lonDeg (0, 15, …, 345) ในปี ค.ศ. year
// "ปี" = ปีปฏิทินเกรกอเรียนที่ 節氣 นั้นเกิด: solarTermInstant(2024, 315) = 立春 ต้น ก.พ. 2024,
// solarTermInstant(2024, 285) = 小寒 ต้น ม.ค. 2024, solarTermInstant(2024, 270) = 冬至 ปลาย ธ.ค. 2024
function solarTermInstant(year, lonDeg){
  if (!Number.isInteger(year)) throw new Error('solarTermInstant: year ต้องเป็นปี ค.ศ. จำนวนเต็ม ได้ ' + year);
  if (typeof lonDeg !== 'number' || !isFinite(lonDeg)) throw new Error('solarTermInstant: lonDeg ต้องเป็นตัวเลข ได้ ' + lonDeg);
  const target = normDeg360(lonDeg);
  // ค่าเริ่มต้น: 春分 (0°) ≈ 20 มี.ค. 12:00 UT ของปีนั้น แล้วเลื่อนตามองศา
  // องศา 285–359 (小寒 … 驚蟄) อยู่ "ก่อน" 春分 ของปีเดียวกัน → offset ติดลบ (ช่วง [-75, 285))
  const offsetDeg = normDeg360(target + 75) - 75;
  let jde = jdFromGregorian(year, 3, 20.5) + offsetDeg * SOLAR_DAYS_PER_DEG;
  // Newton iteration: jde ← jde − Δλ / (dλ/dt) โดย Δλ ปรับให้อยู่ใน [-180, 180)
  // และ dλ/dt (≈ 0.95–1.02 องศา/วัน) หาจาก central difference ±0.5 วัน → ลู่เข้าภายใน 3–4 รอบ
  for (let i = 0; i < 8; i++){
    const diff = normDeg180(sunApparentLongitude(jde) - target);
    if (Math.abs(diff) < 1e-9) break;
    const rate = normDeg180(sunApparentLongitude(jde + 0.5) - sunApparentLongitude(jde - 0.5));
    jde -= diff / rate;
  }
  const residual = normDeg180(sunApparentLongitude(jde) - target);
  if (Math.abs(residual) >= 0.0001){
    throw new Error('solarTermInstant(' + year + ', ' + lonDeg + ') ไม่ลู่เข้า: เหลือ ' + residual + '°');
  }
  // TT → UT (ลบ ΔT) แล้ว JD → มิลลิวินาที UTC → Date
  const jdUt = jde - deltaT(jde) / 86400;
  return new Date(Math.round(utcMsFromJd(jdUt)));
}

// รายการ 節氣 ทั้ง 24 ของปี ค.ศ. year เรียงตามเวลา (小寒 ม.ค. … 冬至 ธ.ค.)
// แต่ละตัว: {name:'立春', lon:315, kind:'節'|'中', branch:'寅', date:Date} — cache ต่อปี คืน array ตัวเดิมเสมอ
function solarTerms(year){
  let list = SOLAR_TERMS_CACHE.get(year);
  if (!list){
    list = SOLAR_TERM_DEFS.map(d => ({name:d.name, lon:d.lon, kind:d.kind, branch:d.branch, date:solarTermInstant(year, d.lon)}));
    SOLAR_TERMS_CACHE.set(year, list);
  }
  return list;
}

// ====================== ขอบเขตเดือน BaZi ======================
function solarCheckKind_(kind){
  if (kind !== '節' && kind !== '中') throw new Error("kind ต้องเป็น '節' (มาตรฐาน) หรือ '中' (ระบบตัดเดือนที่ 中氣) ได้ " + kind);
}

// ขอบเขตเดือนที่ใช้ตัดเดือน BaZi: array ของ {name, branch, date} เฉพาะ kind ที่ขอ ('節' หรือ '中')
// ครอบคลุม 3 ปี (year-1, year, year+1) เรียงตามเวลา → ผู้เรียกหา "ขอบเขตล่าสุดที่ ≤ date" ได้แม้ใกล้รอยต่อปี
function monthBoundaries(year, kind){
  solarCheckKind_(kind);
  const key = kind + year;
  let list = MONTH_BOUNDARIES_CACHE.get(key);
  if (!list){
    list = [];
    for (let y = year - 1; y <= year + 1; y++){
      solarTerms(y).forEach(t => { if (t.kind === kind) list.push({name:t.name, branch:t.branch, date:t.date}); });
    }
    MONTH_BOUNDARIES_CACHE.set(key, list);
  }
  return list;
}

// มิลลิวินาที UTC จาก Date (หรือตัวเลข) — ไม่ใช้ instanceof เพราะ Date อาจมาจากคนละ realm (เช่น vm sandbox ใน test)
function solarTimeMs_(date){
  const t = typeof date === 'number' ? date : (date && typeof date.getTime === 'function' ? date.getTime() : NaN);
  if (!isFinite(t)) throw new Error('ต้องส่ง Date ที่ถูกต้อง ได้ ' + date);
  return t;
}

// ขอบเขตล่าสุดที่เกิดก่อนหรือเท่ากับ date ของ kind ที่ขอ → {name, branch, date}
// ใช้ปี UTC ของ date ค้นใน monthBoundaries (ครอบคลุมปีก่อน/หลังด้วย จึงถูกต้องแม้ 2 ม.ค. → 大雪/冬至 ปีก่อน)
function boundaryBefore(date, kind){
  const t = solarTimeMs_(date);
  const list = monthBoundaries(new Date(t).getUTCFullYear(), kind);
  let found = null;
  for (let i = 0; i < list.length; i++){
    if (list[i].date.getTime() <= t) found = list[i];
    else break;
  }
  return found;
}

// ขอบเขตถัดไปที่เกิดหลัง date (มากกว่าอย่างเคร่งครัด) ของ kind ที่ขอ → {name, branch, date}
function boundaryAfter(date, kind){
  const t = solarTimeMs_(date);
  const list = monthBoundaries(new Date(t).getUTCFullYear(), kind);
  for (let i = 0; i < list.length; i++){
    if (list[i].date.getTime() > t) return list[i];
  }
  return null;
}
