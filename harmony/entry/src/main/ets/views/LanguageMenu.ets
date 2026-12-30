import {
  ALL_APP_LANGUAGES,
  AppLanguage,
  AppLanguageStore,
  getLanguageNativeName
} from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme } from '../app/Theme';
import { UiIcon } from './UiIcons';

@Component
export struct LanguageMenu {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop buttonSize: number = 30;
  @Prop controlId: string = 'languageMenu';
  languageStore: AppLanguageStore = new AppLanguageStore();
  onSelectLanguage: (lang: AppLanguage) => void = () => {};

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private languages(): AppLanguage[] {
    const out: AppLanguage[] = [];
    for (let i = 0; i < ALL_APP_LANGUAGES.length; i++) {
      out.push(ALL_APP_LANGUAGES[i]);
    }
    return out;
  }

  @Builder
  private languageMenuBuilder() {
    Menu() {
      ForEach(this.languages(), (choice: AppLanguage) => {
        MenuItem({
          content: getLanguageNativeName(choice),
          labelInfo: choice === this.language ? '✓' : ''
        })
          .selected(choice === this.language)
          .contentFont({ size: 14, weight: choice === this.language ? FontWeight.Bold : FontWeight.Regular })
          .contentFontColor(choice === this.language ? this.theme().goldBright : this.theme().textPrimary)
          .labelFontColor(this.theme().goldBright)
          .id(`languageOption.${choice}`)
          .onClick(() => {
            this.onSelectLanguage(choice);
          })
      }, (choice: AppLanguage) => choice)
    }
    .backgroundColor(this.theme().backgroundElevated)
    .border({ width: 1, color: this.theme().borderHairline, radius: 12 })
  }

  build() {
    Button({ type: ButtonType.Normal }) {
      UiIcon({
        iconName: 'globe',
        iconSize: this.buttonSize >= 34 ? 16 : 14,
        iconColor: this.theme().textSecondary,
        strokeWidth: 1.9
      })
    }
    .width(this.buttonSize)
    .height(this.buttonSize)
    .padding(0)
    .backgroundColor(this.theme().surfaceHover)
    .border({
      width: 0.8,
      color: this.theme().borderHairline,
      radius: this.buttonSize >= 34 ? 9 : 8
    })
    .id(this.controlId)
    .accessibilityText(this.languageStore.text(this.language, 'ui.common.languageMenuAria'))
    .bindMenu(this.languageMenuBuilder())
  }
}
