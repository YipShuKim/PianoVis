import { common } from '@kit.AbilityKit';
import { relationalStore } from '@kit.ArkData';
import { util } from '@kit.ArkTS';
import { fileIo } from '@kit.CoreFileKit';
import { ALL_APP_LANGUAGES, AppLanguage } from '../app/AppLanguage';
import {
  C_MAJOR_KEY,
  COMMON_TIME_SIGNATURE,
  DynamicEvent,
  Hand,
  KeySignature,
  LibraryInfo,
  LibraryPackInfo,
  LibrarySourceInfo,
  NoteEvent,
  parseDynamicMarking,
  PedalEvent,
  PianoScore,
  SongCatalogEntry,
  SongCategory,
  SongLocalizationRecord,
  SongNames,
  SongPreview,
  TimeSignature,
  TimeSignatureChange
} from '../model/PianoModels';
import { NativeZlib } from './NativeZlib';
import { SongPreviewPack } from './SongPreviewPack';

export const BUILTIN_DB_FILE_NAME: string = 'pianovis.sqlite';
export const EXTERNAL_DB_FILE_NAME: string = 'active_library.sqlite';
const PREVIEW_CACHE_CAPACITY: number = 256;

interface RawJsonKeySig {
  tonic?: string;
  mode?: string;
  sharps?: number;
  labelZh?: string;
  labelEn?: string;
}

interface RawJsonTimeSig {
  numerator?: number;
  denominator?: number;
}

interface RawJsonTimeSigChange {
  beat?: number;
  numerator?: number;
  denominator?: number;
}

interface RawJsonSongNames {
  popular?: string[];
  officialZh?: string;
  officialEn?: string;
  original?: string;
  originalLang?: string;
  originalLangEn?: string;
  catalogOpus?: string;
}

interface RawJsonCatalogEntry {
  id?: string;
  slug?: string;
  titleZh?: string;
  titleEn?: string;
  composer?: string;
  composerEn?: string;
  artistZh?: string;
  category?: string;
  difficulty?: number;
  difficultyLabel?: string;
  bpm?: number;
  tempoMarking?: string;
  timeSignature?: RawJsonTimeSig;
  timeSignatureChanges?: RawJsonTimeSigChange[];
  keySignature?: RawJsonKeySig;
  pickupBeats?: number;
  totalBeats?: number;
  noteCount?: number;
  description?: string;
  descriptionEn?: string;
  techniqueFocus?: string[];
  techniqueFocusEn?: string[];
  accentColor?: string;
  scoreFile?: string;
  popularityRank?: number;
  popularityScore?: number;
  names?: RawJsonSongNames;
  year?: string;
  eraOrStyle?: string;
  eraOrStyleEn?: string;
  detailedIntro?: string;
  detailedIntroEn?: string;
  practiceTips?: string[];
  practiceTipsEn?: string[];
}

interface RawJsonNoteEvent {
  id?: string;
  midi?: number;
  startBeat?: number;
  durationBeats?: number;
  velocity?: number;
  hand?: string;
  finger?: number;
  accidental?: string;
  isCrossover?: boolean;
  detuneCents?: number;
}

interface RawJsonPedalEvent {
  startBeat?: number;
  endBeat?: number;
}

interface RawJsonDynamicEvent {
  beat?: number;
  marking?: string;
}

interface RawJsonScore {
  notes?: RawJsonNoteEvent[];
  pedalEvents?: RawJsonPedalEvent[];
  dynamics?: RawJsonDynamicEvent[];
  totalBeats?: number;
  pickupBeats?: number;
  timeSignatureChanges?: RawJsonTimeSigChange[];
}

interface CompressedScoreRow {
  rawSize: number;
  payload: Uint8Array;
}

function parseSongCategory(raw: string | undefined): SongCategory {
  switch (raw) {
    case SongCategory.Beginner:
      return SongCategory.Beginner;
    case SongCategory.Etude:
      return SongCategory.Etude;
    case SongCategory.Classical:
      return SongCategory.Classical;
    case SongCategory.Modern:
      return SongCategory.Modern;
    case SongCategory.Ost:
      return SongCategory.Ost;
    case SongCategory.Pop:
      return SongCategory.Pop;
    default:
      return SongCategory.Classical;
  }
}

export function decodeStringArrayJson(raw: string): string[] {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return [];
  }
  try {
    const parsed: Object | null = JSON.parse(trimmed) as Object | null;
    if (!Array.isArray(parsed)) {
      return [];
    }
    const result: string[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const val: Object | null = parsed[i] as Object | null;
      if (typeof val === 'string') {
        result.push(val);
      }
    }
    return result;
  } catch {
    return [];
  }
}

export function parseCatalogEntryJson(jsonText: string): SongCatalogEntry | undefined {
  try {
    const raw = JSON.parse(jsonText) as RawJsonCatalogEntry | null;
    if (raw === null || typeof raw !== 'object' || typeof raw.id !== 'string' || raw.id.length === 0) {
      return undefined;
    }

    const ts: TimeSignature = raw.timeSignature !== undefined
      ? {
        numerator: typeof raw.timeSignature.numerator === 'number' ? raw.timeSignature.numerator : 4,
        denominator: typeof raw.timeSignature.denominator === 'number' ? raw.timeSignature.denominator : 4
      }
      : { numerator: COMMON_TIME_SIGNATURE.numerator, denominator: COMMON_TIME_SIGNATURE.denominator };

    let tsChanges: TimeSignatureChange[] | undefined = undefined;
    if (Array.isArray(raw.timeSignatureChanges) && raw.timeSignatureChanges.length > 0) {
      tsChanges = [];
      for (let i = 0; i < raw.timeSignatureChanges.length; i++) {
        const ch = raw.timeSignatureChanges[i];
        tsChanges.push({
          beat: typeof ch.beat === 'number' ? ch.beat : 0,
          numerator: typeof ch.numerator === 'number' ? ch.numerator : 4,
          denominator: typeof ch.denominator === 'number' ? ch.denominator : 4
        });
      }
    }

    const ks: KeySignature = raw.keySignature !== undefined
      ? {
        tonic: typeof raw.keySignature.tonic === 'string' ? raw.keySignature.tonic : 'C',
        mode: typeof raw.keySignature.mode === 'string' ? raw.keySignature.mode : 'major',
        sharps: typeof raw.keySignature.sharps === 'number' ? raw.keySignature.sharps : 0,
        labelZh: typeof raw.keySignature.labelZh === 'string' ? raw.keySignature.labelZh : 'C 大调',
        labelEn: typeof raw.keySignature.labelEn === 'string' ? raw.keySignature.labelEn : 'C Major'
      }
      : {
        tonic: C_MAJOR_KEY.tonic,
        mode: C_MAJOR_KEY.mode,
        sharps: C_MAJOR_KEY.sharps,
        labelZh: C_MAJOR_KEY.labelZh,
        labelEn: C_MAJOR_KEY.labelEn
      };

    let names: SongNames | undefined = undefined;
    if (raw.names !== undefined && raw.names !== null && typeof raw.names === 'object') {
      names = {
        popular: Array.isArray(raw.names.popular) ? raw.names.popular : undefined,
        officialZh: typeof raw.names.officialZh === 'string' ? raw.names.officialZh : undefined,
        officialEn: typeof raw.names.officialEn === 'string' ? raw.names.officialEn : undefined,
        original: typeof raw.names.original === 'string' ? raw.names.original : undefined,
        originalLang: typeof raw.names.originalLang === 'string' ? raw.names.originalLang : undefined,
        originalLangEn: typeof raw.names.originalLangEn === 'string' ? raw.names.originalLangEn : undefined,
        catalogOpus: typeof raw.names.catalogOpus === 'string' ? raw.names.catalogOpus : undefined
      };
    }

    return {
      id: raw.id,
      slug: typeof raw.slug === 'string' ? raw.slug : undefined,
      titleZh: typeof raw.titleZh === 'string' ? raw.titleZh : raw.id,
      titleEn: typeof raw.titleEn === 'string' ? raw.titleEn : raw.id,
      composer: typeof raw.composer === 'string' ? raw.composer : '',
      composerEn: typeof raw.composerEn === 'string' ? raw.composerEn : undefined,
      artistZh: typeof raw.artistZh === 'string' ? raw.artistZh : undefined,
      category: parseSongCategory(raw.category),
      difficulty: typeof raw.difficulty === 'number' ? raw.difficulty : 1,
      difficultyLabel: typeof raw.difficultyLabel === 'string' ? raw.difficultyLabel : '1',
      bpm: typeof raw.bpm === 'number' && raw.bpm > 0 ? raw.bpm : 120,
      tempoMarking: typeof raw.tempoMarking === 'string' ? raw.tempoMarking : 'Moderato',
      timeSignature: ts,
      timeSignatureChanges: tsChanges,
      keySignature: ks,
      pickupBeats: typeof raw.pickupBeats === 'number' ? raw.pickupBeats : undefined,
      totalBeats: typeof raw.totalBeats === 'number' ? raw.totalBeats : 0,
      noteCount: typeof raw.noteCount === 'number' ? raw.noteCount : 0,
      description: typeof raw.description === 'string' ? raw.description : '',
      descriptionEn: typeof raw.descriptionEn === 'string' ? raw.descriptionEn : undefined,
      techniqueFocus: Array.isArray(raw.techniqueFocus) ? raw.techniqueFocus : [],
      techniqueFocusEn: Array.isArray(raw.techniqueFocusEn) ? raw.techniqueFocusEn : undefined,
      accentColor: typeof raw.accentColor === 'string' ? raw.accentColor : '#D4AF5A',
      scoreFile: typeof raw.scoreFile === 'string' ? raw.scoreFile : `${raw.id}.json`,
      popularityRank: typeof raw.popularityRank === 'number' ? raw.popularityRank : 9999,
      popularityScore: typeof raw.popularityScore === 'number' ? raw.popularityScore : undefined,
      names,
      year: typeof raw.year === 'string' ? raw.year : undefined,
      eraOrStyle: typeof raw.eraOrStyle === 'string' ? raw.eraOrStyle : undefined,
      eraOrStyleEn: typeof raw.eraOrStyleEn === 'string' ? raw.eraOrStyleEn : undefined,
      detailedIntro: typeof raw.detailedIntro === 'string' ? raw.detailedIntro : undefined,
      detailedIntroEn: typeof raw.detailedIntroEn === 'string' ? raw.detailedIntroEn : undefined,
      practiceTips: Array.isArray(raw.practiceTips) ? raw.practiceTips : undefined,
      practiceTipsEn: Array.isArray(raw.practiceTipsEn) ? raw.practiceTipsEn : undefined
    };
  } catch {
    return undefined;
  }
}

export function parseScoreJson(jsonText: string): PianoScore {
  const raw = JSON.parse(jsonText) as RawJsonScore | null;
  if (raw === null || typeof raw !== 'object') {
    throw new Error('Invalid score JSON payload.');
  }

  const notes: NoteEvent[] = [];
  let maxEnd = 0.0;
  if (Array.isArray(raw.notes)) {
    for (let i = 0; i < raw.notes.length; i++) {
      const n = raw.notes[i];
      const startBeat = typeof n.startBeat === 'number' ? n.startBeat : 0;
      const durationBeats = typeof n.durationBeats === 'number' ? n.durationBeats : 0;
      if (startBeat + durationBeats > maxEnd) {
        maxEnd = startBeat + durationBeats;
      }
      notes.push({
        id: typeof n.id === 'string' ? n.id : `n${i + 1}`,
        midi: typeof n.midi === 'number' ? n.midi : 60,
        startBeat,
        durationBeats,
        velocity: typeof n.velocity === 'number' ? n.velocity : 0.72,
        hand: n.hand === Hand.Left ? Hand.Left : Hand.Right,
        finger: typeof n.finger === 'number' ? n.finger : 0,
        accidental: n.accidental,
        isCrossover: n.isCrossover,
        detuneCents: n.detuneCents
      });
    }
  }

  const pedalEvents: PedalEvent[] = [];
  if (Array.isArray(raw.pedalEvents)) {
    for (let i = 0; i < raw.pedalEvents.length; i++) {
      const p = raw.pedalEvents[i];
      if (typeof p.startBeat === 'number' && typeof p.endBeat === 'number') {
        pedalEvents.push({ startBeat: p.startBeat, endBeat: p.endBeat });
      }
    }
  }

  const dynamics: DynamicEvent[] = [];
  if (Array.isArray(raw.dynamics)) {
    for (let i = 0; i < raw.dynamics.length; i++) {
      const d = raw.dynamics[i];
      if (typeof d.beat === 'number') {
        dynamics.push({ beat: d.beat, marking: parseDynamicMarking(d.marking) });
      }
    }
  }

  let tsChanges: TimeSignatureChange[] | undefined = undefined;
  if (Array.isArray(raw.timeSignatureChanges) && raw.timeSignatureChanges.length > 0) {
    tsChanges = [];
    for (let i = 0; i < raw.timeSignatureChanges.length; i++) {
      const ch = raw.timeSignatureChanges[i];
      tsChanges.push({
        beat: typeof ch.beat === 'number' ? ch.beat : 0,
        numerator: typeof ch.numerator === 'number' ? ch.numerator : 4,
        denominator: typeof ch.denominator === 'number' ? ch.denominator : 4
      });
    }
  }

  const totalBeats = (typeof raw.totalBeats === 'number' && raw.totalBeats > 0)
    ? raw.totalBeats
    : Math.max(1.0, maxEnd);

  return {
    notes,
    pedalEvents,
    dynamics,
    totalBeats,
    pickupBeats: raw.pickupBeats,
    timeSignatureChanges: tsChanges
  };
}

export function scoreStemFromPath(raw: string): string {
  const parts = raw.split('/');
  const last = parts.length > 0 ? parts[parts.length - 1] : raw;
  const trimmed = last.trim();
  if (trimmed.toLowerCase().endsWith('.json')) {
    return trimmed.slice(0, trimmed.length - 5);
  }
  return trimmed;
}

function isSupportedAppLocale(locale: string): boolean {
  for (let i = 0; i < ALL_APP_LANGUAGES.length; i++) {
    if (ALL_APP_LANGUAGES[i] === locale) {
      return true;
    }
  }
  return false;
}

export class SongDatabase {
  private static sharedInstance?: SongDatabase = undefined;

  static get shared(): SongDatabase {
    if (SongDatabase.sharedInstance === undefined) {
      SongDatabase.sharedInstance = new SongDatabase();
    }
    return SongDatabase.sharedInstance;
  }

  private context?: common.Context = undefined;
  private store?: relationalStore.RdbStore = undefined;
  private activeDbName: string = BUILTIN_DB_FILE_NAME;
  private activeDbPath: string = '';
  private activeIsExternal: boolean = false;
  private failedExternalFallback: boolean = false;
  private cachedSchemaVersion?: number = undefined;
  private cachedHasPreviewsTable?: boolean = undefined;
  private previewCache: Map<string, SongPreview> = new Map<string, SongPreview>();
  private previewCacheOrder: string[] = [];
  private localizationCache?: Map<string, Map<string, SongLocalizationRecord>> = undefined;

  attachContext(context: common.Context): void {
    this.context = context;
  }

  getContext(): common.Context | undefined {
    return this.context;
  }

  get isUsingExternalLibrary(): boolean {
    return this.activeIsExternal;
  }

  getRdbDirectoryPath(): string {
    if (this.context === undefined) {
      return '';
    }
    return `${this.context.databaseDir}/rdb`;
  }

  getBuiltInDbPath(): string {
    const dir = this.getRdbDirectoryPath();
    return dir.length > 0 ? `${dir}/${BUILTIN_DB_FILE_NAME}` : '';
  }

  getExternalDbPath(): string {
    const dir = this.getRdbDirectoryPath();
    return dir.length > 0 ? `${dir}/${EXTERNAL_DB_FILE_NAME}` : '';
  }

  getActiveDbPath(): string {
    if (this.activeDbPath.length > 0) {
      return this.activeDbPath;
    }
    const extPath = this.getExternalDbPath();
    if (extPath.length > 0 && SongDatabase.isReadableNonEmptyFile(extPath)) {
      return extPath;
    }
    return this.getBuiltInDbPath();
  }

  static isReadableNonEmptyFile(path: string): boolean {
    try {
      const stat = fileIo.statSync(path);
      return stat.isFile() && stat.size >= 100;
    } catch {
      return false;
    }
  }

  private static removeSidecars(dbPath: string): void {
    const suffixes: ReadonlyArray<string> = ['-wal', '-shm', '-journal'];
    for (let i = 0; i < suffixes.length; i++) {
      try {
        fileIo.unlinkSync(`${dbPath}${suffixes[i]}`);
      } catch {
        // Sidecar may not exist.
      }
    }
  }

  async ensureBuiltInDatabaseCopied(): Promise<void> {
    if (this.context === undefined) {
      return;
    }
    const rdbDir = this.getRdbDirectoryPath();
    const targetPath = `${rdbDir}/${BUILTIN_DB_FILE_NAME}`;
    if (SongDatabase.isReadableNonEmptyFile(targetPath)) {
      return;
    }
    try {
      fileIo.mkdirSync(rdbDir, true);
    } catch {
      // Directory may already exist.
    }

    const bytes: Uint8Array = await this.context.resourceManager.getRawFileContent(
      `NativeData/${BUILTIN_DB_FILE_NAME}`
    );
    const tmpPath = `${targetPath}.tmp`;
    try {
      const file = fileIo.openSync(tmpPath, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      try {
        const buffer: ArrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        fileIo.writeSync(file.fd, buffer);
        fileIo.fsyncSync(file.fd);
      } finally {
        fileIo.closeSync(file);
      }
      SongDatabase.removeSidecars(targetPath);
      fileIo.renameSync(tmpPath, targetPath);
    } catch (err) {
      try {
        fileIo.unlinkSync(tmpPath);
      } catch {
        // Ignore cleanup failure.
      }
      throw new Error(`Failed to copy built-in database: ${String(err)}`);
    }
  }

  async reloadActiveDatabase(): Promise<void> {
    await this.closeStore();
    this.failedExternalFallback = false;
    this.clearRuntimeCaches();
  }

  private clearRuntimeCaches(): void {
    this.cachedSchemaVersion = undefined;
    this.cachedHasPreviewsTable = undefined;
    this.localizationCache = undefined;
    this.previewCache.clear();
    this.previewCacheOrder = [];
  }

  async closeStore(): Promise<void> {
    if (this.store !== undefined) {
      const toClose = this.store;
      this.store = undefined;
      try {
        await toClose.close();
      } catch {
        // Ignore close failures during teardown.
      }
    }
    this.activeDbPath = '';
    this.activeIsExternal = false;
  }

  private async openStoreIfNeeded(): Promise<relationalStore.RdbStore> {
    if (this.store !== undefined) {
      return this.store;
    }
    if (this.context === undefined) {
      throw new Error('SongDatabase context is not attached.');
    }

    const extPath = this.getExternalDbPath();
    if (!this.failedExternalFallback && SongDatabase.isReadableNonEmptyFile(extPath)) {
      try {
        const extStore = await this.openNamedStore(EXTERNAL_DB_FILE_NAME, true);
        const hasSongs = await SongDatabase.tableExists(extStore, 'songs');
        const count = hasSongs ? await SongDatabase.queryScalarInt(extStore, 'SELECT COUNT(*) FROM songs;') : 0;
        if (hasSongs && count > 0) {
          this.store = extStore;
          this.activeDbName = EXTERNAL_DB_FILE_NAME;
          this.activeDbPath = extPath;
          this.activeIsExternal = true;
          return extStore;
        }
        await extStore.close();
        throw new Error('External library database failed integrity probe.');
      } catch {
        this.failedExternalFallback = true;
      }
    }

    await this.ensureBuiltInDatabaseCopied();
    const builtInStore = await this.openNamedStore(BUILTIN_DB_FILE_NAME, true);
    this.store = builtInStore;
    this.activeDbName = BUILTIN_DB_FILE_NAME;
    this.activeDbPath = this.getBuiltInDbPath();
    this.activeIsExternal = false;
    return builtInStore;
  }

  private async openNamedStore(fileName: string, readOnly: boolean): Promise<relationalStore.RdbStore> {
    if (this.context === undefined) {
      throw new Error('SongDatabase context is not attached.');
    }
    const config: relationalStore.StoreConfig = {
      name: fileName,
      securityLevel: relationalStore.SecurityLevel.S1,
      encrypt: false,
      isReadOnly: readOnly
    };
    return await relationalStore.getRdbStore(this.context, config);
  }

  static async tableExists(store: relationalStore.RdbStore, name: string): Promise<boolean> {
    const rs = await store.querySql(
      "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1;",
      [name]
    );
    try {
      return rs.goToFirstRow();
    } finally {
      rs.close();
    }
  }

  static async queryScalarInt(store: relationalStore.RdbStore, sql: string): Promise<number> {
    const rs = await store.querySql(sql);
    try {
      if (rs.goToFirstRow()) {
        return Number(rs.getLong(0));
      }
      return 0;
    } finally {
      rs.close();
    }
  }

  static async queryMetaValue(store: relationalStore.RdbStore, key: string): Promise<string | undefined> {
    const rs = await store.querySql('SELECT value FROM meta WHERE key = ? LIMIT 1;', [key]);
    try {
      if (rs.goToFirstRow()) {
        return rs.getString(0);
      }
      return undefined;
    } finally {
      rs.close();
    }
  }

  static async readMetaMap(store: relationalStore.RdbStore): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (!(await SongDatabase.tableExists(store, 'meta'))) {
      return map;
    }
    const rs = await store.querySql('SELECT key, value FROM meta;');
    try {
      while (rs.goToNextRow()) {
        const key = rs.getString(0);
        const value = rs.getString(1);
        map.set(key, value);
      }
    } finally {
      rs.close();
    }
    return map;
  }

  private async detectSchemaVersion(store: relationalStore.RdbStore): Promise<number> {
    if (this.cachedSchemaVersion !== undefined) {
      return this.cachedSchemaVersion;
    }
    let version = 1;
    if (await SongDatabase.tableExists(store, 'meta')) {
      const raw = await SongDatabase.queryMetaValue(store, 'schema_version');
      if (raw !== undefined) {
        const parsed = Number.parseInt(raw, 10);
        if (Number.isFinite(parsed) && parsed > 0) {
          version = parsed;
        }
      }
    }
    this.cachedSchemaVersion = version;
    this.cachedHasPreviewsTable = await SongDatabase.tableExists(store, 'previews');
    return version;
  }

  async loadAllCatalogEntries(): Promise<SongCatalogEntry[]> {
    const store = await this.openStoreIfNeeded();
    const rs = await store.querySql(
      'SELECT json_payload FROM songs ORDER BY sort_order ASC, popularity_rank ASC, id ASC;'
    );
    const entries: SongCatalogEntry[] = [];
    try {
      while (rs.goToNextRow()) {
        const payload = rs.getString(0);
        const entry = parseCatalogEntryJson(payload);
        if (entry !== undefined) {
          entries.push(entry);
        }
      }
    } finally {
      rs.close();
    }

    const localized = await this.loadCatalogLocalizations(store);
    for (let i = 0; i < entries.length; i++) {
      const map = localized.get(entries[i].id);
      if (map !== undefined) {
        entries[i].localizations = map;
      }
    }
    return entries;
  }

  async loadCatalogEntry(id: string): Promise<SongCatalogEntry | undefined> {
    const store = await this.openStoreIfNeeded();
    const rs = await store.querySql(
      'SELECT json_payload FROM songs WHERE id = ? OR slug = ? LIMIT 1;',
      [id, id]
    );
    let entry: SongCatalogEntry | undefined = undefined;
    try {
      if (rs.goToFirstRow()) {
        entry = parseCatalogEntryJson(rs.getString(0));
      }
    } finally {
      rs.close();
    }
    if (entry === undefined) {
      return undefined;
    }
    const localized = await this.loadCatalogLocalizations(store);
    const map = localized.get(entry.id);
    if (map !== undefined) {
      entry.localizations = map;
    }
    return entry;
  }

  private async loadCatalogLocalizations(
    store: relationalStore.RdbStore
  ): Promise<Map<string, Map<string, SongLocalizationRecord>>> {
    if (this.localizationCache !== undefined) {
      return this.localizationCache;
    }
    const result = new Map<string, Map<string, SongLocalizationRecord>>();
    const hasTable = await SongDatabase.tableExists(store, 'song_i18n');
    if (!hasTable) {
      this.localizationCache = result;
      return result;
    }
    const rs = await store.querySql(
      'SELECT song_id, locale, title, composer, catalog_opus, description, ' +
      'technique_focus_json, era_or_style, original_lang, detailed_intro, ' +
      'practice_tips_json, aliases_json FROM song_i18n;'
    );
    try {
      while (rs.goToNextRow()) {
        const songId = rs.getString(0);
        const locale = rs.getString(1);
        if (!isSupportedAppLocale(locale)) {
          continue;
        }
        const record: SongLocalizationRecord = {
          songId,
          locale,
          title: rs.getString(2),
          composer: rs.getString(3),
          catalogOpus: rs.getString(4),
          description: rs.getString(5),
          techniqueFocus: decodeStringArrayJson(rs.getString(6)),
          eraOrStyle: rs.getString(7),
          originalLang: rs.getString(8),
          detailedIntro: rs.getString(9),
          practiceTips: decodeStringArrayJson(rs.getString(10)),
          aliases: decodeStringArrayJson(rs.getString(11))
        };
        let perSong = result.get(songId);
        if (perSong === undefined) {
          perSong = new Map<string, SongLocalizationRecord>();
          result.set(songId, perSong);
        }
        perSong.set(locale, record);
      }
    } finally {
      rs.close();
    }
    this.localizationCache = result;
    return result;
  }

  async loadSongI18n(songId: string, locale: AppLanguage): Promise<SongLocalizationRecord | undefined> {
    const store = await this.openStoreIfNeeded();
    const map = await this.loadCatalogLocalizations(store);
    return map.get(songId)?.get(locale);
  }

  async loadPreview(songId: string): Promise<SongPreview | undefined> {
    const cached = this.previewCache.get(songId);
    if (cached !== undefined) {
      this.touchPreviewKey(songId);
      return cached;
    }

    let store: relationalStore.RdbStore;
    try {
      store = await this.openStoreIfNeeded();
    } catch {
      return undefined;
    }

    await this.detectSchemaVersion(store);
    if (this.cachedHasPreviewsTable !== true) {
      return undefined;
    }

    const rs = await store.querySql(
      'SELECT song_id, start_sec, end_sec, total_sec, beats_per_measure, ' +
      'start_beat, end_beat, pickup_beats, min_midi, max_midi, note_count, ' +
      'notes_blob, chords_json FROM previews WHERE song_id = ? LIMIT 1;',
      [songId]
    );
    try {
      if (!rs.goToFirstRow()) {
        return undefined;
      }
      const resolvedId = rs.getString(0);
      const startSec = rs.getDouble(1);
      const endSec = rs.getDouble(2);
      const totalSec = rs.getDouble(3);
      const beatsPerMeasure = rs.getDouble(4);
      const startBeat = rs.getDouble(5);
      const endBeat = rs.getDouble(6);
      const pickupBeats = rs.getDouble(7);
      const minMidi = rs.getLong(8);
      const maxMidi = rs.getLong(9);
      const noteCount = Number(rs.getLong(10));
      const blob = rs.getBlob(11);
      const chordsJson = rs.getString(12);

      const preview = SongPreviewPack.fromRow(
        resolvedId.length > 0 ? resolvedId : songId,
        startSec,
        endSec,
        totalSec,
        beatsPerMeasure,
        startBeat,
        endBeat,
        pickupBeats,
        minMidi,
        maxMidi,
        noteCount,
        blob,
        chordsJson
      );
      this.storePreviewInCache(songId, preview);
      return preview;
    } catch {
      return undefined;
    } finally {
      rs.close();
    }
  }

  private touchPreviewKey(key: string): void {
    const idx = this.previewCacheOrder.indexOf(key);
    if (idx >= 0) {
      this.previewCacheOrder.splice(idx, 1);
    }
    this.previewCacheOrder.push(key);
  }

  private storePreviewInCache(key: string, preview: SongPreview): void {
    this.previewCache.set(key, preview);
    this.touchPreviewKey(key);
    while (this.previewCacheOrder.length > PREVIEW_CACHE_CAPACITY) {
      const evicted = this.previewCacheOrder.shift();
      if (evicted !== undefined) {
        this.previewCache.delete(evicted);
      }
    }
  }

  async loadScore(id: string, scoreFile?: string): Promise<PianoScore> {
    const jsonBytes = await this.loadScoreJsonBytes(id, scoreFile);
    const decoder = util.TextDecoder.create('utf-8', { fatal: false });
    const jsonText = decoder.decodeToString(jsonBytes);
    return parseScoreJson(jsonText);
  }

  async loadScoreJsonBytes(id: string, scoreFile?: string): Promise<Uint8Array> {
    const store = await this.openStoreIfNeeded();
    const version = await this.detectSchemaVersion(store);
    const primaryColumn = version >= 2 ? 'song_id' : 'id';

    let fetched = await this.queryCompressedScore(
      store,
      `SELECT raw_size, payload FROM scores WHERE ${primaryColumn} = ? LIMIT 1;`,
      id
    );

    if (fetched === undefined && scoreFile !== undefined) {
      const stem = scoreStemFromPath(scoreFile);
      if (stem.length > 0) {
        fetched = await this.queryCompressedScore(
          store,
          'SELECT raw_size, payload FROM scores WHERE score_stem = ? LIMIT 1;',
          stem
        );
      }
    }

    if (fetched === undefined) {
      const idStem = scoreStemFromPath(id);
      if (idStem.length > 0) {
        fetched = await this.queryCompressedScore(
          store,
          'SELECT raw_size, payload FROM scores WHERE score_stem = ? LIMIT 1;',
          idStem
        );
      }
    }

    if (fetched === undefined) {
      throw new Error(`Score not found in library database: ${scoreFile ?? id}`);
    }

    return NativeZlib.inflateRaw(fetched.payload, fetched.rawSize);
  }

  private async queryCompressedScore(
    store: relationalStore.RdbStore,
    sql: string,
    key: string
  ): Promise<CompressedScoreRow | undefined> {
    const rs = await store.querySql(sql, [key]);
    try {
      if (!rs.goToFirstRow()) {
        return undefined;
      }
      const rawSize = Number(rs.getLong(0));
      const payload = rs.getBlob(1);
      const row: CompressedScoreRow = { rawSize, payload };
      return row;
    } finally {
      rs.close();
    }
  }

  async loadLibraryInfo(): Promise<LibraryInfo> {
    const store = await this.openStoreIfNeeded();
    return SongDatabase.readLibraryInfoFromStore(store, this.getActiveDbPath(), this.activeIsExternal);
  }

  static async readLibraryInfoFromStore(
    store: relationalStore.RdbStore,
    dbPath: string,
    isExternal: boolean
  ): Promise<LibraryInfo> {
    const meta = await SongDatabase.readMetaMap(store);
    let schemaVersion = 1;
    const rawVer = meta.get('schema_version');
    if (rawVer !== undefined) {
      const parsed = Number.parseInt(rawVer, 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        schemaVersion = parsed;
      }
    }
    const actualSongCount = await SongDatabase.queryScalarInt(store, 'SELECT COUNT(*) FROM songs;');
    let fileSizeBytes = 0;
    if (dbPath.length > 0) {
      try {
        fileSizeBytes = fileIo.statSync(dbPath).size;
      } catch {
        fileSizeBytes = 0;
      }
    }

    const edition = meta.get('edition') ?? 'public-domain';
    const packId = meta.get('pack_id') ?? (edition === 'full' ? 'pianovis-full' : 'builtin-pd');
    const nameZh = meta.get('pack_name_zh') ?? (edition === 'full' ? '曲库' : '内置曲库');
    const nameEn = meta.get('pack_name_en') ?? (edition === 'full' ? 'Score Library' : 'Built-in Library');
    const version = meta.get('library_version') ?? String(schemaVersion);
    const contentDigest = meta.get('content_digest') ?? '';
    const builtAt = meta.get('built_at') ?? '';

    const packs: LibraryPackInfo[] = [];
    if (await SongDatabase.tableExists(store, 'packs')) {
      const rs = await store.querySql(
        'SELECT pack_id, edition, name_zh, name_en, version, source_url, song_count, installed_at FROM packs;'
      );
      try {
        while (rs.goToNextRow()) {
          const urlVal = rs.isColumnNull(5) ? '' : rs.getString(5);
          packs.push({
            packId: rs.getString(0),
            edition: rs.getString(1),
            nameZh: rs.getString(2),
            nameEn: rs.getString(3),
            version: rs.getString(4),
            sourceUrl: urlVal.length > 0 ? urlVal : undefined,
            songCount: Number(rs.getLong(6)),
            installedAtMs: Number(rs.getLong(7)) * 1000
          });
        }
      } finally {
        rs.close();
      }
    }

    if (packs.length === 0) {
      packs.push({
        packId,
        edition,
        nameZh,
        nameEn,
        version,
        songCount: actualSongCount,
        installedAtMs: 0
      });
    }

    const sources: LibrarySourceInfo[] = [];
    if (await SongDatabase.tableExists(store, 'sources')) {
      const rs = await store.querySql(
        'SELECT repo_name, url, stars, license, song_count, snapshot_date FROM sources ORDER BY song_count DESC, repo_name ASC;'
      );
      try {
        while (rs.goToNextRow()) {
          const urlVal = rs.isColumnNull(1) ? '' : rs.getString(1);
          const starsVal = rs.isColumnNull(2) ? undefined : Number(rs.getLong(2));
          sources.push({
            repoName: rs.getString(0),
            url: urlVal.length > 0 ? urlVal : undefined,
            stars: starsVal,
            license: rs.getString(3),
            songCount: Number(rs.getLong(4)),
            snapshotDate: rs.getString(5)
          });
        }
      } finally {
        rs.close();
      }
    }

    return {
      schemaVersion,
      edition,
      packId,
      nameZh,
      nameEn,
      version,
      songCount: actualSongCount,
      fileSizeBytes,
      isExternalLibrary: isExternal,
      contentDigest,
      builtAt,
      packs,
      sources
    };
  }

  async songCount(): Promise<number> {
    const store = await this.openStoreIfNeeded();
    return SongDatabase.queryScalarInt(store, 'SELECT COUNT(*) FROM songs;');
  }

  async scoreCount(): Promise<number> {
    const store = await this.openStoreIfNeeded();
    return SongDatabase.queryScalarInt(store, 'SELECT COUNT(*) FROM scores;');
  }
}
