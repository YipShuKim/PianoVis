import { useLayoutEffect, useRef } from 'react';
import { AudioLines, Play } from 'lucide-react';
import { getUiText, useAppPreferences } from '../i18n';
import { resolveLocalizedSongComposer, resolveLocalizedSongTitle, type LocalizedCatalogBundle } from '../data/localizedCatalogLoader';
import type { PlaylistItem } from '../utils/playlistQueue';
import { getEstimatedSeconds } from '../utils/catalogOrdering';
import { formatTime } from '../utils/musicTheory';
import { FavoriteButton } from './FavoriteButton';

export interface CollectionSongListProps {
  songs: readonly PlaylistItem[];
  localized?: LocalizedCatalogBundle | null;
  currentSongId?: string;
  onSelect?: (item: PlaylistItem) => void;
  isFavorite?: (id: string) => boolean;
  onToggleFavorite?: (id: string) => void;
}

export function CollectionSongList({
  songs, localized, currentSongId, onSelect, isFavorite, onToggleFavorite,
}: CollectionSongListProps) {
  const { lang } = useAppPreferences();
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = list.current;
    if (!currentSongId || !el) return;
    const current = el.querySelector<HTMLElement>('[aria-current]');
    el.scrollTop = current
      ? current.offsetTop - el.offsetTop - (el.clientHeight - current.clientHeight) / 2 : 0;
  }, [currentSongId, songs]);
  if (!songs.length) return <p role="status">{getUiText(lang).home.noMatches}</p>;
  return (
    <div ref={list} className="collection-list">
      {songs.map((item) => {
        const current = item.id === currentSongId;
        return (
          <div className="collection-row" key={item.id} aria-current={current || undefined}>
            <button className="collection-play" type="button" onClick={() => onSelect?.(item)}>
              {current ? <AudioLines size={16} /> : <Play size={14} />}
              <span>
                <strong>{resolveLocalizedSongTitle(item, lang, localized)}</strong>
                <small>{resolveLocalizedSongComposer(item.id, item.composer, lang, localized)}</small>
              </span>
              <small>{formatTime(getEstimatedSeconds(item))}</small>
            </button>
            {onToggleFavorite && (
              <FavoriteButton active={!!isFavorite?.(item.id)} onToggle={() => onToggleFavorite(item.id)} />
            )}
          </div>
        );
      })}
    </div>
  );
}
