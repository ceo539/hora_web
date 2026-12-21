// นำเข้าคำอ่านจาก CSV ที่ดาวน์โหลดจากชีตคลังคำอ่านของ hora
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {parseCsv, importCsv} from '../tools/import-csv.mjs';
import {readContent} from '../tools/lib.mjs';

const HEAD = 'key,title,status,text,model,tokens,chars,continued,seconds,attempts,updated,error,facts,reviewed';

test('parseCsv: ช่องที่มีคอมมา เครื่องหมายคำพูด ขึ้นบรรทัดใหม่ และ BOM', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, y","บรรทัด 1\nบรรทัด ""2"""\n\n'), [['a', 'b'], ['x, y', 'บรรทัด 1\nบรรทัด "2"']]);
});

test('รับเฉพาะ done/cut ที่มีข้อความ · ไม่ทับของเดิมเว้นแต่ --force · แยกชุดจากรูปแบบ key', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hora-web-'));
  const csv = [HEAD,
    '甲-子,ชื่อ,done,"**1. ภาพรวม**\nข้อความ, มีคอมมา",base,1657,4948,0,24,1,2026-12-21 9:16,,ข้อเท็จจริง,ตรวจแล้ว',
    '甲-丑,ชื่อ,pending,,,,,,,0,,,,',
    '甲-寅,ชื่อ,error,ข้อความ,,,,,,3,,boom,,',
    '甲子,日柱,cut,ยาวมาก,base,3000,9000,3,180,1,2026-12-21 9:20,,,',
    'ไม่ใช่,x,done,y,,,,,,,,,,'].join('\n');
  let s = importCsv(csv, {dir});
  assert.deepEqual({...s, sets: {...s.sets}}, {added: 2, skipped: 0, ignored: 3, sets: {'dm-season': 1, 'day-pillar': 1}});
  const e = readContent('dm-season', dir)['甲-子'];
  assert.equal(e.text, '**1. ภาพรวม**\nข้อความ, มีคอมมา');
  assert.equal(e.tokens, 1657);
  assert.equal(e.reviewed, true);
  assert.equal(readContent('day-pillar', dir)['甲子'].status, 'cut');
  assert.match(readContent('day-pillar', dir)['甲子'].facts, /納音/, 'ไม่มี facts ใน CSV → คำนวณให้');

  s = importCsv(csv.replace('ข้อความ, มีคอมมา', 'ใหม่'), {dir});
  assert.equal(s.skipped, 2);
  assert.match(readContent('dm-season', dir)['甲-子'].text, /มีคอมมา/);
  importCsv(csv.replace('ข้อความ, มีคอมมา', 'ใหม่'), {dir, force: true});
  assert.match(readContent('dm-season', dir)['甲-子'].text, /ใหม่/);

  assert.throws(() => importCsv('a,b\n1,2', {dir}), /ไม่มีคอลัมน์ key/);
});

test('ชุดโมดูล: แยกชุดจาก key ได้ทุกชุด (流年 · คู่เลข · 刑沖合害)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hora-web-'));
  const csv = [HEAD,
    '流年:甲@丙午,ปี,done,ปีนี้ดี,base,1,1,0,1,1,,,,',
    'เลข26,คู่เลข,done,คู่ดี,base,1,1,0,1,1,,,,',
    '沖:子午@年日,ชง,done,ปะทะ,base,1,1,0,1,1,,,,',
    '沖:子子@年日,ไม่มีจริง,done,x,,,,,,,,,,'].join('\n');
  const s = importCsv(csv, {dir});
  assert.deepEqual({...s.sets}, {'flow-year': 1, phone: 1, inter: 1});
  assert.equal(s.ignored, 1);
  assert.equal(readContent('phone', dir)['เลข26'].text, 'คู่ดี');
  assert.match(readContent('flow-year', dir)['流年:甲@丙午'].facts, /食神/);
});
