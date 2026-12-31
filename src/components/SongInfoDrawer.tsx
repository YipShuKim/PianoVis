import React, { useMemo, useState, useLayoutEffect } from 'react';
import { FavoriteButton } from './FavoriteButton';
import { CollectionSongList, type CollectionSongListProps } from './CollectionSongList';
import { searchSongs } from '../utils/composerCatalog';
import { BookOpen, ChevronLeft, ChevronRight, FileDown, Sparkles, X } from 'lucide-react';
import { SongCategory, SongDefinition } from '../types/piano';
import type { ViolinSongDefinition } from '../types/violin';
import type { GuitarSongDefinition } from '../types/guitar';
import type { DrumSongDefinition } from '../types/drums';
import { plainSongIntro, resolveSongDetails } from '../data/songCatalog';
import {
  CATEGORY_LABELS_BY_LANG,
  DRUM_CATEGORY_LABELS_BY_LANG,
  GUITAR_CATEGORY_LABELS_BY_LANG,
  VIOLIN_CATEGORY_LABELS_BY_LANG,
  getUiText,
  isChineseLanguage,
  useAppPreferences,
  usesEnglishSongMeta,
} from '../i18n';
import {
  formatComposerForLang,
  translateOriginalLangToEn,
  useEnglishSongMeta,
} from '../data/songMetaEnLoader';
import {
  needsLocalizedCatalog,
  useLocalizedCatalog,
  useLocalizedSongDetails,
  type CatalogInstrument,
} from '../data/localizedCatalogLoader';
import {
  formatKeySignature,
  formatKeySignatureShort,
  formatTempoMarking,
  formatTime,
  getBeatsPerMeasure,
  midiToNoteName,
} from '../utils/musicTheory';
import { formatGradeLabel } from '../utils/difficulty';

const CJK_RE = /[\u4e00-\u9fff]/;

export interface SongInfoDrawerProps extends Pick<CollectionSongListProps, 'currentSongId' | 'isFavorite' | 'onToggleFavorite'> {
  initialView?: 'info' | 'composer';
  composerSongs?: CollectionSongListProps['songs'];
  onSelectComposerSong?: CollectionSongListProps['onSelect'];
  open: boolean;
  song: SongDefinition;
  onClose: () => void;
  pitchRangeFormatter?: (midi: number) => string;
  extraBadge?: string;
  enMetaOverride?: {
    detailedIntro?: string;
    practiceTips?: string[];
  };
  onExportA4Sheet?: () => void;
}

export const SongInfoDrawer: React.FC<SongInfoDrawerProps> = ({
  open,
  song,
  onClose,
  initialView = 'info',
  composerSongs = [],
  currentSongId = song.id,
  onSelectComposerSong,
  isFavorite,
  onToggleFavorite,
  pitchRangeFormatter,
  extraBadge,
  enMetaOverride,
  onExportA4Sheet,
}) => {
  const { lang } = useAppPreferences();
  const isZh = isChineseLanguage(lang);
  const useEnMeta = usesEnglishSongMeta(lang);
  const violinSong = song as Partial<ViolinSongDefinition>;
  const guitarSong = song as Partial<GuitarSongDefinition>;
  const drumSong = song as Partial<DrumSongDefinition>;
  const isViolin = violinSong.instrument === 'violin';
  const isGuitar = guitarSong.instrument === 'guitar';
  const isDrums = drumSong.instrument === 'drums';
  const isAltInstrument = isViolin || isGuitar || isDrums;
  const catalogInstrument: CatalogInstrument = isDrums
    ? 'drums'
    : isGuitar
      ? 'guitar'
      : isViolin
        ? 'violin'
        : 'piano';
  const needsLocCatalog = needsLocalizedCatalog(lang);
  const localizedCatalog = useLocalizedCatalog(lang, catalogInstrument);
  const localizedDetails = useLocalizedSongDetails(lang, catalogInstrument, open);
  const locCard = needsLocCatalog ? localizedCatalog?.[song.id] : undefined;
  const locDet = needsLocCatalog ? localizedDetails?.[song.id] : undefined;
  const enMetaMap = useEnglishSongMeta(isAltInstrument ? 'zh-Hans' : lang);
  const enMeta = useEnMeta && !isAltInstrument ? enMetaMap?.[song.id] : undefined;
  const text = getUiText(lang).songInfoDrawer;
  const labels = getUiText(lang).home;
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState('');
  useLayoutEffect(() => {
    if (!open) return;
    setView(initialView);
    setQuery('');
  }, [open, initialView]);
  const browsing = view === 'composer' && composerSongs.length > 0;
  const results = useMemo(() => browsing ? searchSongs(composerSongs, query, localizedCatalog) : [],
    [browsing, composerSongs, query, localizedCatalog]);
  const catLabels = isDrums
    ? DRUM_CATEGORY_LABELS_BY_LANG[lang]
    : isGuitar
      ? GUITAR_CATEGORY_LABELS_BY_LANG[lang]
      : isViolin
        ? VIOLIN_CATEGORY_LABELS_BY_LANG[lang]
        : CATEGORY_LABELS_BY_LANG[lang];

  const details = useMemo(() => resolveSongDetails({
    id: song.id,
    titleZh: song.titleZh,
    titleEn: song.titleEn,
    composer: song.composer,
    category: song.category ?? 'classical',
    difficultyLabel: song.difficultyLabel,
    description: song.description,
    techniqueFocus: song.techniqueFocus,
  }), [song]);

  const estSeconds = (song.totalBeats / Math.max(1, song.bpm)) * 60;
  const pickup = song.pickupBeats ?? 0;
  const measures = Math.ceil(Math.max(0, song.totalBeats - pickup) / getBeatsPerMeasure(song.timeSignature));
  const range = useMemo(() => {
    if (!song.notes.length) return null;
    let low = Infinity;
    let high = -Infinity;
    for (const { midi } of song.notes) {
      low = Math.min(low, midi);
      high = Math.max(high, midi);
    }
    const flats = song.keySignature.sharps < 0;
    const fmt = pitchRangeFormatter ?? ((m: number) => midiToNoteName(m, flats));
    return { low: fmt(low), high: fmt(high), span: high - low };
  }, [song.notes, song.keySignature.sharps, pitchRangeFormatter]);
  const focus = locCard
    ? locCard.f ?? []
    : useEnMeta
      ? (enMeta?.techniqueFocus ?? (isAltInstrument ? song.techniqueFocus : [])).filter(
          (tag) => !CJK_RE.test(tag),
        )
      : song.techniqueFocus;
  const introSource =
    locDet?.i ||
    locCard?.d ||
    (useEnMeta
      ? enMeta?.detailedIntro ??
        enMetaOverride?.detailedIntro ??
        drumSong.detailedIntroEn ??
        guitarSong.detailedIntroEn ??
        violinSong.detailedIntroEn ??
        enMeta?.description ??
        (!CJK_RE.test(song.description) ? song.description : song.titleEn)
      : song.detailedIntro || details.detailedIntro || song.description);
  const paragraphs = useMemo(
    () =>
      plainSongIntro(introSource)
        .split(/\n{2,}|\n/)
        .map((p) => p.trim())
        .filter(Boolean),
    [introSource],
  );

  const { names } = details;
  const category: SongCategory =
    song.category ??
    drumSong.drumCategory ??
    guitarSong.guitarCategory ??
    violinSong.violinCategory ??
    'classical';
  const displayTitle =
    locCard?.t || (isZh ? song.titleZh || song.titleEn : song.titleEn || song.titleZh);
  const displayComposer = locCard?.c || formatComposerForLang(song.composer, lang);
  const rawEnEra = enMeta?.eraOrStyle ?? (isAltInstrument ? song.eraOrStyle : undefined);
  const displayEra = locDet?.e
    ? locDet.e
    : locCard
      ? undefined
      : useEnMeta
        ? rawEnEra
            ?.split(' · ')
            .map((part) => part.trim())
            .filter((part) => part && !CJK_RE.test(part))
            .join(' · ') || undefined
        : song.eraOrStyle ?? details.eraOrStyle;
  const displayYear = useEnMeta ? enMeta?.year ?? ((song.year ?? details.year) && !CJK_RE.test(song.year ?? details.year ?? '') ? (song.year ?? details.year) : undefined) : song.year ?? details.year;
  const displayPopular = useMemo(() => {
    if (locDet?.a && locDet.a.length > 0) {
      return [...new Set(locDet.a)];
    }
    const listed = new Set([song.titleZh, song.titleEn, names.officialZh, names.officialEn, names.original]);
    const raw = [...new Set(names.popular)].filter((alias) => !listed.has(alias));
    if (!useEnMeta) return raw;
    return raw.filter((alias) => !CJK_RE.test(alias));
  }, [locDet, names, song.titleZh, song.titleEn, useEnMeta]);
  const displayOriginalLang = locDet?.l
    ? locDet.l
    : locCard
      ? undefined
      : useEnMeta
        ? enMeta?.originalLang ?? translateOriginalLangToEn(names.originalLang)
        : names.originalLang;
  const displayCatalogOpus = locCard
    ? locCard.o
    : useEnMeta
      ? enMeta?.catalogOpus ?? (names.catalogOpus && !CJK_RE.test(names.catalogOpus) ? names.catalogOpus : undefined)
      : names.catalogOpus;
  const displayTips =
    locDet?.p && locDet.p.length > 0
      ? locDet.p
      : locCard
        ? []
        : useEnMeta
          ? (enMeta?.practiceTips ??
            enMetaOverride?.practiceTips ??
            drumSong.practiceTipsEn ??
            guitarSong.practiceTipsEn ??
            violinSong.practiceTipsEn ??
            [])
          : (song.practiceTips && song.practiceTips.length > 0 ? song.practiceTips : details.practiceTips);
  const englishTitles = [...new Set([song.titleEn, names.officialEn].filter(Boolean))];

  return (
    <>
      <div
        className={`drawer-backdrop ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`settings-drawer song-info-drawer ${open ? 'open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={browsing ? labels.composerSongs : text.title}
      >
        <div className="drawer-header">
          <div className="info-drawer-title-wrap">
            <BookOpen size={17} className="info-drawer-icon" aria-hidden="true" />
            <h2 className="drawer-title">{browsing ? labels.composerSongs : text.title}</h2>
          </div>
          {onToggleFavorite && (
            <FavoriteButton active={!!isFavorite?.(currentSongId)} onToggle={() => onToggleFavorite(currentSongId)} />
          )}
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label={text.closeAria}
          >
            <X size={18} />
          </button>
        </div>

        {browsing ? (
          <div className="drawer-body composer-view" key="composer">
            <button className="composer-button" type="button" onClick={() => setView('info')}>
              <ChevronLeft size={14} /> {labels.backToInfo}
            </button>
            <h3>{displayComposer} · {labels.songCountSuffix(results.length)}</h3>
            <input type="search" value={query} className="collection-search" aria-label={labels.searchComposer}
              placeholder={labels.searchComposer} onChange={(e) => setQuery(e.target.value)} />
            <CollectionSongList songs={results} localized={localizedCatalog} currentSongId={currentSongId}
              isFavorite={isFavorite} onToggleFavorite={onToggleFavorite}
              onSelect={(item) => {
                if (item.id !== currentSongId) onSelectComposerSong?.(item);
                onClose();
              }} />
          </div>
        ) : (
        <div className="drawer-body" key="info" style={{ overflowWrap: 'anywhere' }}>
          {/* Hero Summary */}
          <div className="info-hero">
            <div className="info-hero-badges">
              <span
                className={`cat-pill ${
                  isDrums
                    ? `cat-drums-${category}`
                    : isGuitar
                      ? `cat-guitar-${category}`
                      : isViolin
                        ? `cat-violin-${category}`
                        : `cat-${category}`
                }`}
              >
                {catLabels[category]}
              </span>
              {extraBadge && (
                <span
                  className={
                    isDrums
                      ? 'drum-backing-badge'
                      : isGuitar
                        ? 'guitar-poly-badge'
                        : 'violin-poly-badge'
                  }
                >
                  {extraBadge}
                </span>
              )}
              {displayEra && (
                <span className="info-era-tag">{displayEra}</span>
              )}
              {displayYear && (
                <span className="info-year-tag">{displayYear}</span>
              )}
            </div>
            <h3 className="info-song-title">
              {displayTitle}
            </h3>
            {composerSongs.length ? (
              <button type="button" className="composer-button" onClick={() => setView('composer')}>
                {displayComposer} · {labels.songCountSuffix(composerSongs.length)} <ChevronRight size={14} />
              </button>
            ) : <p className="info-song-composer">{displayComposer}</p>}
            {onExportA4Sheet && (
              <div className="info-hero-actions">
                <button
                  type="button"
                  className="info-export-a4-btn"
                  onClick={onExportA4Sheet}
                >
                  <FileDown size={15} aria-hidden="true" />
                  <span>{text.exportA4Sheet}</span>
                </button>
              </div>
            )}
          </div>

          {/* Detailed Introduction */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionIntro}</h3>
            <div className="info-card info-prose">
              {paragraphs.map((textLine, idx) => (
                <p key={idx}>{textLine}</p>
              ))}
            </div>
          </section>

          {focus.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-section-title">{text.techniqueFocus}</h3>
              <div className="info-alias-chips">
                {[...new Set(focus)].map((tag) => (
                  <span key={tag} className="info-alias-chip">
                    {tag}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Multilingual Name Archive */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionNames}</h3>
            <div className="info-card info-names-grid">
              {displayPopular.length > 0 && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.popularLabel}</span>
                  <div className="info-alias-chips">
                    {displayPopular.map((alias) => (
                      <span key={alias} className="info-alias-chip">
                        {alias}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(names.officialZh || song.titleZh) && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.officialZhLabel}</span>
                  <span className="info-name-val">{names.officialZh || song.titleZh}</span>
                </div>
              )}

              {englishTitles.length > 0 && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.officialEnLabel}</span>
                  <span className="info-name-val">{englishTitles.join(' · ')}</span>
                </div>
              )}

              {names.original && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.originalLabel}</span>
                  <span className="info-name-val info-original-val">
                    <span>{names.original}</span>
                    {displayOriginalLang && (
                      <span className="info-lang-badge">{displayOriginalLang}</span>
                    )}
                  </span>
                </div>
              )}

              {displayCatalogOpus && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.opusLabel}</span>
                  <span className="info-name-val info-opus-val">{displayCatalogOpus}</span>
                </div>
              )}
            </div>
          </section>

          {/* Theory Parameters Overview */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionTheory}</h3>
            <div className="info-stats-grid">
              <div className="info-stat-box">
                <span className="info-stat-label">{text.keyLabel}</span>
                <span
                  className="info-stat-value"
                  title={formatKeySignature(song.keySignature, lang)}
                >
                  {formatKeySignatureShort(song.keySignature, lang)}
                </span>
                {isZh && song.keySignature.labelEn && (
                  <span className="info-stat-label" style={{ opacity: 0.85 }}>
                    {song.keySignature.labelEn}
                  </span>
                )}
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.timeLabel}</span>
                <span className="info-stat-value">
                  {song.timeSignature.numerator}/{song.timeSignature.denominator}
                </span>
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.tempoLabel}</span>
                <span className="info-stat-value">
                  {song.bpm} BPM
                </span>
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.difficultyLabel}</span>
                <span className="info-stat-value">
                  {formatGradeLabel(song.difficulty, lang, 'full')}
                </span>
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.notesLabel}</span>
                <span className="info-stat-value">{song.notes.length}</span>
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.durationLabel}</span>
                <span className="info-stat-value">{formatTime(estSeconds)}</span>
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.measuresLabel}</span>
                <span className="info-stat-value">{measures}</span>
                {pickup > 0 && (
                  <span className="info-stat-label">{text.pickupNote}</span>
                )}
              </div>
              {range && (
                <>
                  <div className="info-stat-box">
                    <span className="info-stat-label">{text.rangeLabel}</span>
                    <span className="info-stat-value">{range.low}–{range.high}</span>
                  </div>
                  <div className="info-stat-box">
                    <span className="info-stat-label">{text.pitchSpanLabel}</span>
                    <span className="info-stat-value">{range.span} {text.semitonesUnit}</span>
                  </div>
                </>
              )}
              {song.tempoMarking && (
                <div className="info-stat-box" style={{ gridColumn: '1 / -1' }}>
                  <span className="info-stat-label">{text.tempoMarkingLabel}</span>
                  <span className="info-stat-value">
                    {formatTempoMarking(song.tempoMarking, lang)}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Practice & Playing Tips */}
          {displayTips.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-section-title info-tips-heading">
                <Sparkles size={13} aria-hidden="true" />
                {text.sectionTips}
              </h3>
              <ul className="info-tips-list">
                {displayTips.map((tip, idx) => (
                  <li key={idx}>{tip}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
        )}
      </aside>
    </>
  );
};
