import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { HARMONY_ROOT, REPO_ROOT } from './helpers/ets_loader.mjs';

function stripJson5Comments(raw) {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/,\s*([}\]])/g, '$1');
}

function readJson5(relPath) {
  const fullPath = path.join(HARMONY_ROOT, relPath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  return { raw, parsed: JSON.parse(stripJson5Comments(raw)) };
}

test('module.json5 enforces strict offline boundary and audio background config', () => {
  const { raw, parsed } = readJson5('entry/src/main/module.json5');
  assert.equal(raw.includes('ohos.permission.INTERNET'), false, 'INTERNET permission is forbidden');
  assert.equal(raw.includes('pianovis://'), false, 'Custom pianovis:// scheme is forbidden');

  const permissions = (parsed.module.requestPermissions ?? []).map((p) => p.name);
  assert.ok(
    permissions.includes('ohos.permission.KEEP_BACKGROUND_RUNNING'),
    'KEEP_BACKGROUND_RUNNING permission required for background audio'
  );
  for (const perm of permissions) {
    assert.doesNotMatch(
      perm,
      /INTERNET|NETWORK|LOCATION|CAMERA|MICROPHONE|BLUETOOTH/i,
      `Unexpected permission: ${perm}`
    );
  }

  const entryAbility = parsed.module.abilities.find((a) => a.name === 'EntryAbility');
  assert.ok(entryAbility, 'EntryAbility must exist');
  assert.ok(
    (entryAbility.backgroundModes ?? []).includes('audioPlayback'),
    'EntryAbility must declare audioPlayback backgroundMode'
  );

  const viewSkill = (entryAbility.skills ?? []).find((s) =>
    (s.actions ?? []).includes('ohos.want.action.viewData')
  );
  assert.ok(viewSkill, 'viewData skill must exist for document import');
  for (const uri of viewSkill.uris ?? []) {
    assert.equal(uri.scheme, 'file', `Only file scheme allowed in viewData, got ${uri.scheme}`);
  }
  const declaredUtds = new Set((viewSkill.uris ?? []).map((u) => u.utd));
  assert.ok(declaredUtds.has('com.ypw.pianovis.library'));
  assert.ok(declaredUtds.has('general.database'));
  assert.ok(declaredUtds.has('com.ypw.pianovis.midi'));
});

test('utd.json5 declares .pianodb and .mid/.midi document types', () => {
  const { parsed } = readJson5('entry/src/main/resources/base/profile/utd.json5');
  const decls = parsed.UniformDataTypeDeclarations ?? [];

  const lib = decls.find((d) => d.TypeId === 'com.ypw.pianovis.library');
  assert.ok(lib, 'Missing com.ypw.pianovis.library UTD declaration');
  assert.ok(lib.FilenameExtensions.includes('.pianodb'));
  assert.ok(lib.BelongingToTypes.includes('general.database'));

  const midi = decls.find((d) => d.TypeId === 'com.ypw.pianovis.midi');
  assert.ok(midi, 'Missing com.ypw.pianovis.midi UTD declaration');
  assert.ok(midi.FilenameExtensions.includes('.mid'));
  assert.ok(midi.FilenameExtensions.includes('.midi'));
  assert.ok(midi.BelongingToTypes.includes('general.audio'));
});

test('build-profile.json5 and app.json5 stay unsigned and correctly configured', () => {
  const { parsed: rootProfile } = readJson5('build-profile.json5');
  assert.deepEqual(rootProfile.app.signingConfigs, [], 'signingConfigs must remain empty in git');
  assert.equal(rootProfile.app.products[0].compatibleSdkVersion, '5.0.0(12)');
  assert.equal(rootProfile.app.products[0].runtimeOS, 'HarmonyOS');

  const { parsed: appJson } = readJson5('AppScope/app.json5');
  assert.equal(appJson.app.bundleName, 'com.ypw.pianovis');
  assert.equal(appJson.app.vendor, 'ypw');

  const gitignore = fs.readFileSync(path.join(HARMONY_ROOT, '.gitignore'), 'utf8');
  for (const entry of ['NativeData/', 'build/', '.hvigor/', 'oh_modules/', '*.hap', '*.p12', '*.cer', '*.csr', '*.p7b', '*.jks', '*.keystore']) {
    assert.ok(gitignore.includes(entry), `harmony/.gitignore missing entry: ${entry}`);
  }
});

test('tracked harmony files contain zero secrets, certs, absolute paths, forbidden names, or network headers', () => {
  const tracked = execFileSync('git', ['ls-files', 'harmony/'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);

  assert.ok(tracked.length > 0, 'Expected tracked files under harmony/');

  const forbiddenTrackedExt = /\.(hap|app|hsp|har|p12|cer|csr|p7b|jks|keystore)$/i;
  const textExt = /\.(ets|ts|mjs|js|json|json5|cpp|cc|cxx|h|hpp|cmake|txt|md)$/i;
  const forbiddenAbsPathRe = /(?:\/Users\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+)/;
  const forbiddenAiRe = /\b(Co-Authored-By:|Claude|ChatGPT|OpenAI|Anthropic|Copilot|Gemini)\b/i;
  const forbiddenNetCppRe = /#\s*include\s*[<"](sys\/socket\.h|arpa\/inet\.h|netdb\.h|curl\/|openssl\/ssl\.h)/;

  for (const relPath of tracked) {
    assert.equal(
      forbiddenTrackedExt.test(relPath),
      false,
      `Forbidden binary/signing artifact tracked in git: ${relPath}`
    );
    assert.equal(
      relPath.includes('rawfile/NativeData/'),
      false,
      `NativeData asset must not be tracked in git: ${relPath}`
    );

    if (!textExt.test(relPath) && !relPath.endsWith('CMakeLists.txt')) {
      continue;
    }
    // Skip checking this test file itself against its own regex literal strings.
    if (relPath === 'harmony/tests/compliance_manifest.test.mjs') {
      continue;
    }

    const content = fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
    const isTestFile = relPath.startsWith('harmony/tests/');
    if (!isTestFile) {
      assert.equal(
        content.includes('SCORE_SOURCES.md'),
        false,
        `SCORE_SOURCES.md must not appear in ${relPath}`
      );
    }
    assert.equal(
      forbiddenAbsPathRe.test(content),
      false,
      `Hardcoded local absolute path found in ${relPath}`
    );
    assert.equal(
      forbiddenAiRe.test(content),
      false,
      `Forbidden AI/co-author identifier found in ${relPath}`
    );
    assert.equal(
      content.includes('-----BEGIN PRIVATE KEY-----') || content.includes('-----BEGIN RSA PRIVATE KEY-----'),
      false,
      `Private key material found in ${relPath}`
    );
    if (relPath.startsWith('harmony/entry/src/main/cpp/')) {
      assert.equal(
        forbiddenNetCppRe.test(content),
        false,
        `Forbidden networking header in ${relPath}`
      );
    }
  }
});

test('ArkUI @Component structs contain zero ES getters (ViewPU drops them at compile time)', () => {
  const etsRoot = path.join(HARMONY_ROOT, 'entry/src/main/ets');
  const etsFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.ets')) etsFiles.push(full);
    }
  };
  walk(etsRoot);
  assert.ok(etsFiles.length > 0, 'Expected .ets source files');

  const violations = [];
  const getterRe = /^\s*(?:(?:private|protected|public|static)\s+)*get\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/;

  for (const absPath of etsFiles) {
    const relPath = path.relative(REPO_ROOT, absPath).replace(/\\/g, '/');
    const source = fs.readFileSync(absPath, 'utf8');
    // Strip block comments and line comments while preserving line numbers.
    const stripped = source
      .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
      .replace(/\/\/[^\n]*/g, '');
    const lines = stripped.split('\n');

    let pendingComponentStruct = false;
    let inStruct = false;
    let structName = '';
    let braceDepth = 0;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!inStruct) {
        if (/@Component(?:V2)?\b/.test(line)) {
          pendingComponentStruct = true;
        }
        const structMatch = pendingComponentStruct
          ? /\bstruct\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/.exec(line)
          : null;
        if (structMatch) {
          structName = structMatch[1];
          const openIdx = line.indexOf('{', structMatch.index);
          if (openIdx !== -1) {
            inStruct = true;
            braceDepth = 1;
            for (let c = openIdx + 1; c < line.length; c++) {
              if (line[c] === '{') braceDepth++;
              else if (line[c] === '}') braceDepth--;
            }
            pendingComponentStruct = false;
            if (braceDepth === 0) inStruct = false;
          }
          continue;
        }
        if (pendingComponentStruct && /\bclass\s+/.test(line)) {
          pendingComponentStruct = false;
        }
      } else {
        if (braceDepth === 1) {
          const getterMatch = getterRe.exec(line);
          if (getterMatch) {
            violations.push(`${relPath}:${i + 1} (${structName}.get ${getterMatch[1]})`);
          }
        }
        for (let c = 0; c < line.length; c++) {
          if (line[c] === '{') braceDepth++;
          else if (line[c] === '}') {
            braceDepth--;
            if (braceDepth === 0) {
              inStruct = false;
              structName = '';
              break;
            }
          }
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    `Found ES getters inside ArkUI @Component struct (silently dropped by ViewPU):\n${violations.join('\n')}`
  );
});
