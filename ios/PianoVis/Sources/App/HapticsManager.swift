import UIKit

@MainActor
enum HapticsManager {
    private static let lightGenerator = UIImpactFeedbackGenerator(style: .light)
    private static let mediumGenerator = UIImpactFeedbackGenerator(style: .medium)
    private static let selectionGenerator = UISelectionFeedbackGenerator()

    static func light() {
        lightGenerator.prepare()
        lightGenerator.impactOccurred(intensity: 0.65)
    }

    static func medium() {
        mediumGenerator.prepare()
        mediumGenerator.impactOccurred(intensity: 0.8)
    }

    static func softKey(velocity: Double = 0.7) {
        let intensity = CGFloat(max(0.25, min(0.85, velocity)))
        lightGenerator.impactOccurred(intensity: intensity)
    }

    static func selection() {
        selectionGenerator.prepare()
        selectionGenerator.selectionChanged()
    }
}
