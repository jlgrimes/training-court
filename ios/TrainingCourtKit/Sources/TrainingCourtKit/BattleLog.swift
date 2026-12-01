import Foundation

public enum RoundResult: String, Codable, Sendable { case win = "W", loss = "L", tie = "T" }

public struct BattleLogPlayer: Codable, Hashable, Sendable {
    public var name: String
    public var deck: String?
    public var oppDeck: String?
    public var result: RoundResult
}

public struct BattleLogAction: Codable, Hashable, Sendable {
    public var title: String
    public var details: [String]
}

public struct BattleLogTurn: Codable, Hashable, Sendable {
    public var turnTitle: String
    public var body: String
    /// Player whose turn this is ("" for Setup).
    public var player: String
    /// Prize cards each player still has after this turn.
    public var prizesAfterTurn: [String: Int]
    public var actions: [BattleLogAction]
}

public struct BattleLog: Codable, Hashable, Sendable {
    public var sourceText: String
    public var language: BattleLogLanguage
    public var players: [BattleLogPlayer]
    public var winner: String
    public var sections: [BattleLogTurn]
}

public enum BattleLogParseError: Error, Equatable, LocalizedError, Sendable {
    case languageNotSupported
    case playersNotFound([String])
    case noWinnerFound

    public var errorDescription: String? {
        switch self {
        case .languageNotSupported:
            return "Language not supported. Please DM @training_court on X with your battle log so we can add your language!"
        case .playersNotFound(let found):
            return "Two players were not found in the battle log. Found: \(found.joined(separator: ","))"
        case .noWinnerFound:
            return "No winner found"
        }
    }
}

/// Port of `components/battle-logs/utils/battle-log.utils.ts`.
public enum BattleLogParser {
    static let subactionText = [
        "A card was added",
        " was added to ",
        " was discarded from",
        " can no longer use VSTAR Powers",
        "is now in the Active Spot",
        " for the opening coin flip",
        " won the coin toss",
        " took at least 1 mulligan",
        " drew 7 cards for the opening hand",
        " was activated.",
    ]

    /// `trimBattleLog`
    public static func trim(_ log: String) -> [String] {
        JS.splitLines(log).filter { line in
            !(line.isEmpty || line == "\n" || JS.includes(line, "shuffled their deck."))
        }
    }

    /// `getPlayerNames`
    public static func playerNames(_ log: [String], language: BattleLogLanguage) throws -> [String] {
        var names: [String] = []
        for line in log {
            if let name = language.playerNameFromSetup(line).map(JS.trim), !name.isEmpty, !names.contains(name) {
                names.append(name)
            }
        }
        guard names.count == 2 else { throw BattleLogParseError.playersNotFound(names) }
        return names
    }

    /// `determineWinner`
    public static func winner(_ log: [String], language: BattleLogLanguage) throws -> String {
        for line in log {
            if let winner = language.winnerFromLine(line) { return winner }
        }
        throw BattleLogParseError.noWinnerFound
    }

    static func turnActions(_ lines: [String]) -> [BattleLogAction] {
        var actions: [BattleLogAction] = []
        for line in lines {
            let first = JS.trim(line).unicodeScalars.first
            if first == "-" || first == "•" || subactionText.contains(where: { JS.includes(line, $0) }) {
                if !actions.isEmpty { actions[actions.count - 1].details.append(line) }
            } else {
                actions.append(BattleLogAction(title: line, details: []))
            }
        }
        return actions
    }

    static func playerFromActionLine(_ line: String, _ names: [String]) -> String {
        names.first { JS.includes(line, $0) } ?? ""
    }

    static func inferPlayerFromTurnBody(_ lines: [String], _ names: [String]) -> String {
        var best = ""
        var bestCount = 0
        for name in names {
            let count = lines.filter { JS.includes($0, name) }.count
            if count > bestCount { best = name; bestCount = count }
        }
        return best
    }

    /// `divideBattleLogIntoSections`
    public static func sections(_ cleaned: [String], language: BattleLogLanguage) throws -> [BattleLogTurn] {
        let names = try playerNames(cleaned, language: language)
        var sections: [BattleLogTurn] = []
        var currentTitle = language.setup
        var currentBody: [String] = []
        var prizes: [String: Int] = [names[0]: 6, names[1]: 6]

        func flush() {
            let fromTitle = playerFromActionLine(currentTitle, names)
            let inferred = currentTitle == language.setup ? "" : inferPlayerFromTurnBody(currentBody, names)
            sections.append(BattleLogTurn(
                turnTitle: currentTitle,
                body: currentBody.joined(separator: "\n"),
                player: fromTitle.isEmpty ? inferred : fromTitle,
                prizesAfterTurn: prizes,
                actions: turnActions(currentBody)
            ))
        }

        for line in cleaned {
            if language.playerNameFromTurnLine(line) != nil {
                if !currentBody.isEmpty {
                    flush()
                    currentBody = []
                }
                currentTitle = line
            } else {
                if JS.includes(line, language.took) && JS.includes(line, language.prizeCard) {
                    let taken = language.prizesTaken(fromLine: line)
                    let player = playerFromActionLine(line, names)
                    // The web writes NaN under "" when no player is found; we skip that case.
                    if let remaining = prizes[player] { prizes[player] = remaining - taken }
                }
                currentBody.append(line)
            }
        }
        if !currentBody.isEmpty { flush() }
        return sections
    }

    /// Who a turn belongs to, for display only. Uses the exact name in the turn line
    /// ("Turn # 1 - testOpp's Turn" -> "testOpp") and falls back to the web's `player`
    /// field. Saved data still uses the web's logic so both apps store the same thing.
    public static func displayOwner(of turn: BattleLogTurn, in log: BattleLog) -> String {
        if let name = log.language.playerNameFromTurnLine(turn.turnTitle),
           let exact = log.players.first(where: { $0.name == JS.trim(name) }) {
            return exact.name
        }
        return turn.player
    }

    /// `parseBattleLog`. `currentUserScreenName` puts that player first, like the web.
    public static func parse(
        _ log: String,
        userEnteredArchetype: String? = nil,
        oppArchetype: String? = nil,
        currentUserScreenName: String? = nil
    ) throws -> BattleLog {
        guard let language = BattleLogLanguage.detect(log) else { throw BattleLogParseError.languageNotSupported }
        let cleaned = trim(log)
        var names = try playerNames(cleaned, language: language)
        if let screen = currentUserScreenName, PTCGLUsername.same(names[1], screen) {
            names = [names[1], names[0]]
        }
        let winner = try winner(cleaned, language: language)
        let userArch = userEnteredArchetype.flatMap { $0.isEmpty ? nil : $0 }
        let oppArch = oppArchetype.flatMap { $0.isEmpty ? nil : $0 }

        // determineArchetype is pure, so compute it once per player instead of four times.
        var detected: [String: String?] = [:]
        for name in names {
            detected[name] = ArchetypeDetector.determine(log: cleaned, playerName: name, language: language)
        }

        let players: [BattleLogPlayer] = names.enumerated().map { index, name in
            let isCurrentUser = currentUserScreenName.map { PTCGLUsername.same(name, $0) } ?? false
            let opponent = names[index == 0 ? 1 : 0]
            let deck = (isCurrentUser ? userArch : nil) ?? detected[name] ?? nil
            let oppDeck = (isCurrentUser ? oppArch : userArch) ?? detected[opponent] ?? nil
            return BattleLogPlayer(
                name: name,
                deck: deck,
                oppDeck: oppDeck,
                result: winner.lowercased() == name.lowercased() ? .win : .loss
            )
        }

        return BattleLog(
            sourceText: log,
            language: language,
            players: players,
            winner: winner,
            sections: try sections(cleaned, language: language)
        )
    }
}

/// Port of `getBattleLogMetadataFromLog`: what the web saves for the chosen player.
public struct ImportMetadata: Codable, Hashable, Sendable {
    public var archetype: String?
    public var oppArchetype: String?
    /// "1" if the player went first, otherwise "2".
    public var turnOrder: String
    public var result: RoundResult

    public init?(log: BattleLog, screenName: String?) {
        guard let me = log.players.first(where: { PTCGLUsername.same($0.name, screenName) }) else { return nil }
        let opp = log.players.first { !PTCGLUsername.same($0.name, screenName) }
        archetype = me.deck
        oppArchetype = opp?.deck
        let secondSection = log.sections.count > 1 ? log.sections[1].player : nil
        turnOrder = PTCGLUsername.same(secondSection, screenName) ? "1" : "2"
        result = PTCGLUsername.same(log.winner, screenName) ? .win : .loss
    }
}
