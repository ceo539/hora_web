// ตัวคำนวณดวงในเบราว์เซอร์ (engine/hora.js) ต้องทำงานได้โดยไม่มีบริการของ Apps Script และให้ผลเท่ากับ hora
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {browserBundle, loadHora} from '../tools/lib.mjs';

const engine = () => {
  const ctx = vm.createContext({});   // ไม่มี window/console/Apps Script เลย
  vm.runInContext(browserBundle() + '\nthis.HoraLib = HoraLib;', ctx);
  return ctx.HoraLib();
};
const plain = x => JSON.parse(JSON.stringify(x));

test('chart ได้ 4 เสา ข้อมูลครบสำหรับหน้าเว็บ และตรงกับ hora ทั้ง 2 ระบบ', () => {
  const L = engine(), h = loadHora();
  const people = [
    {birthDate: '2000-02-04', birthTime: '12:00', gender: 'หญิง'},
    {birthDate: '1975-07-15', birthTime: '23:30', gender: 'ชาย'},
    {birthDate: '2024-12-31', birthTime: '', gender: 'ชาย'}
  ];
  for (const p of people) for (const system of ['majo', 'standard']) {
    const c = plain(L.chart({...p, system}));
    assert.deepEqual(c, plain(h.get('apiChart')({...p, system})));
    assert.match(c.eightChars, /^(\S\S ){3}\S\S$/);
    for (const k of ['year', 'month', 'day', 'hour']) {
      const x = c.pillars[k];
      ['stem', 'branch', 'stemElem', 'branchElem', 'stemTh', 'animalTh', 'godTh'].forEach(f => assert.ok(x[f], k + '.' + f));
      assert.ok(x.hidden.length >= 1);
      assert.ok(x.nayin.th);
    }
    assert.ok(c.dayMaster.seasonal.state);
    assert.equal(c.elements.reduce((s, e) => s + e.pct, 0) > 90, true);
  }
  assert.equal(L.chart(people[2]).person.timeKnown, false);
});

test('ผลไม่ขึ้นกับ timezone ของเครื่องผู้ใช้', () => {
  const p = {birthDate: '1990-01-05', birthTime: '00:30', gender: 'ชาย'};
  const old = process.env.TZ;
  try {
    process.env.TZ = 'Asia/Bangkok';
    const a = engine().chart(p).eightChars;
    process.env.TZ = 'America/Los_Angeles';
    const b = engine().chart(p).eightChars;
    process.env.TZ = 'UTC';
    const c = engine().chart(p).eightChars;
    assert.equal(a, b);
    assert.equal(a, c);
  } finally {
    if (old === undefined) delete process.env.TZ; else process.env.TZ = old;
  }
});

test('วันเกิดผิด → error ภาษาไทย', () => {
  assert.throws(() => engine().chart({birthDate: '1800-01-01'}), /วันเกิดไม่ถูกต้อง/);
});

test('libraryKeys ในเบราว์เซอร์: ชิ้นคำอ่านที่ตรงกับดวง ทุก key มีจริงและทำ slug ได้', async () => {
  const {dataUrl} = await import('../site/slug.js');
  const L = engine(), S = loadHora().get('LIB_SETS');
  const c = L.chart({birthDate: '1990-05-15', birthTime: '08:30', gender: 'ชาย'});
  const keys = plain(L.libraryKeys(c, 2026));
  const sets = new Set(keys.map(k => k.set));
  for (const s of ['dm', 'dm-season', 'day-pillar', 'god-pos', 'yongshen', 'nayin', 'luck', 'flow-year']) assert.ok(sets.has(s), s);
  for (const k of keys) {
    assert.ok(S[k.set].items().includes(k.key), k.set + ' ' + k.key);
    assert.match(dataUrl(k.set, k.key), /^data\/[a-z-]+\/[a-z0-9-]+\.json$/);
  }
  assert.ok(keys.some(k => k.key === '流年:' + c.pillars.day.stem + '@丙午'));
});

test('phone ในเบราว์เซอร์ = analyzePhone ของ hora · มีดวง = เทียบธาตุกับดวง', () => {
  const L = engine(), h = loadHora();
  const person = {birthDate: '1988-03-09', birthTime: '07:15', gender: 'หญิง'};
  const r = plain(L.phone('081-234-5678', person));
  assert.deepEqual(r, plain(h.ctx.analyzePhone('0812345678', h.get('apiNormalizePerson_')(person).input)));
  assert.equal(r.digits, '12345678');
  assert.ok(r.bazi && r.bazi.verdict && r.bazi.fit.stars >= 0 && r.bazi.fit.stars <= 5);
  assert.equal(L.phone('0899999999').bazi, null);
  // ทุกคู่เลขที่เครื่องมือขอคำอ่าน มีอยู่ในชุด phone
  const keys = new Set(h.get('LIB_SETS').phone.items());
  r.predictions.forEach(p => assert.ok(keys.has('เลข' + p.key), p.key));
  assert.throws(() => L.phone('12345'), /อย่างน้อย 8 หลัก/);
});

test('relation ในเบราว์เซอร์: key ของคำอ่านความเข้ากันมีจริงในชุด compat-dm / compat-zod', () => {
  const L = engine(), h = loadHora(), S = h.get('LIB_SETS');
  const dm = new Set(S['compat-dm'].items()), zod = new Set(S['compat-zod'].items());
  const ORDER = '子丑寅卯辰巳午未申酉戌亥';   // เหมือน site/match.js
  const r = plain(L.relation({birthDate: '1990-05-12', birthTime: '08:00', gender: 'ชาย', name: 'คุณ'}, {birthDate: '1993-11-03', gender: 'หญิง', name: 'อีกฝ่าย'}));
  assert.ok(dm.has(r.a.dayStem + '>' + r.b.dayStem) && dm.has(r.b.dayStem + '>' + r.a.dayStem));
  const [x, y] = [r.a.yearBranch, r.b.yearBranch].sort((p, q) => ORDER.indexOf(p) - ORDER.indexOf(q));
  assert.ok(zod.has(x + '×' + y));
  assert.match(r.compare.bIntoA, /^อีกฝ่าย .+ คุณ/);
  assert.ok(r.compare.score >= 0 && r.compare.score <= 100);
});
