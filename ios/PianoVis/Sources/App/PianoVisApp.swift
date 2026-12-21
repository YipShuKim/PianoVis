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

#if DEBUG
private struct DemoViewportOverride {
    let size: CGSize
    let safeInsets: EdgeInsets

    static func parseFromLaunchArguments() -> DemoViewportOverride? {
        let args = ProcessInfo.processInfo.arguments
        var parsedSize: CGSize?
        var parsedInsets = EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 0)

        var idx = 0
        while idx < args.count {
            let arg = args[idx]
            if arg == "-demoViewport", idx + 1 < args.count {
                let raw = args[idx + 1]
                    .trimmingCharacters(in: .whitespacesAndNewlines)
                    .lowercased()
                let parts = raw.split(separator: "x")
                if parts.count == 2,
                   let width = Double(parts[0]),
                   let height = Double(parts[1]),
                   width >= 200,
                   height >= 200 {
                    parsedSize = CGSize(width: width, height: height)
                }
                idx += 2
                continue
            }
            if arg == "-demoSafeInsets", idx + 1 < args.count {
                let raw = args[idx + 1].trimmingCharacters(in: .whitespacesAndNewlines)
                let values = raw
                    .split(separator: ",")
                    .compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
                if values.count == 4 {
                    parsedInsets = EdgeInsets(
                        top: max(0, values[0]),
                        leading: max(0, values[1]),
                        bottom: max(0, values[2]),
                        trailing: max(0, values[3])
                    )
                }
                idx += 2
                continue
            }
            idx += 1
        }

        guard let size = parsedSize else { return nil }
        return DemoViewportOverride(size: size, safeInsets: parsedInsets)
    }
}

private struct DemoViewportWrapper<Content: View>: View {
    let override: DemoViewportOverride
    @ViewBuilder let content: () -> Content

    var body: some View {
        ZStack {
            Color.black
            insetContent
                .frame(width: override.size.width, height: override.size.height)
                .clipped()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.black)
        .ignoresSafeArea()
    }

    @ViewBuilder
    private var insetContent: some View {
        content()
            .safeAreaInset(edge: .top, spacing: 0) {
                if override.safeInsets.top > 0 {
                    Color.clear.frame(height: override.safeInsets.top)
                }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if override.safeInsets.bottom > 0 {
                    Color.clear.frame(height: override.safeInsets.bottom)
                }
            }
            .safeAreaInset(edge: .leading, spacing: 0) {
                if override.safeInsets.leading > 0 {
                    Color.clear.frame(width: override.safeInsets.leading)
                }
            }
            .safeAreaInset(edge: .trailing, spacing: 0) {
                if override.safeInsets.trailing > 0 {
                    Color.clear.frame(width: override.safeInsets.trailing)
                }
            }
    }
}
#endif

@main
struct PianoVisApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var appVM = AppViewModel()
    @Environment(\.scenePhase) private var scenePhase
    #if DEBUG
    private let demoViewportOverride = DemoViewportOverride.parseFromLaunchArguments()
    #endif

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
        .onChange(of: scenePhase) { phase in
            if phase == .active {
                OrientationManager.shared.reapplyGeometryIfNeeded()
                OrientationManager.shared.refreshCurrentOrientation()
            }
        }
    }

    var body: some Scene {
        WindowGroup {
            #if DEBUG
            if let demoViewportOverride {
                DemoViewportWrapper(override: demoViewportOverride) {
                    rootContent
                }
            } else {
                rootContent
            }
            #else
            rootContent
            #endif
        }
    }
}
