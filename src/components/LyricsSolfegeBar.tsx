import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { SongDefinition } from '../types/piano';
import { getUiText, useAppPreferences } from '../i18n';
import { LeadMelodyNote } from '../utils/leadMelody';
import { getBeatsPerMeasure } from '../utils/musicTheory';

export interface LyricsSolfegeBarProps {
  song: SongDefinition;
  leadMelody: readonly LeadMelodyNote[];
  solfegeSystem: 'fixed' | 'movable';
  onChangeSolfegeSystem: (system: 'fixed' | 'movable') => void;
  onHideBar: () => void;
  beatUpdaterRef: React.MutableRefObject<((beat: number, timeSec: number) => void) | null>;
}

interface SolfegePhrase {
  startIndex: number;
  endIndex: number;
  notes: LeadMelodyNote[];
}

function computeMedianIoi(leadMelody: readonly LeadMelodyNote[]): number {
  const iois: number[] = [];
  for (let i = 1; i < leadMelody.length; i++) {
    const dt = leadMelody[i].startBeat - leadMelody[i - 1].startBeat;
    if (dt > 0.01) iois.push(dt);
  }
  if (iois.length === 0) return 0.5;
  iois.sort((a, b) => a - b);
  const mid = iois.length >> 1;
  const raw = iois.length % 2 === 1 ? iois[mid] : (iois[mid - 1] + iois[mid]) * 0.5;
  return Math.max(0.25, Math.min(1.0, raw));
}

function splitLongPhraseBalanced(
  phrase: SolfegePhrase,
  safeBpm: number,
  pickupBeats: number,
): SolfegePhrase[] {
  const n = phrase.notes.length;
  if (n <= 8) return [phrase];

  const k = Math.ceil(n / 8);
  const out: SolfegePhrase[] = [];
  let pos = 0;
  let chunksLeft = k;

  while (chunksLeft > 1) {
    const remaining = n - pos;
    const idealLen = Math.round(remaining / chunksLeft);
    const minLen = Math.max(3, remaining - (chunksLeft - 1) * 8);
    const maxLen = Math.min(8, remaining - (chunksLeft - 1) * 3);
    const searchStart = Math.max(minLen, idealLen - 1);
    const searchEnd = Math.min(maxLen, idealLen + 1);

    let bestLen = Math.max(minLen, Math.min(maxLen, idealLen));
    let bestScore = -Infinity;

    for (let len = searchStart; len <= searchEnd; len++) {
      const prev = phrase.notes[pos + len - 1];
      const next = phrase.notes[pos + len];
      const gap = Math.max(0, next.startBeat - (prev.startBeat + Math.max(0, prev.durationBeats)));
      const ioi = Math.max(0, next.startBeat - prev.startBeat);
      const prevMeasure = Math.floor(Math.max(0, prev.startBeat - pickupBeats) / safeBpm);
      const nextMeasure = Math.floor(Math.max(0, next.startBeat - pickupBeats) / safeBpm);
      const crossesBarline = nextMeasure > prevMeasure ? 0.6 : 0;
      const score = gap * 3 + ioi * 2 + crossesBarline;
      if (score > bestScore + 1e-6 || (Math.abs(score - bestScore) <= 1e-6 && Math.abs(len - idealLen) < Math.abs(bestLen - idealLen))) {
        bestScore = score;
        bestLen = len;
      }
    }

    out.push({
      startIndex: phrase.startIndex + pos,
      endIndex: phrase.startIndex + pos + bestLen - 1,
      notes: phrase.notes.slice(pos, pos + bestLen),
    });
    pos += bestLen;
    chunksLeft--;
  }

  out.push({
    startIndex: phrase.startIndex + pos,
    endIndex: phrase.endIndex,
    notes: phrase.notes.slice(pos),
  });
  return out;
}

/**
 * Splits a monophonic lead melody into balanced 3–8 note musical phrases using
 * a two-stage strategy: (1) natural rest/long-note/2-bar boundaries, then
 * (2) balanced splitting for phrases longer than 8 notes so the display row
 * stays completely stationary while highlighting advances left-to-right.
 */
function buildSolfegePhrases(
  leadMelody: readonly LeadMelodyNote[],
  beatsPerMeasure: number,
  pickupBeats: number,
): SolfegePhrase[] {
  if (leadMelody.length === 0) return [];
  const safeBpm = Math.max(0.5, beatsPerMeasure);
  const medianIoi = computeMedianIoi(leadMelody);
  const longNoteThreshold = Math.max(1.25, medianIoi * 2.1);
  const twoBarIoiThreshold = Math.max(0.75, medianIoi * 1.4);

  // Stage 1: Natural musical phrases
  const naturalPhrases: SolfegePhrase[] = [];
  let cur: LeadMelodyNote[] = [];
  let curStartIdx = 0;

  for (let i = 0; i < leadMelody.length; i++) {
    const note = leadMelody[i];
    if (cur.length >= 2) {
      const prev = leadMelody[i - 1];
      const gap = note.startBeat - (prev.startBeat + Math.max(0, prev.durationBeats));
      const ioi = note.startBeat - prev.startBeat;
      const prevMeasure = Math.floor(Math.max(0, prev.startBeat - pickupBeats) / safeBpm);
      const curMeasure = Math.floor(Math.max(0, note.startBeat - pickupBeats) / safeBpm);

      const hitRestBreak = gap >= 0.5;
      const hitLongNoteBreak = ioi >= longNoteThreshold;
      const hitTwoBarBreak =
        cur.length >= 4 &&
        curMeasure > prevMeasure &&
        Math.floor(curMeasure / 2) > Math.floor(prevMeasure / 2) &&
        ioi >= twoBarIoiThreshold;

      if (hitRestBreak || hitLongNoteBreak || hitTwoBarBreak) {
        naturalPhrases.push({ startIndex: curStartIdx, endIndex: i - 1, notes: cur });
        cur = [];
        curStartIdx = i;
      }
    }
    cur.push(note);
  }

  if (cur.length > 0) {
    naturalPhrases.push({
      startIndex: curStartIdx,
      endIndex: leadMelody.length - 1,
      notes: cur,
    });
  }

  // Stage 2: Balanced split for any phrase exceeding 8 notes
  const phrases: SolfegePhrase[] = [];
  for (let i = 0; i < naturalPhrases.length; i++) {
    const split = splitLongPhraseBalanced(naturalPhrases[i], safeBpm, pickupBeats);
    for (let j = 0; j < split.length; j++) {
      phrases.push(split[j]);
    }
  }

  // Merge a tiny trailing orphan (<= 2 notes) into the previous phrase only when close & <= 8
  if (phrases.length >= 2) {
    const last = phrases[phrases.length - 1];
    const prev = phrases[phrases.length - 2];
    const prevEndNote = prev.notes[prev.notes.length - 1];
    const lastStartNote = last.notes[0];
    const gap = lastStartNote.startBeat - (prevEndNote.startBeat + Math.max(0, prevEndNote.durationBeats));
    if (last.notes.length <= 2 && prev.notes.length + last.notes.length <= 8 && gap < 1.5) {
      prev.notes = prev.notes.concat(last.notes);
      prev.endIndex = last.endIndex;
      phrases.pop();
    }
  }

  return phrases;
}

function findPhraseIndexForNote(phrases: readonly SolfegePhrase[], noteIdx: number): number {
  if (phrases.length === 0) return -1;
  let lo = 0;
  let hi = phrases.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const p = phrases[mid];
    if (noteIdx < p.startIndex) hi = mid - 1;
    else if (noteIdx > p.endIndex) lo = mid + 1;
    else return mid;
  }
  return noteIdx <= phrases[0].startIndex ? 0 : phrases.length - 1;
}

const LyricsSolfegeBarInner: React.FC<LyricsSolfegeBarProps> = ({
  song,
  leadMelody,
  solfegeSystem,
  onChangeSolfegeSystem,
  onHideBar,
  beatUpdaterRef,
}) => {
  const { lang } = useAppPreferences();
  const text = getUiText(lang).lyricsBar;

  const [phraseIdx, setPhraseIdx] = useState<number>(0);
  const leadStateRef = useRef<{ activeIdx: number; anchorIdx: number }>({
    activeIdx: -1,
    anchorIdx: 0,
  });
  const lastBeatRef = useRef<number>(0);
  const chipsRef = useRef<HTMLDivElement | null>(null);
  const isOverflowingRef = useRef<boolean>(false);

  const phrases = useMemo(
    () =>
      buildSolfegePhrases(
        leadMelody,
        getBeatsPerMeasure(song.timeSignature),
        song.pickupBeats ?? 0,
      ),
    [leadMelody, song.timeSignature, song.pickupBeats],
  );

  const phrasesRef = useRef(phrases);
  phrasesRef.current = phrases;
  const phraseIdxRef = useRef(phraseIdx);
  phraseIdxRef.current = phraseIdx;
  const leadRef = useRef(leadMelody);
  leadRef.current = leadMelody;

  useEffect(() => {
    lastBeatRef.current = 0;
    leadStateRef.current.activeIdx = -1;
    leadStateRef.current.anchorIdx = 0;
    setPhraseIdx(0);
  }, [song.id]);

  // Apply .is-current / .is-past classes directly onto existing chip spans (zero React churn)
  const syncChipClasses = (
    phrase: SolfegePhrase | null,
    activeIdx: number,
    anchorIdx: number,
  ) => {
    const chipsEl = chipsRef.current;
    if (!chipsEl || !phrase) return;
    const children = chipsEl.children;
    const len = Math.min(children.length, phrase.notes.length);
    let activeChild: HTMLElement | null = null;
    for (let offset = 0; offset < len; offset++) {
      const el = children[offset] as HTMLElement;
      const globalIndex = phrase.startIndex + offset;
      const isCurrent = globalIndex === activeIdx;
      const isPast =
        activeIdx >= 0
          ? globalIndex < activeIdx
          : anchorIdx > 0 && globalIndex <= anchorIdx;
      if (el.classList.contains('is-current') !== isCurrent) {
        el.classList.toggle('is-current', isCurrent);
      }
      if (el.classList.contains('is-past') !== isPast) {
        el.classList.toggle('is-past', isPast);
      }
      if (isCurrent) activeChild = el;
    }
    if (isOverflowingRef.current && activeChild) {
      activeChild.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
  };

  const hasPhrase = phraseIdx >= 0 && phraseIdx < phrases.length;
  const containerWidthRef = useRef<number>(9999);

  // Track horizontal overflow passively via ResizeObserver without forcing synchronous layout on desktop/iPad
  useEffect(() => {
    const chipsEl = chipsRef.current;
    if (!chipsEl || !hasPhrase) {
      isOverflowingRef.current = false;
      return;
    }
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = entry.contentRect.width;
        containerWidthRef.current = w;
        if (w < 460) {
          isOverflowingRef.current = chipsEl.scrollWidth > w + 1;
        } else {
          isOverflowingRef.current = false;
        }
      });
      ro.observe(chipsEl);
    }
    return () => {
      ro?.disconnect();
    };
  }, [hasPhrase]);

  // Re-check overflow on phrase/system switch ONLY on narrow mobile containers
  useEffect(() => {
    if (containerWidthRef.current >= 460) {
      isOverflowingRef.current = false;
      return;
    }
    const rafId = requestAnimationFrame(() => {
      const el = chipsRef.current;
      if (el) {
        isOverflowingRef.current = el.scrollWidth > containerWidthRef.current + 1;
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [phraseIdx, solfegeSystem, phrases]);

  // Imperative updater: updates chip classes directly within a phrase and only re-renders on phrase switch
  useEffect(() => {
    let lastLeadActive = -2;
    let lastLeadAnchor = -2;
    let cursorIdx = 0;
    let lastCursorBeat = Number.NaN;

    const update = (beat: number, _timeSec: number) => {
      lastBeatRef.current = beat;
      const leads = leadRef.current;
      const n = leads.length;
      if (n === 0) return;

      const targetBeat = beat + 0.03;
      let lastStarted = -1;
      if (beat >= lastCursorBeat && beat - lastCursorBeat < 4) {
        let idx = cursorIdx;
        while (idx < n && leads[idx].startBeat <= targetBeat) {
          idx++;
        }
        lastStarted = idx - 1;
        cursorIdx = idx;
      } else {
        let lo = 0;
        let hi = n - 1;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1;
          if (leads[mid].startBeat <= targetBeat) {
            lastStarted = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        cursorIdx = lastStarted + 1;
      }
      lastCursorBeat = beat;

      let activeIdx = -1;
      let anchorIdx = 0;
      if (lastStarted >= 0) {
        const note = leads[lastStarted];
        const inWindow = beat <= note.startBeat + Math.max(0.18, note.durationBeats) + 0.12;
        activeIdx = inWindow ? lastStarted : -1;
        anchorIdx = lastStarted;
      }

      if (activeIdx !== lastLeadActive || anchorIdx !== lastLeadAnchor) {
        lastLeadActive = activeIdx;
        lastLeadAnchor = anchorIdx;
        leadStateRef.current.activeIdx = activeIdx;
        leadStateRef.current.anchorIdx = anchorIdx;

        const curPhrases = phrasesRef.current;
        const nextPhraseIdx = findPhraseIndexForNote(curPhrases, anchorIdx);
        if (nextPhraseIdx !== phraseIdxRef.current) {
          phraseIdxRef.current = nextPhraseIdx;
          setPhraseIdx(nextPhraseIdx);
        } else if (nextPhraseIdx >= 0) {
          syncChipClasses(curPhrases[nextPhraseIdx], activeIdx, anchorIdx);
        }
      }
    };

    beatUpdaterRef.current = update;
    update(lastBeatRef.current, 0);
    return () => {
      if (beatUpdaterRef.current === update) {
        beatUpdaterRef.current = null;
      }
    };
  }, [beatUpdaterRef, song.id, leadMelody]);

  const currentPhrase = phraseIdx >= 0 && phraseIdx < phrases.length ? phrases[phraseIdx] : null;

  // Sync chip highlight classes right after a phrase switch commit
  useEffect(() => {
    syncChipClasses(currentPhrase, leadStateRef.current.activeIdx, leadStateRef.current.anchorIdx);
  }, [currentPhrase, solfegeSystem]);

  if (!currentPhrase) {
    return null;
  }

  const renderActiveIdx = leadStateRef.current.activeIdx;
  const renderAnchorIdx = leadStateRef.current.anchorIdx;

  return (
    <div className="lyrics-solfege-bar is-compact" aria-label={text.ariaLabel}>
      <div className="solfege-ribbon-row">
        <div
          className="solfege-system-switch"
          role="group"
          aria-label={text.leadSolfegeLabel}
        >
          <button
            type="button"
            className={`solfege-switch-btn${solfegeSystem === 'fixed' ? ' active' : ''}`}
            aria-pressed={solfegeSystem === 'fixed'}
            onClick={() => onChangeSolfegeSystem('fixed')}
          >
            {text.fixedDoBadge}
          </button>
          <button
            type="button"
            className={`solfege-switch-btn${solfegeSystem === 'movable' ? ' active' : ''}`}
            aria-pressed={solfegeSystem === 'movable'}
            onClick={() => onChangeSolfegeSystem('movable')}
          >
            {text.movableDoBadge}
          </button>
        </div>

        <div ref={chipsRef} className="solfege-chips" aria-label={text.leadSolfegeLabel}>
          {currentPhrase.notes.map((note, offset) => {
            const globalIndex = currentPhrase.startIndex + offset;
            const isCurrent = globalIndex === renderActiveIdx;
            const isPast =
              renderActiveIdx >= 0
                ? globalIndex < renderActiveIdx
                : renderAnchorIdx > 0 && globalIndex <= renderAnchorIdx;
            const label =
              solfegeSystem === 'fixed' ? note.solfegeFixed : note.solfegeMovable;
            return (
              <span
                key={note.id}
                className={`solfege-chip${isCurrent ? ' is-current' : ''}${isPast ? ' is-past' : ''}${note.hand === 'left' ? ' is-lh' : ''}`}
              >
                {label}
              </span>
            );
          })}
        </div>

        <button
          type="button"
          className="solfege-hide-btn"
          title={text.hideBarTitle}
          aria-label={text.hideBarTitle}
          onClick={onHideBar}
        >
          <X size={12} />
        </button>
      </div>
    </div>
  );
};

export const LyricsSolfegeBar = React.memo(LyricsSolfegeBarInner);
