import { extractCardSummary, plainSongIntro } from './songCatalog';
import type { SongEnglishMetaMap } from './songMetaEnTypes';
import { SONG_META_EN_CORE } from './songMetaEnCore';
import { SONG_META_EN_CLASSICAL } from './songMetaEnClassical';
import { SONG_META_EN_PD_ROMANTIC } from './songMetaEnPdRomantic';
import { SONG_META_EN_OST } from './songMetaEnOst';
import { SONG_META_EN_POP_EXTRA } from './songMetaEnPopExtra';
import { SONG_META_EN_PD_BACH } from './songMetaEnPdBach';
import { SONG_META_EN_PD_BURG_CZERNY } from './songMetaEnPdBurgCzerny';
import { SONG_META_EN_PD_BEYER_HANON } from './songMetaEnPdBeyerHanon';
import { SONG_META_EN_PD_BEGINNER_WORLD } from './songMetaEnPdBeginnerWorld';
import { SONG_META_EN_MODERN_POP_EXPAND } from './songMetaEnModernPopExpand';
import { SONG_META_EN_PD_CLASSICAL_MASTERS } from './songMetaEnPdClassicalMasters';
import { SONG_META_EN_PD_ETUDE_EXPAND } from './songMetaEnPdEtudeExpand';
import { SONG_META_EN_EXPAND_2026 } from './songMetaEnExpand2026';
import { SONG_META_EN_EXPAND_2026_W2 } from './songMetaEnExpand2026W2';
import { SONG_META_EN_EXPAND_2026_W3 } from './songMetaEnExpand2026W3';

/**
 * Consolidated pure-English metadata map covering every song in the catalog.
 * Loaded lazily via `loadEnglishSongMeta()` / `useEnglishSongMeta(lang)`.
 */
const sources = {
  ...SONG_META_EN_CORE,
  ...SONG_META_EN_CLASSICAL,
  ...SONG_META_EN_PD_ROMANTIC,
  ...SONG_META_EN_OST,
  ...SONG_META_EN_POP_EXTRA,
  ...SONG_META_EN_PD_BACH,
  ...SONG_META_EN_PD_BURG_CZERNY,
  ...SONG_META_EN_PD_BEYER_HANON,
  ...SONG_META_EN_PD_BEGINNER_WORLD,
  ...SONG_META_EN_MODERN_POP_EXPAND,
  ...SONG_META_EN_PD_CLASSICAL_MASTERS,
  ...SONG_META_EN_PD_ETUDE_EXPAND,
  ...SONG_META_EN_EXPAND_2026,
  ...SONG_META_EN_EXPAND_2026_W2,
  ...SONG_META_EN_EXPAND_2026_W3,
};

export const SONG_META_EN: SongEnglishMetaMap = Object.fromEntries(
  Object.entries(sources).map(([id, source]) => {
    const detailedIntro = plainSongIntro(source.detailedIntro);
    return [id, { ...source, detailedIntro, description: extractCardSummary(detailedIntro, id) }];
  }),
);
