/// <reference types="vite/client" />
import type {
  DynamicEvent,
  NoteEvent,
  PedalEvent,
  PreviewNote,
  SongCatalogEntry,
  SongDefinition,
  SongDetailedMeta,
  TimeSignatureChange,
} from '../types/piano';
import { SONGS } from './songs';
import { assignRolledVoices } from '../utils/handReach';
import { MUSETRAINER_CATALOG } from './catalog/musetrainerCatalog';
import { BEGINNER_EXTRA_CATALOG } from './catalog/beginnerExtraCatalog';
import { PD_BEGINNER_WORLD_CATALOG } from './catalog/pdBeginnerWorldCatalog';
import { ETUDE_CATALOG } from './catalog/etudeCatalog';
import { PD_BURG_CZERNY_CATALOG } from './catalog/pdBurgCzernyCatalog';
import { PD_BEYER_HANON_CATALOG } from './catalog/pdBeyerHanonCatalog';
import { PD_ETUDE_EXPAND_CATALOG } from './catalog/pdEtudeExpandCatalog';
import { POP_CATALOG } from './catalog/popCatalog';
import { POP_EXTRA_CATALOG } from './catalog/popExtraCatalog';
import { MODERN_POP_EXPAND_CATALOG } from './catalog/modernPopExpandCatalog';
import { CLASSICAL_EXTRA_CATALOG } from './catalog/classicalExtraCatalog';
import { CLASSICAL_MORE_CATALOG } from './catalog/classicalMoreCatalog';
import { MODERN_PIANO_CATALOG } from './catalog/modernPianoCatalog';
import { PD_BACH_CATALOG } from './catalog/pdBachCatalog';
import { PD_ROMANTIC_CATALOG } from './catalog/pdRomanticCatalog';
import { PD_CLASSICAL_MASTERS_CATALOG } from './catalog/pdClassicalMastersCatalog';
import { getSongDetails } from './songDetails';
import { BEGINNER_EXTRA_SONG_DETAILS } from './songDetailsBeginnerExtra';
import { PD_BEGINNER_WORLD_SONG_DETAILS } from './songDetailsPdBeginnerWorld';
import { ETUDE_SONG_DETAILS } from './songDetailsEtude';
import { PD_BURG_CZERNY_SONG_DETAILS } from './songDetailsPdBurgCzerny';
import { PD_BEYER_HANON_SONG_DETAILS } from './songDetailsPdBeyerHanon';
import { PD_ETUDE_EXPAND_SONG_DETAILS } from './songDetailsPdEtudeExpand';
import { POP_EXTRA_SONG_DETAILS } from './songDetailsPopExtra';
import { MODERN_POP_EXPAND_SONG_DETAILS } from './songDetailsModernPopExpand';
import { CLASSICAL_EXTRA_SONG_DETAILS } from './songDetailsClassicalExtra';
import { CLASSICAL_MORE_SONG_DETAILS } from './songDetailsClassicalMore';
import { MODERN_PIANO_SONG_DETAILS } from './songDetailsModernPiano';
import { PD_BACH_SONG_DETAILS } from './songDetailsPdBach';
import { PD_ROMANTIC_SONG_DETAILS } from './songDetailsPdRomantic';
import { PD_CLASSICAL_MASTERS_SONG_DETAILS } from './songDetailsPdClassicalMasters';
import { SONG_SLUGS } from './songSlugs';
import { fetchScoreJsonCached } from '../utils/modulePreload';

interface LazyScorePayload {
  notes: NoteEvent[];
  pedalEvents: PedalEvent[];
  dynamics: DynamicEvent[];
  totalBeats: number;
  pickupBeats?: number;
  timeSignatureChanges?: TimeSignatureChange[];
}

const BEGINNER_IDS = new Set([
  'jingle-bells',
  'happy-birthday',
  'happy-new-year',
  'ode-to-joy',
  'two-tigers',
]);

const BUILTIN_BEGINNER_SONGS: readonly SongDefinition[] = SONGS.filter((s) =>
  BEGINNER_IDS.has(s.id),
);

const BUILTIN_CLASSICAL_FALLBACKS: readonly SongDefinition[] = SONGS.filter(
  (s) => !BEGINNER_IDS.has(s.id),
);

const BUILTIN_MAP = new Map<string, SongDefinition>(
  SONGS.map((s) => [
    s.id,
    { ...s, category: s.category ?? (BEGINNER_IDS.has(s.id) ? 'beginner' : 'classical') },
  ]),
);

const EXTRA_DETAILS_MAP: Record<string, SongDetailedMeta> = {
  ...BEGINNER_EXTRA_SONG_DETAILS,
  ...PD_BEGINNER_WORLD_SONG_DETAILS,
  ...ETUDE_SONG_DETAILS,
  ...PD_BURG_CZERNY_SONG_DETAILS,
  ...PD_BEYER_HANON_SONG_DETAILS,
  ...PD_ETUDE_EXPAND_SONG_DETAILS,
  ...CLASSICAL_EXTRA_SONG_DETAILS,
  ...CLASSICAL_MORE_SONG_DETAILS,
  ...PD_ROMANTIC_SONG_DETAILS,
  ...PD_CLASSICAL_MASTERS_SONG_DETAILS,
  ...MODERN_PIANO_SONG_DETAILS,
  ...PD_BACH_SONG_DETAILS,
  ...POP_EXTRA_SONG_DETAILS,
  ...MODERN_POP_EXPAND_SONG_DETAILS,
};

const MAX_PREVIEW_NOTES = 72;

function buildPreviewNotes(song: SongDefinition): PreviewNote[] {
  const total = Math.max(1, song.totalBeats);
  const notes = song.notes;
  if (notes.length === 0) return [];

  const step = notes.length > MAX_PREVIEW_NOTES ? notes.length / MAX_PREVIEW_NOTES : 1;
  const out: PreviewNote[] = [];
  for (let i = 0; i < Math.min(notes.length, MAX_PREVIEW_NOTES); i++) {
    const idx = Math.min(notes.length - 1, Math.floor(i * step));
    const n = notes[idx];
    const s = Math.max(0, Math.min(1, Number((n.startBeat / total).toFixed(4))));
    const d = Math.max(0.008, Math.min(1 - s, Number((n.durationBeats / total).toFixed(4))));
    out.push({
      s,
      d,
      m: n.midi,
      h: n.hand === 'right' ? 1 : 0,
    });
  }
  return out;
}

function toBuiltinCatalogEntry(
  song: SongDefinition,
  category: 'beginner' | 'classical',
): SongCatalogEntry {
  return {
    id: song.id,
    titleZh: song.titleZh,
    titleEn: song.titleEn,
    composer: song.composer,
    category,
    difficulty: song.difficulty,
    difficultyLabel: song.difficultyLabel,
    bpm: song.bpm,
    tempoMarking: song.tempoMarking,
    timeSignature: song.timeSignature,
    ...(song.timeSignatureChanges ? { timeSignatureChanges: song.timeSignatureChanges } : {}),
    keySignature: song.keySignature,
    pickupBeats: song.pickupBeats,
    totalBeats: song.totalBeats,
    noteCount: song.notes.length,
    description: song.description,
    techniqueFocus: song.techniqueFocus,
    accentColor: song.accentColor,
    previewNotes: buildPreviewNotes(song),
  };
}

/** Preserve paragraph boundaries for the drawer and remove editorial markup. */
export function plainSongIntro(value: string): string {
  return value
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/<[^>\n]+>/g, '')
    .replace(/^[ \t]*(?:[>#*+-]+\s*|\d+\.\s+)+/gm, '')
    .replace(/([A-G])#(?=\d|\b)/g, '$1♯')
    .replace(/[*_~`#>\[\]]/g, '')
    .trim();
}

export function extractCardSummary(detailedIntro: string, fallback: string): string {
  const source = plainSongIntro(detailedIntro) || plainSongIntro(fallback) || '暂无简介。';
  const first = source.split(/[\r\n]/, 1)[0].trim();
  // Skip punctuation inside titles, opus numbers, initials and decimal numbers.
  const boundary = /《[^》]*》|[。！？]+[”’」』]*|[!?]+(?=["’”]?(?:\s|$))["’”]?|(?<!\b(?:Op|No|Anh|Vol|Dr|Mr|Mrs|St|ca|ed|vs|[A-Z]))\.(?=["’”]?(?:\s|$))["’”]?/gi;
  for (const match of first.matchAll(boundary)) {
    if (!match[0].startsWith('《')) return first.slice(0, match.index! + match[0].length);
  }
  return first;
}

function buildCatalog(): SongCatalogEntry[] {
  const seen = new Set<string>();
  const seenSlugs = new Set<string>();
  const result: SongCatalogEntry[] = [];

  const pushUnique = (entry: SongCatalogEntry) => {
    if (seen.has(entry.id)) return;
    const slug = SONG_SLUGS[entry.id];
    if (!slug) {
      throw new Error(`Missing readable URL slug for song ID: ${entry.id}`);
    }
    if (seenSlugs.has(slug)) {
      throw new Error(`Duplicate readable URL slug: ${slug} (${entry.id})`);
    }
    seen.add(entry.id);
    seenSlugs.add(slug);
    const resolvedDetails = resolveSongDetails(entry);
    const detailedIntro = plainSongIntro(resolvedDetails.detailedIntro) || plainSongIntro(entry.description) || entry.titleZh;
    result.push({
      ...entry,
      ...resolvedDetails,
      slug,
      detailedIntro,
      description: extractCardSummary(detailedIntro, entry.description),
    });
  };

  for (const song of BUILTIN_BEGINNER_SONGS) {
    pushUnique(toBuiltinCatalogEntry(song, 'beginner'));
  }

  for (const entry of BEGINNER_EXTRA_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of PD_BEGINNER_WORLD_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of ETUDE_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of PD_BURG_CZERNY_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of PD_BEYER_HANON_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of PD_ETUDE_EXPAND_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of MUSETRAINER_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of CLASSICAL_EXTRA_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of CLASSICAL_MORE_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of PD_BACH_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of PD_ROMANTIC_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of PD_CLASSICAL_MASTERS_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of MODERN_PIANO_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of POP_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of POP_EXTRA_CATALOG) {
    pushUnique(entry);
  }

  for (const entry of MODERN_POP_EXPAND_CATALOG) {
    pushUnique(entry);
  }

  // Keep built-in classical scores visible as fallbacks if missing from external catalogs
  for (const song of BUILTIN_CLASSICAL_FALLBACKS) {
    pushUnique(toBuiltinCatalogEntry(song, 'classical'));
  }

  return result;
}

export const SONG_CATALOG: SongCatalogEntry[] = buildCatalog();

const CATALOG_BY_SLUG = new Map<string, SongCatalogEntry>(
  SONG_CATALOG.map((entry) => [entry.slug!, entry]),
);

const LOADED_SONG_CACHE = new Map<string, SongDefinition>();

function normalizeScoreCacheUrl(rawUrl: string): string {
  try {
    if (/^https?:\/\//i.test(rawUrl)) {
      return new URL(rawUrl).pathname;
    }
  } catch {
    // Fall through to simple query/hash strip
  }
  return rawUrl.split(/[?#]/, 1)[0];
}

const CATALOG_ID_BY_SCORE_URL = new Map<string, string>();
for (const entry of SONG_CATALOG) {
  if (!entry.scoreUrl) continue;
  const pathname = normalizeScoreCacheUrl(entry.scoreUrl);
  CATALOG_ID_BY_SCORE_URL.set(pathname, entry.id);
  try {
    const decoded = decodeURIComponent(pathname);
    if (decoded !== pathname) {
      CATALOG_ID_BY_SCORE_URL.set(decoded, entry.id);
    }
  } catch {
    // Ignore malformed URI sequence
  }
}

/**
 * Drops invalidated score entries from the in-memory cache so the next open fetches fresh data.
 * Passing an empty/undefined list clears all cached scores.
 */
export function invalidateLoadedScoreCache(urls?: readonly string[]): number {
  if (!urls || urls.length === 0) {
    const count = LOADED_SONG_CACHE.size;
    LOADED_SONG_CACHE.clear();
    return count;
  }
  let removed = 0;
  for (const rawUrl of urls) {
    if (!rawUrl) continue;
    const pathname = normalizeScoreCacheUrl(rawUrl);
    const candidates = [pathname];
    try {
      const decoded = decodeURIComponent(pathname);
      if (decoded !== pathname) candidates.push(decoded);
    } catch {
      // Ignore malformed URI sequence
    }
    for (const candidate of candidates) {
      const songId = CATALOG_ID_BY_SCORE_URL.get(candidate);
      if (songId && LOADED_SONG_CACHE.delete(songId)) {
        removed += 1;
      }
      if (LOADED_SONG_CACHE.delete(candidate)) {
        removed += 1;
      }
    }
  }
  return removed;
}

/**
 * Looks up a catalog entry strictly by its readable URL slug (no internal ID fallback).
 */
export function getCatalogEntryBySlug(slug: string): SongCatalogEntry | undefined {
  return CATALOG_BY_SLUG.get(slug);
}

/**
 * Safely resolves rich multilingual metadata & practice tips for any song.
 * Checks expanded pop/classical detail tables first, then `songDetails.ts`.
 */
export function resolveSongDetails(
  song: Pick<
    SongCatalogEntry,
    | 'id'
    | 'titleZh'
    | 'titleEn'
    | 'composer'
    | 'category'
    | 'difficultyLabel'
    | 'description'
    | 'techniqueFocus'
  >,
): SongDetailedMeta {
  const extra = EXTRA_DETAILS_MAP[song.id];
  if (extra) {
    return extra;
  }
  return getSongDetails(song);
}

/**
 * Resolves a full playable `SongDefinition` strictly by readable URL slug.
 * Non-slug internal IDs (e.g. `pop-famous-jay-qinghuaci`) are intentionally NOT supported.
 * Lazy catalog entries fetch their compact JSON score once and cache it;
 * built-in songs resolve synchronously into the cache.
 */
export async function loadSongBySlug(
  slug: string,
  signal?: AbortSignal,
): Promise<SongDefinition> {
  const entry = CATALOG_BY_SLUG.get(slug);
  if (!entry) {
    throw new Error(`乐谱未找到：${slug}`);
  }

  const cached = LOADED_SONG_CACHE.get(entry.id);
  if (cached) return cached;

  if (entry.scoreUrl) {
    const response = await fetchScoreJsonCached(entry.scoreUrl, { signal });
    if (!response.ok) {
      throw new Error(`乐谱加载失败 (${response.status})：${entry.titleZh}`);
    }

    const payload = (await response.json()) as LazyScorePayload;
    if (!payload || !Array.isArray(payload.notes)) {
      throw new Error(`乐谱数据格式无效：${entry.titleZh}`);
    }

    const song: SongDefinition = {
      id: entry.id,
      slug: entry.slug,
      titleZh: entry.titleZh,
      titleEn: entry.titleEn,
      composer: entry.composer,
      category: entry.category,
      difficulty: entry.difficulty,
      difficultyLabel: entry.difficultyLabel,
      bpm: entry.bpm,
      tempoMarking: entry.tempoMarking,
      timeSignature: entry.timeSignature,
      ...(payload.timeSignatureChanges ?? entry.timeSignatureChanges
        ? { timeSignatureChanges: payload.timeSignatureChanges ?? entry.timeSignatureChanges }
        : {}),
      keySignature: entry.keySignature,
      pickupBeats: payload.pickupBeats ?? entry.pickupBeats,
      totalBeats: payload.totalBeats || entry.totalBeats,
      description: entry.description,
      techniqueFocus: entry.techniqueFocus,
      accentColor: entry.accentColor,
      notes: assignRolledVoices(payload.notes),
      pedalEvents: Array.isArray(payload.pedalEvents) ? payload.pedalEvents : [],
      dynamics: Array.isArray(payload.dynamics) ? payload.dynamics : [],
    };

    LOADED_SONG_CACHE.set(entry.id, song);
    return song;
  }

  const builtin = BUILTIN_MAP.get(entry.id);
  if (builtin) {
    const songWithSlug: SongDefinition = {
      ...builtin, notes: assignRolledVoices(builtin.notes), slug: entry.slug, description: entry.description,
    };
    LOADED_SONG_CACHE.set(entry.id, songWithSlug);
    return songWithSlug;
  }

  throw new Error(`曲目缺少乐谱地址：${entry.titleZh}`);
}
