import Foundation
import Observation
import SwiftData
import TrainingCourtKit

/// App-wide state: who is signed in and the optional Supabase sync.
@MainActor
@Observable
final class AppState {
    /// nil when this build has no Supabase config; the app is then local-only.
    let sync: GameSync?
    private(set) var user: SyncUser?
    var isWorking = false
    var lastError: String?

    var isSyncConfigured: Bool { sync != nil }
    var isSignedIn: Bool { user != nil }

    init(sync: GameSync? = SupabaseGameSync.makeFromBundle()) {
        self.sync = sync
        Task { await self.restoreSession() }
    }

    func restoreSession() async {
        guard let sync else { return }
        user = await sync.currentUser()
    }

    func signIn(email: String, password: String) async {
        guard let sync else { return }
        isWorking = true
        defer { isWorking = false }
        do {
            user = try await sync.signIn(email: email, password: password)
            lastError = nil
        } catch {
            lastError = error.localizedDescription
        }
    }

    func signOut() async {
        guard let sync else { return }
        try? await sync.signOut()
        user = nil
    }

    /// Uploads one saved game to Training Court, like the web import does:
    /// insert into `logs`, then remember the PTCGL username on `user data`.
    func upload(_ game: SavedGame, context: ModelContext) async {
        guard let sync, let user, game.remoteID == nil else { return }
        game.syncState = .pending
        let insert = LogInsert(
            user: user.id,
            archetype: game.archetype,
            oppArchetype: game.oppArchetype,
            log: game.rawLog,
            turnOrder: game.turnOrder,
            result: game.result,
            format: game.format
        )
        do {
            game.remoteID = try await sync.upload(insert)
            game.syncState = .synced
            game.syncError = nil
            // Same as the web: the log is saved even if this part fails.
            try? await sync.updateScreenName(game.playerName, userID: user.id)
        } catch {
            game.syncState = .failed
            game.syncError = error.localizedDescription
        }
        try? context.save()
    }

    func uploadUnsynced(_ games: [SavedGame], context: ModelContext) async {
        isWorking = true
        defer { isWorking = false }
        for game in games where game.remoteID == nil {
            await upload(game, context: context)
        }
    }
}
