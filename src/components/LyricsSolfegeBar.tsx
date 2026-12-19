import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SongDefinition, VocalSolfegeMode } from '../types/piano';
import { getUiText, useAppPreferences } from '../i18n';
import { LeadMelodyNote } from '../utils/leadMelody';

export interface LyricsSolfegeBarProps {
  song: SongDefinition;
  leadMelody: readonly LeadMelodyNote[];
  vocalSolfegeMode: VocalSolfegeMode;
  beatUpdaterRef: React.MutableRefObject<((beat: number, timeSec: number) => void) | null>;
}

const PREVIEW_BEFORE = 1;
const PREVIEW_AFTER = 7;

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

  const [leadState, setLeadState] = useState<{ activeIdx: number; anchorIdx: number }>({
    activeIdx: -1,
    anchorIdx: 0,
  });
  const lastBeatRef = useRef<number>(0);

  useEffect(() => {
    lastBeatRef.current = 0;
    setLeadState({ activeIdx: -1, anchorIdx: 0 });
  }, [song.id]);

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

  const solfegeSystem: 'fixed' | 'movable' =
    vocalSolfegeMode === 'movable' ? 'movable' : 'fixed';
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

  if (leadMelody.length === 0) {
    return null;
  }

  return (
    <div className="lyrics-solfege-bar is-compact" aria-label={text.ariaLabel}>
      <div className="solfege-ribbon-row">
        <span className="solfege-system-tag" title={text.leadSolfegeLabel}>
          {systemBadge}
        </span>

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
      </div>
    </div>
  );
};

export const LyricsSolfegeBar = React.memo(LyricsSolfegeBarInner);
