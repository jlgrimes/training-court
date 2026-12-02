# Training Court for iOS

A native SwiftUI app for [Training Court](https://trainingcourt.app). v1 does one thing well: **import a Pokémon TCG Live battle log** and turn it into a saved game.

- **Paste** with the system paste button (no clipboard prompt), type/paste into a text sheet, open a `.txt` file, drag text onto the app, or use *Open in → Training Court* on a text file.
- **Review**: pick which player you are (remembered), see both decks with sprites, the winner, prizes, who went first and a turn-by-turn timeline. Decks can be edited before saving. Format picker. Duplicate warning.
- **History**: everything is saved on device with SwiftData, with your overall record.
- **Sync (optional)**: sign in with your trainingcourt.app email/password and saved games are inserted into the same Supabase `logs` table the web import writes to (and `user data.live_screen_name` is updated, like the web).

## Layout

```
ios/
  project.yml              XcodeGen spec (the .xcodeproj is generated, not committed)
  Config/                  Shared.xcconfig + Secrets.example.xcconfig
  TrainingCourt/           SwiftUI app (App, Models, Sync, Views, Resources)
  TrainingCourtKit/        Pure Swift package: parser, archetype detector, summaries
```

`TrainingCourtKit` is a port of the web's `battle-log.utils.ts`, `lib/i18n/battle-log.ts`, `lib/i18n/pokemon.ts` and `archetype.utils.ts`. The archetype detector is the **same ordered first-match list** as the web — when a deck is added to `getPokemonToFind` on the web, add it at the same position in `ArchetypeDetector.pokemonToFind`.

Its tests run real logs from the web repo's fixtures. Each `Fixtures/*.golden.json` is the output of the web's TypeScript parser for that log, so the tests prove the Swift port gives the same players, decks, winner, sections, prizes and saved metadata.

## Run it

```sh
brew install xcodegen
cd ios
xcodegen
open TrainingCourt.xcodeproj
```

Pick an iPhone simulator and run. To run on a device, choose your team under Signing & Capabilities.

Package tests without Xcode: `cd ios/TrainingCourtKit && swift test` (works on macOS and Linux).

### Enabling sync

Sync is off unless the build has Supabase settings:

```sh
cp Config/Secrets.example.xcconfig Config/Secrets.xcconfig   # gitignored
# fill in the same public URL and anon key as NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY
xcodegen
```

Without it the app is fully usable and local-only.

## App Store

The listing text, privacy answers, screenshot list and the by-hand steps to ship a build are in [`AppStore/README.md`](AppStore/README.md). The privacy policy and support pages it points to are `app/privacy` and `app/support` on the website.

## Known differences / notes

- Saved fields (`archetype`, `opp_archetype`, `turn_order`, `result`) are computed exactly like the web. The web's turn attribution matches player names by substring, so when one name contains the other (e.g. `test` / `testOpp`) the web saves the wrong `turn_order`. The app keeps that for parity in saved data but uses exact names for the on-screen timeline, first/second and prize counts.
- No share extension yet; text files and drag-and-drop work through the main app.
- Deleting a game only removes it from the device.
