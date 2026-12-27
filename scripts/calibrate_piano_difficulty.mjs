// node scripts/calibrate_piano_difficulty.mjs [--write]
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { analyzePianoDifficulty } from '../src/utils/pianoDifficulty.ts';

const catalog = new URL('../src/data/catalog/', import.meta.url);
const scores = new URL('../public/scores/', import.meta.url);
const benchmarks = JSON.parse(readFileSync(new URL('./piano_difficulty.fixtures.json', import.meta.url))).scores;
const unvisited = new Set(readdirSync(scores).filter(file => file.endsWith('.json')));
const rows = new Map();
const updates = new Map();

for (const file of readdirSync(catalog).filter(f => f.endsWith('.ts')).sort()) {
  const url = new URL(file, catalog);
  const entries = Object.values(await import(url.href)).flat();
  const grades = new Map();
  for (const entry of entries) {
    const { id, scoreUrl, titleZh, difficulty, bpm, keySignature } = entry;
    const name = scoreUrl.slice('/scores/'.length);
    assert.ok(unvisited.delete(name), '重复或缺少乐谱 ' + name);
    const score = JSON.parse(readFileSync(new URL(name, scores)));
    const beats = score.totalBeats ?? entry.totalBeats;
    assert.ok(score.notes?.length && beats > 0 && bpm > 0, id);
    const f = analyzePianoDifficulty(score.notes, beats, bpm, keySignature);
    assert.ok(Number.isInteger(f.grade), id);
    rows.set(name, { titleZh, difficulty, bpm, sharps: keySignature.sharps, ...f, delta: f.grade - difficulty });
    grades.set(id, f.grade);
  }

  // Only replace numeric tokens. Validate every block before writing any files.
  const source = readFileSync(url, 'utf8');
  const updated = source.split(/(?=^ +id: )/m).map(block => {
    const id = block.match(/^ +id: ['"]([^'"]+)['"]/m)?.[1];
    if (!id) return block;
    const grade = grades.get(id);
    assert.ok(grades.delete(id), id);
    const fields = /^( +difficulty: | +difficultyLabel: ['"])\d+/gm;
    assert.equal(block.match(fields)?.length, 2, id);
    return block.replace(fields, (_, prefix) => prefix + grade);
  }).join('');
  assert.equal(grades.size, 0, file);
  if (updated !== source) updates.set(url, updated);
}
assert.equal(unvisited.size, 0, '存在未评级的乐谱');
const all = [...rows.values()];
const changed = all.filter(row => row.delta);
const count = (key, grade) => all.filter(row => row[key] === grade).length;
const percent = value => (100 * value).toFixed(1) + '%';
function table(header, body) {
  console.log('| ' + header.join(' | ') + ' |');
  console.log('|' + '---|'.repeat(header.length));
  for (const row of body) console.log('| ' + row.join(' | ') + ' |');
}

console.log('# PianoVis 钢琴难度校准报告\n');
console.log('共 ' + all.length + ' 首，上调 ' + changed.filter(r => r.delta > 0).length
  + ' 首，下调 ' + changed.filter(r => r.delta < 0).length + ' 首，保持 ' + (all.length - changed.length) + ' 首。\n');
console.log('## 全库分布\n');
table(['等级', '原有曲数', '重评曲数', '新占比'], Array.from({ length: 10 }, (_, i) => {
  const n = count('grade', i + 1);
  return [i + 1, count('difficulty', i + 1), n, percent(n / all.length)];
}));

console.log('\n## 标杆核验\n');
table(['曲目', '预期', '原级', '新级', '得分', '核验'], benchmarks.map(b => {
  const r = rows.get(b.file + '.json');
  assert.equal(r.bpm, b.bpm, b.file);
  assert.equal(r.sharps, b.sharps, b.file);
  return [r.titleZh, b.grade, r.difficulty, r.grade, r.score.toFixed(2), r.grade === b.grade ? '通过' : '偏离'];
}));

console.log('\n## 变动最大的曲目\n');
console.log('按等级变化绝对值降序排列，同幅度按曲库文件和条目顺序排列。速率按双手分别合并和弦后计算，峰值取连续四秒，原地重复按四分之一次计入峰值。\n');
table(['曲目', '原级', '新级', '非重复触键每秒', '峰值每秒', '快速移位至少七个半音', '最长单音跑动', '同步率', '保持率', '八度持续秒数', '调外音率'],
  changed.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 20).map(r => [
    r.titleZh, r.difficulty, r.grade, r.rate.toFixed(2), r.peak.toFixed(2), r.quick7, r.longestRun,
    percent(r.sync), percent(r.hold), r.octaveSeconds.toFixed(1), percent(r.chromatic),
  ]));

if (process.argv.includes('--write')) {
  for (const [url, updated] of updates) writeFileSync(url, updated);
}
