#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  findChromeBinary, startDistServer, launchChromeBrowser, clickElementCenter, setReactInputValue,
  ensurePlaying, ensurePaused, seekSliderRatio, STAGE_3D_CANVAS_SELECTOR,
} from './audit_site_smoke.mjs';
import {
  analyzeRegion, compareInk, checkBlackBars, checkLayout, decodePngRgba, frameDifference,
} from './visual_regression_helpers.mjs';

const { values } = parseArgs({ options: {
  dist: { type: 'string', default: './dist' },
  'save-shots': { type: 'string' },
  quick: { type: 'boolean', default: false },
} });
const root = path.resolve(import.meta.dirname, '..');
const instruments = ['piano', 'violin', 'guitar', 'drums'];
const sizes = [[1440, 900], [1024, 640], [390, 844], [844, 390]];
const results = [];

function outputDirectory(dir) {
  if (dir === undefined) return;
  const target = path.resolve(dir);
  let ancestor = target;
  while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
  const real = path.resolve(fs.realpathSync(ancestor), path.relative(ancestor, target));
  for (const candidate of [target, real]) {
    const rel = path.relative(root, candidate);
    if (!path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep)) {
      throw new Error('--save-shots 必须指向仓库外的目录');
    }
  }
  fs.mkdirSync(real, { recursive: true });
  return real;
}
const out = outputDirectory(values['save-shots']);
function save(name, data) {
  if (!out) return;
  const file = path.join(out, name);
  if (fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error('拒绝写入符号链接');
  fs.writeFileSync(file, data);
}

// 在页面中获取真实可见区域。可滚动的列表允许继续滚动，固定栏及隐藏溢出的祖先会裁切按钮。
function measure(selectors) {
  const doc = document.documentElement;
  const { clientWidth, clientHeight, scrollWidth } = doc;
  const controls = [], centered = [], regions = {};
  const box = el => el.getBoundingClientRect().toJSON();
  for (const [name, selector] of Object.entries(selectors)) {
    const el = document.querySelector(selector);
    if (!el) continue;
    const r = box(el);
    if (r.width < 1 || r.height < 1) continue;
    if (['control', 'stage', 'sheet'].includes(name)) centered.push({ ...r, name });
    if (name === 'sheet') {
      // 单独检查滚动部分，固定谱号、滚动条和工具栏不计入音符取样。
      const header = document.querySelector('.sheet-sticky-header');
      const start = header ? Math.max(header.getBoundingClientRect().right, r.left) : r.left;
      r.x = start + 4;
      r.width = r.right - r.x - 4;
      r.y += 4;
      r.height -= 12;
    }
    regions[name] = r;
  }
  const scope = document.querySelector('.settings-drawer.open') || document;
  for (const el of scope.querySelectorAll('button, [role="button"], input:not([type=hidden]), [role="slider"], a.btn-icon')) {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) ||
        el.closest('[inert], .settings-drawer:not(.open)')) continue;
    // 整首长谱带可点击定位，实际操作区域是滚动窗口。
    const r = box(el.matches('.sheet-track') ? el.closest('.sheet-scroll-viewport') : el);
    if (r.width <= 1 || r.height <= 1 || getComputedStyle(el).pointerEvents === 'none') continue;
    const clip = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
    let scrollX = false, scrollY = false;
    for (let parent = el.parentElement; parent && parent !== doc; parent = parent.parentElement) {
      const css = getComputedStyle(parent);
      const p = box(parent);
      if (!scrollX && /auto|scroll/.test(css.overflowX) && parent.scrollWidth > parent.clientWidth + 1 &&
          r.width <= parent.clientWidth) {
        scrollX = true;
        clip.left = Math.max(clip.left, p.left - parent.scrollLeft);
        clip.right = Math.min(clip.right, p.left - parent.scrollLeft + parent.scrollWidth);
      }
      if (!scrollY && /auto|scroll/.test(css.overflowY) && parent.scrollHeight > parent.clientHeight + 1) {
        scrollY = true;
        clip.top = Math.max(clip.top, p.top - parent.scrollTop);
        clip.bottom = Math.min(clip.bottom, p.top - parent.scrollTop + parent.scrollHeight);
      }
      if (!scrollX && /hidden|clip/.test(css.overflowX)) {
        clip.left = Math.max(clip.left, p.left);
        clip.right = Math.min(clip.right, p.left + parent.clientLeft + parent.clientWidth);
      }
      if (!scrollY && /hidden|clip/.test(css.overflowY)) {
        clip.top = Math.max(clip.top, p.top);
        clip.bottom = Math.min(clip.bottom, p.bottom);
      }
    }
    if (!scrollX) {
      clip.left = Math.max(clip.left, 0);
      clip.right = Math.min(clip.right, clientWidth);
    }
    if (!scrollY) {
      clip.top = Math.max(clip.top, -doc.scrollTop);
      clip.bottom = Math.min(clip.bottom, doc.scrollHeight - doc.scrollTop);
    }
    const name = el.getAttribute('aria-label') || el.className.trim() || el.innerText;
    controls.push({ ...r, name, clip });
  }
  return { clientWidth, clientHeight, scrollWidth, controls, centered, regions };
}

async function runPage(browser, baseUrl, width, height, kind) {
  const { cdp, closePage } = await browser.createIsolatedPage({ probe: false });
  const prefix = width + 'x' + height + '-' + kind + '-';
  const events = [];
  const wait = expression => cdp.waitFor('() => ' + expression, 12000, 80);
  const query = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
  const visible = selector => wait(query(selector) + '?.getBoundingClientRect().width > 0');
  const click = selector => clickElementCenter(cdp, query(selector), 8000);
  const auto = enabled => cdp.send('Emulation.setAutoDarkModeOverride', { enabled });
  const screenshot = async name => {
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, optimizeForSpeed: true });
    const bytes = Buffer.from(data, 'base64');
    save(prefix + name + '.png', bytes);
    return decodePngRgba(bytes);
  };
  let step = '启动';
  function report(name, checks) {
    checks.browser = { errors: events.splice(0) };
    for (const check of Object.values(checks)) check.passed = check.errors.length === 0;
    const errors = Object.entries(checks).flatMap(([key, check]) => check.errors.map(e => key + ': ' + e));
    const id = prefix + name;
    results.push({ id, passed: !errors.length, errors, checks });
    console.error(errors.length ? '✗' : '✓', id, errors.slice(0, 3).join(' | '), errors.length > 3 ? '等 ' + errors.length + ' 项' : '');
  }
  cdp.on('Runtime.consoleAPICalled', p => {
    if (p.type === 'error') events.push('console.error ' + p.args.map(a => a.value ?? a.description).join(' '));
  });
  cdp.on('Runtime.exceptionThrown', ({ exceptionDetails: e }) => events.push('pageerror ' + (e.exception?.description ?? e.text)));
  cdp.on('Network.responseReceived', ({ response }) => {
    if (response.status >= 400) events.push(response.status + ' ' + response.url);
  });

  const home = { home: '.home-chrome', search: '.home-search-row' };
  const player = { hud: '.hud-bar', control: '.control-bar' };
  const stage = { ...player, stage: STAGE_3D_CANVAS_SELECTOR };
  const piano = ['piano', 'fast', 'svg'].includes(kind);
  const sheet = {
    ...player,
    toolbar: piano ? '.sheet-toolbar' : kind === 'violin' ? '.violin-sheet-toolbar' : '.guitar-sheet-toolbar',
    sheet: piano ? '.sheet-scroll-viewport' : kind === 'violin' ? '.violin-sheet-scroll' : '.guitar-sheet-scroll',
  };

  let reference;
  async function capture(name, selectors, extra = {}) {
    step = name;
    await sleep(300);
    if (name === 'home-dark') {
      await cdp.evaluate('Promise.race([document.fonts.ready.then(() => true), new Promise(r => setTimeout(r, 2500))])');
    }
    const layout = await cdp.evaluate('(' + measure + ')(' + JSON.stringify(selectors) + ')');
    const image = await screenshot(name);
    const { clientWidth, scrollWidth, controls } = layout;
    const checks = { ...extra, layout: { clientWidth, scrollWidth, controls: controls.length, errors: checkLayout(layout) } };
    if (image.width !== width || image.height !== height) checks.layout.errors.push('截图尺寸与视口不符');
    for (const key of Object.keys(selectors)) {
      const r = layout.regions[key];
      if (!r || r.width < 3 || r.height < 3 || r.x >= width || r.y >= height || r.right <= 0 || r.bottom <= 0) {
        checks[key] = { errors: ['缺少可见区域'] };
        continue;
      }
      const minContrast = key === 'stage' ? 1.12 : key === 'sheet' ? 4.5 : 3;
      checks[key] = { rect: [r.x, r.y, r.width, r.height].map(Math.round), ...analyzeRegion(image, r, { minContrast }) };
      if (key === 'sheet' && piano) {
        if (name === 'restored-dark') reference = image;
        if (name === 'sheet-auto-dark' && reference) checks.ink = compareInk(reference, image, r);
      }
      if (key === 'stage') {
        checks.bars = checkBlackBars(image, r);
        // 排除浮层与四周装饰，单独确认舞台主体有画面。
        checks.scene = analyzeRegion(image, {
          x: r.x + r.width * 0.15, y: r.y + r.height * 0.25, width: r.width * 0.7, height: r.height * 0.6,
        }, { minContrast: 1.12 });
      }
    }
    report(name, checks);
    return { image, regions: layout.regions };
  }

  async function theme(next) {
    step = '切换主题 ' + next;
    await click('button:has(svg.lucide-' + (next === 'light' ? 'sun' : 'moon') + ')');
    await wait('document.documentElement.dataset.theme === ' + JSON.stringify(next));
  }
  async function mode(index) {
    const selector = '.mode-toggle button:nth-child(' + index + ')';
    step = '切换演奏模式 ' + index;
    await click(selector);
    await visible(selector + '[aria-selected=true]');
    if (index === 2) {
      await visible(piano ? (kind === 'svg' ? '.sheet-svg-tile .sheet-note-head' : '.sheet-canvas-tile') :
        sheet.sheet + ' svg');
    } else await wait('!' + query('.stage-sheet-pane'));
  }

  async function sheets(suffix) {
    if (kind === 'guitar') {
      for (const [i, mode] of ['both', 'tab', 'staff'].entries()) {
        const selector = '.guitar-sheet-mode-btn:nth-child(' + (i + 1) + ')';
        await click(selector);
        await visible(selector + '[aria-pressed=true]');
        await capture(mode + '-' + suffix, sheet);
      }
    } else if (kind === 'drums') {
      const toggle = '.drum-sheet-toolbar button[aria-expanded]';
      for (const open of [false, true]) {
        if (!await cdp.evaluate(query(toggle + '[aria-expanded="' + open + '"]') + ' !== null')) await click(toggle);
        await visible(toggle + '[aria-expanded="' + open + '"]');
        await capture((open ? 'legend-' : 'sheet-') + suffix, open ? { ...sheet, legend: '.drum-sheet-legend' } : sheet);
      }
    } else {
      await capture('sheet-' + suffix, sheet);
    }
  }
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: "localStorage.setItem('pianovis.lang.v1','en');localStorage.setItem('pianovis.theme.v1','dark');",
    });
    const direct = kind === 'fast' || kind === 'svg';
    const route = kind === 'fast' ? '/song/moonlight-sonata-3rd' : kind === 'svg' ? '/song/12-variations-on-twinkle-twinkle' : '/';
    await cdp.send('Page.navigate', { url: baseUrl + route });
    // 首次加载还要等待字体样式表与脚本，采用与站点检查相同的启动等待上限。
    await cdp.waitFor("() => document.documentElement.dataset.theme === 'dark'");
    if (!direct) {
      step = '切换曲库';
      const tab = '.instrument-switch-btn:nth-child(' + (instruments.indexOf(kind) + 1) + ')';
      await visible('.song-card');
      await click(tab);
      await visible(tab + '[aria-selected=true]');
      await visible('.song-card');
      await capture('home-dark', home);
      if (kind === 'piano') {
        step = '搜索曲目';
        const count = await cdp.evaluate("document.querySelectorAll('.song-card').length");
        await setReactInputValue(cdp, '.search-input', 'twinkle');
        await wait("document.querySelectorAll('.song-card').length < " + count +
          " && /twinkle/i.test(document.querySelector('.song-card')?.innerText)");
        await capture('search', home);
        await click('.search-clear');
        await wait("document.querySelectorAll('.song-card').length === " + count);
      }
      if (!values.quick) {
        await theme('light');
        await capture('home-light', home);
        await theme('dark');
        await auto(true);
        await capture('home-auto-dark', home);
        await auto(false);
      }
      step = '从曲库进入演奏页';
      await click('.song-card');
    }
    step = '加载舞台';
    await visible('.btn-play');
    await visible(STAGE_3D_CANVAS_SELECTOR);
    if (direct) await sleep(1100);
    if (!direct) {
      await mode(1);
      step = '播放';
      const playing = await ensurePlaying(cdp);
      await sleep(550);
      const overlay = piano ? (width <= 880 ? '.lyrics-solfege-bar' : '.stage-legend')
        : kind === 'violin' ? '.violin-live-hud-pill' : '.guitar-live-hud-pill';
      const first = await capture('stage-dark', { ...stage, overlay });
      await sleep(700);
      const after = await screenshot('playing');
      const r = first.regions.stage;
      const motion = frameDifference(first.image, after, { x: r.x + r.width * 0.15, y: r.y + r.height * 0.25,
        width: r.width * 0.7, height: r.height * 0.6 });
      if (!playing) motion.errors.push('未进入播放状态');
      report('motion', { motion });
      await ensurePaused(cdp);
      if (!values.quick) {
        await theme('light');
        await capture('stage-light', { ...stage, overlay });
        await theme('dark');
        await auto(true);
        await capture('stage-auto-dark', { ...stage, overlay });
        await auto(false);
      }
    }
    await ensurePaused(cdp);
    if (kind === 'svg') {
      // 仅在首次进入乐谱时使脱离文档的 2D 探测返回空值，保留舞台 WebGL 和已挂载的画布。
      await cdp.evaluate(`(() => {
        const proto = HTMLCanvasElement.prototype, original = proto.getContext;
        proto.getContext = function(type, ...args) {
          if (type === '2d' && !this.isConnected) return null;
          return original.call(this, type, ...args);
        };
        window.restoreContext = () => { proto.getContext = original; };
      })()`);
    }
    await mode(2);
    if (kind === 'svg') {
      await cdp.evaluate('window.restoreContext()');
      await wait("!document.querySelector('.sheet-canvas-tile')");
    }
    await sheets('dark');
    if (kind === 'fast') {
      step = '快曲翻页';
      const bpm = await cdp.evaluate("parseInt(document.querySelector('.hud-badge-tempo').innerText, 10)");
      const scroll = "document.querySelector('.sheet-scroll-viewport').scrollLeft";
      const start = await cdp.evaluate(scroll);
      await seekSliderRatio(cdp, 0.32);
      await sleep(350);
      const end = await cdp.evaluate(scroll);
      const errors = [];
      if (!(bpm >= 150)) errors.push('速度未达到 150 BPM');
      if (end <= start + width) errors.push('快曲定位后未翻页');
      await capture('page', sheet, { paging: { bpm, start, end, errors } });
    }
    await theme('light');
    await sheets('light');
    await theme('dark');
    await capture('restored-dark', sheet);
    step = '浏览器自动深色';
    await auto(true);
    await sheets('auto-dark');
    await auto(false);
    await mode(1);
    await capture('back-to-stage', stage);
    if (kind === 'piano') {
      for (const appearance of values.quick ? ['dark'] : ['dark', 'light', 'auto-dark']) {
        if (appearance === 'light') await theme('light');
        if (appearance === 'auto-dark') {
          await theme('dark');
          await auto(true);
        }
        for (const [name, trigger, panel] of [
          ['settings', '.hud-right > .btn-icon:last-child', '.settings-drawer:not(.playlist-drawer):not(.song-info-drawer).open'],
          ['info', '.btn-hud-info', '.song-info-drawer.open'],
          ['playlist', '.btn-playlist-toggle', '.playlist-drawer.open'],
        ]) {
          step = '打开 ' + name;
          await click(trigger);
          await visible(panel);
          await wait('(() => { const el = ' + query(panel) + '; if (!el) return false; const r = el.getBoundingClientRect(); const t = getComputedStyle(el).transform; return r.left >= -1 && r.right <= window.innerWidth + 1 && Math.abs(t === "none" ? 0 : new DOMMatrixReadOnly(t).m41) < 0.5; })()');
          await capture(name + '-' + appearance, { drawer: panel, title: panel + ' .drawer-header' });
          await click(panel + ' .drawer-header > .btn-icon:last-child');
          await wait('!' + query(panel));
          await sleep(300);
        }
      }
    }
  } catch (e) {
    await screenshot('error').catch(() => {});
    report('error', { operation: { errors: [step + ' ' + e.message] } });
  } finally {
    if (events.length) report('late-events', {});
    await closePage();
  }
}

async function checkResponsiveDesktopBars(browser, baseUrl) {
  const widths = [1180, 1200, 1280, 1366, 1440, 1480, 1512, 1600, 1680, 1920];
  for (const lang of ['zh-Hans', 'en']) {
    const { cdp, closePage } = await browser.createIsolatedPage({ probe: false });
    const errors = [];
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
      await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `localStorage.setItem('pianovis.lang.v1',${JSON.stringify(lang)});localStorage.setItem('pianovis.theme.v1','dark');`,
      });
      await cdp.send('Page.navigate', { url: baseUrl + '/song/someone-in-the-crowd' });
      await cdp.waitFor("() => !!document.querySelector('.control-bar .controls-row') && !!document.querySelector('.hud-bar')", 12000, 80);
      await sleep(250);
      for (const width of widths) {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false });
        await sleep(50);
        const overflow = await cdp.evaluate(`(() => {
          const w = window.innerWidth;
          const issues = [];
          if (document.documentElement.scrollWidth > w + 1) {
            issues.push('doc scrollWidth=' + document.documentElement.scrollWidth + '>' + w);
          }
          for (const sel of ['.hud-bar', '.control-bar']) {
            const bar = document.querySelector(sel);
            if (!bar) continue;
            for (const el of bar.querySelectorAll('button, input:not([type=hidden]), [role=slider], a.btn-icon')) {
              if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
              const r = el.getBoundingClientRect();
              if (r.width <= 1 || r.height <= 1) continue;
              if (r.left < -1 || r.right > w + 1) {
                const label = (el.getAttribute('aria-label') || el.textContent || el.className).trim().slice(0, 24);
                issues.push(sel + ' ' + label + ' (' + Math.round(r.left) + '..' + Math.round(r.right) + ' vs ' + w + ')');
              }
            }
          }
          return issues;
        })()`);
        if (overflow.length) errors.push(`${width}px: ${overflow.slice(0, 3).join('; ')}`);
      }
    } catch (e) {
      errors.push('check error: ' + e.message);
    } finally {
      await closePage();
    }
    const id = `responsive-desktop-bars-${lang}`;
    results.push({ id, passed: !errors.length, errors, checks: { bars: { widths, errors, passed: !errors.length } } });
    console.error(errors.length ? '✗' : '✓', id, errors.slice(0, 3).join(' | '));
  }
}

async function main() {
  const started = Date.now();
  const chrome = findChromeBinary();
  const { server, baseUrl } = await startDistServer(path.resolve(values.dist));
  let browser;
  try {
    // 共用静音启动参数（含 --mute-audio），每组用例使用独立的浏览器上下文。
    browser = await launchChromeBrowser(chrome, process.platform !== 'darwin' || process.env.PIANOVIS_SWIFTSHADER === '1');
    for (const [width, height] of sizes) {
      const kinds = values.quick ? width === 1440 ? [...instruments, 'svg'] : width === 390 ? ['fast'] : []
        : [...instruments, 'fast', 'svg'];
      for (const kind of kinds) await runPage(browser, baseUrl, width, height, kind);
    }
    await checkResponsiveDesktopBars(browser, baseUrl);
  } finally {
    server.close();
    server.closeAllConnections();
    await browser?.cleanup();
  }
  const failed = results.filter(r => !r.passed).length;
  const summary = { quick: values.quick, total: results.length, failed, elapsedMs: Date.now() - started, results };
  const json = JSON.stringify(summary, null, 2);
  save('summary.json', json);
  console.log(out ? JSON.stringify({ ...summary, results: results.map(({ id, passed, errors }) => ({ id, passed, errors })) }) : json);
  if (failed || !results.length) process.exitCode = 1;
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
