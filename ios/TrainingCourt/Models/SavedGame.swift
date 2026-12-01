import Foundation
import SwiftData
import TrainingCourtKit

enum SyncState: String, Codable {
    case localOnly, pending, synced, failed
}

/// One imported game, stored on device. The raw log is kept so the turn-by-turn
/// view can be rebuilt with the parser at any time, like the web log page does.
@Model
final class SavedGame {
    @Attribute(.unique) var id: UUID
    var importedAt: Date
    var rawLog: String
    var playerName: String
    var opponentName: String
    /// Archetype strings in the web's format, e.g. "talonflame,dusknoir".
    var archetype: String?
    var oppArchetype: String?
    /// "W" or "L", from the chosen player's side.
    var result: String
    /// "1" or "2", computed the same way the web computes `turn_order`.
    var turnOrder: String
    var format: String
    var languageCode: String
    var turnCount: Int
    var prizesTaken: Int
    var opponentPrizesTaken: Int
    var wentFirst: Bool
    /// Supabase `logs.id` once uploaded.
    var remoteID: String?
    var syncStateRaw: String
    var syncError: String?

    var syncState: SyncState {
        get { SyncState(rawValue: syncStateRaw) ?? .localOnly }
        set { syncStateRaw = newValue.rawValue }
    }

    var isWin: Bool { result == RoundResult.win.rawValue }

    init(log: BattleLog, summary: GameSummary, metadata: ImportMetadata, archetype: String?, oppArchetype: String?, format: String) {
        id = UUID()
        importedAt = .now
        rawLog = log.sourceText
        playerName = summary.me.name
        opponentName = summary.opponent.name
        self.archetype = archetype
        self.oppArchetype = oppArchetype
        result = metadata.result.rawValue
        turnOrder = metadata.turnOrder
        self.format = format
        languageCode = log.language.rawValue
        turnCount = summary.turnCount
        prizesTaken = summary.me.prizesTaken
        opponentPrizesTaken = summary.opponent.prizesTaken
        wentFirst = summary.me.wentFirst
        remoteID = nil
        syncStateRaw = SyncState.localOnly.rawValue
        syncError = nil
    }

    /// Re-parse for the detail screen.
    func parsed() -> (BattleLog, GameSummary)? {
        guard let log = try? BattleLogParser.parse(rawLog, currentUserScreenName: playerName),
              let summary = GameSummary(log: log, me: playerName) else { return nil }
        return (log, summary)
    }
}
