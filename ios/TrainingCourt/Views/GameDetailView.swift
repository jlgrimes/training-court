import SwiftData
import SwiftUI
import TrainingCourtKit

struct GameDetailView: View {
    @Bindable var game: SavedGame
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Environment(AppState.self) private var app
    @State private var confirmDelete = false
    @State private var summary: GameSummary?
    @State private var loaded = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if !loaded {
                    ProgressView().frame(maxWidth: .infinity).padding(.top, 60)
                } else if let summary {
                    header
                    MatchupCard(summary: summary, myArchetype: game.archetype, opponentArchetype: game.oppArchetype)
                    syncCard
                    TurnTimeline(summary: summary)
                } else {
                    ContentUnavailableView("Couldn't rebuild this game",
                                           systemImage: "exclamationmark.triangle",
                                           description: Text("The saved log no longer parses."))
                }
            }
            .padding()
        }
        .background { Theme.background }
        .task {
            guard !loaded else { return }
            summary = game.parsed()?.1
            loaded = true
        }
        .navigationTitle(game.isWin ? "Win" : "Loss")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    ShareLink(item: game.rawLog) { Label("Share battle log", systemImage: "square.and.arrow.up") }
                    Button(role: .destructive) { confirmDelete = true } label: { Label("Delete from this device", systemImage: "trash") }
                } label: {
                    Image(systemName: "ellipsis.circle")
                }
            }
        }
        .confirmationDialog("Delete this game from this device?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete", role: .destructive) {
                context.delete(game)
                try? context.save()
                dismiss()
            }
        } message: {
            Text(game.remoteID == nil ? "It hasn't been synced, so this removes it for good." : "The copy on trainingcourt.app stays.")
        }
    }

    private var header: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(game.isWin ? "Victory" : "Defeat")
                    .font(.system(.largeTitle, design: .rounded, weight: .black))
                    .foregroundStyle(game.isWin ? Theme.win : Theme.loss)
                Text("\(game.importedAt.formatted(date: .abbreviated, time: .shortened)) · \(game.format)")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            Spacer()
        }
        .padding(.horizontal, 4)
    }

    private var syncCard: some View {
        HStack(spacing: 12) {
            SyncGlyph(state: game.syncState)
                .font(.title3)
            VStack(alignment: .leading, spacing: 2) {
                Text(syncTitle).font(.subheadline.weight(.semibold))
                if let error = game.syncError, game.syncState == .failed {
                    Text(error).font(.caption).foregroundStyle(.secondary).lineLimit(3)
                }
            }
            Spacer()
            if game.remoteID == nil && app.isSignedIn {
                Button(game.syncState == .failed ? "Retry" : "Sync") {
                    Task { await app.upload(game, context: context) }
                }
                .buttonStyle(.bordered)
                .buttonBorderShape(.capsule)
                .disabled(game.syncState == .pending)
            }
        }
        .card()
    }

    private var syncTitle: String {
        switch game.syncState {
        case .synced: return "Saved to trainingcourt.app"
        case .pending: return "Syncing…"
        case .failed: return "Sync failed"
        case .localOnly: return app.isSignedIn ? "Only on this device" : "On this device · sign in to sync"
        }
    }
}
