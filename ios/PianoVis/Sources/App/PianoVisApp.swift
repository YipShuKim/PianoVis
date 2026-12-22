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
    @StateObject private var appVM = AppViewModel()
    @Environment(\.scenePhase) private var scenePhase

    @ViewBuilder
    private var rootContent: some View {
        Group {
            if let song = appVM.selectedSong {
                VisualizerView(
                    song: song,
                    appVM: appVM,
                    initialSeekBeat: appVM.pendingSeekBeat
                ) {
                    appVM.closeVisualizer()
                }
                .transition(.opacity.combined(with: .scale(scale: 0.99)))
            } else {
                HomeView(appVM: appVM)
                    .transition(.opacity)
            }
        }
        .environment(\.pianoTheme, appVM.theme)
        .preferredColorScheme(appVM.theme.colorScheme)
        .animation(.easeInOut(duration: 0.24), value: appVM.selectedSong?.id)
        .onAppear {
            appVM.handleLaunchArguments()
            OrientationManager.shared.refreshCurrentOrientation()
        }
        .onOpenURL { url in
            appVM.importMidiFile(from: url)
        }
        .onChange(of: scenePhase) { phase in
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
