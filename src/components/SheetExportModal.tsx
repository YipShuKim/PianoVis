import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FileDown, Loader2, Printer, X } from 'lucide-react';
import type {
  HandPracticeMode,
  NoteBadgeMode,
  SongDefinition,
  VisualizerSettings,
} from '../types/piano';
import { getUiText, useAppPreferences } from '../i18n';
import { formatKeySignatureShort, formatTempoMarking } from '../utils/musicTheory';
import {
  buildA4ScoreDocument,
  type A4SheetDensity,
} from '../utils/sheetA4Layout';
import {
  printA4ScoreDocument,
  renderA4PageToSvgMarkup,
} from '../utils/sheetA4Svg';
import {
  buildSafeExportFilename,
  exportA4ScoreToPdfBlob,
  triggerBlobDownload,
} from '../utils/sheetA4Pdf';
import { resolveSheetFontStacks } from '../utils/sheetCanvasRenderer';

export interface SheetExportModalProps {
  open: boolean;
  song: SongDefinition;
  initialSettings: Pick<
    VisualizerSettings,
    'noteBadgeMode' | 'solfegeSystem' | 'showPedal' | 'showDynamics'
  >;
  displayTitle: string;
  displaySubtitle?: string;
  displayComposer: string;
  onClose: () => void;
}

export const SheetExportModal: React.FC<SheetExportModalProps> = ({
  open,
  song,
  initialSettings,
  displayTitle,
  displaySubtitle,
  displayComposer,
  onClose,
}) => {
  const { lang } = useAppPreferences();
  const ui = getUiText(lang);
  const t = ui.sheetExport;
  const ctrl = ui.controlBar;
  const hasPedals = song.pedalEvents.length > 0;
  const hasDynamics = song.dynamics.length > 0;

  const [handMode, setHandMode] = useState<HandPracticeMode>('both');
  const [noteBadgeMode, setNoteBadgeMode] = useState<NoteBadgeMode>('none');
  const [density, setDensity] = useState<A4SheetDensity>('standard');
  const [showPedal, setShowPedal] = useState<boolean>(
    hasPedals && initialSettings.showPedal,
  );
  const [showDynamics, setShowDynamics] = useState<boolean>(
    hasDynamics && initialSettings.showDynamics,
  );
  const [showChords, setShowChords] = useState<boolean>(false);
  const [showRests, setShowRests] = useState<boolean>(true);
  const [showShiftAndCrossover, setShowShiftAndCrossover] = useState<boolean>(false);
  const [showMeasureNumbers, setShowMeasureNumbers] = useState<boolean>(true);
  const [pdfProgress, setPdfProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [printing, setPrinting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // Sync defaults cleanly whenever opened on a song (clean engraved score by default)
  useEffect(() => {
    if (!open) return;
    setHandMode('both');
    setNoteBadgeMode('none');
    setDensity('standard');
    setShowPedal(hasPedals && initialSettings.showPedal);
    setShowDynamics(hasDynamics && initialSettings.showDynamics);
    setShowChords(false);
    setShowRests(true);
    setShowShiftAndCrossover(false);
    setShowMeasureNumbers(true);
    setPdfProgress(null);
    setPrinting(false);
    setExportError(null);
  }, [
    open,
    song.id,
    hasPedals,
    hasDynamics,
    initialSettings.showPedal,
    initialSettings.showDynamics,
  ]);

  // Escape key closes modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  const metaLine = useMemo(() => {
    const tempoText =
      song.timeSignature.denominator === 8
        ? `♩ = ${song.bpm} (♪ = ${song.bpm * 2})`
        : `♩ = ${song.bpm}`;
    const parts: string[] = [
      formatKeySignatureShort(song.keySignature, lang),
      `${song.timeSignature.numerator}/${song.timeSignature.denominator}`,
      tempoText,
    ];
    if (song.tempoMarking) {
      parts.push(formatTempoMarking(song.tempoMarking, lang));
    }
    return parts.join(' · ');
  }, [song.keySignature, song.timeSignature, song.bpm, song.tempoMarking, lang]);

  const doc = useMemo(() => {
    if (!open) return null;
    return buildA4ScoreDocument(song, {
      handMode,
      noteBadgeMode,
      solfegeSystem: initialSettings.solfegeSystem,
      showPedal: hasPedals && showPedal,
      showDynamics: hasDynamics && showDynamics,
      showChords,
      showRests,
      showShiftAndCrossover: noteBadgeMode === 'finger' && showShiftAndCrossover,
      showMeasureNumbers,
      density,
      lang,
      title: displayTitle,
      subtitle: displaySubtitle,
      composer: displayComposer,
      metaLine,
      pageFooterLeft: 'PianoVis · piano.ypw.io',
      pageNumberFormatter: t.pageCounter,
      crossoverTag: ui.sheet.crossoverTag,
    });
  }, [
    open,
    song,
    handMode,
    noteBadgeMode,
    initialSettings.solfegeSystem,
    hasPedals,
    showPedal,
    hasDynamics,
    showDynamics,
    showChords,
    showRests,
    showShiftAndCrossover,
    showMeasureNumbers,
    density,
    lang,
    displayTitle,
    displaySubtitle,
    displayComposer,
    metaLine,
    t.pageCounter,
    ui.sheet.crossoverTag,
  ]);

  const fontStacks = useMemo(() => resolveSheetFontStacks(), []);

  const pageSvgs = useMemo(() => {
    if (!doc) return [];
    return doc.pages.map((page) => renderA4PageToSvgMarkup(doc, page, fontStacks));
  }, [doc, fontStacks]);

  const handleSelectBadgeMode = useCallback((mode: NoteBadgeMode) => {
    setNoteBadgeMode(mode);
    if (mode === 'finger') {
      setShowShiftAndCrossover(true);
      setShowChords(false);
    } else if (mode === 'none') {
      setShowShiftAndCrossover(false);
    } else {
      setShowChords(true);
    }
  }, []);

  const handleDownloadPdf = useCallback(async () => {
    if (!doc || pdfProgress) return;
    setExportError(null);
    setPdfProgress({ current: 1, total: doc.totalPages });
    try {
      const blob = await exportA4ScoreToPdfBlob(doc, {
        dpi: 280,
        jpegQuality: 0.94,
        fonts: fontStacks,
        onProgress: (current, total) => setPdfProgress({ current, total }),
      });
      const filename = buildSafeExportFilename(displayTitle, t.filenameSuffix, 'pdf');
      triggerBlobDownload(blob, filename);
    } catch {
      setExportError(t.exportFailed);
    } finally {
      setPdfProgress(null);
    }
  }, [doc, pdfProgress, displayTitle, t.filenameSuffix, t.exportFailed, fontStacks]);

  const handlePrint = useCallback(async () => {
    if (!doc || printing) return;
    setExportError(null);
    setPrinting(true);
    try {
      await printA4ScoreDocument(doc, `${displayTitle} - ${t.filenameSuffix}`, fontStacks);
    } catch {
      setExportError(t.exportFailed);
    } finally {
      setPrinting(false);
    }
  }, [doc, printing, displayTitle, t.filenameSuffix, t.exportFailed, fontStacks]);

  if (!open || !doc) return null;

  const badgeChoices: { value: NoteBadgeMode; label: string }[] = [
    { value: 'none', label: ctrl.badgeOff },
    { value: 'finger', label: ctrl.badgeFinger },
    { value: 'solfege', label: ctrl.badgeSolfege },
    { value: 'note', label: ctrl.badgeNote },
    { value: 'jianpu', label: ctrl.badgeJianpu },
  ];
  const handChoices: { value: HandPracticeMode; label: string }[] = [
    { value: 'both', label: ui.common.bothHands },
    { value: 'right', label: ui.common.rightHand },
    { value: 'left', label: ui.common.leftHand },
  ];
  const densityChoices: { value: A4SheetDensity; label: string }[] = [
    { value: 'compact', label: t.densityCompact },
    { value: 'standard', label: t.densityStandard },
    { value: 'large', label: t.densityLarge },
  ];

  const isBusy = Boolean(pdfProgress) || printing;

  return (
    <div
      className="sheet-export-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-export-shell">
        <header className="sheet-export-header">
          <div className="sheet-export-header-info">
            <h2 className="sheet-export-title">{t.title}</h2>
            <span className="sheet-export-summary">
              {t.summary(doc.totalPages, doc.totalMeasures)}
            </span>
          </div>
          <div className="sheet-export-header-actions">
            <button
              type="button"
              className="sheet-export-btn-secondary"
              disabled={isBusy}
              title={t.printVector}
              aria-label={t.printVector}
              onClick={() => void handlePrint()}
            >
              <Printer size={15} aria-hidden="true" />
              <span className="sheet-export-btn-label-print">{t.printVector}</span>
            </button>
            <button
              type="button"
              className="sheet-export-btn-primary"
              disabled={isBusy}
              onClick={() => void handleDownloadPdf()}
            >
              {pdfProgress ? (
                <>
                  <Loader2 size={15} className="sheet-export-spin" aria-hidden="true" />
                  <span>{t.downloadingPdf(pdfProgress.current, pdfProgress.total)}</span>
                </>
              ) : (
                <>
                  <FileDown size={15} aria-hidden="true" />
                  <span>{t.downloadPdf}</span>
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-icon"
              onClick={onClose}
              aria-label={t.closeAria}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {exportError && (
          <div className="sheet-export-error" role="alert">
            {exportError}
          </div>
        )}

        <div className="sheet-export-body">
          <div className="sheet-export-toolbar">
            <div className="sheet-export-group" role="group" aria-label={ui.controlBar.badgeModeAria}>
              {badgeChoices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  className={`sheet-export-pill ${noteBadgeMode === choice.value ? 'active' : ''}`}
                  aria-pressed={noteBadgeMode === choice.value}
                  onClick={() => handleSelectBadgeMode(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>

            <div className="sheet-export-group" role="group" aria-label={ui.controlBar.handsAria}>
              {handChoices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  className={`sheet-export-pill ${handMode === choice.value ? 'active' : ''}`}
                  aria-pressed={handMode === choice.value}
                  onClick={() => setHandMode(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>

            <div className="sheet-export-group" role="group" aria-label={t.densityLabel}>
              {densityChoices.map((choice) => (
                <button
                  key={choice.value}
                  type="button"
                  className={`sheet-export-pill ${density === choice.value ? 'active' : ''}`}
                  aria-pressed={density === choice.value}
                  onClick={() => setDensity(choice.value)}
                >
                  {choice.label}
                </button>
              ))}
            </div>

            <div className="sheet-export-group sheet-export-toggles">
              {hasPedals && (
                <button
                  type="button"
                  className={`sheet-export-pill ${showPedal ? 'active' : ''}`}
                  aria-pressed={showPedal}
                  onClick={() => setShowPedal((v) => !v)}
                >
                  {t.togglePedal}
                </button>
              )}
              {hasDynamics && (
                <button
                  type="button"
                  className={`sheet-export-pill ${showDynamics ? 'active' : ''}`}
                  aria-pressed={showDynamics}
                  onClick={() => setShowDynamics((v) => !v)}
                >
                  {t.toggleDynamics}
                </button>
              )}
              <button
                type="button"
                className={`sheet-export-pill ${showChords ? 'active' : ''}`}
                aria-pressed={showChords}
                onClick={() => setShowChords((v) => !v)}
              >
                {t.toggleChords}
              </button>
              <button
                type="button"
                className={`sheet-export-pill ${showRests ? 'active' : ''}`}
                aria-pressed={showRests}
                onClick={() => setShowRests((v) => !v)}
              >
                {t.toggleRests}
              </button>
              <button
                type="button"
                className={`sheet-export-pill ${showMeasureNumbers ? 'active' : ''}`}
                aria-pressed={showMeasureNumbers}
                onClick={() => setShowMeasureNumbers((v) => !v)}
              >
                {t.toggleMeasureNumbers}
              </button>
              {noteBadgeMode === 'finger' && (
                <button
                  type="button"
                  className={`sheet-export-pill ${showShiftAndCrossover ? 'active' : ''}`}
                  aria-pressed={showShiftAndCrossover}
                  onClick={() => setShowShiftAndCrossover((v) => !v)}
                >
                  {t.toggleShiftCrossover}
                </button>
              )}
            </div>
          </div>

          <div className="sheet-export-preview-scroll">
            {pageSvgs.map((markup, idx) => (
              <div key={idx} className="sheet-export-page-wrap">
                <div
                  className="sheet-export-page-card"
                  data-page-number={idx + 1}
                  dangerouslySetInnerHTML={{ __html: markup }}
                />
                <span className="sheet-export-page-caption">
                  {t.pageCounter(idx + 1, doc.totalPages)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
