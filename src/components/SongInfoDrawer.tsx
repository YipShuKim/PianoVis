import React, { useMemo } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import { SongCategory, SongDefinition } from '../types/piano';
import { resolveSongDetails } from '../data/songCatalog';
import { CATEGORY_LABELS_BY_LANG, getUiText, useAppPreferences } from '../i18n';
import {
  formatKeySignature,
  formatTempoMarking,
  formatTime,
} from '../utils/musicTheory';

export interface SongInfoDrawerProps {
  open: boolean;
  song: SongDefinition;
  onClose: () => void;
}

export const SongInfoDrawer: React.FC<SongInfoDrawerProps> = ({
  open,
  song,
  onClose,
}) => {
  const { lang } = useAppPreferences();
  const text = getUiText(lang).songInfoDrawer;
  const catLabels = CATEGORY_LABELS_BY_LANG[lang];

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
  const paragraphs = useMemo(
    () =>
      details.detailedIntro
        .split(/\n{2,}|\n/)
        .map((p) => p.trim())
        .filter(Boolean),
    [details.detailedIntro],
  );

  const { names } = details;
  const category: SongCategory = song.category ?? 'classical';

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

        <div className="drawer-body">
          {/* Hero Summary */}
          <div className="info-hero">
            <div className="info-hero-badges">
              <span className={`cat-pill cat-${category}`}>
                {catLabels[category]}
              </span>
              {details.eraOrStyle && (
                <span className="info-era-tag">{details.eraOrStyle}</span>
              )}
              {details.year && (
                <span className="info-year-tag">{details.year}</span>
              )}
            </div>
            <h3 className="info-song-title">
              {lang === 'en' ? song.titleEn || song.titleZh : song.titleZh}
            </h3>
            <p className="info-song-composer">{song.composer}</p>
          </div>

          {/* Multilingual Name Archive */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionNames}</h3>
            <div className="info-card info-names-grid">
              {names.popular && names.popular.length > 0 && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.popularLabel}</span>
                  <div className="info-alias-chips">
                    {names.popular.map((alias) => (
                      <span key={alias} className="info-alias-chip">
                        {alias}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {names.officialZh && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.officialZhLabel}</span>
                  <span className="info-name-val">{names.officialZh}</span>
                </div>
              )}

              {names.officialEn && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.officialEnLabel}</span>
                  <span className="info-name-val">{names.officialEn}</span>
                </div>
              )}

              {names.original && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.originalLabel}</span>
                  <span className="info-name-val info-original-val">
                    <span>{names.original}</span>
                    {names.originalLang && (
                      <span className="info-lang-badge">{names.originalLang}</span>
                    )}
                  </span>
                </div>
              )}

              {names.catalogOpus && (
                <div className="info-name-row">
                  <span className="info-name-label">{text.opusLabel}</span>
                  <span className="info-name-val info-opus-val">{names.catalogOpus}</span>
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
                  {lang === 'en' ? song.keySignature.labelEn : song.keySignature.labelZh}
                </span>
                {lang === 'zh' && song.keySignature.labelEn && (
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
                <span className="info-stat-value">{song.difficultyLabel}</span>
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.notesLabel}</span>
                <span className="info-stat-value">{song.notes.length}</span>
              </div>
              <div className="info-stat-box">
                <span className="info-stat-label">{text.durationLabel}</span>
                <span className="info-stat-value">{formatTime(estSeconds)}</span>
              </div>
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

          {/* Detailed Introduction */}
          <section className="drawer-section">
            <h3 className="drawer-section-title">{text.sectionIntro}</h3>
            <div className="info-card info-prose">
              {paragraphs.map((textLine, idx) => (
                <p key={idx}>{textLine}</p>
              ))}
            </div>
          </section>

          {/* Practice & Playing Tips */}
          {details.practiceTips.length > 0 && (
            <section className="drawer-section">
              <h3 className="drawer-section-title info-tips-heading">
                <Sparkles size={13} aria-hidden="true" />
                {text.sectionTips}
              </h3>
              <ul className="info-tips-list">
                {details.practiceTips.map((tip, idx) => (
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
