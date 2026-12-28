/// Whether an open question on a card, such as the one before Discard, is brought back into view. A new card's count can
/// move the pager from beside the message box to a row of its own, whose height comes off the card, and a question after
/// the body then ended with its buttons below the card's edge.
///
/// Only lost room brings it back. A fold opened or a body still growing must not move what the captain reads, and a
/// scroll that takes the buttons away lets them go until the end of the card shows again.
/// Android holds the same rule in KeepsInView.kt.
public struct PhoneQuestionHold: Sendable {
    /// The card's scroller at one moment, in points: how far it is scrolled, the height it shows and its content's.
    public struct Reading: Equatable, Sendable {
        public let offset, room, content: Double
        public init(offset: Double, room: Double, content: Double) {
            self.offset = offset; self.room = room; self.content = content
        }
        func showsEnd(within slack: Double) -> Bool { content - room - offset <= slack + 0.5 }
    }

    private var last: Reading?
    private var held = false
    public init() {}

    /// Takes each reading in turn; true when the card lost room under a question whose buttons showed. `slack` is the
    /// blank under the buttons. The hold outlasts one reading, since an animated move takes the room in many steps and
    /// the scroll back can land after several of them. `moves` says a finger or typing sets the scroll now.
    public mutating func follows(_ now: Reading, slack: Double, moves: Bool) -> Bool {
        defer { last = now }
        if now.showsEnd(within: slack) { held = true; return false }
        guard held, !moves, let last, abs(now.content - last.content) < 0.5, now.offset >= last.offset - 0.5 else {
            held = false
            return false
        }
        return now.room < last.room
    }
}
