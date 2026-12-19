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

/**
 * Splits a monophonic lead melody into stable 4–10 note phrases so the display
 * row stays completely stationary while highlighting advances left-to-right.
 */
function buildSolfegePhrases(
  leadMelody: readonly LeadMelodyNote[],
  beatsPerMeasure: number,
  pickupBeats: number,
): SolfegePhrase[] {
  if (leadMelody.length === 0) return [];
  const safeBpm = Math.max(0.5, beatsPerMeasure);
  const phrases: SolfegePhrase[] = [];
  let cur: LeadMelodyNote[] = [];
  let curStartIdx = 0;

  for (let i = 0; i < leadMelody.length; i++) {
    const note = leadMelody[i];
    if (cur.length > 0) {
      const prev = leadMelody[i - 1];
      const gap = note.startBeat - (prev.startBeat + Math.max(0, prev.durationBeats));
      const prevMeasure = Math.floor(Math.max(0, prev.startBeat - pickupBeats) / safeBpm);
      const curMeasure = Math.floor(Math.max(0, note.startBeat - pickupBeats) / safeBpm);
      const hitRestBreak = gap >= 0.75 && cur.length >= 4;
      const hitTwoBarBreak =
        curMeasure > prevMeasure &&
        Math.floor(curMeasure / 2) > Math.floor(prevMeasure / 2) &&
        cur.length >= 6;
      const hitHardCap = cur.length >= 10;

      if (hitRestBreak || hitTwoBarBreak || hitHardCap) {
        phrases.push({ startIndex: curStartIdx, endIndex: i - 1, notes: cur });
        cur = [];
        curStartIdx = i;
      }
    }
    cur.push(note);
  }

  if (cur.length > 0) {
    phrases.push({
      startIndex: curStartIdx,
      endIndex: leadMelody.length - 1,
      notes: cur,
    });
  }

  // Avoid an awkward 1–2 note orphan phrase at the end of a piece
  if (phrases.length >= 2) {
    const last = phrases[phrases.length - 1];
    const prev = phrases[phrases.length - 2];
    if (last.notes.length <= 2 && prev.notes.length + last.notes.length <= 12) {
      prev.notes = prev.notes.concat(last.notes);
      prev.endIndex = last.endIndex;
      phrases.pop();
    }
  }

  return phrases;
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

  const [leadState, setLeadState] = useState<{ activeIdx: number; anchorIdx: number }>({
    activeIdx: -1,
    anchorIdx: 0,
  });
  const lastBeatRef = useRef<number>(0);
  const chipsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    lastBeatRef.current = 0;
    setLeadState({ activeIdx: -1, anchorIdx: 0 });
  }, [song.id]);

  const phrases = useMemo(
    () =>
      buildSolfegePhrases(
        leadMelody,
        getBeatsPerMeasure(song.timeSignature),
        song.pickupBeats ?? 0,
      ),
    [leadMelody, song.timeSignature, song.pickupBeats],
  );

  const leadRef = useRef(leadMelody);
  leadRef.current = leadMelody;

  // Imperative updater: only triggers React state update when the lead note index changes
  useEffect(() => {
    let lastLeadActive = -2;
    let lastLeadAnchor = -2;

    const update = (beat: number, _timeSec: number) => {
      lastBeatRef.current = beat;
      const leads = leadRef.current;
      if (leads.length === 0) return;
      const nextLead = findActiveLeadIndex(leads, beat);
      if (nextLead.activeIdx !== lastLeadActive || nextLead.anchorIdx !== lastLeadAnchor) {
        lastLeadActive = nextLead.activeIdx;
        lastLeadAnchor = nextLead.anchorIdx;
        setLeadState(nextLead);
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

  const currentPhraseIdx = useMemo(
    () => findPhraseIndexForNote(phrases, leadState.anchorIdx),
    [phrases, leadState.anchorIdx],
  );
  const currentPhrase = currentPhraseIdx >= 0 ? phrases[currentPhraseIdx] : null;

  // Scroll the active chip into view ONLY when the chip strip actually overflows horizontally
  // (e.g. narrow phone portrait), keeping desktop/iPad layout 100% stationary (deltaX = 0px).
  useEffect(() => {
    const chipsEl = chipsRef.current;
    if (!chipsEl || chipsEl.scrollWidth <= chipsEl.clientWidth + 1) return;
    const activeChipEl = chipsEl.querySelector<HTMLElement>('.solfege-chip.is-current');
    if (activeChipEl) {
      activeChipEl.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }
  }, [leadState.activeIdx, currentPhraseIdx, solfegeSystem]);

  if (!currentPhrase) {
    return null;
  }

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
            const isCurrent = globalIndex === leadState.activeIdx;
            const isPast =
              leadState.activeIdx >= 0
                ? globalIndex < leadState.activeIdx
                : leadState.anchorIdx > 0 && globalIndex <= leadState.anchorIdx;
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
