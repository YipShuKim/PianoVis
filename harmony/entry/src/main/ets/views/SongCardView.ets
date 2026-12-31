import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme } from '../app/Theme';
import {
  UiSongItem,
  categoryBadgeI18nKey,
  formatDurationSec,
  gradeColorHex,
  isBlackMidiKey,
  makeSingleArgMap,
  parseColorWithAlpha
} from './UiContracts';
import { UiIcon } from './UiIcons';

@Component
export struct PianoRollCoverCanvas {
  @Prop @Watch('onSongChanged') songId: string = '';
  @Prop @Watch('onSongChanged') previewNoteCount: number = 0;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop coverHeight: number = 104;
  languageStore: AppLanguageStore = new AppLanguageStore();
  @Prop @Watch('onSongChanged') song: UiSongItem | undefined = undefined;

  private settings: RenderingContextSettings = new RenderingContextSettings(true);
  private ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(this.settings);
  private canvasW: number = 240;
  private canvasH: number = 104;

  private onSongChanged(): void {
    this.redraw();
  }

  private drawRoundedRect(
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.lineTo(x + w - rr, y);
    c.arcTo(x + w, y, x + w, y + rr, rr);
    c.lineTo(x + w, y + h - rr);
    c.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    c.lineTo(x + rr, y + h);
    c.arcTo(x, y + h, x, y + h - rr, rr);
    c.lineTo(x, y + rr);
    c.arcTo(x, y, x + rr, y, rr);
    c.closePath();
  }

  private redraw(): void {
    const w = this.canvasW;
    const h = this.canvasH;
    if (w <= 2 || h <= 2 || this.song === undefined) {
      return;
    }
    const c = this.ctx;
    const entry = this.song;
    const preview = entry.preview;

    c.clearRect(0, 0, w, h);

    // Midnight stage backdrop
    const bgGrad = c.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0.0, '#080E20');
    bgGrad.addColorStop(0.5, '#142138');
    bgGrad.addColorStop(1.0, '#080F20');
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, w, h);

    // Subtle radial accent glow
    const glow = c.createRadialGradient(w * 0.46, 18, 0, w * 0.46, 18, w * 0.56);
    glow.addColorStop(0.0, parseColorWithAlpha(entry.accentColor, 0.22));
    glow.addColorStop(1.0, parseColorWithAlpha(entry.accentColor, 0.0));
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);

    const hasPreview = preview !== undefined && preview.notes.length > 0;
    const top = Math.min(26, h * 0.28);
    const captionH = hasPreview ? (h < 70 ? 17 : 20) : 0;
    const bottom = h - (hasPreview ? captionH + 3 : 6);
    const left = 8;
    const span = Math.max(1, w - left - 6);

    const low = preview !== undefined ? Math.floor(preview.minMidi) : 48;
    const high = Math.max(low + 12, preview !== undefined ? Math.ceil(preview.maxMidi) : 84);
    const pitchCount = Math.max(1, high - low);
    const step = (bottom - top) / pitchCount;

    // Left pitch ruler & concert-C octave lines
    for (let m = low; m <= high; m++) {
      const y = top + (high - m) * step;
      c.fillStyle = isBlackMidiKey(m) ? '#182137' : '#B8A9B8CC';
      c.fillRect(0, y - step * 0.5, 4, Math.max(0.8, step));
      if (m % 12 === 0) {
        c.fillStyle = '#22CEE4FF';
        c.fillRect(4, y, w - 4, 0.7);
      }
    }

    // Measure lines (only when real preview notes exist, min 12vp spacing to avoid pinstripes)
    if (hasPreview && preview !== undefined) {
      const bar = preview.beatsPerMeasure > 0
        ? preview.beatsPerMeasure
        : Math.max(1, entry.beatsPerMeasure);
      const pickup = preview.pickupBeats;
      const startBeat = preview.startBeat;
      const endBeat = Math.max(startBeat + 1, preview.endBeat);
      const beatSpan = Math.max(1.0, endBeat - startBeat);
      const barWidthPx = (bar / beatSpan) * span;
      const barStride = barWidthPx >= 12 ? 1 : (barWidthPx >= 6 ? 2 : 4);
      const firstBar = Math.max(0, Math.ceil((startBeat - pickup) / bar - 0.0001));
      let barIdx = firstBar;
      let safety = 0;
      while (pickup + barIdx * bar < endBeat && safety < 200) {
        if (barIdx % barStride === 0) {
          const bx = left + span * ((pickup + barIdx * bar - startBeat) / beatSpan);
          c.fillStyle = barIdx % 4 === 0 ? '#2ED9E7FF' : '#14D9E7FF';
          c.fillRect(bx, top - 2, 0.8, Math.max(1, bottom - top + 4));
        }
        barIdx++;
        safety++;
      }
    }

    if (hasPreview && preview !== undefined) {
      // Pure horizontal waterfall bars (zero area fills or jump lines)
      const lhHeight = h < 70 ? 1.8 : 2.1;
      const rhHeight = h < 70 ? 1.8 : 2.1;
      const leadHeight = h < 70 ? 2.4 : 2.8;

      // Pass 1: Left hand (#38BDF8)
      c.fillStyle = '#C738BDF8';
      for (let i = 0; i < preview.notes.length; i++) {
        const n = preview.notes[i];
        if (n.isLead || n.isRightHand) {
          continue;
        }
        const clamped = Math.min(Math.max(n.midi, low), high);
        const y = top + (high - clamped) * step;
        const x = left + span * n.xNorm;
        const bw = Math.max(lhHeight + 0.8, Math.min(1.0 - n.xNorm, n.widthNorm) * span);
        this.drawRoundedRect(c, x, y - lhHeight * 0.5, bw, lhHeight, lhHeight * 0.5);
        c.fill();
      }

      // Pass 2: Right hand (#F59E0B)
      c.fillStyle = '#D9F59E0B';
      for (let i = 0; i < preview.notes.length; i++) {
        const n = preview.notes[i];
        if (n.isLead || !n.isRightHand) {
          continue;
        }
        const clamped = Math.min(Math.max(n.midi, low), high);
        const y = top + (high - clamped) * step;
        const x = left + span * n.xNorm;
        const bw = Math.max(rhHeight + 0.8, Math.min(1.0 - n.xNorm, n.widthNorm) * span);
        this.drawRoundedRect(c, x, y - rhHeight * 0.5, bw, rhHeight, rhHeight * 0.5);
        c.fill();
      }

      // Pass 3: Lead melody soft glow & bright gold bar
      for (let i = 0; i < preview.notes.length; i++) {
        const n = preview.notes[i];
        if (!n.isLead) {
          continue;
        }
        const clamped = Math.min(Math.max(n.midi, low), high);
        const y = top + (high - clamped) * step;
        const x = left + span * n.xNorm;
        const bw = Math.max(leadHeight + 0.8, Math.min(1.0 - n.xNorm, n.widthNorm) * span);
        this.drawRoundedRect(c, x, y - leadHeight * 0.5, bw, leadHeight, leadHeight * 0.5);
        c.strokeStyle = '#47FCD34D';
        c.lineWidth = 2.4;
        c.stroke();
        c.fillStyle = '#F5FEF08A';
        c.fill();
      }

      // Bottom caption strip is rendered as a crisp ArkUI Text overlay inside SongCardView
      // (zero Canvas ctx.font vp strings so text stays sharp on every DPI and form factor).
    } else {
      // Elegant minimalist baseline staff when preview notes haven't loaded
      const midY = (top + bottom) * 0.5;
      c.fillStyle = '#2938BDF8';
      this.drawRoundedRect(c, left + span * 0.08, midY + 4, span * 0.24, 3, 1.5);
      c.fill();
      this.drawRoundedRect(c, left + span * 0.44, midY + 8, span * 0.30, 3, 1.5);
      c.fill();
      c.fillStyle = '#33F59E0B';
      this.drawRoundedRect(c, left + span * 0.14, midY - 6, span * 0.28, 3, 1.5);
      c.fill();
      this.drawRoundedRect(c, left + span * 0.52, midY - 10, span * 0.26, 3, 1.5);
      c.fill();
    }
  }

  build() {
    Canvas(this.ctx)
      .width('100%')
      .height(this.coverHeight)
      .onReady(() => {
        this.redraw();
      })
      .onAreaChange((_oldVal, newVal) => {
        this.canvasW = Number(newVal.width);
        this.canvasH = Number(newVal.height);
        this.redraw();
      })
  }
}

@Component
export struct SongCardView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop compact: boolean = false;
  @Prop coverHeight: number = 104;
  @Prop isLoading: boolean = false;
  @Prop isSelected: boolean = false;
  @Prop trackPrefix: string = 'libraryTrack';
  @Prop songId: string = '';
  @Prop song: UiSongItem | undefined = undefined;
  @Prop showDeleteButton: boolean = false;
  languageStore: AppLanguageStore = new AppLanguageStore();
  onSelect: () => void = () => {};
  onToggleFavorite: () => void = () => {};
  onDelete: () => void = () => {};
  onRequestPreview: (songId: string) => void = () => {};

  aboutToAppear(): void {
    if (
      this.song !== undefined &&
      (this.song.preview === undefined || this.song.preview.notes.length === 0) &&
      !this.song.isImported
    ) {
      this.onRequestPreview(this.song.id);
    }
  }

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private gradeText(): string {
    if (this.song === undefined) {
      return '';
    }
    return this.languageStore.text(
      this.language,
      'ui.home.gradeLabel',
      makeSingleArgMap('grade', `${this.song.difficulty}`)
    );
  }

  private playCountText(): string {
    if (this.song === undefined || this.song.playCount <= 0) {
      return '';
    }
    return this.languageStore.text(
      this.language,
      'ui.home.playCountBadge',
      makeSingleArgMap('count', `${this.song.playCount}`)
    );
  }

  private captionChordText(): string {
    const preview = this.song?.preview;
    if (preview === undefined || preview.chords.length === 0) {
      return '';
    }
    const labels: string[] = [];
    const limit = Math.min(4, preview.chords.length);
    for (let i = 0; i < limit; i++) {
      if (preview.chords[i].label.length > 0) {
        labels.push(preview.chords[i].label);
      }
    }
    return labels.join(' · ');
  }

  private captionTimeText(): string {
    const preview = this.song?.preview;
    if (preview === undefined || preview.notes.length === 0) {
      return '';
    }
    const isFull = preview.startSec <= 0.1 && preview.endSec >= preview.totalSec - 0.5;
    return isFull
      ? this.languageStore.text(this.language, 'ui.home.fullSongTag')
      : `${formatDurationSec(preview.startSec)}–${formatDurationSec(preview.endSec)}`;
  }

  private hasPreviewNotes(): boolean {
    return this.song?.preview !== undefined && this.song.preview.notes.length > 0;
  }

  build() {
    if (this.song !== undefined) {
      Stack({ alignContent: Alignment.BottomEnd }) {
        Column() {
          // Cover section with mini waterfall preview, top badges, and crisp ArkUI caption bar
          Stack({ alignContent: Alignment.TopStart }) {
            PianoRollCoverCanvas({
              songId: this.song.id,
              previewNoteCount: this.song.preview !== undefined ? this.song.preview.notes.length : 0,
              language: this.language,
              coverHeight: this.coverHeight,
              languageStore: this.languageStore,
              song: this.song
            })

            Row({ space: this.compact ? 4 : 6 }) {
              Text(this.gradeText())
                .fontSize(this.compact ? 9 : 10)
                .fontWeight(FontWeight.Bold)
                .fontColor(gradeColorHex(this.song.difficulty))
                .maxLines(1)
                .padding({ left: this.compact ? 5.5 : 7, right: this.compact ? 5.5 : 7, top: 2.5, bottom: 2.5 })
                .backgroundColor('#94000000')
                .border({
                  width: 0.7,
                  color: parseColorWithAlpha(gradeColorHex(this.song.difficulty), 0.55),
                  radius: 999
                })

              Blank()

              if (this.song.playCount > 0) {
                Row({ space: 3 }) {
                  UiIcon({
                    iconName: 'play',
                    iconSize: 8,
                    iconColor: '#FCD34D'
                  })
                  Text(`${this.song.playCount}`)
                    .fontSize(this.compact ? 9 : 9.5)
                    .fontWeight(FontWeight.Medium)
                    .fontColor('#FCD34D')
                    .maxLines(1)
                }
                .padding({ left: 6, right: 6, top: 2.5, bottom: 2.5 })
                .backgroundColor('#8C000000')
                .borderRadius(999)
              }

              Text(this.languageStore.text(this.language, categoryBadgeI18nKey(this.song.category)))
                .fontSize(this.compact ? 9 : 10)
                .fontWeight(FontWeight.Medium)
                .fontColor('#E6ECF7')
                .maxLines(1)
                .padding({ left: this.compact ? 5.5 : 7, right: this.compact ? 5.5 : 7, top: 2.5, bottom: 2.5 })
                .backgroundColor('#85000000')
                .border({ width: 0.6, color: '#24FFFFFF', radius: 999 })
                .margin({ right: this.showDeleteButton ? 28 : 0 })
            }
            .width('100%')
            .padding(this.compact ? 6 : 8)

            // Crisp ArkUI chord + time-range caption bar (replaces tiny Canvas fillText)
            if (this.hasPreviewNotes()) {
              Column() {
                Blank()
                Row({ space: 6 }) {
                  Text(this.captionChordText())
                    .fontSize(this.coverHeight < 70 ? 8.5 : 9.5)
                    .fontWeight(FontWeight.Bold)
                    .fontColor('#FFE6A7')
                    .maxLines(1)
                    .textOverflow({ overflow: TextOverflow.Ellipsis })
                    .layoutWeight(1)

                  Text(this.captionTimeText())
                    .fontSize(this.coverHeight < 70 ? 8.5 : 9.5)
                    .fontWeight(FontWeight.Medium)
                    .fontColor('#E0EAF8')
                    .maxLines(1)
                }
                .width('100%')
                .height(this.coverHeight < 70 ? 17 : 20)
                .padding({ left: 7, right: 7 })
                .alignItems(VerticalAlign.Center)
                .backgroundColor('#A8040914')
                .border({ width: { top: 0.7 }, color: '#24C2D4F3' })
              }
              .width('100%')
              .height(this.coverHeight)
              .hitTestBehavior(HitTestMode.None)
            }

            // Optional top-right delete overlay for imported MIDI cards
            if (this.showDeleteButton) {
              Row() {
                Blank()
                Button({ type: ButtonType.Normal }) {
                  UiIcon({ iconName: 'trash', iconSize: 12, iconColor: '#FB7185' })
                }
                .width(24)
                .height(24)
                .padding(0)
                .backgroundColor('#A60B0E14')
                .border({ width: 0.7, color: '#66FB7185', radius: 12 })
                .id(`home.deleteImported.${this.song.id}`)
                .onClick(() => this.onDelete())
              }
              .width('100%')
              .padding(this.compact ? 5 : 6)
            }
          }
          .width('100%')
          .height(this.coverHeight)
          .clip(true)

          // Info section
          Column({ space: this.compact ? 3 : 5 }) {
            Text(this.song.title)
              .fontSize(this.compact ? 13 : 15)
              .fontWeight(FontWeight.Bold)
              .fontColor(this.theme().textPrimary)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
              .width('100%')
              .padding({ right: this.compact ? 30 : 36 })

            Text(this.song.composer)
              .fontSize(this.compact ? 11 : 12.5)
              .fontWeight(FontWeight.Medium)
              .fontColor(this.theme().gold)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
              .width('100%')
              .padding({ right: this.compact ? 30 : 36 })

            Row({ space: this.compact ? 5 : 8 }) {
              Row({ space: 2.5 }) {
                UiIcon({
                  iconName: 'tuning',
                  iconSize: this.compact ? 9 : 10,
                  iconColor: this.theme().textMuted,
                  strokeWidth: 1.8
                })
                // [3] Let the key wrap before it displaces tempo or duration.
                Text(this.song.keySignatureLabel)
                  .fontSize(this.compact ? 9.5 : 11)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.theme().textSecondary)
                  .minFontSize(8)
                  .maxFontSize(this.compact ? 9.5 : 11)
                  .maxLines(2)
                  .layoutWeight(1)
              }
              .layoutWeight(1)

              Row({ space: 2.5 }) {
                UiIcon({
                  iconName: 'metronome',
                  iconSize: this.compact ? 9 : 10,
                  iconColor: this.theme().textMuted,
                  strokeWidth: 1.8
                })
                Text(`${Math.round(this.song.bpm)}`)
                  .fontSize(this.compact ? 9.5 : 11)
                  .fontWeight(FontWeight.Medium)
                  .fontColor(this.theme().textSecondary)
                  .maxLines(1)
              }

              Text(formatDurationSec(this.song.durationSec))
                .fontSize(this.compact ? 9.5 : 11)
                .fontWeight(FontWeight.Medium)
                .fontColor(this.theme().textMuted)
                .maxLines(1)
            }
            .width('100%')
            .padding({ top: 1 })
          }
          .width('100%')
          .padding({
            left: this.compact ? 9 : 12,
            right: this.compact ? 9 : 12,
            top: this.compact ? 7 : 10,
            bottom: this.compact ? 8 : 10
          })
          .alignItems(HorizontalAlign.Start)
        }
        .width('100%')
        .backgroundColor(this.theme().cardBackground)
        .border({
          width: this.isSelected ? 2 : 1,
          color: this.isSelected ? this.theme().goldBright : this.theme().borderHairline,
          radius: this.compact ? 12 : 16
        })
        .clip(true)
        .shadow({
          radius: this.compact ? 8 : 12,
          color: this.theme().cardShadowColor,
          offsetX: 0,
          offsetY: this.compact ? 3 : 5
        })
        .id(`${this.trackPrefix}.${this.song.id}`)
        .onClick(() => {
          this.onSelect();
        })

        // Favorite heart button overlay
        Button({ type: ButtonType.Normal }) {
          UiIcon({
            iconName: this.song.isFavorite ? 'heartFill' : 'heart',
            iconSize: this.compact ? 15 : 17,
            iconColor: this.song.isFavorite ? this.theme().rose : this.theme().textMuted,
            strokeWidth: 2
          })
        }
        .width(this.compact ? 36 : 44)
        .height(this.compact ? 36 : 44)
        .padding(0)
        .backgroundColor(Color.Transparent)
        .margin({ bottom: this.compact ? 22 : 28, right: this.compact ? 2 : 4 })
        .id(`favorite.${this.song.id}`)
        .accessibilityText(
          this.languageStore.text(
            this.language,
            this.song.isFavorite ? 'ui.home.removeFavorite' : 'ui.home.addFavorite'
          )
        )
        .onClick(() => {
          this.onToggleFavorite();
        })

        if (this.isLoading) {
          Stack({ alignContent: Alignment.Center }) {
            LoadingProgress()
              .width(28)
              .height(28)
              .color('#F5C85B')
          }
          .width('100%')
          .height('100%')
          .backgroundColor('#73000000')
          .borderRadius(this.compact ? 12 : 16)
        }
      }
      .width('100%')
    }
  }
}
