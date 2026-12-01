import SwiftData
import SwiftUI

@main
struct TrainingCourtApp: App {
    @State private var app = AppState()

    var body: some Scene {
        WindowGroup {
            HomeView()
                .environment(app)
                .tint(Theme.accent)
        }
        .modelContainer(for: SavedGame.self)
    }
}
