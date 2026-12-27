import React, { useSyncExternalStore } from 'react';
import { Heart } from 'lucide-react';
import { getUiText, useAppPreferences } from '../i18n';
import type { InstrumentMode } from '../utils/catalogOrdering';
import { getFavorites, subscribeFavorites, toggleFavorite } from '../utils/favoritesStore';

export function useFavorites(instrument: InstrumentMode) {
  const ids = useSyncExternalStore(subscribeFavorites, () => getFavorites(instrument));
  return {
    ids,
    isFavorite: (id: string) => ids.includes(id),
    onToggleFavorite: (id: string) => toggleFavorite(instrument, id),
  };
}

export function FavoriteButton({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  const { lang } = useAppPreferences();
  const text = getUiText(lang).home;
  const label = active ? text.removeFavorite : text.addFavorite;
  return (
    <button type="button" className="btn-icon btn-icon-compact favorite-button"
      aria-label={label} title={label} aria-pressed={active}
      onClick={(event) => { event.stopPropagation(); onToggle(); }}>
      <Heart size={16} fill={active ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}

export function SongCardFrame({ instrument, id, children }: React.PropsWithChildren<{
  instrument: InstrumentMode; id: string;
}>) {
  const { isFavorite, onToggleFavorite } = useFavorites(instrument);
  return (
    <div className="song-card-frame">
      {children}
      <FavoriteButton active={isFavorite(id)} onToggle={() => onToggleFavorite(id)} />
    </div>
  );
}
