// สร้างเว็บนิ่ง: หน้าแรก + หน้าคำอ่านเฉพาะชุดที่มีข้อความ + sitemap
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {build} from '../tools/build.mjs';
import {writeContent, slugOf} from '../tools/lib.mjs';

test('slug ไม่ซ้ำกันทั้ง 180 ชุด', async () => {
  const {loadHora} = await import('../tools/lib.mjs');
  const S = loadHora().get('LIB_SETS');
  const all = [...S['dm-season'].items(), ...S['day-pillar'].items()].map(slugOf);
  assert.equal(new Set(all.slice(0, 120)).size, 120);
  assert.equal(new Set(all.slice(120)).size, 60);
  assert.equal(slugOf('戊-午'), 'wu-wu');
  assert.equal(slugOf('甲子'), 'jia-zi');
  assert.throws(() => slugOf('xx'));
});

test('build: หน้าคำอ่านเฉพาะชุดที่มีข้อความ · escape · ลิงก์สัมพัทธ์ · sitemap', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hora-web-'));
  const content = path.join(tmp, 'content'), out = path.join(tmp, 'dist');
  writeContent('dm-season', {
    '甲-寅': {title: '日主 甲 เกิดเดือน 寅', status: 'done', text: '**1. ภาพรวมตัวตน**\nต้นไม้ใหญ่ <script>x</script>', facts: 'บรรทัด 1\n  ย่อย', reviewed: true},
    '甲-卯': {title: 'ยังไม่มีข้อความ', status: 'done', text: ''}
  }, [], content);
  writeContent('day-pillar', {'甲子': {title: '日柱 甲子', status: 'cut', text: 'คำอ่าน', facts: ''}}, [], content);
  const r = build({out, contentDir: content, siteUrl: 'https://example.test/hora'});
  assert.deepEqual(r.counts, {'dm-season': 1, 'day-pillar': 1});
  assert.equal(r.pages, 3);

  const page = fs.readFileSync(path.join(out, 'day-master/jia-yin/index.html'), 'utf8');
  assert.match(page, /<h1>日主 甲 เกิดเดือน 寅<\/h1>/);
  assert.match(page, /<h3>1\. ภาพรวมตัวตน<\/h3>/);
  assert.match(page, /&lt;script&gt;/);
  assert.doesNotMatch(page, /<script>x/);
  assert.match(page, /href="\.\.\/\.\.\/style\.css"/);
  assert.match(page, /rel="canonical" href="https:\/\/example\.test\/hora\/day-master\/jia-yin\/"/);
  assert.match(page, /ตรวจทานโดยซินแสแล้ว/);
  assert.match(page, /<li class="sub">ย่อย<\/li>/);
  assert.match(page, /href="\.\.\/\.\.\/day-pillar\/jia-zi\/"/, 'ลิงก์ชุดที่เกี่ยวข้อง');
  assert.ok(!fs.existsSync(path.join(out, 'day-master/jia-mao')), 'ไม่มีข้อความ = ไม่สร้างหน้า');

  const home = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(home, /href="day-master\/jia-yin\/"/);
  assert.match(home, /<script src="engine\/hora\.js"><\/script>/);
  assert.match(home, /1\/120/);
  assert.doesNotMatch(home, /name="system"/, 'ใช้ระบบคำนวณเดียว ไม่มีตัวเลือก');
  assert.doesNotMatch(home, /majo/);
  const data = JSON.parse(fs.readFileSync(path.join(out, 'data/dm-season.json'), 'utf8'));
  assert.deepEqual(Object.keys(data), ['甲-寅']);
  assert.equal(data['甲-寅'].url, 'day-master/jia-yin/');
  assert.equal(data['甲-寅'].facts, undefined);

  const sm = fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8');
  assert.equal((sm.match(/<loc>/g) || []).length, 3);
  assert.match(fs.readFileSync(path.join(out, '404.html'), 'utf8'), /href="https:\/\/example\.test\/hora\/style\.css"/);
  for (const f of ['app.js', 'md.js', 'style.css', 'engine/hora.js', 'robots.txt', '.nojekyll']) assert.ok(fs.existsSync(path.join(out, f)), f);
});
