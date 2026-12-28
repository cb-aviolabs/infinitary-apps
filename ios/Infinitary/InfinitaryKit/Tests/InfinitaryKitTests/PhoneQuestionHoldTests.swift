import XCTest
@testable import InfinitaryKit

/// The question before Discard stays in view as a new card's pager takes a row of its own from the card, and nothing
/// else moves the card for it: the rule stated at `PhoneCardPane.showsWhole`, a fold opened or a body still growing
/// "must not move what the captain reads".
/// Data: a 900-point card in the 560 points an iPhone's stage gives it, the 48-point row a pager takes, and the
/// 12 points under the question's buttons.
final class PhoneQuestionHoldTests: XCTestCase {
    private typealias Reading = PhoneQuestionHold.Reading

    /// What the hold answers to each reading in turn.
    private func answers(_ readings: [Reading], moves: Bool = false) -> [Bool] {
        var hold = PhoneQuestionHold()
        return readings.map { hold.follows($0, slack: 12, moves: moves) }
    }

    func testLostRoomBringsTheQuestionBackAtEveryStepOfTheMove() {
        XCTAssertEqual(answers([
            Reading(offset: 340, room: 560, content: 900),
            Reading(offset: 340, room: 540, content: 900),
            Reading(offset: 340, room: 526, content: 900),
            Reading(offset: 360, room: 526, content: 900),
            Reading(offset: 360, room: 512, content: 900),
            Reading(offset: 388, room: 512, content: 900),
        ]), [false, true, true, false, true, false])
    }

    func testAGrowingBodyLeavesTheCardWhereItIsAndLetsTheQuestionGo() {
        XCTAssertEqual(answers([
            Reading(offset: 340, room: 560, content: 900),
            Reading(offset: 340, room: 560, content: 1100),
            Reading(offset: 340, room: 512, content: 1100),
        ]), [false, false, false])
    }

    func testAScrollAwayLetsTheQuestionGoUntilTheEndShowsAgain() {
        XCTAssertEqual(answers([
            Reading(offset: 340, room: 560, content: 900),
            Reading(offset: 200, room: 560, content: 900),
            Reading(offset: 200, room: 512, content: 900),
            Reading(offset: 388, room: 512, content: 900),
            Reading(offset: 388, room: 464, content: 900),
        ]), [false, false, false, false, true])
    }

    func testAFingerOrTypingKeepsTheScroll() {
        XCTAssertEqual(answers([Reading(offset: 340, room: 560, content: 900), Reading(offset: 340, room: 512, content: 900)], moves: true),
                       [false, false])
    }
}
