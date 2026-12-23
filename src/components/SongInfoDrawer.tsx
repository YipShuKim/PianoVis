import React, { useMemo } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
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
  useAppPreferences,
} from '../i18n';
import {
  formatComposerForLang,
  translateOriginalLangToEn,
  useEnglishSongMeta,
} from '../data/songMetaEnLoader';
import {
  formatKeySignature,
  formatTempoMarking,
  formatTime,
  getBeatsPerMeasure,
  midiToNoteName,
} from '../utils/musicTheory';

const CJK_RE = /[\u4e00-\u9fff]/;

function formatDrawerGrade(difficulty: number, lang: 'zh' | 'en'): string {
  const tierZh =
    difficulty <= 2 ? '启蒙' : difficulty <= 5 ? '初中级' : difficulty <= 8 ? '中高级' : '演奏级';
  const tierEn =
    difficulty <= 2 ? 'Starter' : difficulty <= 5 ? 'Early-Int' : difficulty <= 8 ? 'Upper-Int' : 'Concert';
  return lang === 'en' ? `Grade ${difficulty} · ${tierEn}` : `${difficulty} 级 · ${tierZh}`;
}

export interface SongInfoDrawerProps {
  open: boolean;
  song: SongDefinition;
  onClose: () => void;
  pitchRangeFormatter?: (midi: number) => string;
  extraBadge?: string;
  enMetaOverride?: {
    detailedIntro?: string;
    practiceTips?: string[];
  };
}

export const SongInfoDrawer: React.FC<SongInfoDrawerProps> = ({
  open,
  song,
  onClose,
  pitchRangeFormatter,
  extraBadge,
  enMetaOverride,
}) => {
  const { lang } = useAppPreferences();
  const isEn = lang === 'en';
  const violinSong = song as Partial<ViolinSongDefinition>;
  const guitarSong = song as Partial<GuitarSongDefinition>;
  const drumSong = song as Partial<DrumSongDefinition>;
  const isViolin = violinSong.instrument === 'violin';
  const isGuitar = guitarSong.instrument === 'guitar';
  const isDrums = drumSong.instrument === 'drums';
  const isAltInstrument = isViolin || isGuitar || isDrums;
  const enMetaMap = useEnglishSongMeta(isAltInstrument ? 'zh' : lang);
  const enMeta = isEn && !isAltInstrument ? enMetaMap?.[song.id] : undefined;
  const text = getUiText(lang).songInfoDrawer;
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
  const focus = isEn
    ? (enMeta?.techniqueFocus ?? (isAltInstrument ? song.techniqueFocus : [])).filter(
        (tag) => !CJK_RE.test(tag),
      )
    : song.techniqueFocus;
  const introSource = isEn
    ? enMeta?.detailedIntro ??
      enMetaOverride?.detailedIntro ??
      drumSong.detailedIntroEn ??
      guitarSong.detailedIntroEn ??
      violinSong.detailedIntroEn ??
      enMeta?.description ??
      (!CJK_RE.test(song.description) ? song.description : song.titleEn)
    : song.detailedIntro || details.detailedIntro || song.description;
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
  const displayComposer = formatComposerForLang(song.composer, lang);
  const rawEnEra = enMeta?.eraOrStyle ?? (isAltInstrument ? song.eraOrStyle : undefined);
  const displayEra = isEn
    ? rawEnEra
        ?.split(' · ')
        .map((part) => part.trim())
        .filter((part) => part && !CJK_RE.test(part))
        .join(' · ') || undefined
    : song.eraOrStyle ?? details.eraOrStyle;
  const displayYear = isEn ? enMeta?.year ?? ((song.year ?? details.year) && !CJK_RE.test(song.year ?? details.year ?? '') ? (song.year ?? details.year) : undefined) : song.year ?? details.year;
  const displayPopular = useMemo(() => {
    const listed = new Set([song.titleZh, song.titleEn, names.officialZh, names.officialEn, names.original]);
    const raw = [...new Set(names.popular)].filter((alias) => !listed.has(alias));
    if (!isEn) return raw;
    return raw.filter((alias) => !CJK_RE.test(alias));
  }, [names, song.titleZh, song.titleEn, isEn]);
  const displayOriginalLang = isEn
    ? enMeta?.originalLang ?? translateOriginalLangToEn(names.originalLang)
    : names.originalLang;
  const displayCatalogOpus = isEn
    ? enMeta?.catalogOpus ?? (names.catalogOpus && !CJK_RE.test(names.catalogOpus) ? names.catalogOpus : undefined)
    : names.catalogOpus;
  const displayTips = isEn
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
        aria-label={text.title}
      >
        <div className="drawer-header">
          <div className="info-drawer-title-wrap">
            <BookOpen size={17} className="info-drawer-icon" aria-hidden="true" />
            <h2 className="drawer-title">{text.title}</h2>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label={text.closeAria}
          >
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body" style={{ overflowWrap: 'anywhere' }}>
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
              {isEn ? song.titleEn || song.titleZh : song.titleZh}
            </h3>
            <p className="info-song-composer">{displayComposer}</p>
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
              <h3 className="drawer-section-title">{isEn ? 'Technique focus' : '练习重点'}</h3>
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
                  {isEn ? song.keySignature.labelEn : song.keySignature.labelZh}
                </span>
                {!isEn && song.keySignature.labelEn && (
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
                  {formatDrawerGrade(song.difficulty, lang)}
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
                <span className="info-stat-label">{isEn ? 'Measures' : '小节数'}</span>
                <span className="info-stat-value">{measures}</span>
                {pickup > 0 && (
                  <span className="info-stat-label">{isEn ? '+ pickup' : '另有弱起'}</span>
                )}
              </div>
              {range && (
                <>
                  <div className="info-stat-box">
                    <span className="info-stat-label">{isEn ? 'Range' : '音域'}</span>
                    <span className="info-stat-value">{range.low}–{range.high}</span>
                  </div>
                  <div className="info-stat-box">
                    <span className="info-stat-label">{isEn ? 'Pitch span' : '音域跨度'}</span>
                    <span className="info-stat-value">{range.span} {isEn ? 'semitones' : '半音'}</span>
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
      </aside>
    </>
  );
};
