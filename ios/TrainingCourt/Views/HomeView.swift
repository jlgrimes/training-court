import SwiftData
import SwiftUI
import TrainingCourtKit
import UniformTypeIdentifiers

/// A battle log that parsed and is waiting for review.
struct ImportDraft: Identifiable {
    let id = UUID()
    let log: BattleLog
}

struct HomeView: View {
    @Environment(\.modelContext) private var context
    @Environment(AppState.self) private var app
    @Query(sort: \SavedGame.importedAt, order: .reverse) private var games: [SavedGame]

    @State private var draft: ImportDraft?
    @State private var parseError: String?
    @State private var errorCount = 0
    @State private var showTextEntry = false
    @State private var pendingText: String?
    @State private var showFileImporter = false
    @State private var showAccount = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    ImportHero(
                        onPaste: importText,
                        onType: { showTextEntry = true },
                        onFile: { showFileImporter = true }
                    )
                    if !games.isEmpty {
                        RecordCard(games: games)
                        Text("Recent games")
                            .font(.system(.title3, design: .rounded, weight: .bold))
                            .padding(.top, 4)
                        LazyVStack(spacing: 10) {
                            ForEach(games) { game in
                                NavigationLink(value: game) { GameRow(game: game) }
                                    .buttonStyle(.plain)
                            }
                        }
                    } else {
                        EmptyHistory()
                    }
                }
                .padding(.horizontal)
                .padding(.bottom, 32)
            }
            .background { Theme.background }
            .navigationTitle("Training Court")
            .navigationDestination(for: SavedGame.self) { GameDetailView(game: $0) }
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { showAccount = true } label: {
                        Image(systemName: app.isSignedIn ? "person.crop.circle.badge.checkmark" : "person.crop.circle")
                    }
                    .accessibilityLabel("Account")
                }
            }
            .sheet(item: $draft) { ReviewImportView(draft: $0) }
            .sheet(isPresented: $showTextEntry, onDismiss: {
                // Present the review only after the entry sheet is gone.
                if let text = pendingText {
                    pendingText = nil
                    importText(text)
                }
            }) {
                PasteLogSheet { pendingText = $0 }
            }
            .sheet(isPresented: $showAccount) { AccountView() }
            .fileImporter(isPresented: $showFileImporter, allowedContentTypes: [.plainText, .text]) { result in
                switch result {
                case .success(let url): importFile(url)
                case .failure(let error): fail(error.localizedDescription)
                }
            }
            .alert("Couldn't read that battle log", isPresented: Binding(
                get: { parseError != nil },
                set: { if !$0 { parseError = nil } }
            )) {
                Button("OK", role: .cancel) {}
            } message: {
                Text(parseError ?? "")
            }
            .sensoryFeedback(.error, trigger: errorCount)
            .onOpenURL(perform: importFile)
            .dropDestination(for: String.self) { items, _ in
                guard let text = items.first else { return false }
                importText(text)
                return true
            }
        }
    }

    private func importText(_ text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return fail("Your clipboard is empty. Copy a battle log from Pokémon TCG Live first.") }
        do {
            draft = ImportDraft(log: try BattleLogParser.parse(text))
        } catch {
            fail(error.localizedDescription)
        }
    }

    private func importFile(_ url: URL) {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        do {
            importText(try String(contentsOf: url, encoding: .utf8))
        } catch {
            fail(error.localizedDescription)
        }
    }

    private func fail(_ message: String) {
        parseError = message
        errorCount += 1
    }
}

private struct ImportHero: View {
    let onPaste: (String) -> Void
    let onType: () -> Void
    let onFile: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 10) {
                Image(systemName: "doc.on.clipboard.fill")
                    .font(.title2)
                    .foregroundStyle(Theme.accent)
                Text("Import a live game")
                    .font(.system(.title2, design: .rounded, weight: .bold))
            }
            Text("In Pokémon TCG Live, open the battle log after a game and tap Copy. Then paste it here.")
                .font(.subheadline)
                .foregroundStyle(.secondary)

            PasteButton(payloadType: String.self) { strings in
                guard let text = strings.first else { return }
                Task { @MainActor in onPaste(text) }
            }
            .buttonBorderShape(.capsule)
            .controlSize(.large)
            .tint(Theme.accent)
            .frame(maxWidth: .infinity)

            HStack(spacing: 10) {
                Button(action: onType) {
                    Label("Type or paste", systemImage: "text.cursor")
                        .frame(maxWidth: .infinity)
                }
                Button(action: onFile) {
                    Label("Open file", systemImage: "folder")
                        .frame(maxWidth: .infinity)
                }
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.capsule)
        }
        .card()
    }
}

private struct RecordCard: View {
    let games: [SavedGame]

    var body: some View {
        let wins = games.filter(\.isWin).count
        let losses = games.count - wins
        let rate = games.isEmpty ? 0 : Double(wins) / Double(games.count)
        HStack(spacing: 18) {
            ZStack {
                Circle().stroke(Theme.loss.opacity(0.35), lineWidth: 8)
                Circle()
                    .trim(from: 0, to: rate)
                    .stroke(Theme.win, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                Text(rate, format: .percent.precision(.fractionLength(0)))
                    .font(.system(.subheadline, design: .rounded, weight: .bold))
            }
            .frame(width: 64, height: 64)
            VStack(alignment: .leading, spacing: 4) {
                Text("Your record")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
                Text("\(wins) – \(losses)")
                    .font(.system(.largeTitle, design: .rounded, weight: .heavy).monospacedDigit())
                Text("\(games.count) imported game\(games.count == 1 ? "" : "s")")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            HStack(spacing: 3) {
                ForEach(games.prefix(5).reversed()) { game in
                    RoundedRectangle(cornerRadius: 3)
                        .fill(game.isWin ? Theme.win : Theme.loss)
                        .frame(width: 8, height: 26)
                }
            }
            .accessibilityLabel("Last five results")
        }
        .card()
    }
}

struct GameRow: View {
    let game: SavedGame

    var body: some View {
        HStack(spacing: 14) {
            SpriteStack(archetype: game.archetype, size: 40)
                .frame(width: 64)
            VStack(alignment: .leading, spacing: 3) {
                Text(ArchetypeName.display(game.archetype))
                    .font(.system(.subheadline, design: .rounded, weight: .semibold))
                    .lineLimit(1)
                HStack(spacing: 4) {
                    Text("vs")
                    Text(ArchetypeName.display(game.oppArchetype)).fontWeight(.medium)
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                .lineLimit(1)
                HStack(spacing: 6) {
                    Text(game.importedAt, format: .relative(presentation: .named))
                    SyncGlyph(state: game.syncState)
                }
                .font(.caption2)
                .foregroundStyle(.tertiary)
            }
            Spacer(minLength: 8)
            SpriteStack(archetype: game.oppArchetype, size: 32)
                .opacity(0.85)
            ResultBadge(result: game.isWin ? .win : .loss)
        }
        .padding(14)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .contentShape(Rectangle())
    }
}

struct SyncGlyph: View {
    let state: SyncState

    var body: some View {
        switch state {
        case .synced: Image(systemName: "checkmark.icloud").accessibilityLabel("Synced")
        case .pending: Image(systemName: "arrow.triangle.2.circlepath.icloud").accessibilityLabel("Syncing")
        case .failed: Image(systemName: "exclamationmark.icloud").foregroundStyle(Theme.loss).accessibilityLabel("Sync failed")
        case .localOnly: Image(systemName: "iphone").accessibilityLabel("On this device")
        }
    }
}

private struct EmptyHistory: View {
    var body: some View {
        ContentUnavailableView {
            Label("No games yet", systemImage: "rectangle.stack.badge.plus")
        } description: {
            Text("Games you import show up here with both decks, the winner and every turn.")
        }
        .padding(.top, 24)
    }
}

/// Manual entry for when the paste button isn't handy (e.g. iPad split view).
struct PasteLogSheet: View {
    let onSubmit: (String) -> Void
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @FocusState private var focused: Bool

    var body: some View {
        NavigationStack {
            TextEditor(text: $text)
                .font(.system(.footnote, design: .monospaced))
                .focused($focused)
                .scrollContentBackground(.hidden)
                .padding(12)
                .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 16))
                .padding()
                .overlay(alignment: .topLeading) {
                    if text.isEmpty {
                        Text("Paste your PTCGL battle log…")
                            .foregroundStyle(.tertiary)
                            .padding(.horizontal, 33)
                            .padding(.vertical, 36)
                            .allowsHitTesting(false)
                    }
                }
                .background(Color(.systemGroupedBackground))
                .navigationTitle("Battle log")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Review") {
                            dismiss()
                            onSubmit(text)
                        }
                        .disabled(text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    }
                }
                .onAppear { focused = true }
        }
    }
}
