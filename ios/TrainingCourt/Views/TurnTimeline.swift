import SwiftUI
import TrainingCourtKit

/// Turn-by-turn summary. Each turn collapses to one line; tap to see every action.
struct TurnTimeline: View {
    let summary: GameSummary
    @State private var expanded: Set<Int> = []

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Turn by turn")
                .font(.system(.title3, design: .rounded, weight: .bold))
            ForEach(summary.rows) { row in
                TurnCard(row: row, isExpanded: expanded.contains(row.number)) {
                    withAnimation(.snappy) {
                        if expanded.contains(row.number) { expanded.remove(row.number) } else { expanded.insert(row.number) }
                    }
                }
            }
        }
        .sensoryFeedback(.selection, trigger: expanded)
    }
}

private struct TurnCard: View {
    let row: GameSummary.TurnRow
    let isExpanded: Bool
    let toggle: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Button(action: toggle) {
                HStack(spacing: 12) {
                    Text("\(row.number)")
                        .font(.system(.callout, design: .rounded, weight: .bold).monospacedDigit())
                        .frame(width: 32, height: 32)
                        .background(row.isMine ? Theme.accent : Color.secondary.opacity(0.25), in: Circle())
                        .foregroundStyle(row.isMine ? .white : .primary)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(row.owner.isEmpty ? row.title : row.owner)
                            .font(.subheadline.weight(.semibold))
                            .lineLimit(1)
                        HStack(spacing: 8) {
                            Text("\(row.actions.count) actions")
                            if row.prizesTakenThisTurn > 0 {
                                Label("\(row.prizesTakenThisTurn)", systemImage: "rectangle.stack.fill")
                                    .foregroundStyle(Theme.prize)
                            }
                            if row.knockOuts > 0 {
                                Label("\(row.knockOuts) KO", systemImage: "bolt.fill")
                                    .foregroundStyle(Theme.loss)
                            }
                        }
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 2) {
                        Text("\(row.myPrizesLeft) – \(row.opponentPrizesLeft)")
                            .font(.system(.subheadline, design: .rounded, weight: .bold).monospacedDigit())
                        Text("prizes left")
                            .font(.caption2)
                            .foregroundStyle(.secondary)
                    }
                    Image(systemName: "chevron.down")
                        .font(.caption.weight(.bold))
                        .foregroundStyle(.tertiary)
                        .rotationEffect(.degrees(isExpanded ? 180 : 0))
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if isExpanded {
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(Array(row.actions.enumerated()), id: \.offset) { _, action in
                        ActionRow(action: action)
                    }
                }
                .padding(.leading, 44)
                .transition(.opacity.combined(with: .move(edge: .top)))
            }
        }
        .padding(14)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }
}

private struct ActionRow: View {
    let action: BattleLogAction

    private var tint: Color? {
        if action.title.contains("Knocked Out") { return Theme.loss }
        if action.title.contains("Prize") { return Theme.prize }
        return nil
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(action.title)
                .font(.footnote.weight(.medium))
                .foregroundStyle(tint ?? .primary)
            ForEach(Array(action.details.enumerated()), id: \.offset) { _, detail in
                Text(Self.clean(detail))
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    static func clean(_ line: String) -> String {
        var s = line.trimmingCharacters(in: .whitespacesAndNewlines)
        while let first = s.first, first == "-" || first == "•" {
            s = String(s.dropFirst()).trimmingCharacters(in: .whitespaces)
        }
        return s
    }
}
