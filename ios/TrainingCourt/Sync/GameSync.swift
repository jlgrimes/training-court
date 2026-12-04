import Foundation
import Supabase
import TrainingCourtKit

struct SyncUser: Sendable, Equatable {
    let id: String
    let email: String?
}

/// The seam between the app and Training Court's backend. The app works fully
/// without it (local-only); `SupabaseGameSync` is the real implementation.
protocol GameSync: Sendable {
    func currentUser() async -> SyncUser?
    func signIn(email: String, password: String) async throws -> SyncUser
    func signOut() async throws
    /// Inserts into `public.logs` and returns the new row id.
    func upload(_ insert: LogInsert) async throws -> String
    /// Mirrors the web: saves the PTCGL username on `public."user data"`.
    func updateScreenName(_ name: String, userID: String) async throws
}

final class SupabaseGameSync: GameSync {
    private let client: SupabaseClient

    init(url: URL, anonKey: String) {
        client = SupabaseClient(supabaseURL: url, supabaseKey: anonKey)
    }

    /// Reads `SupabaseURL` / `SupabaseAnonKey` from Info.plist (filled from the
    /// gitignored Config/Secrets.xcconfig). Returns nil when they are not set.
    static func makeFromBundle(_ bundle: Bundle = .main) -> SupabaseGameSync? {
        guard let urlString = bundle.object(forInfoDictionaryKey: "SupabaseURL") as? String,
              let key = bundle.object(forInfoDictionaryKey: "SupabaseAnonKey") as? String,
              !urlString.isEmpty, !key.isEmpty, !urlString.contains("YOUR-PROJECT"),
              let url = URL(string: urlString), url.scheme == "https" else { return nil }
        return SupabaseGameSync(url: url, anonKey: key)
    }

    func currentUser() async -> SyncUser? {
        guard let session = try? await client.auth.session else { return nil }
        return SyncUser(id: session.user.id.uuidString.lowercased(), email: session.user.email)
    }

    func signIn(email: String, password: String) async throws -> SyncUser {
        let session = try await client.auth.signIn(email: email, password: password)
        return SyncUser(id: session.user.id.uuidString.lowercased(), email: session.user.email)
    }

    func signOut() async throws {
        try await client.auth.signOut()
    }

    private struct InsertedRow: Decodable { let id: String }

    func upload(_ insert: LogInsert) async throws -> String {
        let row: InsertedRow = try await client
            .from("logs")
            .insert(insert)
            .select("id")
            .single()
            .execute()
            .value
        return row.id
    }

    func updateScreenName(_ name: String, userID: String) async throws {
        try await client
            .from("user data")
            .update(["live_screen_name": name.trimmingCharacters(in: .whitespacesAndNewlines)])
            .eq("id", value: userID)
            .execute()
    }
}
