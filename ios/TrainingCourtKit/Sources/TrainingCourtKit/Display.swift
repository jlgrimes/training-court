import Foundation

public enum Sprites {
    /// Port of `pkmnToImgSrc` (Limitless gen9 sprites; same URLs as the web).
    public static func url(for pokemon: String) -> URL? {
        let normalized = JS.trim(pokemon.lowercased())
            .replacingOccurrences(of: #"\s+"#, with: "-", options: .regularExpression)
        guard !normalized.isEmpty else { return nil }
        return URL(string: "https://r2.limitlesstcg.net/pokemon/gen9/\(normalized).png")
    }

    /// An archetype like "talonflame,dusknoir" renders one sprite per name (max two, like the web).
    public static func urls(forArchetype archetype: String?) -> [URL] {
        guard let archetype, !archetype.isEmpty else { return [] }
        return archetype.split(separator: ",").prefix(2).compactMap { url(for: String($0)) }
    }
}

public enum ArchetypeName {
    /// Port of `capitalizeName`: "raging-bolt,ogerpon" -> "Raging Bolt / Ogerpon".
    public static func display(_ name: String?) -> String {
        guard let name, !name.isEmpty else { return "Unknown deck" }
        let words = name.split(separator: ",", omittingEmptySubsequences: false).map { word -> String? in
            let parts = word.split(separator: "-", omittingEmptySubsequences: false)
            if parts.contains(where: \.isEmpty) { return nil }
            return parts.map { $0.prefix(1).uppercased() + $0.dropFirst() }.joined(separator: " ")
        }
        if words.contains(where: { $0 == nil }) { return name }
        return words.compactMap { $0 }.joined(separator: " / ")
    }

    /// Port of `uncapitalizeName`: "Raging Bolt / Ogerpon" -> "raging-bolt,ogerpon".
    public static func storage(_ display: String) -> String {
        display.components(separatedBy: " / ")
            .map { $0.split(separator: " ", omittingEmptySubsequences: false).map { $0.lowercased() }.joined(separator: "-") }
            .joined(separator: ",")
    }
}

/// Formats offered by the web import dialog. The web saves "Standard" when none is picked.
public enum LogFormat {
    public static let defaultFormat = "Standard"
    public static let all = [
        "Standard", "TEF-DLR", "TEF-30C", "TEF-PBL", "TEF-CRI", "TEF-POR", "SVI-ASC", "SVI-PFL",
        "SVI-MEG", "SVI-WHT/BLK", "SVI-DRI", "SVI-JTG", "BRS-PRE", "BRS-SSP", "BRS-SCR", "Expanded",
    ]
}

/// Row inserted into Supabase `public.logs`, same columns the web import writes.
public struct LogInsert: Codable, Hashable, Sendable {
    public var user: String
    public var archetype: String?
    public var oppArchetype: String?
    public var decklistId: String?
    public var log: String
    public var turnOrder: String
    public var result: String
    public var format: String

    enum CodingKeys: String, CodingKey {
        case user, archetype, log, result, format
        case oppArchetype = "opp_archetype"
        case decklistId = "decklist_id"
        case turnOrder = "turn_order"
    }

    public init(user: String, archetype: String?, oppArchetype: String?, log: String, turnOrder: String, result: String, format: String) {
        self.user = user
        self.archetype = archetype
        self.oppArchetype = oppArchetype
        self.decklistId = nil
        self.log = log
        self.turnOrder = turnOrder
        self.result = result
        self.format = format.isEmpty ? LogFormat.defaultFormat : format
    }

    public func encode(to encoder: Encoder) throws {
        // Explicit nulls, matching the web insert body.
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(user, forKey: .user)
        try c.encode(archetype, forKey: .archetype)
        try c.encode(oppArchetype, forKey: .oppArchetype)
        try c.encode(decklistId, forKey: .decklistId)
        try c.encode(log, forKey: .log)
        try c.encode(turnOrder, forKey: .turnOrder)
        try c.encode(result, forKey: .result)
        try c.encode(format, forKey: .format)
    }
}

/// UI-friendly summary of one player's side of a parsed game.
public struct GameSummary: Hashable, Sendable {
    public struct Side: Hashable, Sendable {
        public var name: String
        public var archetype: String?
        public var result: RoundResult
        public var prizesTaken: Int
        public var wentFirst: Bool
    }

    /// One turn, ready to show: who played it and how many prizes each side has left.
    public struct TurnRow: Hashable, Sendable, Identifiable {
        public var id: Int { number }
        public var number: Int
        public var title: String
        public var owner: String
        public var isMine: Bool
        public var actions: [BattleLogAction]
        public var myPrizesLeft: Int
        public var opponentPrizesLeft: Int
        public var prizesTakenThisTurn: Int
        public var knockOuts: Int
    }

    public var me: Side
    public var opponent: Side
    public var rows: [TurnRow]
    /// Number of turns played (sections after Setup).
    public var turnCount: Int
    public var turns: [BattleLogTurn]

    public init?(log: BattleLog, me screenName: String) {
        guard let meta = ImportMetadata(log: log, screenName: screenName),
              let mine = log.players.first(where: { PTCGLUsername.same($0.name, screenName) }),
              let theirs = log.players.first(where: { !PTCGLUsername.same($0.name, screenName) }) else { return nil }
        // Display-only tallies use the longest matching name, so "testOpp" lines are not
        // credited to "test" (the web's saved fields keep its original logic, see ImportMetadata).
        let names = log.players.map(\.name).sorted { $0.count > $1.count }
        func prizeOwner(_ line: String) -> String? {
            guard JS.includes(line, log.language.took), JS.includes(line, log.language.prizeCard) else { return nil }
            return names.first { JS.includes(line, $0) }
        }
        var taken: [String: Int] = [:]
        var rows: [TurnRow] = []
        for (index, section) in log.sections.enumerated() {
            var takenThisTurn = 0
            var kos = 0
            for line in JS.splitLines(section.body) {
                if let owner = prizeOwner(line) {
                    let n = log.language.prizesTaken(fromLine: line)
                    taken[owner, default: 0] += n
                    takenThisTurn += n
                }
                if JS.includes(line, "was Knocked Out") || JS.includes(line, "foi Nocauteado") { kos += 1 }
            }
            guard index > 0 else { continue }
            let owner = BattleLogParser.displayOwner(of: section, in: log)
            rows.append(TurnRow(
                number: index,
                title: section.turnTitle,
                owner: owner,
                isMine: PTCGLUsername.same(owner, mine.name),
                actions: section.actions,
                myPrizesLeft: max(0, 6 - (taken[mine.name] ?? 0)),
                opponentPrizesLeft: max(0, 6 - (taken[theirs.name] ?? 0)),
                prizesTakenThisTurn: takenThisTurn,
                knockOuts: kos
            ))
        }
        self.rows = rows
        let firstOwner = rows.first?.owner
        let iWentFirst = firstOwner.map { PTCGLUsername.same($0, mine.name) } ?? (meta.turnOrder == "1")
        me = Side(name: mine.name, archetype: mine.deck, result: mine.result, prizesTaken: min(6, taken[mine.name] ?? 0), wentFirst: iWentFirst)
        opponent = Side(name: theirs.name, archetype: theirs.deck, result: theirs.result, prizesTaken: min(6, taken[theirs.name] ?? 0), wentFirst: !iWentFirst)
        turns = Array(log.sections.dropFirst())
        turnCount = turns.count
    }
}
