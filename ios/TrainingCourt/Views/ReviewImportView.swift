import SwiftData
import SwiftUI
import TrainingCourtKit

/// Parsed preview before saving: pick which player you are, check decks, save.
struct ReviewImportView: View {
    let draft: ImportDraft

    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Environment(AppState.self) private var app
    @AppStorage("ptcglScreenName") private var screenName = ""
    @AppStorage("lastFormat") private var lastFormat = LogFormat.defaultFormat
    @Query private var existing: [SavedGame]

    @State private var selectedPlayer = ""
    @State private var archetype = ""
    @State private var oppArchetype = ""
    @State private var format = LogFormat.defaultFormat
    @State private var savedCount = 0
    @State private var isSaving = false

    private var names: [String] { draft.log.players.map(\.name) }
    // Computed once per player choice, not on every render.
    @State private var metadata: ImportMetadata?
    @State private var summary: GameSummary?
    @State private var isDuplicate = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    playerPicker

                    if let summary {
                        winnerBanner(summary)
                        MatchupCard(summary: summary,
                                    myArchetype: archetype.isEmpty ? nil : archetype,
                                    opponentArchetype: oppArchetype.isEmpty ? nil : oppArchetype)
                        detailsCard
                        if isDuplicate {
                            Label("You've already imported this game.", systemImage: "exclamationmark.triangle.fill")
                                .font(.footnote.weight(.medium))
                                .foregroundStyle(Theme.prize)
                        }
                        TurnTimeline(summary: summary)
                    }
                }
                .padding()
                .padding(.bottom, 80)
                .animation(.snappy, value: selectedPlayer)
            }
            .background { Theme.background }
            .navigationTitle("Review game")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
            }
            .safeAreaInset(edge: .bottom) { saveBar }
            .sensoryFeedback(.selection, trigger: selectedPlayer)
            .sensoryFeedback(.success, trigger: savedCount)
            .onAppear(perform: setUp)
            .onChange(of: selectedPlayer) { _, _ in refresh() }
        }
    }

    private var playerPicker: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Which player are you?")
                .font(.system(.headline, design: .rounded))
            Picker("Player", selection: $selectedPlayer) {
                ForEach(names, id: \.self) { Text($0).tag($0) }
            }
            .pickerStyle(.segmented)
            if selectedPlayer.isEmpty {
                Text("Pick your PTCGL username. We'll remember it for next time.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
        .card()
    }

    private func winnerBanner(_ summary: GameSummary) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(summary.me.result == .win ? "Victory" : "Defeat")
                    .font(.system(.largeTitle, design: .rounded, weight: .black))
                    .foregroundStyle(Theme.color(for: summary.me.result))
                Text("\(draft.log.winner) won · \(draft.log.language.displayName) log")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            Spacer()
            ResultBadge(result: summary.me.result, large: true)
        }
        .padding(.horizontal, 4)
    }

    private var detailsCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            DeckField(title: "Your deck", value: $archetype)
            Divider()
            DeckField(title: "Opponent's deck", value: $oppArchetype)
            Divider()
            Picker(selection: $format) {
                ForEach(LogFormat.all, id: \.self) { Text($0).tag($0) }
            } label: {
                Label("Format", systemImage: "square.grid.2x2")
            }
            .pickerStyle(.menu)
        }
        .card()
    }

    private var saveBar: some View {
        Button(action: save) {
            HStack {
                if isSaving { ProgressView().tint(.white) }
                Text(app.isSignedIn ? "Save & sync" : "Save game")
                    .font(.system(.headline, design: .rounded))
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 6)
        }
        .buttonStyle(.borderedProminent)
        .buttonBorderShape(.capsule)
        .controlSize(.large)
        .disabled(metadata == nil || isSaving)
        .padding(.horizontal)
        .padding(.vertical, 10)
        .background(.bar)
    }

    private func setUp() {
        format = LogFormat.all.contains(lastFormat) ? lastFormat : LogFormat.defaultFormat
        selectedPlayer = names.first { PTCGLUsername.same($0, screenName) } ?? ""
        isDuplicate = existing.contains { $0.rawLog == draft.log.sourceText }
        refresh()
    }

    /// Same as the web dialog: choosing a player refills both decks from detection.
    private func refresh() {
        metadata = ImportMetadata(log: draft.log, screenName: selectedPlayer)
        summary = GameSummary(log: draft.log, me: selectedPlayer)
        archetype = metadata?.archetype ?? ""
        oppArchetype = metadata?.oppArchetype ?? ""
    }

    private func save() {
        guard let metadata, let summary, !isSaving else { return }
        isSaving = true
        let game = SavedGame(
            log: draft.log,
            summary: summary,
            metadata: metadata,
            archetype: archetype.isEmpty ? nil : archetype,
            oppArchetype: oppArchetype.isEmpty ? nil : oppArchetype,
            format: format
        )
        context.insert(game)
        try? context.save()
        screenName = selectedPlayer.trimmingCharacters(in: .whitespacesAndNewlines)
        lastFormat = format
        savedCount += 1
        Task {
            if app.isSignedIn { await app.upload(game, context: context) }
            isSaving = false
            dismiss()
        }
    }
}

/// Deck in the web's storage format ("raging-bolt,ogerpon"), with live sprites.
private struct DeckField: View {
    let title: String
    @Binding var value: String

    var body: some View {
        HStack(spacing: 12) {
            SpriteStack(archetype: value.isEmpty ? nil : value, size: 40)
                .frame(width: 60)
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
                TextField("e.g. dragapult or raging-bolt,ogerpon", text: $value)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .font(.system(.body, design: .rounded))
            }
        }
    }
}
