/**
 * Per-song homepage previews and the PVSP v1 pack built from them.
 *
 * Storage (committed):
 *   - public/scores/<id>.json keeps its preview on the first line: {"preview":{...},
 *     The musical data follows untouched on the next line.
 *   - src/data/builtinSongPreviews.json keeps the previews of the built-in songs.
 * Output (generated, not committed): /previews/song-previews.v1.bin, emitted by the
 * Vite plugin in vite.config.ts during `vite build` and served from memory by `vite dev`.
 *
 * Preview field:
 *   id                catalog song id (score files only; some file names differ, e.g. mxl-fur-elise.json)
 *   startSec, endSec, totalSec, beatsPerMeasure, startBeat, endBeat, pickupBeats
 *                     float32 values, written in their shortest exact decimal form
 *   minMidi, maxMidi  pitch range drawn on the cover
 *   notes             base64 of the four PVSP note columns, 4 bytes per note:
 *                     x delta low byte | flags (x delta high nibble, hand, lead, velocity tier)
 *                     | sqrt width * 255 | MIDI pitch
 *   chords            [[x * 255, symbol], ...]
 *
 * Usage:
 *   node scripts/pack_song_previews.mjs              # pack and print size
 *   node scripts/pack_song_previews.mjs --out <file> # also write the pack
 */
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SCORES_DIR = path.join(ROOT, 'public', 'scores');
export const VIOLIN_SCORES_DIR = path.join(ROOT, 'public', 'violin-scores');
export const GUITAR_SCORES_DIR = path.join(ROOT, 'public', 'guitar-scores');
export const DRUM_SCORES_DIR = path.join(ROOT, 'public', 'drum-scores');
export const BUILTIN_PREVIEWS_FILE = path.join(ROOT, 'src', 'data', 'builtinSongPreviews.json');
export const PREVIEW_ASSET = 'previews/song-previews.v1.bin';
export const VIOLIN_PREVIEW_ASSET = 'previews/violin-previews.v1.bin';
export const GUITAR_PREVIEW_ASSET = 'previews/guitar-previews.v1.bin';
export const DRUM_PREVIEW_ASSET = 'previews/drum-previews.v1.bin';

/** Same values as PREVIEW_PACK in src/utils/songPreviewPack.ts; the generator asserts this. */
export const PACK_FORMAT = { magic: 0x50535650, version: 1, headerSize: 12, recordSize: 36, xMax: 4095 };

const FLOAT_FIELDS = ['startSec', 'endSec', 'totalSec', 'beatsPerMeasure', 'startBeat', 'endBeat', 'pickupBeats'];
const PREVIEW_HEAD = /^\{\s*"preview"\s*:\s*/;

/** Shortest decimal that reads back as the same float32. */
function float32(value) {
  const exact = Math.fround(value);
  for (let digits = 1; digits < 10; digits++) {
    const short = Number(exact.toPrecision(digits));
    if (Math.fround(short) === exact) return short;
  }
  return exact;
}

/** Converts a generated preview ({ id, notes: [{ x, w, midi, hand, isLead, velTier }], chords: [{ x, text }] }). */
export function toPreviewField(preview) {
  const count = preview.notes.length;
  const bytes = Buffer.alloc(4 * count);
  let previous = 0;
  preview.notes.forEach((n, i) => {
    // Columnar deltas compress repeated rhythms. Square-root widths favor short attacks.
    const x = Math.round(n.x * PACK_FORMAT.xMax);
    const delta = x - previous;
    previous = x;
    bytes[i] = delta & 255;
    bytes[count + i] = delta >>> 8 | n.hand << 4 | Number(n.isLead) << 5 | n.velTier << 6;
    bytes[2 * count + i] = Math.max(1, Math.round(Math.sqrt(n.w) * 255));
    bytes[3 * count + i] = n.midi;
  });
  const field = { id: preview.id };
  for (const key of FLOAT_FIELDS) field[key] = float32(preview[key]);
  field.minMidi = preview.minMidi;
  field.maxMidi = preview.maxMidi;
  field.notes = bytes.toString('base64');
  field.chords = preview.chords.map(c => [Math.round(c.x * 255), c.text]);
  return field;
}

/** Throws when a stored preview would be rejected by parseSongPreviewPack. Returns the note bytes. */
export function validatePreviewField(field, label) {
  const fail = (reason) => { throw new Error(`Invalid preview for ${label}: ${reason}`); };
  if (!field || typeof field !== 'object') fail('missing');
  if (typeof field.id !== 'string' || !field.id || field.id.includes('\0')) fail('id must be a non-empty string');
  const f = {};
  for (const key of FLOAT_FIELDS) {
    if (typeof field[key] !== 'number' || !Number.isFinite(field[key])) fail(`${key} is not a number`);
    f[key] = Math.fround(field[key]);
  }
  const { minMidi, maxMidi, notes, chords } = field;
  if (!Number.isInteger(minMidi) || !Number.isInteger(maxMidi) || minMidi < 0 || maxMidi > 127 || minMidi >= maxMidi) {
    fail('minMidi/maxMidi out of range');
  }
  if (!(f.startSec >= 0 && f.endSec > f.startSec && f.totalSec >= f.endSec)) fail('seconds out of order');
  if (!(f.startBeat >= 0 && f.endBeat > f.startBeat && f.pickupBeats >= 0 && f.pickupBeats < f.beatsPerMeasure &&
      (f.endBeat - f.startBeat) / f.beatsPerMeasure < 1024)) fail('beats out of range');
  if (typeof notes !== 'string') fail('notes is not a base64 string');
  const bytes = Buffer.from(notes, 'base64');
  if (bytes.toString('base64') !== notes || bytes.length % 4) fail('notes is not canonical base64 of 4-byte notes');
  const count = bytes.length / 4;
  if (!count || count > 4095) fail(`note count ${count}`);
  let x = 0;
  for (let i = 0; i < count; i++) {
    x += bytes[i] + ((bytes[count + i] & 15) << 8);
    if (!bytes[2 * count + i] || bytes[3 * count + i] > 127) fail(`note ${i} has no width or an invalid pitch`);
  }
  if (x > PACK_FORMAT.xMax) fail('note positions exceed the excerpt');
  if (!Array.isArray(chords) || chords.length > 8) fail('chords must be an array of at most 8 labels');
  for (const chord of chords) {
    if (!Array.isArray(chord) || chord.length !== 2 || !Number.isInteger(chord[0]) || chord[0] < 0 || chord[0] > 255 ||
        typeof chord[1] !== 'string' || !chord[1] || chord[1].includes('\0')) fail(`bad chord ${JSON.stringify(chord)}`);
  }
  return bytes;
}

/** Index just past the JSON value starting at `start` (objects and arrays only). */
function endOfValue(text, start) {
  let depth = 0, inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && --depth === 0) return i + 1;
  }
  throw new Error('Unterminated preview value');
}

/** Score text after its opening brace, without a leading preview member. */
function scoreBody(text, label) {
  const head = PREVIEW_HEAD.exec(text);
  if (!head) {
    if (text[0] !== '{') throw new Error(`${label} does not start with "{"`);
    if (text.includes('"preview"')) throw new Error(`${label} has a preview that is not its first member`);
    return text.slice(1);
  }
  let i = endOfValue(text, head[0].length);
  while (/\s/.test(text[i])) i++;
  if (text[i] !== ',') throw new Error(`${label} has only a preview`);
  // Drop only the line break written after the preview, so repeated runs give the same text.
  i++;
  if (text.startsWith('\r\n', i)) i += 2;
  else if (text[i] === '\n') i++;
  return text.slice(i);
}

/** Reads the preview from the first line, falling back to a full parse for reformatted files. */
export function readScorePreview(file) {
  const fd = openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(64 * 1024);
    const head = buffer.toString('utf8', 0, readSync(fd, buffer, 0, buffer.length, 0));
    const match = PREVIEW_HEAD.exec(head);
    const eol = head.indexOf('\n');
    if (match && eol > 0) {
      const line = head.slice(match[0].length, eol).trimEnd();
      if (line.endsWith(',')) {
        try {
          return JSON.parse(line.slice(0, -1));
        } catch {
          // Not the generated layout; read the whole file below.
        }
      }
    }
  } finally {
    closeSync(fd);
  }
  return JSON.parse(readFileSync(file, 'utf8')).preview;
}

/** Writes the preview as the first line and keeps the musical data byte for byte. Returns true if changed. */
export function writeScorePreview(file, field) {
  const label = path.basename(file);
  validatePreviewField(field, label);
  const text = readFileSync(file, 'utf8');
  // Keep the line ending Git checked out, so an unchanged preview does not touch the file.
  const eol = PREVIEW_HEAD.test(text) && /^[^\n]*\r\n/.test(text) ? '\r\n' : '\n';
  const next = `{"preview":${JSON.stringify(field)},${eol}${scoreBody(text, label)}`;
  if (next === text) return false;
  writeFileSync(file, next);
  return true;
}

/** Built-in previews keyed by song id, as fields with their id restored. */
export function readBuiltinPreviews() {
  const stored = JSON.parse(readFileSync(BUILTIN_PREVIEWS_FILE, 'utf8'));
  return Object.fromEntries(Object.entries(stored).map(([id, field]) => [id, { id, ...field }]));
}

/** One line per song keeps per-song diffs small; the key already names the song. */
export function writeBuiltinPreviews(previews) {
  const lines = Object.entries(previews).map(([id, { id: _id, ...field }]) => {
    validatePreviewField({ id, ...field }, id);
    return `  ${JSON.stringify(id)}: ${JSON.stringify(field)}`;
  });
  const next = `{\n${lines.join(',\n')}\n}\n`;
  let text = '';
  try {
    text = readFileSync(BUILTIN_PREVIEWS_FILE, 'utf8').replace(/\r\n/g, '\n');
  } catch {
    // First run.
  }
  if (next === text) return false;
  writeFileSync(BUILTIN_PREVIEWS_FILE, next);
  return true;
}

/** Converts an instrument score JSON's preview/previewNotes array (or PVSP preview object) into a PVSP v1 field. */
function normalizeInstrumentPreviewField(data, fallbackId, defaultMidi = 69) {
  if (!data || typeof data !== 'object') return null;
  const id = (typeof data.id === 'string' && data.id.trim()) || fallbackId;
  if (!id) return null;

  if (
    data.preview &&
    !Array.isArray(data.preview) &&
    typeof data.preview === 'object' &&
    typeof data.preview.notes === 'string'
  ) {
    return { ...data.preview, id: data.preview.id || id };
  }

  const rawList = Array.isArray(data.preview)
    ? data.preview
    : Array.isArray(data.previewNotes)
      ? data.previewNotes
      : null;
  if (!rawList || rawList.length === 0) return null;

  const normalizedNotes = rawList
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const x = Math.max(0, Math.min(1, Number(item.s) || 0));
      const w = Math.max(1e-4, Math.min(1, Number(item.d) || 0.01));
      const midi = Math.max(0, Math.min(127, Math.round(Number(item.m) || defaultMidi)));
      const hand = item.h === 0 ? 0 : 1;
      return {
        qx: Math.round(x * PACK_FORMAT.xMax),
        idx,
        x,
        w,
        midi,
        hand,
        isLead: false,
        velTier: 2,
      };
    })
    .sort((a, b) => a.qx - b.qx || a.idx - b.idx)
    .slice(0, 4095);

  if (normalizedNotes.length === 0) return null;

  let minPitch = 127;
  let maxPitch = 0;
  for (const n of normalizedNotes) {
    if (n.midi < minPitch) minPitch = n.midi;
    if (n.midi > maxPitch) maxPitch = n.midi;
  }
  const minMidi = Math.max(0, Math.min(125, minPitch - 2));
  const maxMidi = Math.min(127, Math.max(minMidi + 2, maxPitch + 2));

  const ts = data.stats?.timeSignature || data.timeSignature;
  const num = Number(ts?.numerator) > 0 ? Number(ts.numerator) : 4;
  const den = Number(ts?.denominator) > 0 ? Number(ts.denominator) : 4;
  const beatsPerMeasure = Math.max(0.5, num * (4 / den));

  const rawPickup = Number(data.pickupBeats) || 0;
  const pickupBeats = rawPickup >= 0 && rawPickup < beatsPerMeasure ? rawPickup : 0;

  const rawTotalBeats =
    Number(data.totalBeats) > 0 ? Number(data.totalBeats) : beatsPerMeasure * 16;
  const startBeat = 0;
  const endBeat = Math.min(
    Math.max(beatsPerMeasure, rawTotalBeats),
    beatsPerMeasure * 1000,
  );

  const bpm =
    Number(data.stats?.bpm || data.bpm) > 0 ? Number(data.stats?.bpm || data.bpm) : 100;
  const rawDurationSec =
    Number(data.stats?.durationSec) > 0
      ? Number(data.stats.durationSec)
      : (rawTotalBeats * 60) / bpm;
  const totalSec = Math.max(1, rawDurationSec);
  const startSec = 0;
  const endSec = totalSec <= 60 ? totalSec : 45;

  return toPreviewField({
    id,
    startSec,
    endSec,
    totalSec,
    beatsPerMeasure,
    startBeat,
    endBeat,
    pickupBeats,
    minMidi,
    maxMidi,
    notes: normalizedNotes,
    chords: [],
  });
}

/** Converts a violin score JSON's preview/previewNotes array (or PVSP preview object) into a PVSP v1 field. */
export function normalizeViolinPreviewField(data, fallbackId) {
  return normalizeInstrumentPreviewField(data, fallbackId, 69);
}

/** Converts a guitar score JSON's preview/previewNotes array (or PVSP preview object) into a PVSP v1 field. */
export function normalizeGuitarPreviewField(data, fallbackId) {
  return normalizeInstrumentPreviewField(data, fallbackId, 64);
}

/** Converts a drum score JSON's preview/previewNotes array (or PVSP preview object) into a PVSP v1 field. */
export function normalizeDrumPreviewField(data, fallbackId) {
  return normalizeInstrumentPreviewField(data, fallbackId, 38);
}

/** Collects and converts preview fields from public/violin-scores/*.json in name order. */
export function collectViolinPreviews({
  allowMissing = false,
  scoresDir = VIOLIN_SCORES_DIR,
} = {}) {
  if (!existsSync(scoresDir)) {
    return { entries: [], missing: [] };
  }
  const entries = [];
  const missing = [];
  for (const name of readdirSync(scoresDir).filter((f) => f.endsWith('.json')).sort()) {
    const raw = JSON.parse(readFileSync(path.join(scoresDir, name), 'utf8'));
    const preview = normalizeViolinPreviewField(raw, name.slice(0, -5));
    if (preview) entries.push(preview);
    else missing.push(name);
  }
  if (missing.length && !allowMissing) {
    throw new Error(
      `Missing preview in ${missing.length} violin score(s): ${missing.slice(0, 5).join(', ')}`,
    );
  }
  return { entries, missing };
}

/** Collects and converts preview fields from public/guitar-scores/*.json in name order. */
export function collectGuitarPreviews({
  allowMissing = false,
  scoresDir = GUITAR_SCORES_DIR,
} = {}) {
  if (!existsSync(scoresDir)) {
    return { entries: [], missing: [] };
  }
  const entries = [];
  const missing = [];
  for (const name of readdirSync(scoresDir).filter((f) => f.endsWith('.json')).sort()) {
    const raw = JSON.parse(readFileSync(path.join(scoresDir, name), 'utf8'));
    const preview = normalizeGuitarPreviewField(raw, name.slice(0, -5));
    if (preview) entries.push(preview);
    else missing.push(name);
  }
  if (missing.length && !allowMissing) {
    throw new Error(
      `Missing preview in ${missing.length} guitar score(s): ${missing.slice(0, 5).join(', ')}`,
    );
  }
  return { entries, missing };
}

/** Collects and converts preview fields from public/drum-scores/*.json in name order. */
export function collectDrumPreviews({
  allowMissing = false,
  scoresDir = DRUM_SCORES_DIR,
} = {}) {
  if (!existsSync(scoresDir)) {
    return { entries: [], missing: [] };
  }
  const entries = [];
  const missing = [];
  for (const name of readdirSync(scoresDir).filter((f) => f.endsWith('.json')).sort()) {
    const raw = JSON.parse(readFileSync(path.join(scoresDir, name), 'utf8'));
    const preview = normalizeDrumPreviewField(raw, name.slice(0, -5));
    if (preview) entries.push(preview);
    else missing.push(name);
  }
  if (missing.length && !allowMissing) {
    throw new Error(
      `Missing preview in ${missing.length} drum score(s): ${missing.slice(0, 5).join(', ')}`,
    );
  }
  return { entries, missing };
}

/** Built-in songs first, then score files in name order. */
export function collectSongPreviews({ allowMissing = false } = {}) {
  const entries = Object.values(readBuiltinPreviews());
  const missing = [];
  for (const name of readdirSync(SCORES_DIR).filter(f => f.endsWith('.json')).sort()) {
    const preview = readScorePreview(path.join(SCORES_DIR, name));
    if (preview) entries.push(preview);
    else missing.push(name);
  }
  if (missing.length && !allowMissing) {
    throw new Error(`Missing preview in ${missing.length} score(s): ${missing.slice(0, 5).join(', ')}. ` +
      'Run: npm run generate:previews -- --song <id>');
  }
  return { entries, missing };
}

/** Encodes preview fields as PVSP v1. */
export function packSongPreviews(entries) {
  const { magic, version, headerSize, recordSize } = PACK_FORMAT;
  const ids = new Set();
  const symbols = new Map();
  const notes = entries.map((field) => {
    const bytes = validatePreviewField(field, field?.id);
    if (ids.has(field.id)) throw new Error(`Duplicate preview id: ${field.id}`);
    ids.add(field.id);
    for (const [, text] of field.chords) if (!symbols.has(text)) symbols.set(text, symbols.size);
    return bytes;
  });
  if (entries.length > 0xffff || symbols.size > 0xffff) throw new Error('Too many previews or chord symbols');
  const strings = Buffer.from([...ids, ...symbols.keys()].join('\0'));
  let offset = headerSize + strings.length + recordSize * entries.length;
  const size = entries.reduce((sum, field, i) => sum + notes[i].length + field.chords.length * 3, offset);
  const out = Buffer.alloc(size);
  out.writeUInt32LE(magic, 0);
  out.writeUInt16LE(version, 4);
  out.writeUInt16LE(entries.length, 6);
  out.writeUInt32LE(strings.length, 8);
  strings.copy(out, headerSize);
  let index = headerSize + strings.length;
  entries.forEach((field, i) => {
    for (const key of FLOAT_FIELDS) index = out.writeFloatLE(field[key], index);
    out[index++] = field.minMidi;
    out[index++] = field.maxMidi;
    index = out.writeUInt16LE(notes[i].length / 4 | field.chords.length << 12, index);
    index = out.writeUInt32LE(offset, index);
    offset += notes[i].copy(out, offset);
    for (const [x, text] of field.chords) {
      out[offset++] = x;
      offset = out.writeUInt16LE(symbols.get(text), offset);
    }
  });
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const started = performance.now();
  const pack = packSongPreviews(collectSongPreviews().entries);
  const outIndex = process.argv.indexOf('--out');
  if (outIndex > 0) {
    const out = path.resolve(process.argv[outIndex + 1]);
    mkdirSync(path.dirname(out), { recursive: true });
    writeFileSync(out, pack);
  }
  console.log(`PVSP v1: ${pack.readUInt16LE(6)} songs, ${pack.length} bytes, gzip ${gzipSync(pack).length} bytes, ` +
    `${Math.round(performance.now() - started)} ms`);
}
