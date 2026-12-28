import XCTest

// Generate with ios/scripts/generate_xcodeproj.py --ui-tests. Run the
// PianoVisUITests scheme in ios/build/PianoVis.xcodeproj with a software keyboard.
@MainActor
final class KeyboardScrollTests: XCTestCase {
    func testBrowseLibrary() async throws {
        try await checkSearch(playlist: false)
    }

    func testBrowsePlaylist() async throws {
        try await checkSearch(playlist: true)
    }

    private func checkSearch(playlist: Bool) async throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        if playlist {
            app.launchArguments = ["-demoSong", "la-campanella", "-demoSeekBeat", "0", "-demoOpenPlaylist"]
        }
        app.launch()
        defer { app.terminate() }
        if playlist {
            XCTAssertTrue(app.navigationBars.firstMatch.waitForExistence(timeout: 12))
        }
        let field = playlist
            ? app.textFields.matching(NSPredicate(format: "placeholderValue CONTAINS '当前列表' OR placeholderValue CONTAINS[c] 'playlist'")).firstMatch
            : app.textFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 8))
        field.tap()
        let keyboard = app.keyboards.firstMatch
        XCTAssertTrue(keyboard.waitForExistence(timeout: 5), "Enable the software keyboard before testing.")
        field.typeText("Chopin")
        let prefix = playlist ? "queueTrack." : "libraryTrack."
        let tracks = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", prefix))
        let composer = NSPredicate(format: "label CONTAINS[c] 'Chopin' OR label CONTAINS '肖邦'")
        let matches = tracks.matching(composer)
        XCTAssertTrue(tracks.matching(NSCompoundPredicate(notPredicateWithSubpredicate: composer))
            .firstMatch.waitForNonExistence(timeout: 5))
        XCTAssertTrue(matches.firstMatch.waitForExistence(timeout: 5))
        func visibleTrack() throws -> XCUIElement {
            try XCTUnwrap(matches.allElementsBoundByIndex.first { $0.isHittable })
        }
        let first = try visibleTrack()
        let label = first.label
        let oldY = first.frame.minY
        let available = keyboard.frame.minY - field.frame.maxY
        let bottomMargin = min(85, max(20, available * 0.22))
        let topMargin = min(35, max(12, available * 0.12))
        let bottom = keyboard.frame.minY - bottomMargin
        let distance = min(155, bottom - field.frame.maxY - topMargin)
        XCTAssertGreaterThan(distance, 55)
        let start = app.coordinate(withNormalizedOffset: .zero)
            .withOffset(CGVector(dx: first.frame.midX, dy: bottom))
        let end = start.withOffset(CGVector(dx: 0, dy: -distance))
        capture("before-drag")
        start.press(forDuration: 0.05, thenDragTo: end, withVelocity: .default, thenHoldForDuration: 0.15)
        let hidden = keyboard.waitForNonExistence(timeout: 3)
        capture("after-drag")
        XCTAssertTrue(hidden, "The first upward drag should hide the keyboard.")
        XCTAssertEqual(field.value as? String, "Chopin")
        let moved = try visibleTrack()
        XCTAssertTrue(moved.label != label || moved.frame.minY < oldY - 15, "The list must scroll on the first drag.")

        field.tap()
        XCTAssertTrue(keyboard.waitForExistence(timeout: 5))
        let track = try visibleTrack()
        let songID = track.identifier.dropFirst(prefix.count)
        track.tap()
        XCTAssertTrue(keyboard.waitForNonExistence(timeout: 3))
        let title = app.staticTexts["playingTrack.\(songID)"]
        XCTAssertTrue(title.waitForExistence(timeout: 5))
        XCTAssertTrue(title.isHittable)
        // Check after both the 250 ms track switch and the 500 ms initial delay.
        try await Task.sleep(nanoseconds: 600_000_000)
        let play = app.buttons.matching(NSPredicate(format: "label == '播放' OR label == 'Play'")).firstMatch
        XCTAssertTrue(play.isHittable)
        capture("after-selection")
    }

    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
