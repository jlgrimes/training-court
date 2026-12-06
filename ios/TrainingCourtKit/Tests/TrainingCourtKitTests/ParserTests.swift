import XCTest
@testable import TrainingCourtKit

/// Ported from `__tests__/battle-logs/battle-log.utils.test.ts`, plus app-side helpers.
final class ParserTests: XCTestCase {
    private func fixture(_ name: String) throws -> String {
        try String(contentsOf: GoldenParityTests.fixturesURL.appendingPathComponent("\(name).txt"), encoding: .utf8)
    }

    func testPlayerNames() throws {
        let lines = [
            "Bassoonboy135 drew 7 cards for the opening hand. - 7 drawn cards.",
            "player2 drew 7 cards for the opening hand. - 7 drawn cards.",
        ]
        XCTAssertEqual(try BattleLogParser.playerNames(lines, language: .en), ["Bassoonboy135", "player2"])
        XCTAssertEqual(try BattleLogParser.playerNames(BattleLogParser.trim(fixture("battleLogSpanish")), language: .es), ["jugador1", "jugador2"])
        XCTAssertEqual(try BattleLogParser.playerNames(BattleLogParser.trim(fixture("battleLogGerman")), language: .de), ["player1", "player2"])
        XCTAssertEqual(try BattleLogParser.playerNames(BattleLogParser.trim(fixture("battleLogItalian")), language: .it), ["italianPlayer2", "italianPlayer1"])
    }

    func testWinner() throws {
        XCTAssertEqual(try BattleLogParser.winner([
            "Professor's Research was added to comp0cker's hand.",
            "Knocked Out all your opponent's Pokémon in play and took all your Prize cards. comp0cker wins.",
        ], language: .en), "comp0cker")
        XCTAssertEqual(try BattleLogParser.winner(["- Aezart5 drew a card.", "Opponent conceded. comp0cker wins."], language: .en), "comp0cker")
        XCTAssertEqual(try BattleLogParser.winner(["comp0cker conceded. Aezart5 wins."], language: .en), "Aezart5")
        XCTAssertThrowsError(try BattleLogParser.winner(["nothing here"], language: .en))
    }

    func testConcessionLog() throws {
        for screen in [nil, "Alienaura1"] {
            let log = try BattleLogParser.parse(fixture("battleLogConcessionReported"), currentUserScreenName: screen)
            XCTAssertEqual(log.winner, "Alienaura1")
            if let screen { XCTAssertEqual(log.players[0].name, screen) }
            let meta = ImportMetadata(log: log, screenName: "Alienaura1")
            XCTAssertEqual(meta?.result, .win)
            XCTAssertEqual(meta?.turnOrder, "2")
        }
    }

    func testSectionCounts() throws {
        XCTAssertEqual(try BattleLogParser.parse(fixture("battleLogNoPlayer2Turn")).sections.count, 2)
        XCTAssertEqual(try BattleLogParser.parse(fixture("battleLogBrazilianPortuguese")).sections.count, 5)
        XCTAssertEqual(try BattleLogParser.parse(fixture("battleLogGerman")).sections.count, 11)
        XCTAssertEqual(try BattleLogParser.parse(fixture("battleLogSpanish")).sections.count, 9)
        XCTAssertEqual(try BattleLogParser.parse(fixture("battleLogBrazilianPortuguese")).language, .ptBR)
    }

    func testRejectsGarbage() {
        XCTAssertThrowsError(try BattleLogParser.parse("hello world")) { error in
            XCTAssertEqual(error as? BattleLogParseError, .languageNotSupported)
        }
        XCTAssertThrowsError(try BattleLogParser.parse("Setup\nsomething")) { error in
            XCTAssertEqual(error as? BattleLogParseError, .playersNotFound([]))
        }
    }

    func testCRLFLogsParseLikeLF() throws {
        let lf = try fixture("e2eSampleBattleLog")
        let crlf = lf.replacingOccurrences(of: "\n", with: "\r\n")
        let a = try BattleLogParser.parse(lf)
        let b = try BattleLogParser.parse(crlf)
        XCTAssertEqual(a.winner, b.winner)
        XCTAssertEqual(a.players.map(\.deck), b.players.map(\.deck))
    }

    func testE2ESampleSummary() throws {
        let log = try BattleLogParser.parse(fixture("e2eSampleBattleLog"))
        let summary = try XCTUnwrap(GameSummary(log: log, me: "test"))
        XCTAssertEqual(summary.me.result, .win)
        XCTAssertEqual(summary.me.archetype, "terapagos")
        XCTAssertEqual(summary.opponent.archetype, "roaring-moon")
        // Known web quirk kept for parity: "testOpp's Turn" contains "test", so the web
        // attributes testOpp's turns to "test" and saves turn_order "1" for test.
        XCTAssertEqual(ImportMetadata(log: log, screenName: "test")?.turnOrder, "1")
        // The app's summary shows who really went first.
        XCTAssertFalse(summary.me.wentFirst)
        XCTAssertTrue(summary.opponent.wentFirst)
        // The display-only owner uses the exact name from the turn line instead.
        XCTAssertEqual(log.sections.dropFirst().map { BattleLogParser.displayOwner(of: $0, in: log) },
                       ["testOpp", "test", "testOpp", "test", "testOpp", "test"])
        XCTAssertEqual(summary.turnCount, log.sections.count - 1)
        XCTAssertEqual(summary.me.prizesTaken, 6)
        XCTAssertEqual(summary.opponent.prizesTaken, 4)
        XCTAssertEqual(summary.rows.map(\.isMine), [false, true, false, true, false, true])
        XCTAssertEqual(summary.rows.last?.myPrizesLeft, 0)
        XCTAssertEqual(summary.rows.last?.opponentPrizesLeft, 2)
        XCTAssertNil(GameSummary(log: log, me: "nobody"))
    }

    func testUsernameMatchingIsTrimmedAndCaseInsensitive() {
        XCTAssertTrue(PTCGLUsername.same(" Test ", "test"))
        XCTAssertFalse(PTCGLUsername.same("", ""))
        XCTAssertFalse(PTCGLUsername.same(nil, "x"))
    }

    func testDisplayNames() {
        XCTAssertEqual(ArchetypeName.display("raging-bolt,ogerpon"), "Raging Bolt / Ogerpon")
        XCTAssertEqual(ArchetypeName.display("talonflame,dusknoir"), "Talonflame / Dusknoir")
        XCTAssertEqual(ArchetypeName.display(nil), "Unknown deck")
        XCTAssertEqual(ArchetypeName.storage("Raging Bolt / Ogerpon"), "raging-bolt,ogerpon")
    }

    func testSpriteURLs() {
        XCTAssertEqual(Sprites.urls(forArchetype: "talonflame,dusknoir").map(\.absoluteString), [
            "https://r2.limitlesstcg.net/pokemon/gen9/talonflame.png",
            "https://r2.limitlesstcg.net/pokemon/gen9/dusknoir.png",
        ])
        XCTAssertEqual(Sprites.url(for: "Rayquaza Mega")?.absoluteString, "https://r2.limitlesstcg.net/pokemon/gen9/rayquaza-mega.png")
        XCTAssertTrue(Sprites.urls(forArchetype: nil).isEmpty)
    }

    func testInsertPayloadMatchesWebColumns() throws {
        let payload = LogInsert(user: "u1", archetype: "terapagos", oppArchetype: nil, log: "L", turnOrder: "2", result: "W", format: "")
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(payload)) as! [String: Any]
        XCTAssertEqual(Set(json.keys), ["user", "archetype", "opp_archetype", "decklist_id", "log", "turn_order", "result", "format"])
        XCTAssertEqual(json["format"] as? String, "Standard")
        XCTAssertTrue(json["opp_archetype"] is NSNull)
    }
}
