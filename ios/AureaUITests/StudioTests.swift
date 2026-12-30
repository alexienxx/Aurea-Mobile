import XCTest

final class StudioTests: XCTestCase {
    let app = XCUIApplication()

    override func setUpWithError() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
        app.launch()
    }

    override func tearDownWithError() throws {
        XCUIDevice.shared.orientation = .portrait
        app.terminate()
    }

    private func tap(_ text: String) {
        let match = NSPredicate(format: "label == %@ OR value == %@", text, text)
        let element = app.webViews.firstMatch.descendants(matching: .any).matching(match).firstMatch
        XCTAssertTrue(element.waitForExistence(timeout: 8), text)
        for _ in 0..<4 where !element.isHittable { app.swipeUp() }
        element.tap()
    }

    func testAbout() {
        tap("About")
        let page = app.webViews.firstMatch
        XCTAssertTrue(page.staticTexts["0.1.3 · Build 4"].waitForExistence(timeout: 8))
        let credit = page.staticTexts["Created by Alexièn · Developed with Codex"]
        XCTAssertTrue(credit.waitForExistence(timeout: 8))
        tap("Close")
        let hidden = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: credit)
        wait(for: [hidden], timeout: 5)
    }

    func testPromptAndReturn() {
        tap("Use case")
        tap("Agent tasks")
        tap("Example")
        tap("Generate")
        let prompt = app.webViews.textViews.firstMatch
        XCTAssertTrue(prompt.waitForExistence(timeout: 8))
        let initial = prompt.value as? String
        XCTAssertTrue(initial?.contains("quote") == true)
        tap("Regenerate")
        let other = prompt.value as? String
        XCTAssertNotEqual(initial, other)
        XCTAssertTrue(other?.contains("quote") == true)
        XCUIDevice.shared.orientation = .landscapeLeft
        XCTAssertEqual(prompt.value as? String, other)
        XCUIDevice.shared.press(.home)
        app.activate()
        XCTAssertEqual(prompt.value as? String, other)
        XCUIDevice.shared.orientation = .portrait
        tap("Copy prompt")
        XCTAssertTrue(app.staticTexts["Copied. Paste it wherever you like."].waitForExistence(timeout: 5))
    }

    func testTemporarySession() {
        tap("Use case")
        tap("Gaming")
        tap("Example")
        tap("Generate")
        XCTAssertTrue(app.webViews.textViews.firstMatch.waitForExistence(timeout: 8))
        app.terminate()
        app.launch()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 8))
        XCTAssertFalse(app.staticTexts["lost map"].exists)
        tap("Use case")
        tap("Companion")
        tap("Example")
        tap("Generate")
        XCTAssertTrue(app.webViews.textViews.firstMatch.waitForExistence(timeout: 8))
        XCTAssertFalse((app.webViews.textViews.firstMatch.value as? String ?? "").contains("lost map"))
    }
}