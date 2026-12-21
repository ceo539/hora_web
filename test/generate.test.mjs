// ตัวสร้างคำอ่านด้วย Local AI — ใช้เซิร์ฟเวอร์จำลองแบบ OpenAI-compatible
import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {generate, MAX_TOKENS} from '../tools/generate.mjs';
import {readContent} from '../tools/lib.mjs';

function mockLLM(reply) {
  const calls = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => {
      const j = JSON.parse(body);
      calls.push({url: req.url, auth: req.headers.authorization, body: j});
      const r = reply(j, calls.length);
      res.writeHead(r.code || 200, {'Content-Type': 'application/json'});
      res.end(JSON.stringify(r.body || {model: 'base', choices: [{message: {content: r.text}, finish_reason: r.finish || 'stop'}], usage: {completion_tokens: 10}}));
    });
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({server, calls, url: 'http://127.0.0.1:' + server.address().port})));
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'hora-web-'));

test('สร้างชิ้นที่ยังขาดตามลำดับ · บันทึกทุกชิ้น · รันซ้ำทำต่อจากเดิม', async () => {
  const m = await mockLLM(j => ({text: '<think>คิด</think>**1. ภาพรวมตัวตน**\nคำอ่าน ' + j.messages[0].content.match(/日主 (\S+) \(/)?.[1]}));
  const dir = tmp();
  try {
    const logs = [];
    let n = await generate({url: m.url, key: 'k-test', set: 'dm-season', limit: 2, dir}, x => logs.push(x));
    assert.equal(n, 2);
    let c = readContent('dm-season', dir);
    assert.deepEqual(Object.keys(c), ['甲-子', '甲-丑']);
    assert.equal(c['甲-子'].status, 'done');
    assert.equal(c['甲-子'].text, '**1. ภาพรวมตัวตน**\nคำอ่าน 🌳ไม้หยาง', 'อักษรจีนในคำอ่านแปลงเป็นสัญลักษณ์ก่อนบันทึก');
    assert.equal(c['甲-子'].reviewed, false);
    assert.match(c['甲-子'].facts, /สถานะธาตุไม้ในฤดูนี้: 相/);
    assert.match(c['甲-子'].updated, /^\d{4}-\d\d-\d\d \d\d:\d\d$/);
    assert.equal(m.calls[0].url, '/v1/chat/completions');
    assert.equal(m.calls[0].auth, 'Bearer k-test');
    assert.equal(m.calls[0].body.max_tokens, MAX_TOKENS);
    assert.equal(m.calls[0].body.model, 'base');
    assert.match(m.calls[0].body.messages[0].content, /ซินแสหมู.*\n[\s\S]*ข้อกำหนด/);

    n = await generate({url: m.url, set: 'dm-season', limit: 1, dir}, () => {});
    assert.equal(n, 1);
    assert.deepEqual(Object.keys(readContent('dm-season', dir)), ['甲-子', '甲-丑', '甲-寅']);
    assert.equal(m.calls.length, 3, 'ไม่เรียกซ้ำชิ้นที่มีแล้ว');

    await generate({url: m.url, set: 'dm-season', limit: 1, redo: ['甲-子'], dir}, () => {});
    assert.equal(m.calls.length, 4);
    assert.match(m.calls[3].body.messages[0].content, /เกิดเดือน 子/);
  } finally { m.server.close(); }
});

test('ถูกตัด (length) → เขียนต่อ ไม่เกิน 3 รอบ แล้วตั้ง status cut', async () => {
  const m = await mockLLM((j, n) => ({text: n === 1 ? '**1. ภาพรวมของคนเกิดวัน 甲子**\nส่วนแรก' : '- ส่วนที่ ' + n, finish: 'length'}));
  const dir = tmp();
  try {
    await generate({url: m.url, set: 'day-pillar', limit: 1, dir}, () => {});
    const e = readContent('day-pillar', dir)['甲子'];
    assert.equal(m.calls.length, 4);
    assert.deepEqual(m.calls[1].body.messages.map(x => x.role), ['user', 'assistant', 'user']);
    assert.match(m.calls[1].body.messages[2].content, /เขียนต่อ/);
    assert.equal(e.status, 'cut');
    assert.equal(e.continued, 3);
    assert.equal(e.text, '**1. ภาพรวมของคนเกิดวัน 🌳ไม้หยาง🐭ชวด**\nส่วนแรก\n- ส่วนที่ 2\n- ส่วนที่ 3\n- ส่วนที่ 4');
  } finally { m.server.close(); }
});

test('Local AI ตอบ error → หยุดพร้อมข้อความ ไม่เขียนชิ้นเสีย', async () => {
  const m = await mockLLM(() => ({code: 500, body: {error: 'boom'}}));
  const dir = tmp();
  try {
    await assert.rejects(generate({url: m.url, set: 'day-pillar', dir}, () => {}), /Local AI 500/);
    assert.deepEqual(readContent('day-pillar', dir), {});
  } finally { m.server.close(); }
});
