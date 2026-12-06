import SwiftUI
import TrainingCourtKit

/// The scoreboard: you on the left, opponent on the right.
struct MatchupCard: View {
    let summary: GameSummary
    let myArchetype: String?
    let opponentArchetype: String?

    var body: some View {
        VStack(spacing: 16) {
            HStack(alignment: .top, spacing: 12) {
                side(summary.me, archetype: myArchetype, label: "You")
                Text("vs")
                    .font(.system(.title3, design: .rounded, weight: .black))
                    .foregroundStyle(.tertiary)
                    .padding(.top, 34)
                side(summary.opponent, archetype: opponentArchetype, label: "Opponent")
            }
            Divider()
            HStack(spacing: 8) {
                StatChip(icon: "arrow.triangle.2.circlepath", text: "\(summary.turnCount) turns")
                StatChip(icon: summary.me.wentFirst ? "1.circle.fill" : "2.circle.fill",
                         text: summary.me.wentFirst ? "Went first" : "Went second")
            }
        }
        .card()
    }

    private func side(_ side: GameSummary.Side, archetype: String?, label: String) -> some View {
        VStack(spacing: 8) {
            Text(label.uppercased())
                .font(.caption2.weight(.bold))
                .tracking(1.2)
                .foregroundStyle(.secondary)
            SpriteStack(archetype: archetype, size: 64)
                .frame(height: 64)
            Text(ArchetypeName.display(archetype))
                .font(.system(.subheadline, design: .rounded, weight: .semibold))
                .multilineTextAlignment(.center)
                .lineLimit(2)
                .minimumScaleFactor(0.8)
            Text(side.name)
                .font(.caption)
                .foregroundStyle(.secondary)
                .lineLimit(1)
            ResultBadge(result: side.result)
            PrizeDots(taken: side.prizesTaken)
        }
        .frame(maxWidth: .infinity)
    }
}
