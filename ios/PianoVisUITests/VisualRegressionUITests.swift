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

    private func captureHome(_ name: String, width: CGFloat? = nil) async throws {
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launchArguments = ["-pianovis.lang.v1", "zh", "-pianovis.theme.v1", "dark",
                               "-pianovis.favorites.v1", "(fur-elise,canon-in-d,beg-little-star,turkish-march,chopin-nocturne,happy-birthday,ode-to-joy)"]
        app.launch()
        defer { app.terminate() }
        let favorites = app.buttons["openFavorites"].firstMatch
        XCTAssertTrue(favorites.waitForExistence(timeout: 10))
        try await capture(name + "_top")
        guard let width else {
            XCTAssertEqual(favorites.frame.midX, app.frame.midX, accuracy: 1)
            return
        }
        XCTAssertEqual(favorites.frame.midX, width / 2, accuracy: 1)
        XCTAssertGreaterThanOrEqual(favorites.frame.width, width - 36)
        let statusBottom: CGFloat = width == 466 ? 174 : (width == 951 ? 124 : 82)
        XCTAssertGreaterThanOrEqual(favorites.frame.minY, statusBottom)
        favorites.tap()
        let back = app.buttons["songNavigationBack"].firstMatch
        XCTAssertTrue(back.waitForExistence(timeout: 8))
        let first = app.buttons["favoriteTrack.fur-elise"].firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 8))
        XCTAssertLessThan(back.frame.maxY, first.frame.minY)
        XCTAssertGreaterThanOrEqual(first.frame.minY, statusBottom)
        try await capture(name + "_favorites")
        if width == 466 {
            app.swipeUp()
            XCTAssertTrue(app.buttons["favoriteTrack.ode-to-joy"].firstMatch.isHittable)
            try await capture(name + "_favorites_bottom")
        }
        back.tap()
        app.swipeUp()
        try await capture(name + "_mid")
        XCTAssertFalse(favorites.isHittable)
    }

    func testDuoHome() async throws {
        continueAfterFailure = false
        let device = XCUIDevice.shared
        guard let hinge = device.hinge else { throw XCTSkip("需要折叠屏") }
        let orientation = device.orientation
        defer { hinge.angle = 0 }
        defer { device.orientation = orientation }
        device.orientation = .portrait
        hinge.angle = 0
        try await captureHome("duo_folded", width: 466)
        hinge.angle = .pi
        try await Task.sleep(nanoseconds: 1_200_000_000)
        try await captureHome("duo_unfolded_landscape", width: 951)
        device.orientation = .landscapeLeft
        try await captureHome("duo_unfolded_portrait", width: 669)
    }

    func testCatalogEnd() async throws {
        continueAfterFailure = false
        let device = XCUIDevice.shared
        guard let hinge = device.hinge else { throw XCTSkip("需要折叠屏") }
        let orientation = device.orientation
        defer { hinge.angle = 0 }
        defer { device.orientation = orientation }
        device.orientation = .portrait
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launchArguments = ["-pianovis.lang.v1", "zh", "-pianovis.theme.v1", "dark"]
        for folded in [true, false] {
            hinge.angle = folded ? 0 : .pi
            try await Task.sleep(nanoseconds: 1_200_000_000)
            app.launch()
            defer { app.terminate() }
            let category = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '启蒙'")).firstMatch
            XCTAssertTrue(category.waitForExistence(timeout: 12))
            category.tap()
            let last = app.buttons["libraryTrack.beg-world-turk-tired"].firstMatch
            for _ in 0..<14 {
                app.swipeUp(velocity: .fast)
                try await Task.sleep(nanoseconds: 550_000_000)
                if last.exists && last.isHittable { break }
            }
            XCTAssertTrue(last.isHittable)
            app.swipeUp()
            try await capture(folded ? "duo_folded_bottom" : "duo_unfolded_landscape_bottom")
            XCTAssertTrue(category.isHittable)
            XCTAssertLessThanOrEqual(last.frame.maxY, folded ? 644 : 635)
        }
    }

    func testPhoneHome() async throws {
        continueAfterFailure = false
        let device = XCUIDevice.shared
        guard device.hinge == nil else { throw XCTSkip("需要普通手机") }
        let orientation = device.orientation
        defer { device.orientation = orientation }
        device.orientation = .portrait
        try await captureHome("iphone17_portrait")
        device.orientation = .landscapeLeft
        try await captureHome("iphone17_landscape")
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
