import XCTest

@MainActor
final class FavoritesNavigationTests: XCTestCase {
    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    func testBrowseComposer() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launch()
        defer { app.terminate() }
        let first = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'libraryTrack.'")).firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 12))
        let songId = first.identifier.dropFirst("libraryTrack.".count)
        capture("home")
        first.tap()
        let info = app.buttons.matching(NSPredicate(format: "label == 'Song Info' OR label == '曲目详情'")).firstMatch
        XCTAssertTrue(info.waitForExistence(timeout: 8))
        info.tap()
        XCTAssertTrue(app.navigationBars.firstMatch.waitForExistence(timeout: 5))
        capture("song-info")
        let composer = app.buttons["openComposerSongs"]
        composer.tap()
        let current = app.buttons["composerTrack.\(songId)"]
        XCTAssertTrue(current.waitForExistence(timeout: 5))
        capture("composer")
        app.buttons["songNavigationBack"].firstMatch.tap()
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        composer.tap()
        XCTAssertTrue(current.waitForExistence(timeout: 5))
        current.tap()
        XCTAssertTrue(app.navigationBars.firstMatch.waitForNonExistence(timeout: 5))
        XCTAssertTrue(app.staticTexts["playingTrack.\(songId)"].isHittable)
        info.tap()
        composer.tap()
        XCTAssertTrue(current.waitForExistence(timeout: 5))
        let next = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'composerTrack.'"))
            .element(boundBy: 1)
        let nextId = next.identifier.dropFirst("composerTrack.".count)
        next.tap()
        XCTAssertTrue(app.staticTexts["playingTrack.\(nextId)"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.navigationBars.firstMatch.waitForNonExistence(timeout: 5))
    }

    func testFavoriteCardAndSearch() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launchArguments = ["-pianovis.lang.v1", "en", "-pianovis.theme.v1", "light"]
        app.launch()
        defer { app.terminate() }
        let first = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'libraryTrack.'")).firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: 10))
        let id = first.identifier.dropFirst("libraryTrack.".count)
        let heart = app.buttons["favorite.\(id)"].firstMatch
        XCTAssertEqual(heart.label, "Add to Favorites")
        heart.tap()
        XCTAssertTrue(app.buttons["previewTrack.\(id)"].waitForExistence(timeout: 5))
        capture("preview")
        app.buttons["openFavorites"].tap()
        let track = app.buttons["favoriteTrack.\(id)"]
        XCTAssertTrue(track.waitForExistence(timeout: 5))
        capture("favorites")
        let field = try XCTUnwrap(app.textFields.allElementsBoundByIndex.first(where: \.isHittable))
        field.tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 5))
        field.typeText("zzzz")
        XCTAssertTrue(track.waitForNonExistence(timeout: 5))
        app.buttons["Clear search"].tap()
        XCTAssertTrue(track.waitForExistence(timeout: 5))
        field.typeText("Beethoven")
        track.swipeUp()
        XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 3))
        XCTAssertEqual(field.value as? String, "Beethoven")
        let remove = app.buttons.matching(identifier: "favorite.\(id)").allElementsBoundByIndex
        try XCTUnwrap(remove.first(where: \.isHittable)).tap()
        XCTAssertTrue(track.waitForNonExistence(timeout: 5))
        app.buttons["songNavigationBack"].tap()
        XCTAssertTrue(app.navigationBars.firstMatch.waitForNonExistence(timeout: 5))
        heart.tap()
        app.buttons["openFavorites"].tap()
        XCTAssertTrue(track.waitForExistence(timeout: 5))
        let reopened = try XCTUnwrap(app.textFields.allElementsBoundByIndex.first(where: \.isHittable))
        let width = track.frame.width
        reopened.tap()
        reopened.typeText("Beethoven")
        capture("favorites-keyboard")
        XCTAssertEqual(track.frame.width, width, accuracy: 1)
        track.tap()
        XCTAssertTrue(app.staticTexts["playingTrack.\(id)"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.keyboards.firstMatch.waitForNonExistence(timeout: 3))
    }

    func testUnfoldedDuoRailAndBackButtons() throws {
        continueAfterFailure = false
        guard let hinge = XCUIDevice.shared.hinge else {
            throw XCTSkip("当前设备无铰链，仅在折叠屏模拟器验证")
        }
        hinge.angle = .pi
        defer { hinge.angle = 0 }

        let app = XCUIApplication()
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launchArguments = ["-demoSong", "twinkle-variations", "-demoMode", "sheet", "-demoSeekBeat", "12"]
        app.launch()
        defer { app.terminate() }

        let songInfo = app.buttons["duoRail.songInfo"]
        XCTAssertTrue(songInfo.waitForExistence(timeout: 12))
        XCTAssertTrue(app.buttons["duoRail.favorite"].exists)
        XCTAssertTrue(app.buttons["duoRail.previous"].exists)
        XCTAssertTrue(app.buttons["duoRail.playPause"].exists)
        XCTAssertTrue(app.buttons["duoRail.next"].exists)
        for railId in ["duoRail.songInfo", "duoRail.favorite", "duoRail.previous", "duoRail.playPause", "duoRail.next"] {
            XCTAssertGreaterThanOrEqual(app.buttons[railId].frame.minX, 850, "\(railId) should sit on right vertical rail")
        }
        capture("duo-unfolded-sheet")

        app.buttons["duoRail.favorite"].tap()
        capture("duo-unfolded-player-fav")

        let waterfallBtn = app.buttons.matching(NSPredicate(format: "label == '3D' OR label == '瀑布流'")).firstMatch
        XCTAssertTrue(waterfallBtn.waitForExistence(timeout: 5))
        waterfallBtn.tap()
        usleep(400_000)
        capture("duo-unfolded-waterfall")

        songInfo.tap()
        let composer = app.buttons["openComposerSongs"]
        XCTAssertTrue(composer.waitForExistence(timeout: 8))
        let infoBack = app.buttons["songNavigationBack"].firstMatch
        XCTAssertTrue(infoBack.waitForExistence(timeout: 5))
        capture("duo-unfolded-song-info")

        composer.tap()
        let firstComposerTrack = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'composerTrack.'")).firstMatch
        XCTAssertTrue(firstComposerTrack.waitForExistence(timeout: 8))
        let composerBack = app.buttons["songNavigationBack"].firstMatch
        XCTAssertTrue(composerBack.waitForExistence(timeout: 5))
        capture("duo-unfolded-composer")

        composerBack.tap()
        XCTAssertTrue(composer.waitForExistence(timeout: 5))
        app.buttons["songNavigationBack"].firstMatch.tap()
        XCTAssertTrue(songInfo.waitForExistence(timeout: 5))
    }

    func testFoldedDuoFullBleedPlayer() throws {
        continueAfterFailure = false
        guard let hinge = XCUIDevice.shared.hinge else {
            throw XCTSkip("当前设备无铰链，仅在折叠屏模拟器验证")
        }
        hinge.angle = 0

        let app = XCUIApplication()
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launchArguments = ["-demoSong", "twinkle-variations", "-demoMode", "waterfall", "-demoSeekBeat", "12"]
        app.launch()
        defer { app.terminate() }

        let songInfo = app.buttons["duoRail.songInfo"]
        XCTAssertTrue(songInfo.waitForExistence(timeout: 12))
        XCTAssertGreaterThanOrEqual(songInfo.frame.minX, 370)
        capture("duo-folded-player")
    }

    func testLandscapePlayerFavoriteAndCenteredBar() throws {
        continueAfterFailure = false
        guard XCUIDevice.shared.hinge == nil else {
            throw XCTSkip("普通手机横屏验证在无铰链模拟器执行")
        }
        XCUIDevice.shared.orientation = .landscapeLeft
        defer { XCUIDevice.shared.orientation = .portrait }

        let app = XCUIApplication()
        app.launchEnvironment["PIANOVIS_UI_TEST"] = "1"
        app.launchArguments = ["-demoSong", "twinkle-variations", "-demoMode", "sheet", "-demoSeekBeat", "12"]
        app.launch()
        defer { app.terminate() }

        let fav = app.buttons["controlBar.favorite"]
        XCTAssertTrue(fav.waitForExistence(timeout: 12))
        let restart = app.buttons.matching(NSPredicate(format: "label == 'Restart' OR label == '重新开始'")).firstMatch
        let playlist = app.buttons.matching(NSPredicate(format: "label == 'Playlist' OR label == '播放列表'")).firstMatch
        XCTAssertTrue(restart.exists && playlist.exists)
        XCTAssertGreaterThan(fav.frame.minX, restart.frame.maxX - 1)
        XCTAssertLessThan(fav.frame.maxX, playlist.frame.minX + 1)
        capture("iphone17-landscape-player")
    }
}
