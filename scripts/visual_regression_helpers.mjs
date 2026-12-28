import { inflateSync } from 'node:zlib';

function paeth(a, b, c) {
  const p = a + b - c;
  const x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c);
  return x <= y && x <= z ? a : y <= z ? b : c;
}

// Chrome 截图使用非交错的 8 位 PNG。逐行还原，只保留相邻两行和最终图像。
export function decodePngRgba(bytes) {
  const png = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (png.length < 33 || png.readBigUInt64BE() !== 0x89504e470d0a1a0an ||
      png.readUInt32BE(8) !== 13 || png.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('PNG 文件头无效');
  }
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[png[25]];
  if (!width || !height || width * height > 40_000_000 || !channels ||
      png[24] !== 8 || png[26] || png[27] || png[28]) throw new Error('不支持的 PNG 尺寸或格式');
  const chunks = [];
  let end = false;
  for (let pos = 33; pos + 12 <= png.length;) {
    const length = png.readUInt32BE(pos);
    const tag = png.toString('ascii', pos + 4, pos + 8);
    if (pos + length + 12 > png.length) break;
    if (tag === 'IDAT') chunks.push(png.subarray(pos + 8, pos + 8 + length));
    if (tag === 'IEND') { end = true; break; }
    pos += length + 12;
  }
  if (!end || !chunks.length) throw new Error('PNG 数据不完整');
  const stride = width * channels;
  const size = (stride + 1) * height;
  const raw = inflateSync(Buffer.concat(chunks), { maxOutputLength: size });
  if (raw.length !== size) throw new Error('PNG 行长度错误');
  const rgba = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride), row = new Uint8Array(stride);
  let src = 0, dest = 0;
  for (let y = 0; y < height; y++) {
    const filter = raw[src++];
    if (filter > 4) throw new Error('PNG 行过滤类型错误');
    for (let i = 0; i < stride; i++) {
      const a = row[i - channels] ?? 0, b = prev[i], c = prev[i - channels] ?? 0;
      const delta = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b :
        filter === 3 ? (a + b) >> 1 : paeth(a, b, c);
      row[i] = raw[src++] + delta;
    }
    for (let i = 0; i < stride; i += channels) {
      rgba[dest++] = row[i];
      rgba[dest++] = channels >= 3 ? row[i + 1] : row[i];
      rgba[dest++] = channels >= 3 ? row[i + 2] : row[i];
      rgba[dest++] = channels % 2 ? 255 : row[i + channels - 1];
    }
    [row, prev] = [prev, row];
  }
  return { width, height, rgba };
}

const linear = Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
export const luminance = (r, g, b) => 0.2126 * linear[r] + 0.7152 * linear[g] + 0.0722 * linear[b];
export const contrastRatio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

function bounds({ width, height }, rect = { x: 0, y: 0, width, height }) {
  const x = Math.max(0, Math.ceil(rect.x)), y = Math.max(0, Math.ceil(rect.y));
  const right = Math.min(width, Math.floor(rect.x + rect.width));
  const bottom = Math.min(height, Math.floor(rect.y + rect.height));
  if (!(right > x && bottom > y)) throw new Error('取样区域为空或在画面外');
  return { x, y, right, bottom, count: (right - x) * (bottom - y) };
}

// 在亮度直方图中寻找纸底和文字两峰。按亮度平方根分组以保留暗部层次，
// 用实际亮度均值算比值。略过孤立亮点和半透明边缘，避免把噪声当成文字。
export function analyzeRegion(image, rect, { minContrast = 4.5, minInk = 0.002 } = {}) {
  const { x, y, right, bottom, count } = bounds(image, rect);
  const bins = new Uint32Array(256), sums = new Float64Array(256);
  const data = image.rgba;
  for (let j = y; j < bottom; j++) {
    for (let i = (j * image.width + x) * 4; i < (j * image.width + right) * 4; i += 4) {
      const l = luminance(data[i], data[i + 1], data[i + 2]) * data[i + 3] / 255;
      const k = Math.round(255 * Math.sqrt(l));
      bins[k]++;
      sums[k] += l;
    }
  }
  const peak = bins.indexOf(Math.max(...bins));
  const background = sums[peak] / bins[peak];
  const required = Math.ceil(count * minInk);
  function tail(start, step) {
    let n = 0, sum = 0;
    for (let k = start; Math.abs(k - peak) > 3 && k >= 0 && k < 256; k += step) {
      if (step * (peak - k) < 0) break;
      n += bins[k];
      sum += sums[k];
      if (n >= required) return sum / n;
    }
    return background;
  }
  const low = tail(0, 1), high = tail(255, -1);
  const foreground = contrastRatio(low, background) > contrastRatio(high, background) ? low : high;
  const contrast = contrastRatio(background, foreground);
  let ink = 0;
  for (let k = 0; k < 256; k++) {
    if (!bins[k]) continue;
    const value = sums[k] / bins[k];
    if ((value - background) * (foreground - background) > 0 &&
        contrastRatio(value, background) >= Math.sqrt(contrast)) ink += bins[k];
  }
  const inkRatio = ink / count;
  const blank = contrast < 1.12 || inkRatio < minInk;
  const errors = [];
  if (blank) errors.push('画面空白、接近单色或前景太少');
  if (contrast < minContrast) errors.push(`对比度 ${contrast.toFixed(2)}:1 低于 ${minContrast}:1`);
  return { background, foreground, contrast, inkRatio, blank, errors };
}

export function frameDifference(a, b, rect, minChange = 0.001) {
  if (a.width !== b.width || a.height !== b.height) throw new Error('两帧尺寸不同');
  const { x, y, right, bottom, count } = bounds(a, rect);
  let changed = 0;
  for (let j = y; j < bottom; j++) {
    for (let i = 4 * (j * a.width + x); i < 4 * (j * a.width + right); i += 4) {
      if (Math.abs(a.rgba[i] - b.rgba[i]) > 12 || Math.abs(a.rgba[i + 1] - b.rgba[i + 1]) > 12 ||
          Math.abs(a.rgba[i + 2] - b.rgba[i + 2]) > 12) changed++;
    }
  }
  return { ratio: changed / count, errors: changed / count < minChange ? ['播放前后画面无明显变化'] : [] };
}

export function checkLayout({ clientWidth, clientHeight, scrollWidth, controls, centered = [] }) {
  const errors = [];
  if (scrollWidth > clientWidth + 1) errors.push(`水平溢出 ${scrollWidth - clientWidth}px`);
  for (const r of controls) {
    const { left = 0, top = 0, right = clientWidth, bottom = clientHeight } = r.clip ?? {};
    if (r.x < left - 1 || r.y < top - 1 || r.x + r.width > right + 1 || r.y + r.height > bottom + 1) {
      errors.push(`${r.name} 越界或被裁切 (${[r.x, r.y, r.width, r.height].map(Math.round)})`);
    }
  }
  for (const r of centered) {
    const offset = r.x + (r.width - clientWidth) / 2;
    if (Math.abs(offset) > 2) errors.push(`${r.name} 水平偏移 ${offset.toFixed(1)}px`);
  }
  return errors;
}

export function checkBlackBars(image, rect) {
  const { x, y, right, bottom } = bounds(image, rect);
  function edge(start, step) {
    let n = 0;
    for (let i = start; i >= x && i < right; i += step) {
      let black = 0;
      for (let j = y; j < bottom; j++) {
        const p = (j * image.width + i) * 4;
        if (Math.max(image.rgba[p], image.rgba[p + 1], image.rgba[p + 2]) <= 6) black++;
      }
      if (black < 0.985 * (bottom - y)) break;
      n++;
    }
    return n / (right - x);
  }
  const left = edge(x, 1), rightRatio = edge(right - 1, -1);
  const errors = [];
  if (Math.abs(left - rightRatio) > 0.025) errors.push('左右黑边不对称');
  if (Math.max(left, rightRatio) > 0.08) errors.push('单侧黑边超过 8%');
  return { left, right: rightRatio, errors };
}

// 在同一暂停位置切换外观。只用原画面中明显区别于纸底的笔画定位，
// 再取新画面同一批像素的中位数，避免少量明亮的指法和播放指针掩盖暗色音符。
export function compareInk(before, after, rect) {
  if (before.width !== after.width || before.height !== after.height) throw new Error('取样尺寸不同');
  const base = analyzeRegion(before, rect);
  const { background } = analyzeRegion(after, rect);
  const { x, y, right, bottom, count } = bounds(before, rect);
  const samples = [];
  const read = (pic, i) => luminance(pic.rgba[i], pic.rgba[i + 1], pic.rgba[i + 2]);
  for (let j = y; j < bottom; j++) {
    for (let i = 4 * (j * before.width + x); i < 4 * (j * before.width + right); i += 4) {
      if (contrastRatio(read(before, i), base.background) >= 4.5) samples.push(read(after, i));
    }
  }
  samples.sort((a, b) => a - b);
  const foreground = samples[Math.floor(samples.length / 2)] ?? background;
  const contrast = contrastRatio(background, foreground);
  const errors = [];
  if (samples.length < 0.002 * count) errors.push('切换前可辨识的笔画不足');
  if (contrast < 4.5) errors.push('切换后原谱面笔画对比度 ' + contrast.toFixed(2) + ':1 低于 4.5:1');
  return { background, foreground, contrast, inkRatio: samples.length / count, errors };
}
