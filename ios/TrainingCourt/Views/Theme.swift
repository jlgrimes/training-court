import SwiftUI
import TrainingCourtKit

enum Theme {
    static let accent = Color("AccentColor")
    static let win = Color(red: 0.16, green: 0.78, blue: 0.50)
    static let loss = Color(red: 0.95, green: 0.33, blue: 0.38)
    static let prize = Color(red: 0.98, green: 0.76, blue: 0.24)

    static func color(for result: RoundResult) -> Color {
        result == .win ? win : loss
    }

    static let cardShape = RoundedRectangle(cornerRadius: 22, style: .continuous)

    static var background: some View {
        LinearGradient(
            colors: [Color(.systemGroupedBackground), Color(.systemGroupedBackground), accent.opacity(0.10)],
            startPoint: .top, endPoint: .bottom
        )
        .ignoresSafeArea()
    }
}

struct CardModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(18)
            .background(.regularMaterial, in: Theme.cardShape)
            .overlay(Theme.cardShape.strokeBorder(.white.opacity(0.08)))
    }
}

extension View {
    func card() -> some View { modifier(CardModifier()) }
}

/// Deck sprites from the same Limitless URLs as the web. Two-Pokémon archetypes
/// ("talonflame,dusknoir") show both, overlapped.
struct SpriteStack: View {
    let archetype: String?
    var size: CGFloat = 48

    var body: some View {
        let urls = Sprites.urls(forArchetype: archetype)
        HStack(spacing: -size * 0.3) {
            if urls.isEmpty {
                Image(systemName: "questionmark.circle.fill")
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(.tertiary)
                    .frame(width: size * 0.7, height: size * 0.7)
                    .frame(width: size, height: size)
            }
            ForEach(urls, id: \.self) { url in
                AsyncImage(url: url, transaction: Transaction(animation: .easeOut(duration: 0.2))) { phase in
                    switch phase {
                    case .success(let image):
                        image.resizable().interpolation(.none).scaledToFit()
                    case .failure:
                        Image(systemName: "questionmark").foregroundStyle(.tertiary)
                    default:
                        Circle().fill(.quaternary).padding(size * 0.2)
                    }
                }
                .frame(width: size, height: size)
            }
        }
        .accessibilityLabel(ArchetypeName.display(archetype))
    }
}

struct ResultBadge: View {
    let result: RoundResult
    var large = false

    var body: some View {
        Text(result == .win ? (large ? "WIN" : "W") : (large ? "LOSS" : "L"))
            .font(.system(large ? .headline : .caption, design: .rounded, weight: .heavy))
            .foregroundStyle(.white)
            .padding(.horizontal, large ? 14 : 8)
            .padding(.vertical, large ? 6 : 3)
            .background(Theme.color(for: result), in: Capsule())
    }
}

struct StatChip: View {
    let icon: String
    let text: String

    var body: some View {
        Label(text, systemImage: icon)
            .font(.subheadline.weight(.medium))
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(.thinMaterial, in: Capsule())
    }
}

/// Six dots, filled for prizes taken.
struct PrizeDots: View {
    let taken: Int
    var color: Color = Theme.prize

    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<6, id: \.self) { i in
                Circle()
                    .fill(i < taken ? color : Color.secondary.opacity(0.25))
                    .frame(width: 7, height: 7)
            }
        }
        .accessibilityLabel("\(taken) of 6 prizes taken")
    }
}
