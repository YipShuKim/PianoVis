import { common } from '@kit.AbilityKit';
import { util } from '@kit.ArkTS';
import { fileIo, picker } from '@kit.CoreFileKit';
import {
  isImportedSongId,
  PianoScore,
  SongCatalogEntry,
  SongPreview
} from '../model/PianoModels';
import { MidiFileParser, ParsedMidiImport } from './MidiFileParser';
import { parseCatalogEntryJson, parseScoreJson } from './SongDatabase';

const IMPORTED_DIR_NAME: string = 'ImportedMIDI';
const INDEX_FILE_NAME: string = 'index.json';

function readTextFile(path: string): string {
  const file = fileIo.openSync(path, fileIo.OpenMode.READ_ONLY);
  try {
    const stat = fileIo.statSync(path);
    if (stat.size <= 0) {
      return '';
    }
    const buf = new ArrayBuffer(stat.size);
    const readLen = fileIo.readSync(file.fd, buf);
    const decoder = util.TextDecoder.create('utf-8', { fatal: false });
    return decoder.decodeToString(new Uint8Array(buf, 0, Math.max(0, readLen)));
  } finally {
    fileIo.closeSync(file);
  }
}

function writeTextFile(path: string, content: string): void {
  const encoder = util.TextEncoder.create('utf-8');
  const bytes = encoder.encodeInto(content);
  const tmpPath = `${path}.tmp`;
  const file = fileIo.openSync(tmpPath, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
  try {
    const buffer: ArrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    fileIo.writeSync(file.fd, buffer);
    fileIo.fsyncSync(file.fd);
  } finally {
    fileIo.closeSync(file);
  }
  fileIo.renameSync(tmpPath, path);
}

export class ImportedSongStore {
  private static sharedInstance?: ImportedSongStore = undefined;

  static get shared(): ImportedSongStore {
    if (ImportedSongStore.sharedInstance === undefined) {
      ImportedSongStore.sharedInstance = new ImportedSongStore();
    }
    return ImportedSongStore.sharedInstance;
  }

  private context?: common.Context = undefined;
  private cachedEntries: SongCatalogEntry[] = [];
  private cachedPreviews: Map<string, SongPreview> = new Map<string, SongPreview>();
  private didLoad: boolean = false;

  attachContext(context: common.Context): void {
    this.context = context;
  }

  private getDirectoryPath(): string {
    if (this.context === undefined) {
      return '';
    }
    return `${this.context.filesDir}/${IMPORTED_DIR_NAME}`;
  }

  private ensureDirectory(): string {
    const dir = this.getDirectoryPath();
    if (dir.length > 0) {
      try {
        fileIo.mkdirSync(dir, true);
      } catch {
        // Directory may already exist.
      }
    }
    return dir;
  }

  private indexPath(): string {
    return `${this.getDirectoryPath()}/${INDEX_FILE_NAME}`;
  }

  private scorePath(id: string): string {
    return `${this.getDirectoryPath()}/${id}.score.json`;
  }

  private previewPath(id: string): string {
    return `${this.getDirectoryPath()}/${id}.preview.json`;
  }

  static isImportedId(id: string): boolean {
    return isImportedSongId(id);
  }

  loadEntries(): SongCatalogEntry[] {
    this.loadIfNeeded();
    return this.cachedEntries.slice();
  }

  private loadIfNeeded(): void {
    if (this.didLoad) {
      return;
    }
    this.didLoad = true;
    const dir = this.getDirectoryPath();
    if (dir.length === 0) {
      return;
    }
    try {
      const raw = readTextFile(this.indexPath());
      if (raw.length === 0) {
        return;
      }
      const parsed: Object | null = JSON.parse(raw) as Object | null;
      if (!Array.isArray(parsed)) {
        return;
      }
      const entries: SongCatalogEntry[] = [];
      for (let i = 0; i < parsed.length; i++) {
        const entry = parseCatalogEntryJson(JSON.stringify(parsed[i]));
        if (entry !== undefined) {
          entries.push(entry);
        }
      }
      this.cachedEntries = entries;
    } catch {
      this.cachedEntries = [];
    }
  }

  save(parsed: ParsedMidiImport): void {
    this.loadIfNeeded();
    const dir = this.ensureDirectory();
    if (dir.length > 0) {
      writeTextFile(this.scorePath(parsed.entry.id), JSON.stringify(parsed.score));
      writeTextFile(this.previewPath(parsed.entry.id), JSON.stringify(parsed.preview));
    }

    const next: SongCatalogEntry[] = [parsed.entry];
    for (let i = 0; i < this.cachedEntries.length; i++) {
      if (this.cachedEntries[i].id !== parsed.entry.id) {
        next.push(this.cachedEntries[i]);
      }
    }
    this.cachedEntries = next;
    this.cachedPreviews.set(parsed.entry.id, parsed.preview);

    if (dir.length > 0) {
      writeTextFile(this.indexPath(), JSON.stringify(this.cachedEntries));
    }
  }

  loadScore(id: string): PianoScore {
    const dir = this.getDirectoryPath();
    if (dir.length === 0) {
      throw new Error(`Imported MIDI storage is unavailable for ${id}`);
    }
    const raw = readTextFile(this.scorePath(id));
    return parseScoreJson(raw);
  }

  loadPreview(songId: string): SongPreview | undefined {
    this.loadIfNeeded();
    const cached = this.cachedPreviews.get(songId);
    if (cached !== undefined) {
      return cached;
    }
    const dir = this.getDirectoryPath();
    if (dir.length === 0) {
      return undefined;
    }
    try {
      const raw = readTextFile(this.previewPath(songId));
      if (raw.length === 0) {
        return undefined;
      }
      const preview = JSON.parse(raw) as SongPreview;
      if (preview !== null && typeof preview === 'object' && Array.isArray(preview.notes)) {
        this.cachedPreviews.set(songId, preview);
        return preview;
      }
      return undefined;
    } catch {
      return undefined;
    }
  }

  delete(id: string): void {
    this.loadIfNeeded();
    const dir = this.getDirectoryPath();
    if (dir.length > 0) {
      try {
        fileIo.unlinkSync(this.scorePath(id));
      } catch {
        // Ignore.
      }
      try {
        fileIo.unlinkSync(this.previewPath(id));
      } catch {
        // Ignore.
      }
    }

    const next: SongCatalogEntry[] = [];
    for (let i = 0; i < this.cachedEntries.length; i++) {
      if (this.cachedEntries[i].id !== id) {
        next.push(this.cachedEntries[i]);
      }
    }
    this.cachedEntries = next;
    this.cachedPreviews.delete(id);

    if (dir.length > 0) {
      try {
        writeTextFile(this.indexPath(), JSON.stringify(this.cachedEntries));
      } catch {
        // Ignore.
      }
    }
  }

  async pickAndImportMidi(context: common.Context): Promise<ParsedMidiImport | undefined> {
    this.attachContext(context);
    const docPicker = new picker.DocumentViewPicker(context);
    const selectOptions: picker.DocumentSelectOptions = {
      maxSelectNumber: 1,
      fileSuffixFilters: ['.mid', '.midi']
    };
    const uris = await docPicker.select(selectOptions);
    if (uris.length === 0) {
      return undefined;
    }
    return this.importFromUri(context, uris[0]);
  }

  async importFromUri(context: common.Context, uri: string): Promise<ParsedMidiImport> {
    this.attachContext(context);
    const file = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
    const chunks: Uint8Array[] = [];
    let totalLen = 0;
    try {
      const buf = new ArrayBuffer(64 * 1024);
      while (true) {
        const readLen = fileIo.readSync(file.fd, buf);
        if (readLen <= 0) {
          break;
        }
        const copy = new Uint8Array(buf.slice(0, readLen));
        chunks.push(copy);
        totalLen += readLen;
      }
    } finally {
      fileIo.closeSync(file);
    }

    const combined = new Uint8Array(totalLen);
    let offset = 0;
    for (let i = 0; i < chunks.length; i++) {
      combined.set(chunks[i], offset);
      offset += chunks[i].byteLength;
    }

    const segments = uri.split('/');
    const rawName = segments.length > 0 ? segments[segments.length - 1] : 'imported.mid';
    let decodedName = rawName;
    try {
      decodedName = decodeURIComponent(rawName);
    } catch {
      decodedName = rawName;
    }
    const parsed = MidiFileParser.parse(combined, decodedName);
    this.save(parsed);
    return parsed;
  }
}
