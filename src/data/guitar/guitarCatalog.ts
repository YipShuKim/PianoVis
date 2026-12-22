import type {
  DynamicEvent,
  NoteEvent,
  PedalEvent,
  PreviewNote,
  TimeSignatureChange,
} from '../../types/piano';
import type {
  GuitarSongCatalogEntry,
  GuitarSongDefinition,
} from '../../types/guitar';
import {
  loadGuitarScoreJsonCached,
  type LoadGuitarScoreOptions,
} from '../../utils/guitarModelCache';
import { GUITAR_BEGINNER_CATALOG } from './catalog/beginnerCatalog';
import { GUITAR_CLASSICAL_CATALOG } from './catalog/classicalCatalog';
import { GUITAR_ETUDE_CATALOG } from './catalog/etudeCatalog';
import { GUITAR_MODERN_OST_POP_CATALOG } from './catalog/modernOstPopCatalog';
import { GUITAR_POP_EXTRA_CATALOG } from './catalog/popExtraCatalog';

export {
  GUITAR_BEGINNER_CATALOG,
  GUITAR_CLASSICAL_CATALOG,
  GUITAR_ETUDE_CATALOG,
  GUITAR_MODERN_OST_POP_CATALOG,
  GUITAR_POP_EXTRA_CATALOG,
};

export interface GuitarScoreJsonPayload {
  id?: string;
  slug?: string;
  notes: NoteEvent[];
  pedalEvents?: PedalEvent[];
  dynamics?: DynamicEvent[];
  totalBeats?: number;
  pickupBeats?: number;
  timeSignatureChanges?: TimeSignatureChange[];
  preview?: PreviewNote[];
  previewNotes?: PreviewNote[];
  sourceRepo?: string;
  sourceFile?: string;
  bpm?: number;
  timeSignature?: { numerator: number; denominator: number };
  keySignature?: {
    tonic: string;
    mode: 'major' | 'minor';
    sharps: number;
    labelZh: string;
    labelEn: string;
  };
}

export const GUITAR_CATALOG: GuitarSongCatalogEntry[] = [
  ...GUITAR_CLASSICAL_CATALOG,
  ...GUITAR_ETUDE_CATALOG,
  ...GUITAR_BEGINNER_CATALOG,
  ...GUITAR_MODERN_OST_POP_CATALOG,
  ...GUITAR_POP_EXTRA_CATALOG,
];

const CATALOG_BY_SLUG = new Map<string, GuitarSongCatalogEntry>(
  GUITAR_CATALOG.map((entry) => [entry.slug, entry]),
);

const CATALOG_BY_ID = new Map<string, GuitarSongCatalogEntry>(
  GUITAR_CATALOG.map((entry) => [entry.id, entry]),
);

export function getGuitarCatalogEntryBySlug(
  slug: string,
): GuitarSongCatalogEntry | undefined {
  return CATALOG_BY_SLUG.get(slug);
}

export function getGuitarCatalogEntryById(
  id: string,
): GuitarSongCatalogEntry | undefined {
  return CATALOG_BY_ID.get(id);
}

export async function loadGuitarSongBySlug(
  slug: string,
  signal?: AbortSignal,
  options?: LoadGuitarScoreOptions,
): Promise<GuitarSongDefinition> {
  const entry = CATALOG_BY_SLUG.get(slug) ?? CATALOG_BY_ID.get(slug);
  if (!entry) {
    throw new Error(`Unknown guitar score slug: ${slug}`);
  }

  const scoreUrl = entry.scoreUrl ?? `/guitar-scores/${entry.id}.json`;
  const payload = await loadGuitarScoreJsonCached<GuitarScoreJsonPayload>(
    scoreUrl,
    signal,
    options,
  );

  if (!payload || !Array.isArray(payload.notes)) {
    throw new Error(`Invalid guitar score payload for slug: ${entry.slug}`);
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
    instrument: 'guitar',
    guitarCategory: entry.category,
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
    ...(entry.names ? { names: entry.names } : {}),
    ...(entry.year ? { year: entry.year } : {}),
    ...(entry.eraOrStyle ? { eraOrStyle: entry.eraOrStyle } : {}),
    ...(entry.detailedIntro ? { detailedIntro: entry.detailedIntro } : {}),
    ...(entry.detailedIntroEn ? { detailedIntroEn: entry.detailedIntroEn } : {}),
    ...(entry.practiceTips ? { practiceTips: entry.practiceTips } : {}),
    ...(entry.practiceTipsEn ? { practiceTipsEn: entry.practiceTipsEn } : {}),
  };
}
