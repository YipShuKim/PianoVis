import SwiftUI
import UIKit

final class AppDelegate: NSObject, UIApplicationDelegate {
    static var orientationLock: UIInterfaceOrientationMask = AppDelegate.initialOrientationLock()

    private static func initialOrientationLock() -> UIInterfaceOrientationMask {
        let isPad = UIDevice.current.userInterfaceIdiom == .pad
        if let launchMode = OrientationManager.parseLaunchOrientationMode() {
            return OrientationManager.mask(for: launchMode, isPad: isPad)
        }
        return isPad ? .all : .allButUpsideDown
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        AppDelegate.orientationLock
    }
}

@main
struct PianoVisApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var appVM = AppViewModel(defaults: launchDefaults)
    @Environment(\.scenePhase) private var scenePhase

    private static var launchDefaults: UserDefaults {
        #if DEBUG
        if PianoAudioEngine.isUIAutomation {
            return UserDefaults(suiteName: "pianovis.uitests.\(UUID())")!
        }
        #endif
        return .standard
    }

    @ViewBuilder
    private var rootContent: some View {
        ZStack {
            HomeView(appVM: appVM)
                .allowsHitTesting(appVM.selectedSong == nil)
                .accessibilityHidden(appVM.selectedSong != nil)

            if let song = appVM.selectedSong {
                VisualizerView(
                    song: song,
                    appVM: appVM,
                    initialSeekBeat: appVM.pendingSeekBeat
                ) {
                    appVM.closeVisualizer()
                }
                .transition(.opacity)
                .zIndex(1)
            }
        }
        .environmentObject(appVM)
        .environment(\.pianoTheme, appVM.theme)
        .environment(\.locale, appVM.language.locale)
        .preferredColorScheme(appVM.theme.colorScheme)
        .animation(.easeOut(duration: 0.16), value: appVM.selectedSong != nil)
        .onAppear {
            appVM.handleLaunchArguments()
            OrientationManager.shared.refreshCurrentOrientation()
        }
        .onOpenURL { url in
            appVM.handleIncomingURL(url)
        }
        .onChange(of: scenePhase) { phase in
            appVM.handleScenePhaseChange(phase)
            if phase == .active {
                OrientationManager.shared.reapplyGeometryIfNeeded()
                OrientationManager.shared.refreshCurrentOrientation()
            }
        }
    }

    var body: some Scene {
        WindowGroup {
            rootContent
        }
    }
}
