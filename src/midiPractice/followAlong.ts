import type { Hand, HandPracticeMode, NoteEvent } from '../types/piano';

export interface PracticeStep {
  index: number;
  startBeat: number;
  notes: NoteEvent[];
  midis: number[];
  hands: Hand[];
}

export interface FollowAlongProgress {
  stepIndex: number;
  totalSteps: number;
  targetMidis: number[];
  matchedMidis: number[];
  remainingMidis: number[];
  wrongCount: number;
  accuracy: number;
  finished: boolean;
  advanced: boolean;
  lastNoteCorrect: boolean | null;
  playheadBeat: number | null;
}

const STEP_EPS = 1e-4;

export function buildPracticeSteps(
  notes: readonly NoteEvent[],
  handMode: HandPracticeMode = 'both',
): PracticeStep[] {
  const filtered = notes
    .filter((note) => handMode === 'both' || note.hand === handMode)
    .slice()
    .sort((a, b) => a.startBeat - b.startBeat || a.midi - b.midi);

  const groups: PracticeStep[] = [];
  for (const note of filtered) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(note.startBeat - last.startBeat) < STEP_EPS) {
      last.notes.push(note);
    } else {
      groups.push({
        index: groups.length,
        startBeat: note.startBeat,
        notes: [note],
        midis: [],
        hands: [],
      });
    }
  }

  for (let i = 0; i < groups.length; i++) {
    const group = groups[i];
    group.index = i;
    group.midis = Array.from(new Set(group.notes.map((n) => n.midi))).sort((a, b) => a - b);
    group.hands = Array.from(new Set(group.notes.map((n) => n.hand)));
  }
  return groups;
}

export class FollowAlongSession {
  private steps: PracticeStep[];
  private stepIndex = 0;
  private matched = new Set<number>();
  private wrongCount = 0;
  private totalNoteOns = 0;
  private finished = false;
  private lastNoteCorrect: boolean | null = null;

  constructor(steps: PracticeStep[]) {
    this.steps = steps;
    this.finished = steps.length === 0;
    this.stepIndex = this.finished ? -1 : 0;
  }

  get totalSteps(): number {
    return this.steps.length;
  }

  getSnapshot(advanced = false): FollowAlongProgress {
    const active = !this.finished && this.stepIndex >= 0 && this.stepIndex < this.steps.length;
    const step = active ? this.steps[this.stepIndex] : null;
    const targetMidis = step ? step.midis.slice() : [];
    const matchedMidis = step
      ? targetMidis.filter((m) => this.matched.has(m))
      : [];
    const accuracy =
      this.totalNoteOns > 0
        ? Math.max(0, Math.round(((this.totalNoteOns - this.wrongCount) / this.totalNoteOns) * 100))
        : 100;

    return {
      stepIndex: this.stepIndex,
      totalSteps: this.steps.length,
      targetMidis,
      matchedMidis,
      remainingMidis: targetMidis.filter((m) => !this.matched.has(m)),
      wrongCount: this.wrongCount,
      accuracy,
      finished: this.finished,
      advanced,
      lastNoteCorrect: this.lastNoteCorrect,
      playheadBeat: active && step ? step.startBeat : null,
    };
  }

  noteOn(midi: number): FollowAlongProgress {
    this.lastNoteCorrect = null;
    if (this.finished || this.stepIndex < 0) return this.getSnapshot(false);

    const step = this.steps[this.stepIndex];
    this.totalNoteOns++;
    if (step.midis.includes(midi)) {
      this.matched.add(midi);
      this.lastNoteCorrect = true;
      if (step.midis.every((m) => this.matched.has(m))) {
        this.matched.clear();
        if (this.stepIndex + 1 < this.steps.length) {
          this.stepIndex++;
        } else {
          this.finished = true;
        }
        return this.getSnapshot(true);
      }
      return this.getSnapshot(false);
    }

    this.wrongCount++;
    this.lastNoteCorrect = false;
    return this.getSnapshot(false);
  }

  skip(): FollowAlongProgress {
    if (this.finished || this.stepIndex < 0) return this.getSnapshot(false);
    this.matched.clear();
    this.lastNoteCorrect = null;
    if (this.stepIndex + 1 < this.steps.length) {
      this.stepIndex++;
    } else {
      this.finished = true;
    }
    return this.getSnapshot(true);
  }

  seekToBeat(beat: number): FollowAlongProgress {
    this.matched.clear();
    this.lastNoteCorrect = null;
    if (this.steps.length === 0) {
      this.stepIndex = -1;
      this.finished = true;
      return this.getSnapshot(false);
    }
    const safeBeat = Number.isFinite(beat) ? Math.max(0, beat) : 0;
    const idx = this.steps.findIndex((step) => step.startBeat >= safeBeat - STEP_EPS);
    if (idx === -1) {
      this.stepIndex = this.steps.length - 1;
      this.finished = true;
    } else {
      this.stepIndex = idx;
      this.finished = false;
    }
    return this.getSnapshot(false);
  }

  reset(): FollowAlongProgress {
    this.matched.clear();
    this.wrongCount = 0;
    this.totalNoteOns = 0;
    this.lastNoteCorrect = null;
    if (this.steps.length > 0) {
      this.stepIndex = 0;
      this.finished = false;
    } else {
      this.stepIndex = -1;
      this.finished = true;
    }
    return this.getSnapshot(false);
  }
}
