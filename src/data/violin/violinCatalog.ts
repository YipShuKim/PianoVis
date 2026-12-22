import type {
  DynamicEvent,
  NoteEvent,
  PedalEvent,
  PreviewNote,
  TimeSignatureChange,
} from '../../types/piano';
import type {
  ViolinScoreBowingTrust,
  ViolinSongCatalogEntry,
  ViolinSongDefinition,
} from '../../types/violin';
import {
  loadViolinScoreJsonCached,
  type LoadViolinScoreOptions,
} from '../../utils/violinModelCache';
import { VIOLIN_BEGINNER_CATALOG } from './catalog/beginnerCatalog';
import { VIOLIN_CLASSICAL_CATALOG } from './catalog/classicalCatalog';
import { VIOLIN_ETUDE_CATALOG } from './catalog/etudeCatalog';
import { VIOLIN_MODERN_OST_POP_CATALOG } from './catalog/modernOstPopCatalog';

export {
  VIOLIN_BEGINNER_CATALOG,
  VIOLIN_CLASSICAL_CATALOG,
  VIOLIN_ETUDE_CATALOG,
  VIOLIN_MODERN_OST_POP_CATALOG,
};

export interface ViolinScoreJsonPayload {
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
  bowingSource?: ViolinScoreBowingTrust;
}

export const VIOLIN_CATALOG: ViolinSongCatalogEntry[] = [
  ...VIOLIN_CLASSICAL_CATALOG,
  ...VIOLIN_ETUDE_CATALOG,
  ...VIOLIN_BEGINNER_CATALOG,
  ...VIOLIN_MODERN_OST_POP_CATALOG,
];

const CATALOG_BY_SLUG = new Map<string, ViolinSongCatalogEntry>(
  VIOLIN_CATALOG.map((entry) => [entry.slug, entry]),
);

const CATALOG_BY_ID = new Map<string, ViolinSongCatalogEntry>(
  VIOLIN_CATALOG.map((entry) => [entry.id, entry]),
);

export function getViolinCatalogEntryBySlug(
  slug: string,
): ViolinSongCatalogEntry | undefined {
  return CATALOG_BY_SLUG.get(slug);
}

export function getViolinCatalogEntryById(
  id: string,
): ViolinSongCatalogEntry | undefined {
  return CATALOG_BY_ID.get(id);
}

export async function loadViolinSongBySlug(
  slug: string,
  signal?: AbortSignal,
  options?: LoadViolinScoreOptions,
): Promise<ViolinSongDefinition> {
  const entry = CATALOG_BY_SLUG.get(slug) ?? CATALOG_BY_ID.get(slug);
  if (!entry) {
    throw new Error(`Unknown violin score slug: ${slug}`);
  }

  const scoreUrl = entry.scoreUrl ?? `/violin-scores/${entry.id}.json`;
  const payload = await loadViolinScoreJsonCached<ViolinScoreJsonPayload>(
    scoreUrl,
    signal,
    options,
  );

  if (!payload || !Array.isArray(payload.notes)) {
    throw new Error(`Invalid violin score payload for slug: ${entry.slug}`);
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

  const sourceRepo = payload.sourceRepo ?? entry.sourceRepo;
  const bowingSource = payload.bowingSource ?? entry.bowingSource;

  return {
    id: entry.id,
    slug: entry.slug,
    instrument: 'violin',
    violinCategory: entry.category,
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
    ...(sourceRepo ? { sourceRepo } : {}),
    ...(bowingSource ? { bowingSource } : {}),
    ...(entry.names ? { names: entry.names } : {}),
    ...(entry.year ? { year: entry.year } : {}),
    ...(entry.eraOrStyle ? { eraOrStyle: entry.eraOrStyle } : {}),
    ...(entry.detailedIntro ? { detailedIntro: entry.detailedIntro } : {}),
    ...(entry.detailedIntroEn ? { detailedIntroEn: entry.detailedIntroEn } : {}),
    ...(entry.practiceTips ? { practiceTips: entry.practiceTips } : {}),
    ...(entry.practiceTipsEn ? { practiceTipsEn: entry.practiceTipsEn } : {}),
  };
}
