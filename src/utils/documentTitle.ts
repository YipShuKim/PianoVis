import { getLocalePack, type LanguageLike } from '../i18n';
import {
  resolveLocalizedSongTitle,
  type LocalizedCatalogBundle,
} from '../data/localizedCatalogLoader';

export const SITE_BRAND_TITLE = 'PianoVis';

export interface SongTitleEntry {
  id: string;
  titleZh: string;
  titleEn: string;
}

export function formatDocumentTitle(
  lang: LanguageLike,
  song?: SongTitleEntry | null,
  localizedCatalog?: LocalizedCatalogBundle | null,
): string {
  if (song) {
    const title = resolveLocalizedSongTitle(song, lang, localizedCatalog).trim();
    if (title) {
      return `${title} — ${SITE_BRAND_TITLE}`;
    }
  }
  return getLocalePack(lang).appTitle;
}
