import { AbilityConstant, Configuration, ConfigurationConstant, UIAbility, Want } from '@kit.AbilityKit';
import { display, window } from '@kit.ArkUI';
import { deviceInfo } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { CreaseRectVp, EdgeInsetsVp } from '../app/AdaptiveLayoutMetrics';
import { detectSystemLanguage, normalizeAppLanguage } from '../app/AppLanguage';

const LOG_DOMAIN = 0x0001;
const LOG_TAG = 'PianoVisAbility';

export default class EntryAbility extends UIAbility {
  private mainWindow?: window.Window;
  private foldListener?: Callback<display.FoldStatus>;
  private avoidAreaListener?: Callback<window.AvoidAreaOptions>;
  private windowSizeListener?: Callback<window.Size>;

  onCreate(want: Want, _launchParam: AbilityConstant.LaunchParam): void {
    this.syncWantParameters(want);
    this.syncConfiguration(this.context.config);
    AppStorage.setOrCreate('isAppInForeground', true);
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onCreate');
  }

  onNewWant(want: Want, _launchParam: AbilityConstant.LaunchParam): void {
    this.syncWantParameters(want);
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onNewWant');
  }

  onConfigurationUpdate(newConfig: Configuration): void {
    this.syncConfiguration(newConfig);
    this.applySystemBarStyle();
    if (this.mainWindow !== undefined) {
      this.updateWindowSize(this.mainWindow);
      this.updateSafeAreaInsets(this.mainWindow);
      this.updateFoldState();
    }
  }

  onWindowStageCreate(windowStage: window.WindowStage): void {
    windowStage.getMainWindow((err, win) => {
      if (err && err.code !== 0) {
        hilog.error(LOG_DOMAIN, LOG_TAG, 'Failed to get main window: %{public}s', JSON.stringify(err));
        return;
      }
      this.mainWindow = win;
      this.configureEdgeToEdge(win);
      this.updateWindowSize(win);
      this.updateSafeAreaInsets(win);
      this.updateFoldState();
      this.registerWindowListeners(win);
      this.registerFoldListener();
    });

    windowStage.loadContent('pages/Index', (err) => {
      if (err && err.code !== 0) {
        hilog.error(LOG_DOMAIN, LOG_TAG, 'Failed to load Index page: %{public}s', JSON.stringify(err));
      }
    });
  }

  onWindowStageDestroy(): void {
    this.unregisterWindowListeners();
    this.unregisterFoldListener();
    this.mainWindow = undefined;
  }

  onForeground(): void {
    AppStorage.setOrCreate('isAppInForeground', true);
    this.updateFoldState();
    if (this.mainWindow !== undefined) {
      this.updateWindowSize(this.mainWindow);
      this.updateSafeAreaInsets(this.mainWindow);
    }
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onForeground');
  }

  onBackground(): void {
    AppStorage.setOrCreate('isAppInForeground', false);
    hilog.info(LOG_DOMAIN, LOG_TAG, 'EntryAbility onBackground');
  }

  async setPreferredOrientation(orientation: window.Orientation): Promise<void> {
    if (this.mainWindow === undefined || deviceInfo.deviceType === '2in1') {
      return;
    }
    try {
      await this.mainWindow.setPreferredOrientation(orientation);
    } catch (err) {
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'setPreferredOrientation failed: %{public}s', JSON.stringify(err));
    }
  }

  private syncWantParameters(want: Want): void {
    const params = want.parameters;
    let testMuted = false;
    if (params !== undefined) {
      const rawValue: Object | undefined = params['pianovisTestMuted'] as Object | undefined;
      if (typeof rawValue === 'boolean') {
        testMuted = rawValue;
      } else if (typeof rawValue === 'string') {
        const lower = rawValue.trim().toLowerCase();
        testMuted = lower === 'true' || lower === '1';
      } else if (typeof rawValue === 'number') {
        testMuted = rawValue !== 0;
      }
    }
    AppStorage.setOrCreate('pianovisTestMuted', testMuted);

    if (want.uri !== undefined && want.uri.length > 0) {
      AppStorage.setOrCreate('pendingImportUri', want.uri);
    }
  }

  private syncConfiguration(config: Configuration): void {
    const isDark = config.colorMode !== ConfigurationConstant.ColorMode.COLOR_MODE_LIGHT;
    AppStorage.setOrCreate('isDarkMode', isDark);

    const detected = normalizeAppLanguage(config.language) ?? detectSystemLanguage();
    AppStorage.setOrCreate('appLanguage', detected);
  }

  private configureEdgeToEdge(win: window.Window): void {
    win.setWindowLayoutFullScreen(true).then(() => {
      this.updateWindowSize(win);
      this.updateSafeAreaInsets(win);
    }).catch((err: Object) => {
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'setWindowLayoutFullScreen failed: %{public}s', JSON.stringify(err));
    });
    if (deviceInfo.deviceType !== '2in1') {
      win.setWindowSystemBarEnable(['status', 'navigation']).catch((err: Object) => {
        hilog.warn(LOG_DOMAIN, LOG_TAG, 'setWindowSystemBarEnable failed: %{public}s', JSON.stringify(err));
      });
    }
    this.applySystemBarStyle();
  }

  private applySystemBarStyle(): void {
    if (this.mainWindow === undefined || deviceInfo.deviceType === '2in1') {
      return;
    }
    const isDark = AppStorage.get<boolean>('isDarkMode') ?? true;
    const barProps: window.SystemBarProperties = {
      statusBarColor: '#00000000',
      navigationBarColor: '#00000000',
      statusBarContentColor: isDark ? '#F6F2E9' : '#1B1813',
      navigationBarContentColor: isDark ? '#F6F2E9' : '#1B1813'
    };
    this.mainWindow.setWindowSystemBarProperties(barProps).catch((err: Object) => {
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'setWindowSystemBarProperties failed: %{public}s', JSON.stringify(err));
    });
  }

  private updateWindowSize(win: window.Window): void {
    try {
      const rect = win.getWindowProperties().windowRect;
      AppStorage.setOrCreate('viewportWidthVp', this.pxToVpSafe(rect.width));
      AppStorage.setOrCreate('viewportHeightVp', this.pxToVpSafe(rect.height));
    } catch (err) {
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'Failed to query window size: %{public}s', JSON.stringify(err));
    }
  }

  private updateSafeAreaInsets(win: window.Window): void {
    // [1] One unsupported area must not discard the other three edges.
    const insets: EdgeInsetsVp = { top: 0, bottom: 0, left: 0, right: 0 };
    const types = [window.AvoidAreaType.TYPE_SYSTEM, window.AvoidAreaType.TYPE_CUTOUT,
      window.AvoidAreaType.TYPE_NAVIGATION_INDICATOR];
    for (const type of types) {
      try {
        const area = win.getWindowAvoidArea(type);
        insets.top = Math.max(insets.top, area.topRect.height);
        insets.bottom = Math.max(insets.bottom, area.bottomRect.height);
        insets.left = Math.max(insets.left, area.leftRect.width);
        insets.right = Math.max(insets.right, area.rightRect.width);
      } catch (err) {
        hilog.warn(LOG_DOMAIN, LOG_TAG, 'Failed to query avoid area: %{public}s', JSON.stringify(err));
      }
    }
    const safe: EdgeInsetsVp = {
      top: Math.ceil(this.pxToVpSafe(insets.top)), bottom: Math.ceil(this.pxToVpSafe(insets.bottom)),
      left: Math.ceil(this.pxToVpSafe(insets.left)), right: Math.ceil(this.pxToVpSafe(insets.right))
    };
    AppStorage.setOrCreate('safeAreaInsetsVp', safe);
  }

  private updateFoldState(): void {
    let status: display.FoldStatus = display.FoldStatus.FOLD_STATUS_UNKNOWN;
    let creases: CreaseRectVp[] = [];
    try {
      status = display.getFoldStatus();
    } catch {
      status = display.FoldStatus.FOLD_STATUS_UNKNOWN;
    }
    try {
      const region = display.getCurrentFoldCreaseRegion();
      creases = region.creaseRects.map((rect: display.Rect): CreaseRectVp => {
        return {
          left: this.pxToVpSafe(rect.left),
          top: this.pxToVpSafe(rect.top),
          width: this.pxToVpSafe(rect.width),
          height: this.pxToVpSafe(rect.height)
        };
      });
    } catch {
      creases = [];
    }
    AppStorage.setOrCreate('foldStatus', status);
    AppStorage.setOrCreate('creaseRectsVp', creases);
  }

  private registerWindowListeners(win: window.Window): void {
    this.avoidAreaListener = () => {
      this.updateSafeAreaInsets(win);
    };
    this.windowSizeListener = (size: window.Size) => {
      AppStorage.setOrCreate('viewportWidthVp', this.pxToVpSafe(size.width));
      AppStorage.setOrCreate('viewportHeightVp', this.pxToVpSafe(size.height));
      this.updateSafeAreaInsets(win);
      this.updateFoldState();
    };
    try {
      win.on('avoidAreaChange', this.avoidAreaListener);
      win.on('windowSizeChange', this.windowSizeListener);
    } catch (err) {
      hilog.warn(LOG_DOMAIN, LOG_TAG, 'Failed to register window listeners: %{public}s', JSON.stringify(err));
    }
  }

  private unregisterWindowListeners(): void {
    if (this.mainWindow === undefined) {
      return;
    }
    try {
      if (this.avoidAreaListener !== undefined) {
        this.mainWindow.off('avoidAreaChange', this.avoidAreaListener);
      }
      if (this.windowSizeListener !== undefined) {
        this.mainWindow.off('windowSizeChange', this.windowSizeListener);
      }
    } catch {
      // Ignore listener teardown failures during window destruction.
    }
    this.avoidAreaListener = undefined;
    this.windowSizeListener = undefined;
  }

  private registerFoldListener(): void {
    this.foldListener = (status: display.FoldStatus) => {
      AppStorage.setOrCreate('foldStatus', status);
      this.updateFoldState();
    };
    try {
      display.on('foldStatusChange', this.foldListener);
    } catch {
      this.foldListener = undefined;
    }
  }

  private unregisterFoldListener(): void {
    if (this.foldListener === undefined) {
      return;
    }
    try {
      display.off('foldStatusChange', this.foldListener);
    } catch {
      // Ignore fold listener teardown failures.
    }
    this.foldListener = undefined;
  }

  private pxToVpSafe(px: number): number {
    if (px <= 0) {
      return 0;
    }
    try {
      const defaultDisplay = display.getDefaultDisplaySync();
      const ratio = defaultDisplay.densityPixels > 0 ? defaultDisplay.densityPixels : 1;
      return px / ratio;
    } catch {
      return px;
    }
  }
}
