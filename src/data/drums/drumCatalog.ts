import type {
  DynamicEvent,
  NoteEvent,
  PedalEvent,
  TimeSignatureChange,
} from '../../types/piano';
import type {
  DrumNotePlan,
  DrumPieceId,
  DrumSongCatalogEntry,
  DrumSongDefinition,
} from '../../types/drums';
import {
  invalidateDrumScoreCache,
  loadDrumScoreJson,
} from '../../utils/drumModelCache';
import { DRUM_BEGINNER_CATALOG } from './catalog/beginnerCatalog';
import { DRUM_CLASSICAL_CATALOG } from './catalog/classicalCatalog';
import { DRUM_ETUDE_CATALOG } from './catalog/etudeCatalog';
import { DRUM_MODERN_CATALOG } from './catalog/modernGrooveCatalog';
import { DRUM_OST_CATALOG } from './catalog/ostCatalog';
import { DRUM_POP_ROCK_CATALOG } from './catalog/popRockCatalog';

export {
  DRUM_BEGINNER_CATALOG,
  DRUM_CLASSICAL_CATALOG,
  DRUM_ETUDE_CATALOG,
  DRUM_MODERN_CATALOG,
  DRUM_OST_CATALOG,
  DRUM_POP_ROCK_CATALOG,
};

export interface DrumScoreJsonPayload {
  id?: string;
  slug?: string;
  notes: NoteEvent[];
  pedalEvents?: PedalEvent[];
  backingNotes?: NoteEvent[];
  backingPedalEvents?: PedalEvent[];
  dynamics?: DynamicEvent[];
  totalBeats?: number;
  pickupBeats?: number;
  timeSignatureChanges?: TimeSignatureChange[];
  bpm?: number;
  timeSignature?: { numerator: number; denominator: number };
  backingPianoSongId?: string;
  backingPianoScoreUrl?: string;
  hasBackingTrack?: boolean;
  grooveStyle?: string;
  kitPieces?: DrumPieceId[];
  sourceRepo?: string;
  sourceFile?: string;
  drumPlans?: DrumNotePlan[];
}

export interface LoadDrumScoreOptions {
  fetchFn?: typeof fetch;
  cachesApi?: CacheStorage | null;
}

export const DRUM_SONG_CATALOG: DrumSongCatalogEntry[] = [
  ...DRUM_POP_ROCK_CATALOG,
  ...DRUM_OST_CATALOG,
  ...DRUM_CLASSICAL_CATALOG,
  ...DRUM_MODERN_CATALOG,
  ...DRUM_ETUDE_CATALOG,
  ...DRUM_BEGINNER_CATALOG,
];

const CATALOG_BY_SLUG = new Map<string, DrumSongCatalogEntry>(
  DRUM_SONG_CATALOG.map((entry) => [entry.slug, entry]),
);

const CATALOG_BY_ID = new Map<string, DrumSongCatalogEntry>(
  DRUM_SONG_CATALOG.map((entry) => [entry.id, entry]),
);

export function getDrumCatalogEntryBySlug(
  slug: string,
): DrumSongCatalogEntry | undefined {
  return CATALOG_BY_SLUG.get(slug);
}

export function getDrumCatalogEntryById(
  id: string,
): DrumSongCatalogEntry | undefined {
  return CATALOG_BY_ID.get(id);
}

export function invalidateLoadedDrumScoreCache(urls?: readonly string[]): number {
  return invalidateDrumScoreCache(urls);
}

async function loadDrumSongFromEntry(
  entry: DrumSongCatalogEntry,
  signal?: AbortSignal,
  options?: LoadDrumScoreOptions,
): Promise<DrumSongDefinition> {
  const scoreUrl = entry.scoreUrl ?? `/drum-scores/${entry.id}.json`;
  const payload = await loadDrumScoreJson<DrumScoreJsonPayload>(
    scoreUrl,
    signal,
    options,
  );

  if (!payload || !Array.isArray(payload.notes)) {
    throw new Error(`Invalid drum score payload for slug: ${entry.slug}`);
  }

  const pickupBeats = payload.pickupBeats ?? entry.pickupBeats;
  const timeSignatureChanges =
    payload.timeSignatureChanges ?? entry.timeSignatureChanges;
  const dynamics: DynamicEvent[] =
    Array.isArray(payload.dynamics) && payload.dynamics.length > 0
      ? payload.dynamics
      : [{ beat: 0, marking: 'mf' }];
  const pedalEvents: PedalEvent[] = Array.isArray(payload.pedalEvents)
    ? payload.pedalEvents
    : [];

  return {
    id: entry.id,
    slug: entry.slug,
    instrument: 'drums',
    drumCategory: entry.category,
    category: entry.category,
    titleZh: entry.titleZh,
    titleEn: entry.titleEn,
    composer: entry.composer,
    difficulty: entry.difficulty,
    difficultyLabel: entry.difficultyLabel,
    bpm: entry.bpm,
    tempoMarking: entry.tempoMarking,
    timeSignature: entry.timeSignature,
    ...(timeSignatureChanges && timeSignatureChanges.length > 0
      ? { timeSignatureChanges }
      : {}),
    keySignature: entry.keySignature,
    ...(pickupBeats !== undefined && pickupBeats > 0 ? { pickupBeats } : {}),
    totalBeats: payload.totalBeats ?? entry.totalBeats,
    description: entry.description,
    techniqueFocus: entry.techniqueFocus,
    accentColor: entry.accentColor,
    notes: payload.notes,
    pedalEvents,
    dynamics,
    ...(entry.backingPianoSongId ? { backingPianoSongId: entry.backingPianoSongId } : {}),
    ...(entry.backingPianoScoreUrl ? { backingPianoScoreUrl: entry.backingPianoScoreUrl } : {}),
    ...(Array.isArray(payload.backingNotes) && payload.backingNotes.length > 0
      ? { backingNotes: payload.backingNotes }
      : {}),
    ...(Array.isArray(payload.backingPedalEvents) && payload.backingPedalEvents.length > 0
      ? { backingPedalEvents: payload.backingPedalEvents }
      : {}),
    ...(entry.hasBackingTrack !== undefined ? { hasBackingTrack: entry.hasBackingTrack } : {}),
    ...(entry.grooveStyle ? { grooveStyle: entry.grooveStyle } : {}),
    ...(payload.sourceRepo ?? entry.sourceRepo
      ? { sourceRepo: payload.sourceRepo ?? entry.sourceRepo }
      : {}),
    ...(payload.sourceFile ?? entry.sourceFile
      ? { sourceFile: payload.sourceFile ?? entry.sourceFile }
      : {}),
    ...(Array.isArray(payload.drumPlans) && payload.drumPlans.length > 0
      ? { drumPlans: payload.drumPlans }
      : {}),
    ...(entry.names ? { names: entry.names } : {}),
    ...(entry.year ? { year: entry.year } : {}),
    ...(entry.eraOrStyle ? { eraOrStyle: entry.eraOrStyle } : {}),
    ...(entry.detailedIntro ? { detailedIntro: entry.detailedIntro } : {}),
    ...(entry.detailedIntroEn ? { detailedIntroEn: entry.detailedIntroEn } : {}),
    ...(entry.practiceTips ? { practiceTips: entry.practiceTips } : {}),
    ...(entry.practiceTipsEn ? { practiceTipsEn: entry.practiceTipsEn } : {}),
  };
}

export async function loadDrumSongBySlug(
  slug: string,
  signal?: AbortSignal,
  options?: LoadDrumScoreOptions,
): Promise<DrumSongDefinition> {
  const entry = CATALOG_BY_SLUG.get(slug) ?? CATALOG_BY_ID.get(slug);
  if (!entry) {
    throw new Error(`Unknown drum score slug: ${slug}`);
  }
  return loadDrumSongFromEntry(entry, signal, options);
}

export async function loadDrumSongById(
  id: string,
  signal?: AbortSignal,
  options?: LoadDrumScoreOptions,
): Promise<DrumSongDefinition> {
  const entry = CATALOG_BY_ID.get(id) ?? CATALOG_BY_SLUG.get(id);
  if (!entry) {
    throw new Error(`Unknown drum score id: ${id}`);
  }
  return loadDrumSongFromEntry(entry, signal, options);
}
