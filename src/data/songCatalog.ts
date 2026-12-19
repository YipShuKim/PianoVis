/// <reference types="vite/client" />
import type {
  DynamicEvent,
  NoteEvent,
  PedalEvent,
  PreviewNote,
  SongCatalogEntry,
  SongDefinition,
  SongDetailedMeta,
} from '../types/piano';
import { SONGS } from './songs';

interface LazyScorePayload {
  notes: NoteEvent[];
  pedalEvents: PedalEvent[];
  dynamics: DynamicEvent[];
  totalBeats: number;
  pickupBeats?: number;
}

type CatalogModule = {
  MUSETRAINER_CATALOG?: SongCatalogEntry[];
  POP_CATALOG?: SongCatalogEntry[];
};

type SongDetailsGetter = (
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
) => SongDetailedMeta;

type SongDetailsModule = {
  getSongDetails?: SongDetailsGetter;
};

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

const catalogModules = import.meta.glob<CatalogModule>('./catalog/*.ts', {
  eager: true,
});

const detailsModules = import.meta.glob<SongDetailsModule>('./songDetails.ts', {
  eager: true,
});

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

function buildCatalog(): SongCatalogEntry[] {
  const seen = new Set<string>();
  const result: SongCatalogEntry[] = [];

  const pushUnique = (entry: SongCatalogEntry) => {
    if (seen.has(entry.id)) return;
    seen.add(entry.id);
    result.push(entry);
  };

  for (const song of BUILTIN_BEGINNER_SONGS) {
    pushUnique(toBuiltinCatalogEntry(song, 'beginner'));
  }

  for (const mod of Object.values(catalogModules)) {
    if (Array.isArray(mod?.MUSETRAINER_CATALOG)) {
      for (const entry of mod.MUSETRAINER_CATALOG) {
        pushUnique(entry);
      }
    }
  }

  for (const mod of Object.values(catalogModules)) {
    if (Array.isArray(mod?.POP_CATALOG)) {
      for (const entry of mod.POP_CATALOG) {
        pushUnique(entry);
      }
    }
  }

  // Keep built-in classical scores visible until musetrainerCatalog.ts lands
  for (const song of BUILTIN_CLASSICAL_FALLBACKS) {
    pushUnique(toBuiltinCatalogEntry(song, 'classical'));
  }

  return result;
}

export const SONG_CATALOG: SongCatalogEntry[] = buildCatalog();

const CATALOG_MAP = new Map<string, SongCatalogEntry>(
  SONG_CATALOG.map((entry) => [entry.id, entry]),
);

const LOADED_SONG_CACHE = new Map<string, SongDefinition>();

/**
 * Safely resolves rich multilingual metadata & practice tips for any song.
 * Uses `src/data/songDetails.ts` when present and falls back cleanly otherwise.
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
  const mod = Object.values(detailsModules)[0];
  if (mod && typeof mod.getSongDetails === 'function') {
    return mod.getSongDetails(song);
  }
  return {
    names: {
      officialZh: song.titleZh,
      officialEn: song.titleEn,
    },
    detailedIntro: song.description,
    practiceTips:
      song.techniqueFocus.length > 0
        ? song.techniqueFocus.map((tag) => `重点关注：${tag}`)
        : ['先放慢速度分手练习熟悉指法，再合手逐步回到原速。'],
  };
}

/**
 * Resolves a full playable `SongDefinition` by catalog ID.
 * Lazy catalog entries fetch their compact JSON score once and cache it;
 * built-in songs resolve synchronously into the cache.
 */
export async function loadSongById(id: string): Promise<SongDefinition> {
  const cached = LOADED_SONG_CACHE.get(id);
  if (cached) return cached;

  const entry = CATALOG_MAP.get(id);
  if (entry?.scoreUrl) {
    const response = await fetch(entry.scoreUrl);
    if (!response.ok) {
      throw new Error(`乐谱加载失败 (${response.status})：${entry.titleZh}`);
    }

    const payload = (await response.json()) as LazyScorePayload;
    if (!payload || !Array.isArray(payload.notes)) {
      throw new Error(`乐谱数据格式无效：${entry.titleZh}`);
    }

    const song: SongDefinition = {
      id: entry.id,
      titleZh: entry.titleZh,
      titleEn: entry.titleEn,
      composer: entry.composer,
      category: entry.category,
      difficulty: entry.difficulty,
      difficultyLabel: entry.difficultyLabel,
      bpm: entry.bpm,
      tempoMarking: entry.tempoMarking,
      timeSignature: entry.timeSignature,
      keySignature: entry.keySignature,
      pickupBeats: payload.pickupBeats ?? entry.pickupBeats,
      totalBeats: payload.totalBeats || entry.totalBeats,
      description: entry.description,
      techniqueFocus: entry.techniqueFocus,
      accentColor: entry.accentColor,
      notes: payload.notes,
      pedalEvents: Array.isArray(payload.pedalEvents) ? payload.pedalEvents : [],
      dynamics: Array.isArray(payload.dynamics) ? payload.dynamics : [],
    };

    LOADED_SONG_CACHE.set(id, song);
    return song;
  }

  const builtin = BUILTIN_MAP.get(id);
  if (builtin) {
    LOADED_SONG_CACHE.set(id, builtin);
    return builtin;
  }

  if (!entry) {
    throw new Error(`未找到曲目：${id}`);
  }
  throw new Error(`曲目缺少乐谱地址：${entry.titleZh}`);
}
