# Training Court on the App Store

Everything the App Store listing needs, in one place. This mirrors how Collecki was set up (see
`jlgrimes/collecki-ios`): the app is archived and uploaded by hand from Xcode, with no CI upload, and the
listing's privacy policy and support URLs are pages on the product's website.

| Thing | Where |
| --- | --- |
| Bundle ID | `app.trainingcourt.ios` (`project.yml`). Permanent once the app record exists. |
| Team | `MR26CCZ496` (`project.yml`), automatic signing, so Xcode makes the certificates. Nothing signing-related is in the repo. |
| Version / build | `MARKETING_VERSION` 1.0.0, `CURRENT_PROJECT_VERSION` 1 in `project.yml`. App Store Connect refuses a build number it has seen, so raise the build for every upload. |
| Devices | iPhone only (`TARGETED_DEVICE_FAMILY: "1"`), so there are no iPad screenshots to make. |
| Export compliance | `ITSAppUsesNonExemptEncryption` is `NO` in `Info.plist`: only HTTPS and Supabase's sign-in, both standard. No question on each upload. |
| Privacy manifest | `TrainingCourt/Resources/PrivacyInfo.xcprivacy`. Keep in step with the App Privacy answers below. |
| Privacy policy URL | https://trainingcourt.app/privacy (`app/privacy/page.tsx`) |
| Support URL | https://trainingcourt.app/support (`app/support/page.tsx`) |
| Listing text | `metadata/en-US/*.txt`, one file per App Store Connect field (the fastlane `deliver` layout, if it is ever wanted). |

Both pages have to be live on trainingcourt.app (merged and deployed) before the listing is submitted.

## App Privacy answers (App Store Connect > App Privacy)

Tracking: **No**. Nothing in the app is used to track.

Data collected, all **linked to the user**, purpose **App Functionality** only, none used for tracking. It is collected only
when someone signs in to sync; the app has no analytics, ads or crash reporting.

- Contact Info > Email Address (the account)
- Identifiers > User ID (the account id)
- User Content > Other User Content (saved games and the PTCGL username)

Everything else: **not collected**. No camera, photos, location, contacts, purchases or diagnostics.

## Listing fields that are not text files

- Primary category: Utilities. Secondary: Entertainment. (Not Games: the app does not play a game, and Games brings its own rules.)
- Age rating: answer No to every content question, which gives 4+.
- Price: Free. Availability: all countries, or choose.
- Content rights: the deck sprites come from Limitless TCG's image server (https://r2.limitlesstcg.net). Confirm that use is fine with Limitless before launch; it is the likeliest thing for review or a rights holder to question, along with the Pokémon name in the description (the unofficial-fan-tool line is in the description for that reason).
- Review notes: `metadata/en-US/review_notes.txt`. Attach `ios/TrainingCourtKit/Tests/TrainingCourtKitTests/Fixtures/e2eSampleBattleLog.txt` as the review attachment, because the reviewer has no Pokémon TCG Live log to paste.
- Sign-in required for review: **No** (sync is optional).

## Screenshots

Needed: iPhone 6.9" (1320 × 2868), 3 to 10 images, shown on every iPhone size. Take them in the iOS Simulator (iPhone 17 Pro Max, or any 6.9" device) with a sample log:

1. Home with a saved game and the Paste button
2. The review screen: both decks, winner, prizes
3. The turn-by-turn timeline
4. History with the win–loss record

Not made yet: nobody has run the app on a device or in a simulator by hand.

## Ship a build (by hand, like Collecki)

1. Merge the PR that adds this folder, and the privacy and support pages, and let the website deploy them.
2. In App Store Connect: My Apps > + > New App. Platform iOS, name Training Court, primary language English (U.S.), bundle ID `app.trainingcourt.ios` (if it is not in the list, add it first under Certificates, Identifiers & Profiles > Identifiers), SKU anything, such as `trainingcourt-ios`.
3. Fill the listing from `metadata/en-US/`: the text fields, privacy policy and support URLs, App Privacy answers above, age rating, category, screenshots, review notes.
4. On a Mac with Xcode signed in to the team:
   ```sh
   brew install xcodegen
   cd ios
   cp Config/Secrets.example.xcconfig Config/Secrets.xcconfig   # gitignored; fill in the public Supabase URL and anon key, or sync is off in the build
   xcodegen
   open TrainingCourt.xcodeproj
   ```
   Choose Any iOS Device (arm64), then Product > Archive, then Distribute App > App Store Connect > Upload.
5. The build shows up in TestFlight after processing. Test it, pick it on the version page in App Store Connect, and Submit for Review.
6. Before every later upload, raise `CURRENT_PROJECT_VERSION` in `project.yml`. Raise `MARKETING_VERSION` for a new release.

## Not done here, on purpose

- The icon at `TrainingCourt/Resources/Assets.xcassets/AppIcon.appiconset` is still the placeholder. Replace it before submitting.
- No CI upload workflow: Collecki has none. If one is wanted later, it should run only by hand (`workflow_dispatch`) behind a protected GitHub environment, with the App Store Connect API key stored as an environment secret by its owner.
- No Apple signing key, certificate or App Store Connect key is, or should ever be, in this repo.
