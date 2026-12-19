import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileText, Upload, X } from 'lucide-react';
import { SongDefinition, VocalSolfegeMode } from '../types/piano';
import { getUiText, useAppPreferences } from '../i18n';
import { LeadMelodyNote } from '../utils/leadMelody';
import {
  clearStoredLrc,
  loadStoredLrc,
  parseLrc,
  saveStoredLrc,
  type LrcLine,
} from '../utils/lrcParser';
import { getSongLyrics, type LyricSyllable } from '../data/songLyrics';

export interface LyricsSolfegeBarProps {
  song: SongDefinition;
  leadMelody: readonly LeadMelodyNote[];
  vocalSolfegeMode: VocalSolfegeMode;
  beatUpdaterRef: React.MutableRefObject<((beat: number, timeSec: number) => void) | null>;
}

const PREVIEW_BEFORE = 1;
const PREVIEW_AFTER = 7;

function findActiveLrcIndex(lines: readonly LrcLine[], effectiveTimeSec: number): number {
  if (lines.length === 0) return -1;
  let lo = 0;
  let hi = lines.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].timeSec <= effectiveTimeSec + 0.05) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

function findActiveSyllableIndex(
  syllables: readonly LyricSyllable[],
  beat: number,
): { activeIdx: number; lineIndex: number } {
  if (syllables.length === 0) return { activeIdx: -1, lineIndex: 0 };
  let lo = 0;
  let hi = syllables.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (syllables[mid].startBeat <= beat + 0.04) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (ans < 0) {
    return { activeIdx: -1, lineIndex: syllables[0].lineIndex };
  }
  const syl = syllables[ans];
  const isWithin = beat <= syl.startBeat + Math.max(0.25, syl.durationBeats) + 0.25;
  return {
    activeIdx: isWithin ? ans : -1,
    lineIndex: syl.lineIndex,
  };
}

function findActiveLeadIndex(
  leadMelody: readonly LeadMelodyNote[],
  beat: number,
): { activeIdx: number; anchorIdx: number } {
  if (leadMelody.length === 0) return { activeIdx: -1, anchorIdx: 0 };
  let lo = 0;
  let hi = leadMelody.length - 1;
  let lastStarted = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (leadMelody[mid].startBeat <= beat + 0.03) {
      lastStarted = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (lastStarted < 0) {
    return { activeIdx: -1, anchorIdx: 0 };
  }
  const note = leadMelody[lastStarted];
  const inWindow = beat <= note.startBeat + Math.max(0.18, note.durationBeats) + 0.12;
  return {
    activeIdx: inWindow ? lastStarted : -1,
    anchorIdx: lastStarted,
  };
}

const LyricsSolfegeBarInner: React.FC<LyricsSolfegeBarProps> = ({
  song,
  leadMelody,
  vocalSolfegeMode,
  beatUpdaterRef,
}) => {
  const { lang } = useAppPreferences();
  const text = getUiText(lang).lyricsBar;

  const [storedLrc, setStoredLrc] = useState<{ lrcText: string; offsetSec: number } | null>(() =>
    loadStoredLrc(song.id),
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [draftOffset, setDraftOffset] = useState(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeLrcIdx, setActiveLrcIdx] = useState(-1);
  const [activeSylState, setActiveSylState] = useState<{ activeIdx: number; lineIndex: number }>({
    activeIdx: -1,
    lineIndex: 0,
  });
  const [leadState, setLeadState] = useState<{ activeIdx: number; anchorIdx: number }>({
    activeIdx: -1,
    anchorIdx: 0,
  });
  const lastPositionRef = useRef<{ beat: number; timeSec: number }>({ beat: 0, timeSec: 0 });

  // Reload custom LRC whenever song changes
  useEffect(() => {
    setStoredLrc(loadStoredLrc(song.id));
    setModalOpen(false);
    setActiveLrcIdx(-1);
    setActiveSylState({ activeIdx: -1, lineIndex: 0 });
    setLeadState({ activeIdx: -1, anchorIdx: 0 });
  }, [song.id]);

  const parsedLrcLines = useMemo(
    () => (storedLrc ? parseLrc(storedLrc.lrcText) : []),
    [storedLrc],
  );
  const hasCustomLrc = parsedLrcLines.length > 0;

  const builtinLyrics = useMemo(() => getSongLyrics(song.id), [song.id]);
  const builtinLineGroups = useMemo(() => {
    if (!builtinLyrics) return [] as { syl: LyricSyllable; globalIdx: number }[][];
    const groups: { syl: LyricSyllable; globalIdx: number }[][] = builtinLyrics.lines.map(
      () => [],
    );
    builtinLyrics.syllables.forEach((syl, idx) => {
      if (!groups[syl.lineIndex]) groups[syl.lineIndex] = [];
      groups[syl.lineIndex].push({ syl, globalIdx: idx });
    });
    return groups;
  }, [builtinLyrics]);

  const hasBuiltinLyrics = Boolean(builtinLyrics && builtinLyrics.lines.length > 0);
  const hasAnyLyrics = hasCustomLrc || hasBuiltinLyrics;

  const lrcOffsetRef = useRef(storedLrc?.offsetSec ?? 0);
  lrcOffsetRef.current = storedLrc?.offsetSec ?? 0;

  const parsedLrcRef = useRef(parsedLrcLines);
  parsedLrcRef.current = parsedLrcLines;

  const builtinRef = useRef(builtinLyrics);
  builtinRef.current = builtinLyrics;

  const leadRef = useRef(leadMelody);
  leadRef.current = leadMelody;

  // Imperative updater: only triggers React state update when indices actually change
  useEffect(() => {
    let lastLrc = -2;
    let lastSyl = -2;
    let lastLine = -2;
    let lastLeadActive = -2;
    let lastLeadAnchor = -2;

    const update = (beat: number, timeSec: number) => {
      lastPositionRef.current.beat = beat;
      lastPositionRef.current.timeSec = timeSec;
      const lrcLines = parsedLrcRef.current;
      if (lrcLines.length > 0) {
        const nextLrc = findActiveLrcIndex(lrcLines, timeSec - lrcOffsetRef.current);
        if (nextLrc !== lastLrc) {
          lastLrc = nextLrc;
          setActiveLrcIdx(nextLrc);
        }
      } else {
        const builtin = builtinRef.current;
        if (builtin && builtin.syllables.length > 0) {
          const nextSyl = findActiveSyllableIndex(builtin.syllables, beat);
          if (nextSyl.activeIdx !== lastSyl || nextSyl.lineIndex !== lastLine) {
            lastSyl = nextSyl.activeIdx;
            lastLine = nextSyl.lineIndex;
            setActiveSylState(nextSyl);
          }
        }
      }

      const leads = leadRef.current;
      if (leads.length > 0) {
        const nextLead = findActiveLeadIndex(leads, beat);
        if (
          nextLead.activeIdx !== lastLeadActive ||
          nextLead.anchorIdx !== lastLeadAnchor
        ) {
          lastLeadActive = nextLead.activeIdx;
          lastLeadAnchor = nextLead.anchorIdx;
          setLeadState(nextLead);
        }
      }
    };

    beatUpdaterRef.current = update;
    update(lastPositionRef.current.beat, lastPositionRef.current.timeSec);
    return () => {
      if (beatUpdaterRef.current === update) {
        beatUpdaterRef.current = null;
      }
    };
  }, [beatUpdaterRef, song.id, leadMelody, parsedLrcLines, builtinLyrics]);

  // Close LRC modal on Escape
  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [modalOpen]);

  const handleOpenModal = () => {
    setDraftText(storedLrc?.lrcText ?? '');
    setDraftOffset(storedLrc?.offsetSec ?? 0);
    setModalOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleSaveLrc = () => {
    const trimmed = draftText.trim();
    if (!trimmed) {
      clearStoredLrc(song.id);
      setStoredLrc(null);
    } else {
      const normalizedOffset = Math.round(draftOffset * 10) / 10;
      saveStoredLrc(song.id, trimmed, normalizedOffset);
      setStoredLrc({ lrcText: trimmed, offsetSec: normalizedOffset });
    }
    setActiveLrcIdx(-1);
    setModalOpen(false);
  };

  const handleClearLrc = () => {
    clearStoredLrc(song.id);
    setStoredLrc(null);
    setDraftText('');
    setDraftOffset(0);
    setActiveLrcIdx(-1);
    setModalOpen(false);
  };

  const solfegeSystem: 'fixed' | 'movable' =
    vocalSolfegeMode === 'fixed' ? 'fixed' : 'movable';
  const systemBadge = solfegeSystem === 'fixed' ? text.fixedDoBadge : text.movableDoBadge;

  const visibleLeadSlice = useMemo(() => {
    if (leadMelody.length === 0) return [];
    const start = Math.max(0, leadState.anchorIdx - PREVIEW_BEFORE);
    const end = Math.min(leadMelody.length, leadState.anchorIdx + 1 + PREVIEW_AFTER);
    const items: { note: LeadMelodyNote; index: number }[] = [];
    for (let i = start; i < end; i++) {
      items.push({ note: leadMelody[i], index: i });
    }
    return items;
  }, [leadMelody, leadState.anchorIdx]);

  const draftLineCount = useMemo(() => parseLrc(draftText).length, [draftText]);

  const currentLrcLine =
    hasCustomLrc && activeLrcIdx >= 0 ? parsedLrcLines[activeLrcIdx]?.text : null;
  const nextLrcLine =
    hasCustomLrc && activeLrcIdx + 1 < parsedLrcLines.length
      ? parsedLrcLines[activeLrcIdx + 1]?.text
      : null;

  const currentBuiltinLineItems = hasBuiltinLyrics
    ? builtinLineGroups[activeSylState.lineIndex] ?? []
    : [];
  const nextBuiltinLineText =
    hasBuiltinLyrics &&
    builtinLyrics &&
    activeSylState.lineIndex + 1 < builtinLyrics.lines.length
      ? builtinLyrics.lines[activeSylState.lineIndex + 1]
      : null;

  const isCompact = !hasAnyLyrics;

  return (
    <>
      <div
        className={`lyrics-solfege-bar ${isCompact ? 'is-compact' : ''}`}
        aria-label={text.ariaLabel}
      >
        {hasAnyLyrics && (
          <div className="lyrics-line-row">
            {hasCustomLrc ? (
              <span className="lyrics-line-text is-plain">
                {currentLrcLine || parsedLrcLines[0]?.text || ''}
              </span>
            ) : (
              <span className="lyrics-line-text">
                {currentBuiltinLineItems.length > 0
                  ? currentBuiltinLineItems.map(({ syl, globalIdx }) => {
                      const isActive = activeSylState.activeIdx === globalIdx;
                      const isSung =
                        activeSylState.activeIdx >= 0 && globalIdx < activeSylState.activeIdx;
                      return (
                        <span
                          key={`${globalIdx}-${syl.startBeat}`}
                          className={`lyrics-syllable${isActive ? ' is-active' : ''}${isSung ? ' is-sung' : ''}`}
                        >
                          {syl.text}
                        </span>
                      );
                    })
                  : builtinLyrics?.lines[activeSylState.lineIndex] ?? ''}
              </span>
            )}
          </div>
        )}

        {hasAnyLyrics && (hasCustomLrc ? nextLrcLine : nextBuiltinLineText) && (
          <div className="lyrics-next-line">
            {hasCustomLrc ? nextLrcLine : nextBuiltinLineText}
          </div>
        )}

        <div className="solfege-ribbon-row">
          <span className="solfege-system-tag" title={text.leadSolfegeLabel}>
            {systemBadge}
          </span>

          {visibleLeadSlice.length > 0 ? (
            <div className="solfege-chips" aria-label={text.leadSolfegeLabel}>
              {visibleLeadSlice.map(({ note, index }) => {
                const isCurrent = index === leadState.activeIdx;
                const isPast =
                  index < (leadState.activeIdx >= 0 ? leadState.activeIdx : leadState.anchorIdx);
                const label =
                  solfegeSystem === 'fixed' ? note.solfegeFixed : note.solfegeMovable;
                return (
                  <span
                    key={note.id}
                    className={`solfege-chip${isCurrent ? ' is-current' : ''}${isPast ? ' is-past' : ''}${note.hand === 'left' ? ' is-lh' : ''}`}
                  >
                    <span>{label}</span>
                    {solfegeSystem === 'movable' && (
                      <span className="solfege-deg">{note.degreeNumber}</span>
                    )}
                  </span>
                );
              })}
            </div>
          ) : (
            <span className="lyrics-next-line">{text.noLyricsHint}</span>
          )}

          <button
            type="button"
            className={`lyrics-bar-action ${hasCustomLrc ? 'has-lrc' : ''}`}
            onClick={handleOpenModal}
            title={hasCustomLrc ? text.sourceCustom : text.importLrc}
          >
            <FileText size={11} />
            <span>{hasCustomLrc ? text.sourceCustom : text.importLrc}</span>
          </button>
        </div>
      </div>

      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="lrc-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={text.modalTitle}
            onClick={() => setModalOpen(false)}
          >
            <div className="lrc-modal" onClick={(e) => e.stopPropagation()}>
              <div className="lrc-modal-header">
                <h3 className="lrc-modal-title">{text.modalTitle}</h3>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setModalOpen(false)}
                  aria-label={text.closeModalAria}
                >
                  <X size={16} />
                </button>
              </div>

              <textarea
                className="lrc-modal-textarea"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={text.pastePlaceholder}
                spellCheck={false}
              />

              <div className="lrc-modal-toolbar">
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="lrc-file-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={13} />
                    <span>{text.chooseFile}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".lrc,.txt,text/plain"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                  <span className="lrc-status-hint">
                    {draftLineCount > 0
                      ? lang === 'en'
                        ? `${draftLineCount} lines`
                        : `已识别 ${draftLineCount} 行`
                      : hasBuiltinLyrics
                        ? text.sourceBuiltin
                        : text.noLyricsHint}
                  </span>
                </div>

                <div className="lrc-offset-control">
                  <span>{text.offsetLabel}</span>
                  <button
                    type="button"
                    className="lrc-offset-btn"
                    onClick={() => setDraftOffset((v) => Math.round((v - 0.1) * 10) / 10)}
                    aria-label="offset -0.1s"
                  >
                    −
                  </button>
                  <span className="lrc-offset-value">
                    {draftOffset >= 0 ? `+${draftOffset.toFixed(1)}s` : `${draftOffset.toFixed(1)}s`}
                  </span>
                  <button
                    type="button"
                    className="lrc-offset-btn"
                    onClick={() => setDraftOffset((v) => Math.round((v + 0.1) * 10) / 10)}
                    aria-label="offset +0.1s"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="lrc-modal-footer">
                <div>
                  {storedLrc && (
                    <button
                      type="button"
                      className="lrc-btn-danger"
                      onClick={handleClearLrc}
                    >
                      {text.clearLrc}
                    </button>
                  )}
                </div>
                <div className="lrc-modal-actions">
                  <button
                    type="button"
                    className="lrc-btn-secondary"
                    onClick={() => setModalOpen(false)}
                  >
                    {text.cancel}
                  </button>
                  <button
                    type="button"
                    className="lrc-btn-primary"
                    onClick={handleSaveLrc}
                  >
                    {text.save}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

export const LyricsSolfegeBar = React.memo(LyricsSolfegeBarInner);
