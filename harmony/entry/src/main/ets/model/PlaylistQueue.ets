import { AppLanguage, AppLanguageStore, isChineseLanguage } from '../app/AppLanguage';
import {
  getHomeGroupByLabel,
  getHomeKeyFilterLabel,
  getHomeSortByLabel,
  getSongCategoryShortLabel,
  HomeGroupBy,
  HomeKeyFilter,
  HomeSortBy,
  SongCatalogEntry,
  SongCategory
} from './PianoModels';

export enum PlayOrderMode {
  ListLoop = 'list-loop',
  SingleLoop = 'single-loop',
  Shuffle = 'shuffle'
}

export const PLAY_ORDER_STORAGE_KEY: string = 'pianovis.playOrderMode.v1';

export function nextPlayOrderMode(mode: PlayOrderMode): PlayOrderMode {
  switch (mode) {
    case PlayOrderMode.ListLoop:
      return PlayOrderMode.SingleLoop;
    case PlayOrderMode.SingleLoop:
      return PlayOrderMode.Shuffle;
    case PlayOrderMode.Shuffle:
      return PlayOrderMode.ListLoop;
  }
}

export function getPlayOrderModeLabel(mode: PlayOrderMode, langStore: AppLanguageStore, language: AppLanguage): string {
  switch (mode) {
    case PlayOrderMode.ListLoop:
      return langStore.text(language, 'ui.playlist.modeListLoop');
    case PlayOrderMode.SingleLoop:
      return langStore.text(language, 'ui.playlist.modeSingleLoop');
    case PlayOrderMode.Shuffle:
      return langStore.text(language, 'ui.playlist.modeShuffle');
  }
}

export function parsePlayOrderMode(raw: string | undefined | null): PlayOrderMode {
  if (raw === PlayOrderMode.SingleLoop) {
    return PlayOrderMode.SingleLoop;
  }
  if (raw === PlayOrderMode.Shuffle) {
    return PlayOrderMode.Shuffle;
  }
  return PlayOrderMode.ListLoop;
}

export interface PlaylistSourceInfo {
  category?: SongCategory;
  difficulty?: number;
  keyFilter: HomeKeyFilter;
  sortBy: HomeSortBy;
  groupBy: HomeGroupBy;
  searchQuery: string;
  isImportedList: boolean;
  isFavoritesList: boolean;
  composerFilter?: string;
  composerFilterEn?: string;
  composerNames: Map<string, string>;
}

export function createDefaultLibrarySource(): PlaylistSourceInfo {
  return {
    keyFilter: HomeKeyFilter.All,
    sortBy: HomeSortBy.Popular,
    groupBy: HomeGroupBy.None,
    searchQuery: '',
    isImportedList: false,
    isFavoritesList: false,
    composerNames: new Map<string, string>()
  };
}

export function createImportedMidiSource(): PlaylistSourceInfo {
  return {
    keyFilter: HomeKeyFilter.All,
    sortBy: HomeSortBy.Popular,
    groupBy: HomeGroupBy.None,
    searchQuery: '',
    isImportedList: true,
    isFavoritesList: false,
    composerNames: new Map<string, string>()
  };
}

export function containsCjkText(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if ((code >= 0x4E00 && code <= 0x9FFF)
      || (code >= 0x3000 && code <= 0x303F)
      || (code >= 0xFF00 && code <= 0xFFEF)) {
      return true;
    }
  }
  return false;
}

export function formatPlaylistSourceLabel(
  source: PlaylistSourceInfo,
  langStore: AppLanguageStore,
  language: AppLanguage
): string {
  if (source.isImportedList) {
    return langStore.text(language, 'playlist.source.imported');
  }
  const mappedName = source.composerNames.get(language);
  const composer = mappedName !== undefined
    ? mappedName
    : (language === AppLanguage.SimplifiedChinese
      ? source.composerFilter
      : (source.composerFilterEn ?? source.composerFilter));

  const parts: string[] = [];
  if (source.isFavoritesList) {
    parts.push(langStore.text(language, 'playlist.source.favorites'));
    if (composer !== undefined) {
      parts.push(composer);
    }
  } else if (source.category !== undefined) {
    parts.push(getSongCategoryShortLabel(source.category, langStore, language));
    if (composer !== undefined) {
      parts.push(composer);
    }
  } else if (composer !== undefined) {
    const args = new Map<string, string>();
    args.set('composer', composer);
    parts.push(langStore.text(language, 'playlist.source.composer', args));
  } else {
    parts.push(langStore.text(language, 'playlist.category.all'));
  }

  if (source.difficulty !== undefined) {
    const args = new Map<string, string>();
    args.set('grade', String(source.difficulty));
    parts.push(langStore.text(language, 'ui.home.gradeLabel', args));
  }
  if (source.keyFilter !== HomeKeyFilter.All) {
    parts.push(getHomeKeyFilterLabel(source.keyFilter, langStore, language));
  }
  const trimmedQuery = source.searchQuery.trim();
  if (trimmedQuery.length > 0
    && (isChineseLanguage(language) || language === AppLanguage.Japanese || !containsCjkText(trimmedQuery))) {
    const args = new Map<string, string>();
    args.set('query', trimmedQuery);
    parts.push(langStore.text(language, 'playlist.source.search', args));
  }
  if (source.groupBy !== HomeGroupBy.None) {
    parts.push(getHomeGroupByLabel(source.groupBy, langStore, language));
  }
  if (source.sortBy !== HomeSortBy.Popular) {
    parts.push(getHomeSortByLabel(source.sortBy, langStore, language));
  }
  return parts.join(' · ');
}

export interface PlaylistState {
  baseEntries: SongCatalogEntry[];
  orderedEntries: SongCatalogEntry[];
  currentIndex: number;
  mode: PlayOrderMode;
  source: PlaylistSourceInfo;
}

export function createEmptyPlaylistState(): PlaylistState {
  return {
    baseEntries: [],
    orderedEntries: [],
    currentIndex: -1,
    mode: PlayOrderMode.ListLoop,
    source: createDefaultLibrarySource()
  };
}

export function getPlaylistCurrentEntry(state: PlaylistState): SongCatalogEntry | undefined {
  if (state.currentIndex >= 0 && state.currentIndex < state.orderedEntries.length) {
    return state.orderedEntries[state.currentIndex];
  }
  return undefined;
}

export function getPlaylistDisplayPosition(state: PlaylistState): number {
  if (state.orderedEntries.length === 0) {
    return 0;
  }
  const safe = Math.max(0, Math.min(state.orderedEntries.length - 1, state.currentIndex));
  return safe + 1;
}

export function canPlaylistStep(state: PlaylistState): boolean {
  return state.orderedEntries.length > 1;
}

export function getPlaylistNextQueueIndex(state: PlaylistState): number {
  const len = state.orderedEntries.length;
  if (len <= 1 || state.mode === PlayOrderMode.SingleLoop) {
    return -1;
  }
  const safeIdx = (state.currentIndex >= 0 && state.currentIndex < len) ? state.currentIndex : 0;
  return (safeIdx + 1) % len;
}

export enum PlaylistStepAction {
  SwitchTrack = 'switchTrack',
  Replay = 'replay',
  None = 'none'
}

export interface PlaylistStepResult {
  action: PlaylistStepAction;
  nextState: PlaylistState;
  targetEntry?: SongCatalogEntry;
}

export class PlaylistQueueEngine {
  /** Fisher-Yates shuffle pinning `anchorId` (when present) at index 0. */
  static buildShuffledQueue(
    baseEntries: ReadonlyArray<SongCatalogEntry>,
    anchorId?: string,
    rng: () => number = () => Math.random()
  ): SongCatalogEntry[] {
    if (baseEntries.length <= 1) {
      return baseEntries.slice();
    }

    let anchor: SongCatalogEntry | undefined = undefined;
    const rest: SongCatalogEntry[] = [];
    for (let i = 0; i < baseEntries.length; i++) {
      const entry = baseEntries[i];
      if (anchor === undefined && anchorId !== undefined && entry.id === anchorId) {
        anchor = entry;
      } else {
        rest.push(entry);
      }
    }

    if (rest.length > 1) {
      for (let i = rest.length - 1; i >= 1; i--) {
        const sample = Math.max(0.0, Math.min(0.999999999, rng()));
        const j = Math.floor(sample * (i + 1));
        const tmp = rest[i];
        rest[i] = rest[j];
        rest[j] = tmp;
      }
    }

    if (anchor !== undefined) {
      const result: SongCatalogEntry[] = [anchor];
      for (let i = 0; i < rest.length; i++) {
        result.push(rest[i]);
      }
      return result;
    }
    return rest;
  }

  static create(
    baseEntries: ReadonlyArray<SongCatalogEntry>,
    currentId: string | undefined,
    mode: PlayOrderMode,
    source: PlaylistSourceInfo,
    rng: () => number = () => Math.random()
  ): PlaylistState {
    if (baseEntries.length === 0) {
      return {
        baseEntries: [],
        orderedEntries: [],
        currentIndex: -1,
        mode,
        source
      };
    }

    const baseCopy = baseEntries.slice();
    if (mode === PlayOrderMode.Shuffle) {
      let anchorId = baseCopy[0].id;
      if (currentId !== undefined) {
        for (let i = 0; i < baseCopy.length; i++) {
          if (baseCopy[i].id === currentId) {
            anchorId = currentId;
            break;
          }
        }
      }
      return {
        baseEntries: baseCopy,
        orderedEntries: PlaylistQueueEngine.buildShuffledQueue(baseCopy, anchorId, rng),
        currentIndex: 0,
        mode,
        source
      };
    }

    let foundIndex = 0;
    if (currentId !== undefined) {
      for (let i = 0; i < baseCopy.length; i++) {
        if (baseCopy[i].id === currentId) {
          foundIndex = i;
          break;
        }
      }
    }
    return {
      baseEntries: baseCopy,
      orderedEntries: baseCopy,
      currentIndex: foundIndex,
      mode,
      source
    };
  }

  static setMode(
    state: PlaylistState,
    nextMode: PlayOrderMode,
    rng: () => number = () => Math.random()
  ): PlaylistState {
    if (state.baseEntries.length === 0) {
      return {
        baseEntries: [],
        orderedEntries: [],
        currentIndex: -1,
        mode: nextMode,
        source: state.source
      };
    }

    const currentEntry = getPlaylistCurrentEntry(state);
    const currentId = currentEntry !== undefined ? currentEntry.id : state.baseEntries[0].id;

    if (nextMode === PlayOrderMode.Shuffle) {
      if (state.mode === PlayOrderMode.Shuffle) {
        return state;
      }
      return {
        baseEntries: state.baseEntries,
        orderedEntries: PlaylistQueueEngine.buildShuffledQueue(state.baseEntries, currentId, rng),
        currentIndex: 0,
        mode: PlayOrderMode.Shuffle,
        source: state.source
      };
    }

    let naturalIndex = 0;
    for (let i = 0; i < state.baseEntries.length; i++) {
      if (state.baseEntries[i].id === currentId) {
        naturalIndex = i;
        break;
      }
    }
    return {
      baseEntries: state.baseEntries,
      orderedEntries: state.baseEntries,
      currentIndex: naturalIndex,
      mode: nextMode,
      source: state.source
    };
  }

  static reshuffle(
    state: PlaylistState,
    rng: () => number = () => Math.random()
  ): PlaylistState {
    if (state.baseEntries.length === 0) {
      return state;
    }
    const currentEntry = getPlaylistCurrentEntry(state);
    const anchorId = currentEntry !== undefined ? currentEntry.id : state.baseEntries[0].id;
    return {
      baseEntries: state.baseEntries,
      orderedEntries: PlaylistQueueEngine.buildShuffledQueue(state.baseEntries, anchorId, rng),
      currentIndex: 0,
      mode: PlayOrderMode.Shuffle,
      source: state.source
    };
  }

  static stepNext(state: PlaylistState, manual: boolean = false): PlaylistStepResult {
    const len = state.orderedEntries.length;
    if (len === 0) {
      return { action: PlaylistStepAction.None, nextState: state };
    }
    if (len === 1) {
      const only = state.orderedEntries[0];
      const next: PlaylistState = state.currentIndex === 0
        ? state
        : {
          baseEntries: state.baseEntries,
          orderedEntries: state.orderedEntries,
          currentIndex: 0,
          mode: state.mode,
          source: state.source
        };
      return { action: PlaylistStepAction.Replay, nextState: next, targetEntry: only };
    }
    const safeIdx = (state.currentIndex >= 0 && state.currentIndex < len) ? state.currentIndex : 0;
    if (state.mode === PlayOrderMode.SingleLoop && !manual) {
      const next: PlaylistState = state.currentIndex === safeIdx
        ? state
        : {
          baseEntries: state.baseEntries,
          orderedEntries: state.orderedEntries,
          currentIndex: safeIdx,
          mode: state.mode,
          source: state.source
        };
      return { action: PlaylistStepAction.Replay, nextState: next, targetEntry: state.orderedEntries[safeIdx] };
    }
    const nextIdx = (safeIdx + 1) % len;
    return {
      action: PlaylistStepAction.SwitchTrack,
      nextState: {
        baseEntries: state.baseEntries,
        orderedEntries: state.orderedEntries,
        currentIndex: nextIdx,
        mode: state.mode,
        source: state.source
      },
      targetEntry: state.orderedEntries[nextIdx]
    };
  }

  static stepPrev(state: PlaylistState): PlaylistStepResult {
    const len = state.orderedEntries.length;
    if (len === 0) {
      return { action: PlaylistStepAction.None, nextState: state };
    }
    if (len === 1) {
      const only = state.orderedEntries[0];
      const next: PlaylistState = state.currentIndex === 0
        ? state
        : {
          baseEntries: state.baseEntries,
          orderedEntries: state.orderedEntries,
          currentIndex: 0,
          mode: state.mode,
          source: state.source
        };
      return { action: PlaylistStepAction.Replay, nextState: next, targetEntry: only };
    }
    const safeIdx = (state.currentIndex >= 0 && state.currentIndex < len) ? state.currentIndex : 0;
    const prevIdx = (safeIdx - 1 + len) % len;
    return {
      action: PlaylistStepAction.SwitchTrack,
      nextState: {
        baseEntries: state.baseEntries,
        orderedEntries: state.orderedEntries,
        currentIndex: prevIdx,
        mode: state.mode,
        source: state.source
      },
      targetEntry: state.orderedEntries[prevIdx]
    };
  }

  static jump(state: PlaylistState, index: number): PlaylistStepResult {
    const len = state.orderedEntries.length;
    if (len === 0 || index < 0 || index >= len) {
      return { action: PlaylistStepAction.None, nextState: state };
    }
    const target = state.orderedEntries[index];
    if (index === state.currentIndex) {
      return { action: PlaylistStepAction.Replay, nextState: state, targetEntry: target };
    }
    return {
      action: PlaylistStepAction.SwitchTrack,
      nextState: {
        baseEntries: state.baseEntries,
        orderedEntries: state.orderedEntries,
        currentIndex: index,
        mode: state.mode,
        source: state.source
      },
      targetEntry: target
    };
  }
}
