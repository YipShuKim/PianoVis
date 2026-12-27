import XCTest

@MainActor
final class VisualRegressionUITests: XCTestCase {
    private let app = XCUIApplication()

    private func capture(_ name: String) async throws {
        // 等待 SwiftUI 的模式切换和图层缩放结束。
        try await Task.sleep(nanoseconds: 650_000_000)
        let attachment = XCTAttachment(data: XCUIScreen.main.screenshot().pngRepresentation,
                                       uniformTypeIdentifier: "public.png")
        attachment.name = "pv-" + name + ".png"
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func button(_ name: String) -> XCUIElement {
        let element = app.buttons[name].firstMatch
        XCTAssertTrue(element.waitForExistence(timeout: 8), "找不到按钮 \(name)")
        XCTAssertTrue(element.wait(for: \.isHittable, toEqual: true, timeout: 5), "无法点击 \(name)")
        XCTAssertTrue(app.frame.insetBy(dx: -1, dy: -1).contains(element.frame), "\(name) 超出屏幕")
        return element
    }

    private func checkPaused() {
        let play = button(app.buttons["duoRail.playPause"].exists ? "duoRail.playPause" : "Play")
        XCTAssertEqual(play.label, "Play", "静音测试进入曲目后应保持暂停")
    }

    func testLibraryToSheetAndFavorites() async throws {
        continueAfterFailure = false
        let device = XCUIDevice.shared
        let hinge: XCUIHinge? = device.hinge
        let originalAngle = hinge?.angle
        let originalOrientation = device.orientation
        if let hinge { hinge.angle = 0 } else { device.orientation = .portrait }
        defer {
            app.terminate()
            if let originalAngle { hinge?.angle = originalAngle } else { device.orientation = originalOrientation }
        }
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launchArguments = ["-pianovis.lang.v1", "en", "-pianovis.theme.v1", "dark"]
        app.launch()
        let first = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'libraryTrack.'")).firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 15))
        let id = String(first.identifier.dropFirst("libraryTrack.".count))
        try await capture("01-home-dark")
        first.tap()
        let current = app.staticTexts["playingTrack." + id]
        XCTAssertTrue(current.waitForExistence(timeout: 12))
        try await capture("02-stage-dark")
        checkPaused()
        button("Sheet").tap()
        try await capture("03-sheet-dark")
        button("player.toggleTheme").tap()
        try await capture("04-sheet-light")
        button("player.toggleTheme").tap()
        try await capture("05-sheet-dark")
        if let hinge {
            let width = app.frame.width
            hinge.angle = .pi
            try await Task.sleep(nanoseconds: 1_200_000_000)
            try await capture("06-sheet-dark-expanded")
            XCTAssertGreaterThan(app.frame.width, width)
            hinge.angle = 0
            try await capture("07-sheet-dark-folded")
            XCTAssertEqual(app.frame.width, width, accuracy: 2)
        } else {
            device.orientation = .landscapeLeft
            try await capture("06-sheet-dark-landscape")
            XCTAssertGreaterThan(app.frame.width, app.frame.height)
            device.orientation = .portrait
            try await capture("07-sheet-dark-portrait")
        }
        button(app.buttons["duoRail.next"].exists ? "duoRail.next" : "Next track").tap()
        XCTAssertTrue(current.waitForNonExistence(timeout: 10))
        let playing = app.staticTexts.matching(NSPredicate(format: "identifier BEGINSWITH 'playingTrack.'")).firstMatch
        XCTAssertTrue(playing.waitForExistence(timeout: 10))
        let nextID = String(playing.identifier.dropFirst("playingTrack.".count))
        XCTAssertNotEqual(nextID, id)
        try await capture("08-sheet-dark-next")
        checkPaused()
        button(app.buttons["duoRail.favorite"].exists ? "duoRail.favorite" : "controlBar.favorite").tap()
        button(app.buttons["duoRail.songInfo"].exists ? "duoRail.songInfo" : "Song Info").tap()
        let composer = button("openComposerSongs")
        try await capture("09-info")
        composer.tap()
        XCTAssertTrue(app.buttons["composerTrack." + nextID].waitForExistence(timeout: 8))
        try await capture("10-composer")
        button("songNavigationBack").tap()
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        button("songNavigationBack").tap()
        button("Back to Library").tap()
        button("openFavorites").tap()
        XCTAssertTrue(app.buttons["favoriteTrack." + nextID].waitForExistence(timeout: 8))
        try await capture("11-favorites")
    }
}
