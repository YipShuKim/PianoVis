import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const defaultIosNativeDataDir = path.join(repoRoot, 'ios', 'PianoVis', 'Resources', 'NativeData');
const publicSalamanderDir = path.join(repoRoot, 'public', 'audio', 'salamander');
const expectedSalamanderCount = 30;
const validTargets = new Set(['android', 'harmony', 'all']);
const validEditions = new Set(['public-domain', 'full']);

function parseArgs(argv) {
  let target = 'all';
  let edition = 'public-domain';
  let skipDbExport = false;
  let workspaceRoot = repoRoot;
  let sourceDir = defaultIosNativeDataDir;
  let outAndroid = null;
  let outHarmony = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--target=')) {
      target = arg.slice('--target='.length);
    } else if (arg === '--target') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --target');
      target = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--edition=')) {
      edition = arg.slice('--edition='.length);
    } else if (arg === '--edition') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --edition');
      edition = argv[i + 1];
      i += 1;
    } else if (arg === '--skip-db-export') {
      skipDbExport = true;
    } else if (arg.startsWith('--workspace-root=')) {
      workspaceRoot = path.resolve(arg.slice('--workspace-root='.length));
    } else if (arg === '--workspace-root') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --workspace-root');
      workspaceRoot = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--source-dir=')) {
      sourceDir = path.resolve(arg.slice('--source-dir='.length));
    } else if (arg === '--source-dir') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --source-dir');
      sourceDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--out-android=')) {
      outAndroid = path.resolve(arg.slice('--out-android='.length));
    } else if (arg === '--out-android') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --out-android');
      outAndroid = path.resolve(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith('--out-harmony=')) {
      outHarmony = path.resolve(arg.slice('--out-harmony='.length));
    } else if (arg === '--out-harmony') {
      if (i + 1 >= argv.length) throw new Error('Missing value for --out-harmony');
      outHarmony = path.resolve(argv[i + 1]);
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: ${arg}`);
    }
  }

  if (!validTargets.has(target)) {
    throw new Error(`Invalid --target "${target}". Expected: android | harmony | all`);
  }
  if (!validEditions.has(edition)) {
    throw new Error(`Invalid --edition "${edition}". Expected: public-domain | full`);
  }

  const resolvedAndroid =
    outAndroid ?? path.join(workspaceRoot, 'android', 'app', 'src', 'main', 'assets', 'NativeData');
  const resolvedHarmony =
    outHarmony ??
    path.join(workspaceRoot, 'harmony', 'entry', 'src', 'main', 'resources', 'rawfile', 'NativeData');

  return {
    target,
    edition,
    skipDbExport,
    workspaceRoot,
    sourceDir,
    outAndroid: resolvedAndroid,
    outHarmony: resolvedHarmony,
  };
}

function getExpectedSalamanderFiles() {
  if (!existsSync(publicSalamanderDir)) {
    throw new Error(`Missing Salamander audio directory: ${publicSalamanderDir}`);
  }
  const files = readdirSync(publicSalamanderDir)
    .filter((name) => name.endsWith('.mp3'))
    .sort();
  if (files.length !== expectedSalamanderCount) {
    throw new Error(
      `Expected ${expectedSalamanderCount} Salamander MP3 files in public/audio/salamander, found ${files.length}`,
    );
  }
  return files;
}

function buildExpectedRelativePaths(salamanderFiles) {
  return [
    'pianovis.sqlite',
    'models/hands/left.glb',
    'models/hands/right.glb',
    'audio/solfege/voice-bank.json',
    ...salamanderFiles.map((name) => `audio/salamander/${name}`),
  ];
}

function verifySourceFiles(baseDir, relPaths) {
  const sizes = new Map();
  for (const relPath of relPaths) {
    const fullPath = path.join(baseDir, relPath);
    if (!existsSync(fullPath)) {
      throw new Error(`Missing required resource file: ${relPath}`);
    }
    const stat = statSync(fullPath);
    if (!stat.isFile() || stat.size <= 0) {
      throw new Error(`Required resource file is empty or not a regular file: ${relPath}`);
    }
    sizes.set(relPath, stat.size);
  }
  return sizes;
}

function sha256Prefix(filePath, length = 12) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex').slice(0, length);
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function displayTargetPath(targetDir, workspaceRoot) {
  const rel = path.relative(workspaceRoot, targetDir);
  if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) {
    return rel;
  }
  return path.basename(targetDir);
}

function copyNativeDataTarget({ srcDir, outDir, relPaths, expectedSizes, salamanderFiles }) {
  const expectedSalamanderSet = new Set(salamanderFiles);
  let totalBytes = 0;

  for (const relPath of relPaths) {
    const srcPath = path.join(srcDir, relPath);
    const dstPath = path.join(outDir, relPath);
    mkdirSync(path.dirname(dstPath), { recursive: true });
    copyFileSync(srcPath, dstPath);

    const copiedStat = statSync(dstPath);
    const expectedSize = expectedSizes.get(relPath);
    if (!copiedStat.isFile() || copiedStat.size <= 0 || copiedStat.size !== expectedSize) {
      throw new Error(
        `Copied resource verification failed for ${relPath}: expected ${expectedSize} bytes, got ${copiedStat.size}`,
      );
    }
    totalBytes += copiedStat.size;
  }

  const outSalamanderDir = path.join(outDir, 'audio', 'salamander');
  for (const entry of readdirSync(outSalamanderDir)) {
    if (entry.endsWith('.mp3') && !expectedSalamanderSet.has(entry)) {
      rmSync(path.join(outSalamanderDir, entry), { force: true });
    }
  }

  const actualSalamander = readdirSync(outSalamanderDir).filter((name) => name.endsWith('.mp3'));
  if (actualSalamander.length !== expectedSalamanderCount) {
    throw new Error(
      `Target Salamander MP3 count mismatch in ${path.basename(outDir)}: expected ${expectedSalamanderCount}, got ${actualSalamander.length}`,
    );
  }

  return totalBytes;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const salamanderFiles = getExpectedSalamanderFiles();
  const relPaths = buildExpectedRelativePaths(salamanderFiles);

  let stagingDir = null;
  let activeSourceDir = options.sourceDir;

  try {
    if (!options.skipDbExport) {
      stagingDir = mkdtempSync(path.join(os.tmpdir(), 'pianovis-mobile-export-'));
      const stagingDbPath = path.join(stagingDir, 'pianovis.sqlite');
      const iosExporter = path.join(repoRoot, 'ios', 'scripts', 'export_native_resources.mjs');
      execFileSync(
        process.execPath,
        [iosExporter, `--edition=${options.edition}`, `--out=${stagingDbPath}`],
        { cwd: repoRoot, stdio: 'inherit' },
      );
      activeSourceDir = stagingDir;
    } else if (!existsSync(path.join(activeSourceDir, 'pianovis.sqlite'))) {
      throw new Error(
        'Missing pianovis.sqlite for --skip-db-export. Run without --skip-db-export or pass --source-dir=<dir>.',
      );
    }

    const expectedSizes = verifySourceFiles(activeSourceDir, relPaths);
    const sqliteBytes = expectedSizes.get('pianovis.sqlite');
    const sqliteSha = sha256Prefix(path.join(activeSourceDir, 'pianovis.sqlite'));

    const targets = [];
    if (options.target === 'android' || options.target === 'all') {
      targets.push({ name: 'android', outDir: options.outAndroid });
    }
    if (options.target === 'harmony' || options.target === 'all') {
      targets.push({ name: 'harmony', outDir: options.outHarmony });
    }

    for (const item of targets) {
      const totalBytes = copyNativeDataTarget({
        srcDir: activeSourceDir,
        outDir: item.outDir,
        relPaths,
        expectedSizes,
        salamanderFiles,
      });
      console.log(
        `Exported ${item.name} NativeData (${displayTargetPath(item.outDir, options.workspaceRoot)}):\n` +
          `  edition: ${options.edition}${options.skipDbExport ? ' (reused existing sqlite)' : ''}\n` +
          `  files: ${relPaths.length} (${salamanderFiles.length} Salamander MP3s, voice-bank.json, left.glb, right.glb, pianovis.sqlite)\n` +
          `  totalBytes: ${totalBytes} (${formatMB(totalBytes)})\n` +
          `  sqliteBytes: ${sqliteBytes} (${formatMB(sqliteBytes)})\n` +
          `  sqliteSha256: ${sqliteSha}`,
      );
    }
  } finally {
    if (stagingDir) {
      rmSync(stagingDir, { recursive: true, force: true });
    }
  }
}

try {
  main();
} catch (err) {
  console.error(`export_mobile_resources failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
