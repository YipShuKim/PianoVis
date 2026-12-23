/**
 * Fast static regression guards targeting performance-optimization anti-patterns
 * introduced by PR #176 (commit 65ea1ab):
 *  1. `NaN`-initialized dirty-check variables compared via `Math.abs(a - b) > eps`
 *     without a `Number.isNaN` / `Number.isFinite` / `isNaN` guard (`NaN > 0.05 === false`).
 *  2. `matrixWorldAutoUpdate = false` on animated hand/palm nodes or without explicit
 *     `updateMatrixWorld(` / `matrixWorld.compose(` updates in the same file.
 *  3. `InstancedMesh` `.setMatrixAt(` / `.setColorAt(` calls missing `.needsUpdate = true`.
 *  4. `requestAnimationFrame(` calls in SceneManagers and SightReadRibbons missing
 *     paired `cancelAnimationFrame(`.
 *
 * Includes negative self-tests verifying the exact PR #176 `SheetMusicView.tsx` and
 * `HandVisualOverlays.ts` snippets fail red immediately.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = path.join(ROOT, 'src');

function walkFiles(dir, matcher, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, matcher, out);
    } else if (entry.isFile() && matcher(full)) {
      out.push(full);
    }
  }
  return out;
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function extractEnclosingCondition(code, matchIndex) {
  const lineStart = code.lastIndexOf('\n', matchIndex) + 1;
  const lineEnd = code.indexOf('\n', matchIndex);
  const windowStart = Math.max(0, code.lastIndexOf('if', matchIndex) - 2);
  const slice =
    matchIndex - windowStart < 260
      ? code.slice(windowStart, lineEnd === -1 ? code.length : lineEnd)
      : code.slice(lineStart, lineEnd === -1 ? code.length : lineEnd);
  return slice;
}

export function findNanPoisonedDirtyChecks(rawSource, relPath) {
  const code = stripComments(rawSource);
  const issues = [];
  const initRe = /\b(?:let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*(?::[^=;\n]+)?=\s*(?:Number\.)?NaN\b/g;
  const nanVars = new Set();
  for (const m of code.matchAll(initRe)) {
    nanVars.add(m[1]);
  }
  for (const name of nanVars) {
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const cmpRe = new RegExp(
      `Math\\.abs\\s*\\(\\s*(?:[^(),;]+-\\s*${esc}|${esc}\\s*-[^(),;]+)\\s*\\)\\s*(?:>|>=)\\s*[^&|;)]+`,
      'g',
    );
    for (const cm of code.matchAll(cmpRe)) {
      const cond = extractEnclosingCondition(code, cm.index);
      const hasGuard = new RegExp(
        `(?:!Number\\.isFinite|Number\\.isNaN|isNaN|!isFinite)\\s*\\(\\s*${esc}\\s*\\)`,
      ).test(cond);
      if (!hasGuard) {
        issues.push(
          `${relPath}:${lineNumberAt(code, cm.index)} NaN-initialized "${name}" compared with ">" without NaN/finite guard: ${cm[0].trim()}`,
        );
      }
    }
  }
  return issues;
}

export function findUnsafeMatrixWorldFreeze(rawSource, relPath) {
  const code = stripComments(rawSource);
  const issues = [];
  const freezeRe = /([A-Za-z0-9_$.]+)\.matrixWorldAutoUpdate\s*=\s*false\b/g;
  const hasExplicitWorldUpdate = /\bupdateMatrixWorld\s*\(|\bmatrixWorld\.(?:compose|copy|multiplyMatrices)\s*\(/.test(
    code,
  );
  const hasRigPalmFreeze = /(?:palmGroup|leftRig|rightRig|\.rig\.|armGroup|handGroup|bone)/i;

  for (const m of code.matchAll(freezeRe)) {
    const target = m[1];
    if (hasRigPalmFreeze.test(target)) {
      issues.push(
        `${relPath}:${lineNumberAt(code, m.index)} Forbidden matrixWorldAutoUpdate=false on animated rig target "${target}"`,
      );
    } else if (!hasExplicitWorldUpdate) {
      issues.push(
        `${relPath}:${lineNumberAt(code, m.index)} "${target}.matrixWorldAutoUpdate = false" without explicit updateMatrixWorld() / matrixWorld.compose() in file`,
      );
    }
  }
  return issues;
}

export function findMissingInstancedNeedsUpdate(rawSource, relPath) {
  const code = stripComments(rawSource);
  const issues = [];
  if (/\.setMatrixAt\s*\(/.test(code) && !/\.instanceMatrix\.needsUpdate\s*=\s*true/.test(code)) {
    issues.push(`${relPath} calls .setMatrixAt() without .instanceMatrix.needsUpdate = true`);
  }
  if (/\.setColorAt\s*\(/.test(code) && !/\.instanceColor\.needsUpdate\s*=\s*true/.test(code)) {
    issues.push(`${relPath} calls .setColorAt() without .instanceColor.needsUpdate = true`);
  }
  return issues;
}

export function findMissingRafCancel(rawSource, relPath) {
  const code = stripComments(rawSource);
  if (/\brequestAnimationFrame\s*\(/.test(code) && !/\bcancelAnimationFrame\s*\(/.test(code)) {
    return [`${relPath} calls requestAnimationFrame() without cancelAnimationFrame()`];
  }
  return [];
}

test('negative self-test: catches exact PR #176 (65ea1ab) SheetMusicView NaN playhead deadlock', () => {
  const badSheetSnippet = `
    let lastPlayheadPx = Number.NaN;
    const tick = () => {
      const scaledPx = px * scale;
      if (playheadEl && Math.abs(scaledPx - lastPlayheadPx) > 0.05) {
        lastPlayheadPx = scaledPx;
        playheadEl.style.transform = \`translate3d(\${scaledPx}px, 0, 0)\`;
      }
    };
  `;
  const issues = findNanPoisonedDirtyChecks(badSheetSnippet, 'SheetMusicView.tsx');
  assert.equal(issues.length, 1, `Expected 1 NaN deadlock issue, got: ${JSON.stringify(issues)}`);

  const safeSheetSnippet = `
    let lastPlayheadPx = Number.NaN;
    const tick = () => {
      const scaledPx = px * scale;
      if (playheadEl && (!Number.isFinite(lastPlayheadPx) || Math.abs(scaledPx - lastPlayheadPx) > 0.05)) {
        lastPlayheadPx = scaledPx;
        playheadEl.style.transform = \`translate3d(\${scaledPx}px, 0, 0)\`;
      }
    };
  `;
  assert.deepEqual(findNanPoisonedDirtyChecks(safeSheetSnippet, 'SheetMusicView.tsx'), []);
});

test('negative self-test: catches exact PR #176 (65ea1ab) HandVisualOverlays matrixWorldAutoUpdate=false freeze', () => {
  const badHandSnippet = `
    rig.root.matrixAutoUpdate = false;
    rig.root.updateMatrix();
    rig.root.updateMatrixWorld(true);
    rig.root.matrixWorldAutoUpdate = false;
    rig.palmGroup.matrixAutoUpdate = false;
    rig.palmGroup.matrixWorldAutoUpdate = false;
  `;
  const issues = findUnsafeMatrixWorldFreeze(badHandSnippet, 'HandVisualOverlays.ts');
  assert.equal(
    issues.length,
    1,
    `Expected 1 matrixWorldAutoUpdate issue on rig.palmGroup, got: ${JSON.stringify(issues)}`,
  );
  assert.ok(issues[0].includes('rig.palmGroup'));
});

test('src/ has zero NaN-poisoned dirty checks, unsafe matrixWorld freezes, missing InstancedMesh flags, or uncancelled rAF loops', () => {
  const tsFiles = walkFiles(SRC_DIR, (f) => /\.(?:ts|tsx)$/.test(f));
  const sceneFiles = walkFiles(path.join(SRC_DIR, 'scene'), (f) => /\.ts$/.test(f));
  const rafFiles = tsFiles.filter((f) => {
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    return /SceneManager\.ts$/.test(rel) || /SightReadRibbon\.tsx$/.test(rel);
  });

  const issues = [];
  for (const file of tsFiles) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    issues.push(...findNanPoisonedDirtyChecks(content, rel));
  }
  for (const file of sceneFiles) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    issues.push(...findUnsafeMatrixWorldFreeze(content, rel));
    issues.push(...findMissingInstancedNeedsUpdate(content, rel));
  }
  for (const file of rafFiles) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');
    issues.push(...findMissingRafCancel(content, rel));
  }

  assert.deepEqual(issues, [], `Static render/perf guard violations:\n${issues.join('\n')}`);
});
