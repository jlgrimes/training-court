import Foundation
import XCTest
@testable import TrainingCourtKit

/// Each fixture is a real battle log copied from the web repo's tests. The matching
/// `.golden.json` was produced by running the web's TypeScript parser on it, so these
/// tests check the Swift port gives the same result as trainingcourt.app.
final class GoldenParityTests: XCTestCase {
    struct Golden: Decodable {
        struct Player: Decodable { let name: String; let deck: String?; let oppDeck: String?; let result: String }
        struct Section: Decodable {
            let turnTitle: String
            let player: String
            let prizesAfterTurn: [String: Int?]
            let actionCount: Int
            let detailCount: Int
        }
        struct Meta: Decodable { let archetype: String?; let opp_archetype: String?; let turn_order: String?; let result: String? }
        let error: String?
        let language: String?
        let winner: String?
        let players: [Player]?
        let sections: [Section]?
        let metadata: [String: Meta]?
        let reversed: [Player]?
    }

    static var fixturesURL: URL {
        Bundle.module.resourceURL!.appendingPathComponent("Fixtures")
    }

    static func fixtureNames() throws -> [String] {
        try FileManager.default.contentsOfDirectory(atPath: fixturesURL.path)
            .filter { $0.hasSuffix(".golden.json") }
            .map { String($0.dropLast(".golden.json".count)) }
            .sorted()
    }

    static func load(_ name: String) throws -> (String, Golden) {
        let text = try String(contentsOf: fixturesURL.appendingPathComponent("\(name).txt"), encoding: .utf8)
        let data = try Data(contentsOf: fixturesURL.appendingPathComponent("\(name).golden.json"))
        return (text, try JSONDecoder().decode(Golden.self, from: data))
    }

    func testFixturesArePresent() throws {
        XCTAssertGreaterThanOrEqual(try Self.fixtureNames().count, 14)
    }

    func testEveryFixtureMatchesWebParser() throws {
        for name in try Self.fixtureNames() {
            let (text, golden) = try Self.load(name)
            if let expectedError = golden.error {
                XCTAssertThrowsError(try BattleLogParser.parse(text), name) { error in
                    XCTAssertEqual((error as? LocalizedError)?.errorDescription, expectedError, name)
                }
                continue
            }

            let log = try BattleLogParser.parse(text)
            XCTAssertEqual(log.language.rawValue, golden.language, name)
            XCTAssertEqual(log.winner, golden.winner, name)
            assertPlayers(log.players, golden.players!, name)

            let sections = golden.sections!
            XCTAssertEqual(log.sections.count, sections.count, "\(name) section count")
            for (i, (got, want)) in zip(log.sections, sections).enumerated() {
                let where_ = "\(name) section \(i)"
                XCTAssertEqual(got.turnTitle, want.turnTitle, where_)
                XCTAssertEqual(got.player, want.player, where_)
                XCTAssertEqual(got.actions.count, want.actionCount, where_)
                XCTAssertEqual(got.actions.reduce(0) { $0 + $1.details.count }, want.detailCount, where_)
                for player in log.players.map(\.name) {
                    XCTAssertEqual(got.prizesAfterTurn[player], want.prizesAfterTurn[player] ?? nil, "\(where_) prizes \(player)")
                }
            }

            for (player, want) in golden.metadata! {
                let got = ImportMetadata(log: log, screenName: player)
                XCTAssertEqual(got?.archetype, want.archetype, "\(name) meta \(player)")
                XCTAssertEqual(got?.oppArchetype, want.opp_archetype, "\(name) meta \(player)")
                XCTAssertEqual(got?.turnOrder, want.turn_order, "\(name) meta \(player)")
                XCTAssertEqual(got?.result.rawValue, want.result, "\(name) meta \(player)")
            }

            // Parsing as the second player puts them first, like the web.
            let reversed = try BattleLogParser.parse(text, currentUserScreenName: log.players[1].name)
            assertPlayers(reversed.players, golden.reversed!, "\(name) reversed")
        }
    }

    private func assertPlayers(_ got: [BattleLogPlayer], _ want: [Golden.Player], _ name: String) {
        XCTAssertEqual(got.count, want.count, name)
        for (g, w) in zip(got, want) {
            XCTAssertEqual(g.name, w.name, name)
            XCTAssertEqual(g.deck, w.deck, "\(name) deck of \(w.name)")
            XCTAssertEqual(g.oppDeck, w.oppDeck, "\(name) oppDeck of \(w.name)")
            XCTAssertEqual(g.result.rawValue, w.result, name)
        }
    }
}
