import { resolveLocalizedSongComposer, type LocalizedCatalogBundle } from '../data/localizedCatalogLoader';
import { formatComposerForLang } from '../data/songMetaEnLoader';
import type { AppLanguage } from '../i18n/config';
import { buildSearchVariants, normalizeSearchText, sortCatalogSongs, type SortByMode } from './catalogOrdering';
import type { PlayCountsMap } from './playHistory';
import type { PlaylistItem } from './playlistQueue';

type Author = { composer: string; composerEn?: string };
type CatalogSong = PlaylistItem & Author & { popularityScore?: number };

function englishName(entry: Author) {
  if (entry.composerEn?.trim()) return entry.composerEn.trim();
  const name = formatComposerForLang(entry.composer, 'en');
  // 未知作者的通用说明不能用来归并不同的作者。
  return name === 'Traditional / Arrangement' ? '' : name;
}

export function canonicalComposerKey(value: string | Author): string {
  return (typeof value === 'string' ? value : englishName(value) || value.composer).trim().toLowerCase();
}

export function buildComposerAliases(entries: readonly Author[]): Map<string, string> {
  const aliases = new Map<string, string>();
  function resolve(key: string) {
    while (aliases.has(key)) key = aliases.get(key)!;
    return key;
  }
  for (const entry of entries) {
    const raw = canonicalComposerKey(entry.composer);
    const en = canonicalComposerKey(entry);
    // 网页目录也会在同一字段中并列中英文名。
    const zh = raw.match(/^([\u4e00-\u9fff·\s]+?)\s*[（( ]\s*[a-zà-ÿ]/)?.[1];
    for (const name of [raw, zh?.trim()]) {
      if (!name || !en) continue;
      const a = resolve(name);
      const b = resolve(en);
      if (a !== b) aliases.set(a > b ? a : b, a > b ? b : a);
    }
  }
  for (const name of aliases.keys()) aliases.set(name, resolve(name));
  return aliases;
}

function keyFor(value: string | Author, aliases: Map<string, string>) {
  const key = canonicalComposerKey(value);
  return aliases.get(key) ?? key;
}

export function getSongsByComposer<T extends Author>(
  entries: readonly T[], author: string | Author, aliases = buildComposerAliases(entries),
): T[] {
  const key = keyFor(author, aliases);
  return key ? entries.filter((entry) => keyFor(entry, aliases) === key) : [];
}

export function buildComposerFacets(
  entries: readonly CatalogSong[], lang: AppLanguage, localized?: LocalizedCatalogBundle | null,
  aliases = buildComposerAliases(entries),
) {
  const groups = new Map<string, { key: string; displayName: string; count: number; popularity: number }>();
  for (const item of entries) {
    const key = keyFor(item, aliases);
    if (!key) continue;
    const facet = groups.get(key) ?? { key, displayName: '', count: 0, popularity: 0 };
    if (!facet.displayName || item.composerEn || localized?.[item.id]?.c) {
      facet.displayName = localized?.[item.id]?.c || (lang === 'en' && item.composerEn?.trim()) ||
        resolveLocalizedSongComposer(item.id, item.composer, lang, localized) || key;
    }
    facet.count++;
    facet.popularity = Math.max(facet.popularity, item.popularityScore ?? 50);
    groups.set(key, facet);
  }
  return [...groups.values()].sort((a, b) =>
    b.count - a.count || b.popularity - a.popularity || a.key.localeCompare(b.key));
}

export function searchSongs<T extends CatalogSong>(
  entries: readonly T[], query: string, localized?: LocalizedCatalogBundle | null,
): T[] {
  const variants = buildSearchVariants(query);
  if (!variants.length) return entries.slice();
  return entries.filter((song) => {
    const meta = localized?.[song.id];
    const text = normalizeSearchText([
      song.titleZh, song.titleEn, song.slug, song.composer, englishName(song), meta?.t, meta?.c, meta?.o,
    ].join(' '));
    return variants.some((part) => text.includes(part));
  });
}

export function filterFavorites(
  entries: readonly CatalogSong[],
  filters: { artist: string; searchQuery: string; sortBy: SortByMode },
  lang: AppLanguage, playCounts?: PlayCountsMap, localized?: LocalizedCatalogBundle | null,
  aliases = buildComposerAliases(entries),
) {
  const songs = filters.artist ? getSongsByComposer(entries, filters.artist, aliases) : entries;
  return sortCatalogSongs(searchSongs(songs, filters.searchQuery, localized), filters.sortBy, playCounts, lang, localized);
}
