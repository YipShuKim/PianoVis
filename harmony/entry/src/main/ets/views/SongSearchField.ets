import { inputMethod } from '@kit.IMEKit';
import { AppLanguage, AppLanguageStore } from '../app/AppLanguage';
import { PianoTheme, resolvePianoTheme } from '../app/Theme';
import { UiIcon } from './UiIcons';

export class SongSearchController {
  private editing: boolean = false;
  private textInputController: TextInputController = new TextInputController();
  private endEditingListeners: Array<() => void> = [];

  get isEditing(): boolean {
    return this.editing;
  }

  setEditing(active: boolean): void {
    this.editing = active;
  }

  getInputController(): TextInputController {
    return this.textInputController;
  }

  registerEndEditingListener(fn: () => void): void {
    if (this.endEditingListeners.indexOf(fn) < 0) {
      this.endEditingListeners.push(fn);
    }
  }

  unregisterEndEditingListener(fn: () => void): void {
    const idx = this.endEditingListeners.indexOf(fn);
    if (idx >= 0) {
      this.endEditingListeners.splice(idx, 1);
    }
  }

  endEditing(): void {
    this.textInputController.stopEditing();
    try {
      inputMethod.getController().stopInputSession();
    } catch {
      // Safe fallback on headless emulators where IME controller may be inactive.
    }
    try {
      focusControl.requestFocus('pianoVisRootFocusSink');
    } catch {
      // Safe fallback if sink is not mounted yet.
    }
    this.editing = false;
    for (let i = 0; i < this.endEditingListeners.length; i++) {
      this.endEditingListeners[i]();
    }
  }
}

@Component
export struct SongSearchField {
  @Prop isDarkMode: boolean = true;
  @Prop language: AppLanguage = AppLanguage.SimplifiedChinese;
  @Prop @Watch('onExternalQueryChanged') confirmedQuery: string = '';
  @Prop placeholderKey: string = 'ui.home.searchPlaceholder';
  @Prop fieldId: string = 'songSearchField';
  @Prop compact: boolean = false;
  languageStore: AppLanguageStore = new AppLanguageStore();
  controller: SongSearchController = new SongSearchController();
  onQueryCommit: (query: string) => void = () => {};

  @State private draftText: string = '';
  private debounceTimerId: number = -1;
  private isImeComposing: boolean = false;
  private readonly onDismissListener: () => void = () => {
    this.cancelPendingDebounce();
    this.isImeComposing = false;
    // Preserve confirmed query text when scroll dismisses keyboard.
    this.draftText = this.confirmedQuery;
  };

  aboutToAppear(): void {
    this.draftText = this.confirmedQuery;
    this.controller.registerEndEditingListener(this.onDismissListener);
  }

  aboutToDisappear(): void {
    this.cancelPendingDebounce();
    this.controller.unregisterEndEditingListener(this.onDismissListener);
  }

  private theme(): PianoTheme {
    return resolvePianoTheme(this.isDarkMode);
  }

  private onExternalQueryChanged(): void {
    if (this.draftText !== this.confirmedQuery && !this.controller.isEditing) {
      this.draftText = this.confirmedQuery;
    }
  }

  private cancelPendingDebounce(): void {
    if (this.debounceTimerId !== -1) {
      clearTimeout(this.debounceTimerId);
      this.debounceTimerId = -1;
    }
  }

  private scheduleCommit(nextValue: string): void {
    this.cancelPendingDebounce();
    if (nextValue.length === 0) {
      this.onQueryCommit('');
      return;
    }
    this.debounceTimerId = setTimeout(() => {
      this.debounceTimerId = -1;
      if (this.draftText !== this.confirmedQuery) {
        this.onQueryCommit(this.draftText);
      }
    }, 150);
  }

  build() {
    Row({ space: 7 }) {
      UiIcon({
        iconName: 'search',
        iconSize: this.compact ? 14 : 15,
        iconColor: this.theme().gold,
        strokeWidth: 2
      })

      TextInput({
        text: this.draftText,
        placeholder: this.languageStore.text(this.language, this.placeholderKey),
        controller: this.controller.getInputController()
      })
        .layoutWeight(1)
        .height(this.compact ? 32 : 36)
        .fontSize(this.compact ? 13 : 14)
        .fontColor(this.theme().textPrimary)
        .placeholderColor(this.theme().textMuted)
        .caretColor(this.theme().goldBright)
        .backgroundColor(Color.Transparent)
        .padding({ left: 0, right: 0, top: 0, bottom: 0 })
        .enterKeyType(EnterKeyType.Search)
        .id(this.fieldId)
        .onFocus(() => {
          this.controller.setEditing(true);
        })
        .onBlur(() => {
          this.controller.setEditing(false);
          this.cancelPendingDebounce();
          // Guard against committing raw unfinished IME composition text on blur.
          if (this.isImeComposing) {
            this.isImeComposing = false;
            this.draftText = this.confirmedQuery;
            return;
          }
          if (this.draftText !== this.confirmedQuery) {
            this.draftText = this.confirmedQuery;
          }
        })
        .onChange((value: string, previewText?: PreviewText) => {
          const composing = previewText !== undefined && previewText.value.length > 0;
          this.isImeComposing = composing;
          this.draftText = value;
          if (composing) {
            this.cancelPendingDebounce();
            return;
          }
          this.scheduleCommit(value);
        })
        .onSubmit((_enterKey: EnterKeyType) => {
          this.isImeComposing = false;
          this.cancelPendingDebounce();
          this.onQueryCommit(this.draftText);
          this.controller.endEditing();
        })

      if (this.draftText.length > 0) {
        Button({ type: ButtonType.Normal }) {
          UiIcon({
            iconName: 'close',
            iconSize: 12,
            iconColor: this.theme().textMuted,
            strokeWidth: 2.2
          })
        }
        .width(24)
        .height(24)
        .padding(0)
        .backgroundColor(this.theme().surfaceHover)
        .borderRadius(12)
        .id(`${this.fieldId}.clear`)
        .accessibilityText(this.languageStore.text(this.language, 'ui.home.clearSearch'))
        .onClick(() => {
          this.cancelPendingDebounce();
          this.draftText = '';
          this.onQueryCommit('');
        })
      }
    }
    .width('100%')
    .height(this.compact ? 36 : 40)
    .padding({ left: 12, right: 10 })
    .backgroundColor(this.theme().surface)
    .border({
      width: 1,
      color: this.theme().borderHairline,
      radius: this.compact ? 11 : 12
    })
  }
}
