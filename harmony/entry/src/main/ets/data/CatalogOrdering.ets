import { ALL_APP_LANGUAGES, AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { MusicTheory } from '../model/MusicTheory';
import {
  ALL_SONG_CATEGORIES,
  getSongDisplayArtist,
  getSongDisplayComposer,
  getSongDisplayTitle,
  getSongDurationSec,
  HomeGroupBy,
  HomeKeyFilter,
  HomeSectionGroup,
  HomeSortBy,
  SongCatalogEntry,
  SongCategory,
  SongLocalizationRecord
} from '../model/PianoModels';

export interface ComposerFacet {
  key: string;
  displayName: string;
  nameZh: string;
  nameEn: string;
  songIds: Set<string>;
  names: Map<string, string>;
  count: number;
}

export interface FilterCatalogResult {
  entries: SongCatalogEntry[];
  isCrossCategoryFallback: boolean;
}

interface RankedFacet {
  facet: ComposerFacet;
  popularity: number;
}

export class CatalogOrdering {
  static computeClickBoost(count: number): number {
    if (count <= 0) {
      return 0;
    }
    const raw = 18.0 * Math.log2(count + 1) + count * 4.0;
    return Math.min(120, Math.round(raw));
  }

  static computeSecondsBoost(playedSeconds: number): number {
    if (!Number.isFinite(playedSeconds) || playedSeconds <= 0) {
      return 0;
    }
    const raw = 2.5 * Math.log2(playedSeconds + 1.0) + Math.min(playedSeconds, 180.0) * 0.03;
    return Math.min(18, Math.round(raw));
  }

  static computePlayBoost(count: number, playedSeconds: number): number {
    if (count > 0) {
      return CatalogOrdering.computeClickBoost(count);
    }
    if (Number.isFinite(playedSeconds) && playedSeconds > 0) {
      return CatalogOrdering.computeSecondsBoost(playedSeconds);
    }
    return 0;
  }

  static effectivePopularity(entry: SongCatalogEntry, playCount: number, playedSeconds: number = 0): number {
    return (entry.popularityScore ?? 50) + CatalogOrdering.computePlayBoost(playCount, playedSeconds);
  }

  static buildSearchHaystacks(entries: ReadonlyArray<SongCatalogEntry>): Map<string, string> {
    const map = new Map<string, string>();
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      map.set(entry.id, CatalogOrdering.buildSearchHaystack(entry));
    }
    return map;
  }

  static buildSearchHaystack(entry: SongCatalogEntry): string {
    const tokens: string[] = [
      entry.id,
      entry.titleZh,
      entry.titleEn,
      entry.slug ?? '',
      entry.composer,
      entry.composerEn ?? '',
      entry.artistZh ?? '',
      entry.names?.original ?? '',
      entry.names?.catalogOpus ?? '',
      entry.names?.officialZh ?? '',
      entry.names?.officialEn ?? '',
      entry.eraOrStyle ?? '',
      entry.eraOrStyleEn ?? '',
      entry.keySignature.labelZh,
      entry.keySignature.labelEn
    ];
    if (entry.names?.popular !== undefined) {
      for (let i = 0; i < entry.names.popular.length; i++) {
        tokens.push(entry.names.popular[i]);
      }
    }
    if (entry.localizations !== undefined) {
      entry.localizations.forEach((record: SongLocalizationRecord) => {
        tokens.push(record.title);
        tokens.push(record.composer);
        tokens.push(record.catalogOpus);
        tokens.push(record.eraOrStyle);
        for (let i = 0; i < record.aliases.length; i++) {
          tokens.push(record.aliases[i]);
        }
      });
    }
    for (let i = 0; i < ALL_APP_LANGUAGES.length; i++) {
      tokens.push(MusicTheory.keySignatureLabel(entry.keySignature, ALL_APP_LANGUAGES[i]));
    }
    return CatalogOrdering.normalizedSearchText(tokens.join(' '));
  }

  static normalizedSearchText(text: string): string {
    // Normalize fullwidth ASCII forms and strip combining diacritics where supported.
    let normalized = text;
    try {
      normalized = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    } catch {
      normalized = text;
    }
    return normalized.toLowerCase();
  }

  static canonicalComposerKeyForName(name: string): string {
    return name.trim().toLowerCase();
  }

  static canonicalComposerKeyForEntry(entry: SongCatalogEntry): string {
    const english = CatalogOrdering.canonicalComposerKeyForName(entry.composerEn ?? '');
    return english.length === 0 ? CatalogOrdering.canonicalComposerKeyForName(entry.composer) : english;
  }

  private static resolveAlias(aliases: Map<string, string>, name: string): string {
    let key = name;
    while (true) {
      const next = aliases.get(key);
      if (next === undefined || next === key) {
        break;
      }
      key = next;
    }
    return key;
  }

  private static buildComposerAliases(entries: ReadonlyArray<SongCatalogEntry>): Map<string, string> {
    const aliases = new Map<string, string>();
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const a = CatalogOrdering.resolveAlias(aliases, CatalogOrdering.canonicalComposerKeyForName(entry.composer));
      const b = CatalogOrdering.resolveAlias(aliases, CatalogOrdering.canonicalComposerKeyForName(entry.composerEn ?? ''));
      if (a.length > 0 && b.length > 0 && a !== b) {
        if (a < b) {
          aliases.set(b, a);
        } else {
          aliases.set(a, b);
        }
      }
    }
    const keys: string[] = [];
    aliases.forEach((_v: string, k: string) => {
      keys.push(k);
    });
    for (let i = 0; i < keys.length; i++) {
      aliases.set(keys[i], CatalogOrdering.resolveAlias(aliases, keys[i]));
    }
    return aliases;
  }

  static songsByComposerOf(entry: SongCatalogEntry, entries: ReadonlyArray<SongCatalogEntry>): SongCatalogEntry[] {
    const aliases = CatalogOrdering.buildComposerAliases(entries);
    const keys: string[] = [];
    const k1 = CatalogOrdering.canonicalComposerKeyForEntry(entry);
    const k2 = CatalogOrdering.canonicalComposerKeyForName(entry.composer);
    if (k1.length > 0) {
      keys.push(aliases.get(k1) ?? k1);
    }
    if (k2.length > 0) {
      keys.push(aliases.get(k2) ?? k2);
    }
    const result: SongCatalogEntry[] = [];
    for (let i = 0; i < entries.length; i++) {
      const candidate = entries[i];
      const key = CatalogOrdering.canonicalComposerKeyForEntry(candidate);
      const resolved = aliases.get(key) ?? key;
      if (keys.indexOf(resolved) >= 0) {
        result.push(candidate);
      }
    }
    return result;
  }

  static composerName(songs: ReadonlyArray<SongCatalogEntry>, language: AppLanguage): string | undefined {
    let example: SongCatalogEntry | undefined = undefined;
    for (let i = 0; i < songs.length; i++) {
      const loc = songs[i].localizations?.get(language);
      if (loc !== undefined && loc.composer.trim().length > 0) {
        example = songs[i];
        break;
      }
    }
    if (example === undefined) {
      for (let i = 0; i < songs.length; i++) {
        if (songs[i].composer.trim().length > 0 && (songs[i].composerEn ?? '').trim().length > 0) {
          example = songs[i];
          break;
        }
      }
    }
    if (example === undefined && songs.length > 0) {
      example = songs[0];
    }
    if (example === undefined) {
      return undefined;
    }
    return getSongDisplayComposer(example, language).trim();
  }

  static composerFacets(
    entries: ReadonlyArray<SongCatalogEntry>,
    language: AppLanguage,
    homeCategory?: SongCategory
  ): ComposerFacet[] {
    const pieces: SongCatalogEntry[] = [];
    if (homeCategory !== undefined) {
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].category === homeCategory) {
          pieces.push(entries[i]);
        }
      }
    } else {
      for (let i = 0; i < entries.length; i++) {
        pieces.push(entries[i]);
      }
    }

    const aliases = CatalogOrdering.buildComposerAliases(pieces);
    const groups = new Map<string, SongCatalogEntry[]>();
    for (let i = 0; i < pieces.length; i++) {
      const entry = pieces[i];
      const rawKey = homeCategory === SongCategory.Pop
        ? CatalogOrdering.canonicalComposerKeyForName(getSongDisplayArtist(entry, AppLanguage.SimplifiedChinese))
        : CatalogOrdering.canonicalComposerKeyForEntry(entry);
      const resolvedKey = aliases.get(rawKey) ?? rawKey;
      if (resolvedKey.length === 0) {
        continue;
      }
      let list = groups.get(resolvedKey);
      if (list === undefined) {
        list = [];
        groups.set(resolvedKey, list);
      }
      list.push(entry);
    }

    const ranked: RankedFacet[] = [];
    groups.forEach((songs: SongCatalogEntry[], key: string) => {
      const artistRaw = homeCategory === undefined ? '' : (songs[0].artistZh ?? '').trim();
      const zh = artistRaw.length > 0
        ? artistRaw
        : (CatalogOrdering.composerName(songs, AppLanguage.SimplifiedChinese) ?? key);

      let solo: SongCatalogEntry | undefined = undefined;
      if (homeCategory === SongCategory.Pop) {
        for (let i = 0; i < songs.length; i++) {
          if (songs[i].composer === zh && (songs[i].composerEn ?? '').length > 0) {
            solo = songs[i];
            break;
          }
        }
      }
      const en = (solo !== undefined && solo.composerEn !== undefined && solo.composerEn.length > 0)
        ? solo.composerEn
        : (CatalogOrdering.composerName(songs, AppLanguage.English) ?? zh);

      const names = new Map<string, string>();
      for (let i = 0; i < ALL_APP_LANGUAGES.length; i++) {
        const lang = ALL_APP_LANGUAGES[i];
        let name: string;
        if (lang === AppLanguage.SimplifiedChinese) {
          name = zh;
        } else if (lang === AppLanguage.English) {
          name = en;
        } else {
          const subset: ReadonlyArray<SongCatalogEntry> = solo !== undefined ? [solo] : songs;
          name = CatalogOrdering.composerName(subset, lang) ?? en;
        }
        names.set(lang, name);
      }

      const songIds = new Set<string>();
      let maxPop = 0;
      for (let i = 0; i < songs.length; i++) {
        songIds.add(songs[i].id);
        const p = songs[i].popularityScore ?? 50;
        if (p > maxPop) {
          maxPop = p;
        }
      }

      ranked.push({
        facet: {
          key,
          displayName: names.get(language) ?? en,
          nameZh: zh,
          nameEn: en,
          songIds,
          names,
          count: songIds.size
        },
        popularity: maxPop
      });
    });

    ranked.sort((a, b) => {
      if (a.facet.count !== b.facet.count) {
        return b.facet.count - a.facet.count;
      }
      if (a.popularity !== b.popularity) {
        return b.popularity - a.popularity;
      }
      return CatalogOrdering.compareStrings(a.facet.displayName, b.facet.displayName, language);
    });

    const out: ComposerFacet[] = [];
    for (let i = 0; i < ranked.length; i++) {
      out.push(ranked[i].facet);
    }
    return out;
  }

  private static compareStrings(a: string, b: string, _language: AppLanguage): number {
    // Avoid per-call String.prototype.localeCompare inside Array.sort():
    // on OpenHarmony ICU it parses the locale tag and rebuilds a collator on
    // every comparison, stalling the main thread (>6s THREAD_BLOCK) on 1,000+ songs.
    const la = a.toLowerCase();
    const lb = b.toLowerCase();
    if (la === lb) {
      return 0;
    }
    const lenA = la.length;
    const lenB = lb.length;
    let i = 0;
    let j = 0;
    while (i < lenA && j < lenB) {
      const ca = la.charCodeAt(i);
      const cb = lb.charCodeAt(j);
      const da = ca >= 48 && ca <= 57;
      const db = cb >= 48 && cb <= 57;
      if (da && db) {
        let endA = i;
        while (endA < lenA) {
          const c = la.charCodeAt(endA);
          if (c < 48 || c > 57) break;
          endA++;
        }
        let endB = j;
        while (endB < lenB) {
          const c = lb.charCodeAt(endB);
          if (c < 48 || c > 57) break;
          endB++;
        }
        let nzA = i;
        while (nzA < endA && la.charCodeAt(nzA) === 48) nzA++;
        let nzB = j;
        while (nzB < endB && lb.charCodeAt(nzB) === 48) nzB++;
        const digitsA = endA - nzA;
        const digitsB = endB - nzB;
        if (digitsA !== digitsB) {
          return digitsA - digitsB;
        }
        for (let k = 0; k < digitsA; k++) {
          const diff = la.charCodeAt(nzA + k) - lb.charCodeAt(nzB + k);
          if (diff !== 0) {
            return diff;
          }
        }
        if ((endA - i) !== (endB - j)) {
          return (endA - i) - (endB - j);
        }
        i = endA;
        j = endB;
        continue;
      }
      if (ca !== cb) {
        return ca < cb ? -1 : 1;
      }
      i++;
      j++;
    }
    return lenA < lenB ? -1 : (lenA > lenB ? 1 : 0);
  }

  private static compareTitles(a: SongCatalogEntry, b: SongCatalogEntry, language: AppLanguage): number {
    return CatalogOrdering.compareStrings(
      getSongDisplayTitle(a, language),
      getSongDisplayTitle(b, language),
      language
    );
  }

  static sortEntries(
    list: ReadonlyArray<SongCatalogEntry>,
    sortBy: HomeSortBy,
    playCounts: Map<string, number>,
    playSeconds: Map<string, number>,
    lastPlayedAt: Map<string, number>,
    language: AppLanguage
  ): SongCatalogEntry[] {
    const out = list.slice();
    if (sortBy === HomeSortBy.Title) {
      out.sort((lhs, rhs) => {
        const cmp = CatalogOrdering.compareTitles(lhs, rhs, language);
        if (cmp !== 0) {
          return cmp;
        }
        return (rhs.popularityScore ?? 50) - (lhs.popularityScore ?? 50);
      });
      return out;
    }

    out.sort((lhs, rhs) => {
      const popDiff = (rhs.popularityScore ?? 50) - (lhs.popularityScore ?? 50);
      switch (sortBy) {
        case HomeSortBy.Popular: {
          const countL = playCounts.get(lhs.id) ?? 0;
          const countR = playCounts.get(rhs.id) ?? 0;
          const secsL = playSeconds.get(lhs.id) ?? 0;
          const secsR = playSeconds.get(rhs.id) ?? 0;
          const effL = CatalogOrdering.effectivePopularity(lhs, countL, secsL);
          const effR = CatalogOrdering.effectivePopularity(rhs, countR, secsR);
          if (effL !== effR) {
            return effR - effL;
          }
          if (countL !== countR) {
            return countR - countL;
          }
          if (Math.abs(secsL - secsR) > 0.001) {
            return secsR - secsL;
          }
          const lastL = lastPlayedAt.get(lhs.id) ?? 0;
          const lastR = lastPlayedAt.get(rhs.id) ?? 0;
          if (lastL !== lastR) {
            return lastR - lastL;
          }
          if (lhs.difficulty !== rhs.difficulty) {
            return lhs.difficulty - rhs.difficulty;
          }
          return CatalogOrdering.compareTitles(lhs, rhs, language);
        }
        case HomeSortBy.DifficultyAsc:
          if (lhs.difficulty !== rhs.difficulty) {
            return lhs.difficulty - rhs.difficulty;
          }
          if (popDiff !== 0) {
            return popDiff;
          }
          return CatalogOrdering.compareTitles(lhs, rhs, language);
        case HomeSortBy.DifficultyDesc:
          if (lhs.difficulty !== rhs.difficulty) {
            return rhs.difficulty - lhs.difficulty;
          }
          if (popDiff !== 0) {
            return popDiff;
          }
          return CatalogOrdering.compareTitles(lhs, rhs, language);
        case HomeSortBy.DurationAsc: {
          const durL = getSongDurationSec(lhs);
          const durR = getSongDurationSec(rhs);
          if (durL !== durR) {
            return durL - durR;
          }
          if (popDiff !== 0) {
            return popDiff;
          }
          return CatalogOrdering.compareTitles(lhs, rhs, language);
        }
        case HomeSortBy.DurationDesc: {
          const durL = getSongDurationSec(lhs);
          const durR = getSongDurationSec(rhs);
          if (durL !== durR) {
            return durR - durL;
          }
          if (popDiff !== 0) {
            return popDiff;
          }
          return CatalogOrdering.compareTitles(lhs, rhs, language);
        }
        case HomeSortBy.BpmDesc:
          if (lhs.bpm !== rhs.bpm) {
            return rhs.bpm - lhs.bpm;
          }
          if (popDiff !== 0) {
            return popDiff;
          }
          return CatalogOrdering.compareTitles(lhs, rhs, language);
      }
    });
    return out;
  }

  static filterFavorites(
    entries: ReadonlyArray<SongCatalogEntry>,
    composerKey: string | undefined,
    searchQuery: string,
    sortBy: HomeSortBy,
    playCounts: Map<string, number>,
    playSeconds: Map<string, number>,
    lastPlayedAt: Map<string, number>,
    language: AppLanguage
  ): SongCatalogEntry[] {
    let matches: SongCatalogEntry[];
    if (composerKey !== undefined) {
      const aliases = CatalogOrdering.buildComposerAliases(entries);
      const name = CatalogOrdering.canonicalComposerKeyForName(composerKey);
      const target = aliases.get(name) ?? name;
      matches = [];
      for (let i = 0; i < entries.length; i++) {
        const key = CatalogOrdering.canonicalComposerKeyForEntry(entries[i]);
        if ((aliases.get(key) ?? key) === target) {
          matches.push(entries[i]);
        }
      }
    } else {
      matches = entries.slice();
    }
    return CatalogOrdering.filterAndSortEntries(
      matches,
      undefined,
      undefined,
      HomeKeyFilter.All,
      searchQuery,
      sortBy,
      playCounts,
      playSeconds,
      lastPlayedAt,
      language
    ).entries;
  }

  static filterAndSortEntries(
    entries: ReadonlyArray<SongCatalogEntry>,
    category: SongCategory | undefined,
    difficulty: number | undefined,
    keyFilter: HomeKeyFilter,
    searchQuery: string,
    sortBy: HomeSortBy,
    playCounts: Map<string, number>,
    playSeconds: Map<string, number>,
    lastPlayedAt: Map<string, number>,
    language: AppLanguage,
    searchHaystacks?: Map<string, string>,
    artistSongIds?: Set<string>
  ): FilterCatalogResult {
    const rawTerms = CatalogOrdering.normalizedSearchText(searchQuery).trim().split(/\s+/);
    const queryTerms: string[] = [];
    for (let i = 0; i < rawTerms.length; i++) {
      if (rawTerms[i].length > 0) {
        queryTerms.push(rawTerms[i]);
      }
    }
    const hasQuery = queryTerms.length > 0;

    const matchesQuery = (entry: SongCatalogEntry): boolean => {
      if (!hasQuery) {
        return true;
      }
      const haystack = searchHaystacks?.get(entry.id) ?? CatalogOrdering.buildSearchHaystack(entry);
      for (let i = 0; i < queryTerms.length; i++) {
        if (haystack.indexOf(queryTerms[i]) < 0) {
          return false;
        }
      }
      return true;
    };

    const strict: SongCatalogEntry[] = [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (artistSongIds !== undefined && !artistSongIds.has(entry.id)) {
        continue;
      }
      if (category !== undefined && entry.category !== category) {
        continue;
      }
      if (difficulty !== undefined && entry.difficulty !== difficulty) {
        continue;
      }
      if (keyFilter === HomeKeyFilter.Natural && entry.keySignature.sharps !== 0) {
        continue;
      }
      if (keyFilter === HomeKeyFilter.Sharp && entry.keySignature.sharps <= 0) {
        continue;
      }
      if (keyFilter === HomeKeyFilter.Flat && entry.keySignature.sharps >= 0) {
        continue;
      }
      if (matchesQuery(entry)) {
        strict.push(entry);
      }
    }

    const hasOtherFilter = category !== undefined
      || difficulty !== undefined
      || keyFilter !== HomeKeyFilter.All
      || artistSongIds !== undefined;

    let resolved = strict;
    let isFallback = false;
    if (hasQuery && strict.length === 0 && hasOtherFilter) {
      const globalHits: SongCatalogEntry[] = [];
      for (let i = 0; i < entries.length; i++) {
        if (matchesQuery(entries[i])) {
          globalHits.push(entries[i]);
        }
      }
      if (globalHits.length > 0) {
        resolved = globalHits;
        isFallback = true;
      }
    }

    return {
      entries: CatalogOrdering.sortEntries(resolved, sortBy, playCounts, playSeconds, lastPlayedAt, language),
      isCrossCategoryFallback: isFallback
    };
  }

  static groupSections(
    sortedItems: ReadonlyArray<SongCatalogEntry>,
    groupBy: HomeGroupBy,
    langStore: AppLanguageStore,
    language: AppLanguage
  ): HomeSectionGroup[] {
    if (sortedItems.length === 0) {
      return [];
    }

    switch (groupBy) {
      case HomeGroupBy.None:
        return [{
          id: 'all-unified',
          title: '',
          entries: sortedItems.slice()
        }];

      case HomeGroupBy.Category: {
        const map = new Map<SongCategory, SongCatalogEntry[]>();
        for (let i = 0; i < sortedItems.length; i++) {
          const item = sortedItems[i];
          let bucket = map.get(item.category);
          if (bucket === undefined) {
            bucket = [];
            map.set(item.category, bucket);
          }
          bucket.push(item);
        }
        const sections: HomeSectionGroup[] = [];
        for (let i = 0; i < ALL_SONG_CATEGORIES.length; i++) {
          const cat = ALL_SONG_CATEGORIES[i];
          const entries = map.get(cat);
          if (entries !== undefined && entries.length > 0) {
            sections.push({
              id: `cat-${cat}`,
              title: langStore.text(language, `catalog.categoryTitle.${cat}`),
              subtitle: langStore.text(language, `catalog.categorySubtitle.${cat}`),
              entries
            });
          }
        }
        return sections;
      }

      case HomeGroupBy.Difficulty: {
        const map = new Map<number, SongCatalogEntry[]>();
        for (let i = 0; i < sortedItems.length; i++) {
          const item = sortedItems[i];
          let bucket = map.get(item.difficulty);
          if (bucket === undefined) {
            bucket = [];
            map.set(item.difficulty, bucket);
          }
          bucket.push(item);
        }
        const grades: number[] = [];
        map.forEach((_v: SongCatalogEntry[], g: number) => {
          grades.push(g);
        });
        grades.sort((a, b) => a - b);
        const sections: HomeSectionGroup[] = [];
        for (let i = 0; i < grades.length; i++) {
          const grade = grades[i];
          const entries = map.get(grade);
          if (entries !== undefined && entries.length > 0) {
            const args = new Map<string, string>();
            args.set('grade', String(grade));
            const clamped = Math.max(1, Math.min(10, grade));
            sections.push({
              id: `diff-${grade}`,
              title: langStore.text(language, 'ui.home.gradeLabel', args),
              subtitle: langStore.text(language, `catalog.gradeDescription.${clamped}`),
              entries
            });
          }
        }
        return sections;
      }

      case HomeGroupBy.Key: {
        const natural: SongCatalogEntry[] = [];
        const sharp: SongCatalogEntry[] = [];
        const flat: SongCatalogEntry[] = [];
        for (let i = 0; i < sortedItems.length; i++) {
          const item = sortedItems[i];
          if (item.keySignature.sharps === 0) {
            natural.push(item);
          } else if (item.keySignature.sharps > 0) {
            sharp.push(item);
          } else {
            flat.push(item);
          }
        }
        const sections: HomeSectionGroup[] = [];
        if (natural.length > 0) {
          sections.push({
            id: 'key-natural',
            title: langStore.text(language, 'catalog.keyGroup.natural.title'),
            subtitle: langStore.text(language, 'catalog.keyGroup.natural.subtitle'),
            entries: natural
          });
        }
        if (sharp.length > 0) {
          sections.push({
            id: 'key-sharp',
            title: langStore.text(language, 'catalog.keyGroup.sharp.title'),
            subtitle: langStore.text(language, 'catalog.keyGroup.sharp.subtitle'),
            entries: sharp
          });
        }
        if (flat.length > 0) {
          sections.push({
            id: 'key-flat',
            title: langStore.text(language, 'catalog.keyGroup.flat.title'),
            subtitle: langStore.text(language, 'catalog.keyGroup.flat.subtitle'),
            entries: flat
          });
        }
        return sections;
      }

      case HomeGroupBy.Artist: {
        const facets = CatalogOrdering.composerFacets(sortedItems, language);
        const sections: HomeSectionGroup[] = [];
        for (let i = 0; i < facets.length; i++) {
          const facet = facets[i];
          const entries: SongCatalogEntry[] = [];
          for (let j = 0; j < sortedItems.length; j++) {
            if (facet.songIds.has(sortedItems[j].id)) {
              entries.push(sortedItems[j]);
            }
          }
          if (entries.length > 0) {
            sections.push({
              id: `artist-${facet.key}`,
              title: facet.displayName,
              entries
            });
          }
        }
        return sections;
      }
    }
  }
}

export class PlaybackProgressTracker {
  private static readonly MAX_TICK_DELTA_SEC: number = 1.5;
  private static readonly PERIODIC_FLUSH_SEC: number = 5.0;
  private static readonly MIN_FLUSH_SEC: number = 0.25;

  readonly songId: string;
  private totalDurationSec: number;
  private sessionPlayedSec: number = 0;
  private unflushedSec: number = 0;
  private creditedInCycle: boolean = false;
  private lastTickSec?: number = undefined;
  private lastPlayheadSec: number = 0;
  private readonly onCommit: (deltaSec: number, creditedPlay: boolean) => void;

  constructor(
    songId: string,
    totalDurationSec: number,
    onCommit: (deltaSec: number, creditedPlay: boolean) => void
  ) {
    this.songId = songId;
    this.totalDurationSec = (Number.isFinite(totalDurationSec) && totalDurationSec > 0) ? totalDurationSec : 0;
    this.onCommit = onCommit;
  }

  private get thresholdSec(): number {
    return Math.max(1.0, this.totalDurationSec * 0.5);
  }

  private clampDt(nowSec: number): number {
    if (this.lastTickSec === undefined || !Number.isFinite(nowSec)) {
      return 0;
    }
    const raw = nowSec - this.lastTickSec;
    if (!Number.isFinite(raw) || raw <= 0) {
      return 0;
    }
    return Math.min(PlaybackProgressTracker.MAX_TICK_DELTA_SEC, raw);
  }

  private flush(forceMin: boolean): void {
    if (!this.creditedInCycle && this.sessionPlayedSec >= this.thresholdSec) {
      this.creditedInCycle = true;
      const delta = this.unflushedSec;
      this.unflushedSec = 0;
      this.onCommit(delta, true);
      return;
    }
    const minNeeded = forceMin ? PlaybackProgressTracker.MIN_FLUSH_SEC : PlaybackProgressTracker.PERIODIC_FLUSH_SEC;
    if (this.unflushedSec >= minNeeded) {
      const delta = this.unflushedSec;
      this.unflushedSec = 0;
      this.onCommit(delta, false);
    }
  }

  tick(isPlaying: boolean, currentTimeSec: number, reportedTotalDurationSec: number, nowSec: number): void {
    if (Number.isFinite(reportedTotalDurationSec) && reportedTotalDurationSec > 0) {
      this.totalDurationSec = reportedTotalDurationSec;
    }
    const safePlayhead = Number.isFinite(currentTimeSec) ? Math.max(0, currentTimeSec) : 0;

    if (isPlaying) {
      if (this.lastTickSec !== undefined) {
        if (this.lastPlayheadSec >= this.thresholdSec
          && this.totalDurationSec > 0
          && safePlayhead < this.totalDurationSec * 0.15) {
          this.sessionPlayedSec = 0;
          this.creditedInCycle = false;
        }
        const dt = this.clampDt(nowSec);
        this.sessionPlayedSec += dt;
        this.unflushedSec += dt;
        this.flush(false);
      }
      this.lastTickSec = nowSec;
      this.lastPlayheadSec = safePlayhead;
    } else {
      if (this.lastTickSec !== undefined) {
        const dt = this.clampDt(nowSec);
        this.sessionPlayedSec += dt;
        this.unflushedSec += dt;
        this.lastTickSec = undefined;
      }
      this.flush(true);
      if (this.totalDurationSec > 0
        && (safePlayhead >= this.totalDurationSec - 0.25
          || (this.lastPlayheadSec >= this.thresholdSec && safePlayhead < this.totalDurationSec * 0.15))) {
        this.sessionPlayedSec = 0;
        this.creditedInCycle = false;
      }
      this.lastPlayheadSec = safePlayhead;
    }
  }

  finishCycle(nowSec: number): void {
    if (this.lastTickSec !== undefined) {
      const dt = this.clampDt(nowSec);
      this.sessionPlayedSec += dt;
      this.unflushedSec += dt;
      this.lastTickSec = undefined;
    }
    this.flush(true);
    this.sessionPlayedSec = 0;
    this.creditedInCycle = false;
    this.lastPlayheadSec = 0;
  }

  dispose(nowSec: number): void {
    if (this.lastTickSec !== undefined) {
      const dt = this.clampDt(nowSec);
      this.sessionPlayedSec += dt;
      this.unflushedSec += dt;
      this.lastTickSec = undefined;
    }
    this.flush(true);
  }
}
