# Rommana Rewards phone app

The iPhone and Android apps open the live website and add notifications and wallet cards.
Website changes reach the app right away. Only changes to `ios/`, `android/`,
`capacitor.config.ts` or the Capacitor packages need a new store release.

App ID (permanent): `ca.rommana.rewards`

## Before the first build

1. Run `scripts/007_create_push_tokens.sql` in Supabase.
2. In Firebase, create a project and add an Android app and an iOS app, both `ca.rommana.rewards`.
   - `google-services.json` goes in `android/app/`
   - `GoogleService-Info.plist` goes in `ios/App/App/`
   - The app crashes at launch or won't build without these.
3. In Apple Developer, create a push key (.p8) and upload it to Firebase > Cloud Messaging.
4. Add these to Vercel. Never commit them:
   - Notifications: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
   - Google Wallet: `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_CLIENT_EMAIL`, `GOOGLE_WALLET_PRIVATE_KEY`
   - Apple Wallet: `APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_PASS_CERT`, `APPLE_PASS_KEY`,
     `APPLE_WWDR_CERT`, and `APPLE_PASS_KEY_PASSPHRASE` if the key has one

## Build

Needs Node 24. Run `npm ci` and `npx cap sync` first.

- Android: `npx cap open android`, then Build > Generate Signed App Bundle.
- iPhone: needs a Mac with Xcode. `npx cap open ios`, choose the team, then Product > Archive.

## Store listing links

- Privacy policy: `/privacy`
- Account deletion: `/delete-account`
