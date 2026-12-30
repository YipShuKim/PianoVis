import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme } from '../app/Theme';
import { UiSolfegeNote, UiSolfegeSystem } from './UiContracts';
import { UiIcon } from './UiIcons';

interface SolfegePhrase {
  startIndex: number;
  endIndex: number;
  notes: UiSolfegeNote[];
}

function buildSolfegePhrases(
  leadMelody: UiSolfegeNote[],
  beatsPerMeasure: number,
  pickupBeats: number
): SolfegePhrase[] {
  if (leadMelody.length === 0) {
    return [];
  }
  const safeBpm = Math.max(0.5, beatsPerMeasure);

  // Median IOI for natural phrasing
  const iois: number[] = [];
  for (let i = 1; i < leadMelody.length; i++) {
    const dt = leadMelody[i].startBeat - leadMelody[i - 1].startBeat;
    if (dt > 0.01) {
      iois.push(dt);
    }
  }
  let medianIoi = 0.5;
  if (iois.length > 0) {
    iois.sort((a: number, b: number) => a - b);
    const mid = Math.floor(iois.length / 2);
    const raw = iois.length % 2 === 1 ? iois[mid] : (iois[mid - 1] + iois[mid]) * 0.5;
    medianIoi = Math.max(0.25, Math.min(1.0, raw));
  }
  const longNoteThreshold = Math.max(1.25, medianIoi * 2.1);
  const twoBarIoiThreshold = Math.max(0.75, medianIoi * 1.4);

  const natural: SolfegePhrase[] = [];
  let cur: UiSolfegeNote[] = [];
  let curStart = 0;

  for (let i = 0; i < leadMelody.length; i++) {
    const note = leadMelody[i];
    if (cur.length >= 2) {
      const prev = leadMelody[i - 1];
      const gap = note.startBeat - (prev.startBeat + Math.max(0, prev.durationBeats));
      const ioi = note.startBeat - prev.startBeat;
      const prevMeasure = Math.floor(Math.max(0, prev.startBeat - pickupBeats) / safeBpm);
      const curMeasure = Math.floor(Math.max(0, note.startBeat - pickupBeats) / safeBpm);
      const hitRest = gap >= 0.5;
      const hitLong = ioi >= longNoteThreshold;
      const hitTwoBar =
        cur.length >= 4 &&
        curMeasure > prevMeasure &&
        Math.floor(curMeasure / 2) > Math.floor(prevMeasure / 2) &&
        ioi >= twoBarIoiThreshold;
      if (hitRest || hitLong || hitTwoBar) {
        natural.push({ startIndex: curStart, endIndex: i - 1, notes: cur });
        cur = [];
        curStart = i;
      }
    }
    cur.push(note);
  }
  if (cur.length > 0) {
    natural.push({ startIndex: curStart, endIndex: leadMelody.length - 1, notes: cur });
  }

  // Split long phrases into balanced 3-8 note chunks
  const out: SolfegePhrase[] = [];
  for (let p = 0; p < natural.length; p++) {
    const phrase = natural[p];
    const count = phrase.notes.length;
    if (count <= 8) {
      out.push(phrase);
      continue;
    }
    const totalChunks = Math.ceil(count / 8);
    let pos = 0;
    let chunksLeft = totalChunks;
    while (chunksLeft > 1) {
      const remaining = count - pos;
      const idealLen = Math.round(remaining / chunksLeft);
      const minLen = Math.max(3, remaining - (chunksLeft - 1) * 8);
      const maxLen = Math.min(8, remaining - (chunksLeft - 1) * 3);
      const searchStart = Math.max(minLen, idealLen - 1);
      const searchEnd = Math.min(maxLen, idealLen + 1);
      let bestLen = Math.max(minLen, Math.min(maxLen, idealLen));
      let bestScore = -1e9;
      for (let len = searchStart; len <= searchEnd; len++) {
        const prev = phrase.notes[pos + len - 1];
        const next = phrase.notes[pos + len];
        const gap = Math.max(0, next.startBeat - (prev.startBeat + Math.max(0, prev.durationBeats)));
        const ioi = Math.max(0, next.startBeat - prev.startBeat);
        const pm = Math.floor(Math.max(0, prev.startBeat - pickupBeats) / safeBpm);
        const nm = Math.floor(Math.max(0, next.startBeat - pickupBeats) / safeBpm);
        const score = gap * 3.0 + ioi * 2.0 + (nm > pm ? 0.6 : 0.0);
        if (score > bestScore + 1e-6) {
          bestScore = score;
          bestLen = len;
        }
      }
      out.push({
        startIndex: phrase.startIndex + pos,
        endIndex: phrase.startIndex + pos + bestLen - 1,
        notes: phrase.notes.slice(pos, pos + bestLen)
      });
      pos += bestLen;
      chunksLeft--;
    }
    out.push({
      startIndex: phrase.startIndex + pos,
      endIndex: phrase.endIndex,
      notes: phrase.notes.slice(pos, count)
    });
  }

  // Merge tiny trailing fragment
  if (out.length >= 2) {
    const last = out[out.length - 1];
    const prev = out[out.length - 2];
    const prevEnd = prev.notes[prev.notes.length - 1];
    const lastStart = last.notes[0];
    const gap = lastStart.startBeat - (prevEnd.startBeat + Math.max(0, prevEnd.durationBeats));
    if (last.notes.length <= 2 && prev.notes.length + last.notes.length <= 8 && gap < 1.5) {
      prev.notes = prev.notes.concat(last.notes);
      prev.endIndex = last.endIndex;
      out.pop();
    }
  }
  return out;
}

@Component
export struct SolfegeRibbonView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop songId: string = '';
  @Prop currentBeat: number = 0;
  @Prop beatsPerMeasure: number = 4;
  @Prop pickupBeats: number = 0;
  @Prop solfegeSystem: UiSolfegeSystem = 'fixed';
  @Prop compact: boolean = false;
  @Prop maxRibbonWidth: number = 0;
  @Prop leadMelodyNotes: UiSolfegeNote[] = [];
  languageStore: AppLanguageStore = new AppLanguageStore();
  onChangeSolfegeSystem: (system: UiSolfegeSystem) => void = () => {};
  onHideBar: () => void = () => {};

  private cachedKey: string = '';
  private cachedPhrases: SolfegePhrase[] = [];

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private controlHeight(): number {
    return this.compact ? 22 : 24;
  }

  private getPhrases(): SolfegePhrase[] {
    const key = `${this.songId}#${this.leadMelodyNotes.length}#${this.beatsPerMeasure}#${this.pickupBeats}`;
    if (key !== this.cachedKey) {
      this.cachedKey = key;
      this.cachedPhrases = buildSolfegePhrases(
        this.leadMelodyNotes,
        this.beatsPerMeasure,
        this.pickupBeats
      );
    }
    return this.cachedPhrases;
  }

  private findActiveIndices(): [number, number] {
    const count = this.leadMelodyNotes.length;
    if (count === 0) {
      return [-1, 0];
    }
    const targetBeat = this.currentBeat + 0.03;
    let lo = 0;
    let hi = count - 1;
    let lastStarted = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.leadMelodyNotes[mid].startBeat <= targetBeat) {
        lastStarted = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (lastStarted < 0) {
      return [-1, 0];
    }
    const note = this.leadMelodyNotes[lastStarted];
    const inWindow = this.currentBeat <= note.startBeat + Math.max(0.18, note.durationBeats) + 0.12;
    return [inWindow ? lastStarted : -1, lastStarted];
  }

  private findPhrase(phrases: SolfegePhrase[], noteIndex: number): SolfegePhrase | undefined {
    if (phrases.length === 0) {
      return undefined;
    }
    let lo = 0;
    let hi = phrases.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const phrase = phrases[mid];
      if (noteIndex < phrase.startIndex) {
        hi = mid - 1;
      } else if (noteIndex > phrase.endIndex) {
        lo = mid + 1;
      } else {
        return phrase;
      }
    }
    return phrases[0];
  }

  build() {
    if (this.getPhrases().length > 0) {
      Row({ space: this.compact ? 5 : 7 }) {
        // Interactive Fixed/Movable toggle (inlined so @Prop language updates reactively)
        Row({ space: 2 }) {
          Text(this.languageStore.text(this.language, 'ui.settingsDrawer.fixedDoOption'))
            .fontSize(this.compact ? 9 : 10)
            .fontWeight(this.solfegeSystem === 'fixed' ? FontWeight.Bold : FontWeight.Medium)
            .fontColor(
              this.solfegeSystem === 'fixed'
                ? (this.theme().isDark ? '#FFE58F' : '#784E06')
                : this.theme().textSecondary
            )
            .maxLines(1)
            .padding({ left: this.compact ? 6 : 7.5, right: this.compact ? 6 : 7.5 })
            .height(this.controlHeight() - 4)
            .backgroundColor(
              this.solfegeSystem === 'fixed'
                ? (this.theme().isDark ? '#4DF5B432' : '#66F5C85B')
                : Color.Transparent
            )
            .border({
              width: this.solfegeSystem === 'fixed' ? 0.8 : 0,
              color: this.theme().isDark ? '#85F5C85B' : '#A6F5C85B',
              radius: 999
            })
            .id('solfegeRibbon.system.fixed')
            .onClick(() => {
              this.onChangeSolfegeSystem('fixed');
            })

          Text(this.languageStore.text(this.language, 'ui.settingsDrawer.movableDoOption'))
            .fontSize(this.compact ? 9 : 10)
            .fontWeight(this.solfegeSystem === 'movable' ? FontWeight.Bold : FontWeight.Medium)
            .fontColor(
              this.solfegeSystem === 'movable'
                ? (this.theme().isDark ? '#FFE58F' : '#784E06')
                : this.theme().textSecondary
            )
            .maxLines(1)
            .padding({ left: this.compact ? 6 : 7.5, right: this.compact ? 6 : 7.5 })
            .height(this.controlHeight() - 4)
            .backgroundColor(
              this.solfegeSystem === 'movable'
                ? (this.theme().isDark ? '#4DF5B432' : '#66F5C85B')
                : Color.Transparent
            )
            .border({
              width: this.solfegeSystem === 'movable' ? 0.8 : 0,
              color: this.theme().isDark ? '#85F5C85B' : '#A6F5C85B',
              radius: 999
            })
            .id('solfegeRibbon.system.movable')
            .onClick(() => {
              this.onChangeSolfegeSystem('movable');
            })
        }
        .padding(2)
        .height(this.controlHeight())
        .backgroundColor(this.theme().isDark ? '#12FFFFFF' : '#0D000000')
        .border({
          width: 0.8,
          color: this.theme().isDark ? '#47D4AF5A' : '#5CD4AF5A',
          radius: 999
        })

        // Flowing solfege chips (no octave numbers)
        Scroll() {
          Row({ space: this.compact ? 3 : 4.5 }) {
            ForEach(
              this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.notes ?? [],
              (note: UiSolfegeNote, offset: number) => {
                Text(this.solfegeSystem === 'fixed' ? note.fixedLabel : note.movableLabel)
                  .fontSize(this.compact ? 9.5 : 11)
                  .fontWeight(
                    ((this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.startIndex ?? 0) + offset) ===
                      this.findActiveIndices()[0]
                      ? FontWeight.Bold
                      : FontWeight.Medium
                  )
                  .fontColor(
                    ((this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.startIndex ?? 0) + offset) ===
                      this.findActiveIndices()[0]
                      ? '#161005'
                      : (this.theme().isDark ? '#CCE2E8F0' : this.theme().textSecondary)
                  )
                  .maxLines(1)
                  .constraintSize({ minWidth: this.compact ? 22 : 28 })
                  .height(this.controlHeight() - 2)
                  .textAlign(TextAlign.Center)
                  .padding({ left: this.compact ? 4 : 5.5, right: this.compact ? 4 : 5.5 })
                  .backgroundColor(
                    ((this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.startIndex ?? 0) + offset) ===
                      this.findActiveIndices()[0]
                      ? '#F5B942'
                      : (this.theme().isDark ? '#0DFFFFFF' : '#0C000000')
                  )
                  .border({
                    width: ((this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.startIndex ?? 0) + offset) ===
                      this.findActiveIndices()[0] ? 1 : 0.8,
                    color: ((this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.startIndex ?? 0) + offset) ===
                      this.findActiveIndices()[0]
                      ? '#D9FFF3C4'
                      : (this.theme().isDark ? '#1CFFFFFF' : '#1A000000'),
                    radius: 999,
                    style: (note.isLeftHand &&
                      ((this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.startIndex ?? 0) + offset) !==
                        this.findActiveIndices()[0])
                      ? BorderStyle.Dashed
                      : BorderStyle.Solid
                  })
                  .opacity(
                    this.findActiveIndices()[0] >= 0 &&
                      ((this.findPhrase(this.getPhrases(), this.findActiveIndices()[1])?.startIndex ?? 0) + offset) <
                        this.findActiveIndices()[0]
                      ? 0.42
                      : 1.0
                  )
              },
              (note: UiSolfegeNote) => note.id
            )
          }
          .alignItems(VerticalAlign.Center)
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .constraintSize({
          maxWidth: this.maxRibbonWidth > 0 ? Math.max(96, this.maxRibbonWidth - (this.compact ? 116 : 138)) : (this.compact ? 210 : 360)
        })
        .height(this.controlHeight())

        // Hide ribbon button
        Button({ type: ButtonType.Normal }) {
          UiIcon({
            iconName: 'close',
            iconSize: this.compact ? 9 : 10,
            iconColor: this.theme().textMuted,
            strokeWidth: 2.2
          })
        }
        .width(this.controlHeight())
        .height(this.controlHeight())
        .padding(0)
        .backgroundColor(this.theme().isDark ? '#12FFFFFF' : '#0D000000')
        .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
        .id('solfegeRibbon.hide')
        .accessibilityText(this.languageStore.text(this.language, 'ui.lyricsBar.hideBarTitle'))
        .onClick(() => {
          this.onHideBar();
        })
      }
      .padding({ left: this.compact ? 6 : 8, right: this.compact ? 6 : 8, top: 3.5, bottom: 3.5 })
      .backgroundColor(this.theme().surfaceStrong)
      .border({ width: 0.8, color: this.theme().borderHairline, radius: 999 })
      .shadow({ radius: 10, color: this.theme().cardShadowColor, offsetX: 0, offsetY: 2 })
      .id('solfegeRibbon')
    }
  }
}
