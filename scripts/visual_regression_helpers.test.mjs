import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync, crc32 } from 'node:zlib';
import {
  decodePngRgba, analyzeRegion, compareInk, checkLayout, frameDifference, checkBlackBars, luminance, contrastRatio,
} from './visual_regression_helpers.mjs';

function png(type, rows) {
  function chunk(name, data) {
    const bytes = Buffer.concat([Buffer.alloc(4), Buffer.from(name), data, Buffer.alloc(4)]);
    bytes.writeUInt32BE(data.length);
    bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
    return bytes;
  }
  const stream = deflateSync(Buffer.from(rows.flat()));
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.from([0, 0, 0, 2, 0, 0, 0, rows.length, 8, type, 0, 0, 0])),
    chunk('IDAT', stream.subarray(0, 4)), chunk('IDAT', stream.subarray(4)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('PNG 还原五种行过滤、分块数据、灰度和透明度', () => {
  const img = decodePngRgba(png(0, [[0, 10, 20], [1, 10, 10], [2, 0, 0], [3, 5, 5], [4, 0, 0]]));
  assert.deepEqual([img.width, img.height], [2, 5]);
  assert.deepEqual([...img.rgba], Array(5).fill([10, 10, 10, 255, 20, 20, 20, 255]).flat());
  assert.deepEqual([...decodePngRgba(png(4, [[0, 1, 0, 2, 55]])).rgba], [1, 1, 1, 0, 2, 2, 2, 55]);
  assert.deepEqual([...decodePngRgba(png(2, [[1, 5, 4, 3, 255, 0, 1]])).rgba], [5, 4, 3, 255, 4, 4, 4, 255]);
  assert.deepEqual([...decodePngRgba(png(6, [[0, 1, 2, 3, 4, 5, 6, 7, 8]])).rgba], [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('拒绝截断、无效过滤和错误长度', () => {
  for (const data of [Buffer.alloc(0), png(0, [[0, 1, 2]]).subarray(0, -1), png(0, [[5, 0, 0]]), png(6, [[0]])]) {
    assert.throws(() => decodePngRgba(data), /PNG/);
  }
});

const gray = n => [n, n, n];
function picture(color) {
  const rgba = new Uint8Array(100 * 50 * 4);
  for (let i = 0; i < 5000; i++) rgba.set([...color(i % 100, Math.floor(i / 100)), 255], i * 4);
  return { width: 100, height: 50, rgba };
}
const paper = picture((x, y) => y % 10 ? [245, 239, 226] : [29, 31, 38]);

test('羊皮纸黑字和深底白字均清晰，黑白对比度为 21', () => {
  assert.equal(contrastRatio(luminance(255, 255, 255), luminance(0, 0, 0)), 21);
  for (const img of [paper, picture(x => gray(x < 10 ? 232 : 32))]) {
    const result = analyzeRegion(img);
    assert.deepEqual(result.errors, []);
    assert.ok(result.contrast > 10);
    assert.equal(result.inkRatio, 0.1);
  }
  assert.ok(analyzeRegion(paper).background > 0.8);
});

test('深底黑字、浅底白字、低对比度灰字及少量高光', () => {
  for (const [bg, fg] of [[40, 12], [226, 255], [255, 120]]) {
    const img = picture((x, y) => gray(!x && !y ? 255 : x < 10 ? fg : bg));
    assert.ok(analyzeRegion(img).contrast < 4.5);
    assert.match(analyzeRegion(img).errors.join(), /对比度/);
  }
});

test('纯黑、纯白、单色或局部空白', () => {
  for (const n of [0, 120, 255]) assert.ok(analyzeRegion(picture(() => gray(n))).blank);
  assert.ok(analyzeRegion(paper, { x: 2, y: 1, width: 98, height: 9 }).blank);
  assert.throws(() => analyzeRegion(paper, { x: 120, y: 0, width: 5, height: 5 }));
});

test('只计算指定画面内的播放变化', () => {
  const b = picture((x, y) => x < 5 ? gray(0) : y % 10 ? [245, 239, 226] : [29, 31, 38]);
  assert.ok(frameDifference(paper, paper).errors.length);
  assert.equal(frameDifference(paper, b).ratio, 0.05);
  assert.equal(frameDifference(paper, b, { x: 5, y: 0, width: 95, height: 50 }).ratio, 0);
});

test('容许一像素舍入，检出页面溢出、按钮裁切与底栏偏移', () => {
  const button = { name: '播放', x: 80, y: 30, width: 20, height: 20 };
  const layout = { clientWidth: 100, clientHeight: 50, scrollWidth: 101, controls: [button] };
  assert.deepEqual(checkLayout(layout), []);
  layout.scrollWidth++;
  layout.centered = [{ name: '底栏', x: 10, width: 70 }];
  layout.controls.push({ ...button, y: -2 }, { ...button, x: 85 }, { ...button, clip: { right: 92 } });
  assert.equal(checkLayout(layout).length, 5);
});

test('黑边必须对称且不能过宽', () => {
  const bars = (l, r) => checkBlackBars(picture(x => gray(x < l || x >= 100 - r ? 0 : 90)));
  assert.deepEqual(bars(3, 3).errors, []);
  assert.match(bars(5, 0).errors.join(), /不对称/);
  assert.match(bars(12, 12).errors.join(), /超过/);
});

test('自动深色时亮色标记不能掩盖原音符，真正反色仍可读', () => {
  const dark = picture((x, y) => x < 2 ? gray(250) : y % 10 ? gray(35) : gray(25));
  const inverted = picture((x, y) => gray(y % 10 ? 35 : 240));
  assert.ok(analyzeRegion(dark).contrast > 4.5);
  assert.ok(compareInk(paper, dark).contrast < 1.5);
  assert.deepEqual(compareInk(paper, inverted).errors, []);
});
