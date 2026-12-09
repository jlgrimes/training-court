import SwiftData
import SwiftUI
import TrainingCourtKit

struct AccountView: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var context
    @Environment(AppState.self) private var app
    @AppStorage("ptcglScreenName") private var screenName = ""
    @Query private var games: [SavedGame]

    @State private var email = ""
    @State private var password = ""

    private var unsynced: [SavedGame] { games.filter { $0.remoteID == nil } }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("PTCGL username", text: $screenName)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                } header: {
                    Text("Pokémon TCG Live")
                } footer: {
                    Text("Used to pick your side automatically when you import a game.")
                }

                if !app.isSyncConfigured {
                    Section("Training Court account") {
                        Label("Sync isn't set up in this build, so games stay on this device.", systemImage: "iphone")
                            .font(.subheadline)
                    }
                } else if let user = app.user {
                    Section {
                        LabeledContent("Signed in", value: user.email ?? "Account")
                        Button {
                            Task { await app.uploadUnsynced(unsynced, context: context) }
                        } label: {
                            HStack {
                                Label("Sync \(unsynced.count) game\(unsynced.count == 1 ? "" : "s")", systemImage: "icloud.and.arrow.up")
                                if app.isWorking { Spacer(); ProgressView() }
                            }
                        }
                        .disabled(unsynced.isEmpty || app.isWorking)
                        Button("Sign out", role: .destructive) { Task { await app.signOut() } }
                    } header: {
                        Text("Training Court account")
                    } footer: {
                        Text("To delete your account and everything saved to it, sign in on trainingcourt.app and choose Delete account in Preferences.")
                    }
                } else {
                    Section {
                        TextField("Email", text: $email)
                            .textContentType(.username)
                            .keyboardType(.emailAddress)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                        SecureField("Password", text: $password)
                            .textContentType(.password)
                        Button {
                            Task {
                                await app.signIn(email: email, password: password)
                                if app.isSignedIn { password = "" }
                            }
                        } label: {
                            HStack {
                                Text("Sign in")
                                if app.isWorking { Spacer(); ProgressView() }
                            }
                        }
                        .disabled(email.isEmpty || password.isEmpty || app.isWorking)
                        if let error = app.lastError {
                            Text(error).font(.footnote).foregroundStyle(Theme.loss)
                        }
                    } header: {
                        Text("Training Court account")
                    } footer: {
                        Text("Sign in with your trainingcourt.app email to sync imported games. No account? [Create one on the web](https://trainingcourt.app/login).")
                    }
                }

                Section {
                    Link(destination: URL(string: "https://trainingcourt.app")!) {
                        Label("Open trainingcourt.app", systemImage: "safari")
                    }
                    Link(destination: URL(string: "https://trainingcourt.app/privacy")!) {
                        Label("Privacy", systemImage: "hand.raised")
                    }
                    Link(destination: URL(string: "https://trainingcourt.app/support")!) {
                        Label("Support", systemImage: "questionmark.circle")
                    }
                } footer: {
                    Text("Sprites from Limitless TCG.")
                }
            }
            .navigationTitle("Account")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
    }
}
