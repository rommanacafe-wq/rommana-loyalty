# Rommana Café phone app

The iPhone and Android apps open the live website and add notifications and wallet cards.
Website changes reach the app right away. Only changes to `ios/`, `android/`,
`capacitor.config.ts` or the Capacitor packages need a new store release.

App ID (permanent): `ca.rommana.rewards`

## Before the first build

1. Run `scripts/007_create_push_tokens.sql` in Supabase.
2. In Firebase, create a project and add an Android app and an iOS app, both `ca.rommana.rewards`.
3. In Apple Developer, create a push key (.p8) and upload it to Firebase > Cloud Messaging.
4. In App Store Connect, create the app with the same ID, and an API key with the Admin role.
5. Add these to Vercel. Never commit them:
   - Notifications: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`
   - Google Wallet: nothing to add. The issuer ID is in `lib/wallet/config.ts`. Google
     granted publishing access on December 31, 2026, so every Android customer sees the button.
     It uses the Firebase service account, which needs the
     Google Wallet API turned on in its project and Developer access in the Google Pay & Wallet
     Console. To use a separate account, also add `GOOGLE_WALLET_CLIENT_EMAIL` and
     `GOOGLE_WALLET_PRIVATE_KEY`
   - Apple Wallet: `APPLE_PASS_TYPE_ID`, `APPLE_TEAM_ID`, `APPLE_PASS_CERT`, `APPLE_PASS_KEY`,
     `APPLE_WWDR_CERT`, and `APPLE_PASS_KEY_PASSPHRASE` if the key has one
6. Add these in GitHub > Settings > Secrets and variables > Actions:

| Secret | What to paste |
|---|---|
| `FIREBASE_ANDROID_CONFIG` | Everything in `google-services.json` |
| `FIREBASE_IOS_CONFIG` | Everything in `GoogleService-Info.plist` |
| `APPLE_TEAM_ID` | Team ID from Apple Developer |
| `APP_STORE_KEY_ID`, `APP_STORE_ISSUER_ID` | Shown beside the App Store Connect API key |
| `APP_STORE_KEY` | Everything in that key's `.p8` file |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` | The Play Store signing key (alias `rommana`) |

## Build (no Mac needed)

In GitHub, open Actions, pick a build and choose Run workflow.

- **Build Android app** makes a test app you can install on a phone, and the Play Store file once
  the signing key is set.
- **Build iPhone app** sends the app to App Store Connect, where TestFlight can install it.

## Announcements

People listed in the `announcement_admins` table send them at `/staff/announcements`. Other staff can't. They only reach customers who ticked
"café news and offers" in the app.

## Store listing links

- Privacy policy: `/privacy`
- Account deletion: `/delete-account`

## Pickup ordering

Ordering stays hidden until both of these are done:

1. Run `scripts/010_create_pickup_orders.sql` in Supabase.
2. In Vercel, add `SQUARE_ACCESS_TOKEN` (the Production access token from
   developer.squareup.com) for Production, then redeploy. Keep it secret: never
   put it in this repository.

Ordering then starts as "Staff only", so only staff accounts see it. Test it, then
open it to customers from Staff > Pickup orders. The same page pauses it.

- The menu, prices, sold-out items, tax and opening hours come from Square.
- `lib/pickup/menu-config.ts` lists which items can be ordered.
- `lib/pickup/rules.ts` holds the preparation time and the pay-at-café limit.
- Square's regular hours do not include holidays, so pause ordering on those days.
