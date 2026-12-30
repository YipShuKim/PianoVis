import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme } from '../app/Theme';

@Component
export struct PedalLyreView {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop pedalActive: boolean = false;
  @Prop manualPedal: boolean = false;
  @Prop compact: boolean = false;
  languageStore: AppLanguageStore = new AppLanguageStore();
  onManualPedalChange: (active: boolean) => void = () => {};

  @State private isPressed: boolean = false;

  aboutToDisappear(): void {
    if (this.isPressed) {
      this.isPressed = false;
      this.onManualPedalChange(false);
    }
  }

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private effectiveActive(): boolean {
    return this.pedalActive || this.manualPedal || this.isPressed;
  }

  @Builder
  private brassLever(depressed: boolean, glowing: boolean) {
    Column({ space: 0 }) {
      // Felt socket lip
      Row()
        .width(this.compact ? 10 : 12)
        .height(2.2)
        .backgroundColor(glowing ? '#E69F2633' : '#C76F1B24')
        .borderRadius(1.5)

      // Brass pedal blade
      Column()
        .width(this.compact ? 9 : 10.5)
        .height(this.compact ? 9 : 10.5)
        .borderRadius({ topLeft: 2, topRight: 2, bottomLeft: 5, bottomRight: 5 })
        .linearGradient({
          direction: GradientDirection.Bottom,
          colors: glowing
            ? [['#FFF3B0', 0.0], ['#F5C242', 0.55], ['#9A6B16', 1.0]]
            : [['#E7C667', 0.0], ['#C89D34', 0.55], ['#7D5B18', 1.0]]
        })
        .border({
          width: 0.65,
          color: glowing ? '#C7FFFBE6' : '#D95A3E10'
        })
        .translate({ y: depressed ? 1.8 : 0.6 })
        .scale({ x: 1.0, y: depressed ? 0.86 : 1.0 })
        .shadow({
          radius: glowing ? 5 : 1.5,
          color: glowing ? '#B3FBBF24' : '#40000000',
          offsetX: 0,
          offsetY: 1
        })
    }
    .height(this.compact ? 12.5 : 14)
    .alignItems(HorizontalAlign.Center)
    .justifyContent(FlexAlign.Start)
  }

  build() {
    Row({ space: this.compact ? 3 : 4 }) {
      // Una Corda (passive)
      Column({ space: 1.5 }) {
        this.brassLever(false, false)
        Text(this.languageStore.text(this.language, 'native.pedal.unaCorda'))
          .fontSize(this.compact ? 8 : 8.5)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.theme().isDark ? '#ADCABA8E' : '#D16B5A3E')
          .maxLines(1)
      }
      .padding({ left: 2, right: 2 })
      .opacity(this.theme().isDark ? 0.78 : 0.88)

      // Sostenuto (passive)
      Column({ space: 1.5 }) {
        this.brassLever(false, false)
        Text(this.languageStore.text(this.language, 'native.pedal.sostenuto'))
          .fontSize(this.compact ? 8 : 8.5)
          .fontWeight(FontWeight.Medium)
          .fontColor(this.theme().isDark ? '#ADCABA8E' : '#D16B5A3E')
          .maxLines(1)
      }
      .padding({ left: 2, right: 2 })
      .opacity(this.theme().isDark ? 0.78 : 0.88)

      Column({ space: 1.5 }) {
        this.brassLever(this.effectiveActive(), this.effectiveActive())
        Text(this.languageStore.text(this.language, 'native.pedal.sustain'))
          .fontSize(this.compact ? 8 : 8.5)
          .fontWeight(this.effectiveActive() ? FontWeight.Bold : FontWeight.Medium)
          .fontColor(
            this.theme().isDark
              ? (this.effectiveActive() ? '#FDE68A' : '#EBEBD494')
              : (this.effectiveActive() ? '#8C5E08' : '#564324')
          )
          .maxLines(1)
      }
      .padding({ left: 3, right: 3, top: 1, bottom: 1 })
      .backgroundColor(
        this.effectiveActive()
          ? (this.theme().isDark ? '#38F59E0B' : '#38D4AF5A')
          : Color.Transparent
      )
      .border({
        width: this.effectiveActive() ? 0.8 : 0,
        color: this.theme().isDark ? '#ADFBBF24' : '#ADC69322',
        radius: 5
      })
      .id('pedalLyre.sustain')
      .accessibilityText(this.languageStore.text(this.language, 'ui.common.sustainPedal'))
      .onTouch((event: TouchEvent) => {
        if (event.type === TouchType.Down) {
          if (!this.isPressed) {
            this.isPressed = true;
            this.onManualPedalChange(true);
          }
        } else if (event.type === TouchType.Up || event.type === TouchType.Cancel) {
          if (this.isPressed) {
            this.isPressed = false;
            this.onManualPedalChange(false);
          }
        }
      })
    }
    .height(this.compact ? 30 : 34)
    .padding({ left: this.compact ? 5 : 6, right: this.compact ? 5 : 6, top: 2, bottom: 2 })
    .alignItems(VerticalAlign.Center)
    .linearGradient({
      direction: GradientDirection.Bottom,
      colors: this.theme().isDark
        ? [['#F5161410', 0.0], ['#FA09090B', 1.0]]
        : [['#F5F8F3E8', 0.0], ['#FAEDE5D5', 1.0]]
    })
    .border({
      width: this.effectiveActive() ? 1 : 0.8,
      color: this.effectiveActive()
        ? (this.theme().isDark ? '#ADF5C85B' : '#B8C69322')
        : (this.theme().isDark ? '#47D4AF5A' : '#5CB89B62'),
      radius: 9
    })
    .shadow({
      radius: this.effectiveActive() ? 8 : 3,
      color: this.effectiveActive() ? '#47F59E0B' : '#26000000',
      offsetX: 0,
      offsetY: 1
    })
    .id('pedalLyre')
    .accessibilityText(this.languageStore.text(this.language, 'ui.pedalWidget.ariaLabel'))
  }
}
