# Training Court on the App Store, with `asc`

Set up for [`asc`](https://github.com/rorkai/App-Store-Connect-CLI), the App Store Connect CLI. Collecki's repo
(`jlgrimes/collecki-ios`) carries no `asc` files, workflow or fastlane config: its App Store side is only the Xcode
project settings (team, version and build, export-compliance flag, privacy manifest). So the same is true here, and nothing
about your App Store Connect login is in this repo. `asc` keeps the API key in your own keychain (`asc auth login`).

| Thing | Where |
| --- | --- |
| Bundle ID | `app.trainingcourt.ios` (`../project.yml`). Permanent once the app record exists. |
| Team | `MR26CCZ496`, automatic signing |
| Version / build | `MARKETING_VERSION` 1.0.0, `CURRENT_PROJECT_VERSION` 1. App Store Connect refuses a build number it has seen; raise it for every upload (`asc builds next-build-number` tells you the next one). |
| Devices | iPhone only, so no iPad screenshots |
| Export compliance | `ITSAppUsesNonExemptEncryption` is `NO` in `Info.plist` |
| Privacy manifest | `../TrainingCourt/Resources/PrivacyInfo.xcprivacy`, kept in step with the App Privacy answers below |
| Listing text | `metadata/`, in `asc metadata`'s own layout: `app-info/en-US.json` (name, subtitle, privacy policy URL) and `version/1.0.0/en-US.json` (description, keywords, promotional text, support and marketing URLs, what's new) |
| Review notes | `review/review_notes.txt` |
| Privacy policy and support URLs | https://trainingcourt.app/privacy and /support, from `app/privacy` and `app/support` in this repo. App Store Connect needs both URLs to submit, so they are here. |

## What you do (nothing here has been run against App Store Connect)

1. Install and sign in, once, on your Mac: `brew install asc`, then `asc auth login --name "TrainingCourt" --key-id ... --issuer-id ... --private-key /path/to/AuthKey.p8` (keys are made at https://appstoreconnect.apple.com/access/integrations/api). Check with `asc auth status --validate`.
2. Create the app record: App Store Connect > My Apps > + > New App, iOS, name Training Court, English (U.S.), bundle ID `app.trainingcourt.ios` (add the identifier first under Certificates, Identifiers & Profiles if it is not listed), SKU `trainingcourt-ios`. Then `asc apps list --output table` shows its ID: use it as `APP_ID` below.
3. Push the listing text, looking before you leap:
   ```sh
   cd ios/AppStore
   asc metadata validate --app APP_ID --version 1.0.0 --dir ./metadata
   asc metadata push --app APP_ID --version 1.0.0 --dir ./metadata --dry-run
   asc metadata push --app APP_ID --version 1.0.0 --dir ./metadata --confirm
   asc versions update --version-id VERSION_ID --copyright "2026 Jared Grimes"   # VERSION_ID from `asc versions list --app APP_ID`
   ```
4. Build and upload to TestFlight (needs Xcode signed in to the team):
   ```sh
   brew install xcodegen
   cd ios
   cp Config/Secrets.example.xcconfig Config/Secrets.xcconfig   # gitignored; the public Supabase URL and anon key, or sync is off in the build
   xcodegen
   asc xcode archive --project TrainingCourt.xcodeproj --scheme TrainingCourt --archive-path .asc/artifacts/TrainingCourt.xcarchive
   asc xcode export --archive-path .asc/artifacts/TrainingCourt.xcarchive --ipa-path .asc/artifacts/TrainingCourt.ipa
   asc publish testflight --app APP_ID --ipa .asc/artifacts/TrainingCourt.ipa --group GROUP_ID --wait
   ```
   (The `asc xcode` flags are from its docs and `--help`; I could not run them here, so check them first.) Or archive in Xcode (Product > Archive > Distribute App > App Store Connect).
5. In App Store Connect, by hand: the App Privacy answers, age rating, category, price, screenshots, and attaching the build to the version. Then Submit for Review.

## App Privacy answers (App Store Connect > App Privacy)

Tracking: **No**.

Collected, all **linked to the user**, purpose **App Functionality** only, none used for tracking, and only when someone signs
in to sync (the app has no analytics, ads or crash reporting):

- Contact Info > Email Address (the account)
- Identifiers > User ID (the account id)
- User Content > Other User Content (saved games and the PTCGL username)

Everything else: not collected. No camera, photos, location, contacts, purchases or diagnostics.

## Other listing fields

- Categories: Utilities primary, Entertainment secondary (not Games: the app plays no game).
- Age rating: No to every content question, which gives 4+. Price: Free.
- Sign-in required for review: **No**. Attach `../TrainingCourtKit/Tests/TrainingCourtKitTests/Fixtures/e2eSampleBattleLog.txt` as the review attachment: the reviewer has no Pokémon TCG Live log.
- Content rights: the deck sprites load from Limitless TCG's image server (https://r2.limitlesstcg.net). Confirm that use is fine before launch, along with the Pokémon name in the description (the unofficial-fan-tool line is there for that reason).

## Screenshots

iPhone 6.9" (1320 × 2868), 3 to 10 images. Take them in the iOS Simulator with a sample log: Home with a saved game, the review screen, the turn timeline, History with the record. Not made yet.

## Not done

- The app icon (`../TrainingCourt/Resources/Assets.xcassets/AppIcon.appiconset`) is still a placeholder.
- No CI upload workflow, since Collecki has none. If one is wanted, it should run only by hand (`workflow_dispatch`) behind a protected GitHub environment, with the API key stored there by its owner (`setup-asc` + `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_PRIVATE_KEY_B64`, `ASC_APP_ID`).
- No signing key, certificate or API key is in this repo, and none should ever be.
