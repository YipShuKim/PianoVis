import { preferences } from '@kit.ArkData';
import { common } from '@kit.AbilityKit';
import { FavoriteRecord } from '../model/PianoModels';

const PREFS_NAME: string = 'pianovis_favorites';
const FAVORITE_IDS_KEY: string = 'pianovis.favorites.v1';
const FAVORITE_RECORDS_KEY: string = 'pianovis.favoriteRecords.v1';

interface SerializedFavoriteRecord {
  id: string;
  isFavorite: boolean;
  updatedAtMs: number;
}

export class FavoritesStore {
  private prefs?: preferences.Preferences = undefined;
  private records: Map<string, FavoriteRecord> = new Map<string, FavoriteRecord>();
  private favoriteIds: Set<string> = new Set<string>();
  private initialized: boolean = false;

  async init(context?: common.Context): Promise<void> {
    if (this.initialized) {
      return;
    }
    this.initialized = true;
    if (context === undefined) {
      return;
    }
    try {
      this.prefs = await preferences.getPreferences(context, PREFS_NAME);
      this.loadFromPreferences();
    } catch {
      this.prefs = undefined;
    }
  }

  private loadFromPreferences(): void {
    if (this.prefs === undefined) {
      return;
    }
    const nextRecords = new Map<string, FavoriteRecord>();
    try {
      const rawRecords = this.prefs.getSync(FAVORITE_RECORDS_KEY, '') as string;
      if (rawRecords.length > 0) {
        const parsed: Object | null = JSON.parse(rawRecords) as Object | null;
        if (Array.isArray(parsed)) {
          for (let i = 0; i < parsed.length; i++) {
            const item = parsed[i] as SerializedFavoriteRecord;
            if (item !== null && typeof item === 'object' && typeof item.id === 'string') {
              nextRecords.set(item.id, {
                isFavorite: item.isFavorite === true,
                updatedAtMs: typeof item.updatedAtMs === 'number' ? item.updatedAtMs : 0
              });
            }
          }
        }
      }
    } catch {
      // Ignore malformed legacy payload.
    }

    try {
      const rawIds = this.prefs.getSync(FAVORITE_IDS_KEY, '') as string;
      if (rawIds.length > 0) {
        const parsed: Object | null = JSON.parse(rawIds) as Object | null;
        if (Array.isArray(parsed)) {
          for (let i = 0; i < parsed.length; i++) {
            const idVal: Object | null = parsed[i] as Object | null;
            if (typeof idVal === 'string' && !nextRecords.has(idVal)) {
              nextRecords.set(idVal, { isFavorite: true, updatedAtMs: 0 });
            }
          }
        }
      }
    } catch {
      // Ignore malformed id list.
    }

    this.records = nextRecords;
    this.rebuildFavoriteIds();
  }

  private rebuildFavoriteIds(): void {
    const ids = new Set<string>();
    this.records.forEach((rec: FavoriteRecord, id: string) => {
      if (rec.isFavorite) {
        ids.add(id);
      }
    });
    this.favoriteIds = ids;
  }

  getFavoriteIds(): Set<string> {
    return new Set<string>(this.favoriteIds);
  }

  isFavorite(songId: string): boolean {
    return this.favoriteIds.has(songId);
  }

  toggleFavorite(songId: string): boolean {
    const next = !this.isFavorite(songId);
    this.setFavorite(songId, next);
    return next;
  }

  setFavorite(songId: string, favorite: boolean): void {
    this.records.set(songId, {
      isFavorite: favorite,
      updatedAtMs: Date.now()
    });
    if (favorite) {
      this.favoriteIds.add(songId);
    } else {
      this.favoriteIds.delete(songId);
    }
    this.persist();
  }

  mergeRecords(incoming: Map<string, FavoriteRecord>): void {
    let changed = false;
    incoming.forEach((remote: FavoriteRecord, id: string) => {
      const local = this.records.get(id);
      if (local === undefined || remote.updatedAtMs > local.updatedAtMs) {
        this.records.set(id, remote);
        changed = true;
      }
    });
    if (changed) {
      this.rebuildFavoriteIds();
      this.persist();
    }
  }

  private persist(): void {
    if (this.prefs === undefined) {
      return;
    }
    const serialized: SerializedFavoriteRecord[] = [];
    this.records.forEach((rec: FavoriteRecord, id: string) => {
      serialized.push({
        id,
        isFavorite: rec.isFavorite,
        updatedAtMs: rec.updatedAtMs
      });
    });
    const ids: string[] = [];
    this.favoriteIds.forEach((id: string) => {
      ids.push(id);
    });
    try {
      this.prefs.putSync(FAVORITE_RECORDS_KEY, JSON.stringify(serialized));
      this.prefs.putSync(FAVORITE_IDS_KEY, JSON.stringify(ids));
      this.prefs.flush().catch(() => {
        // Ignore async flush failure in restricted environments.
      });
    } catch {
      // Keep in-memory state consistent even if disk write fails.
    }
  }
}
