// Each wallet stays hidden until all of its environment variables are set in Vercel.

// Accepts keys pasted with real line breaks or with \n.
export function pem(value: string | undefined) {
  return value?.replace(/\\n/g, '\n').trim()
}

// Rommana Café's Google Wallet account. Not a secret: it appears in every saved card.
const GOOGLE_ISSUER_ID = '3388000000023282815'

// Until Google grants publishing access, only its test users can save a card,
// so only staff see the button. Set to true once Google approves.
const GOOGLE_WALLET_PUBLIC = false

export function googleWalletConfig() {
  const issuerId = process.env.GOOGLE_WALLET_ISSUER_ID?.trim() || GOOGLE_ISSUER_ID
  // Uses the notifications service account unless the wallet has its own.
  // Email and key must come from the same account.
  const source = process.env.GOOGLE_WALLET_PRIVATE_KEY ? 'GOOGLE_WALLET' : 'FIREBASE'
  const clientEmail = process.env[`${source}_CLIENT_EMAIL`]?.trim()
  const privateKey = pem(process.env[`${source}_PRIVATE_KEY`])

  return clientEmail && privateKey ? { issuerId, clientEmail, privateKey } : null
}

export function appleWalletConfig() {
  const passTypeIdentifier = process.env.APPLE_PASS_TYPE_ID?.trim()
  const teamIdentifier = process.env.APPLE_TEAM_ID?.trim()
  const signerCert = pem(process.env.APPLE_PASS_CERT)
  const signerKey = pem(process.env.APPLE_PASS_KEY)
  const wwdr = pem(process.env.APPLE_WWDR_CERT)

  return passTypeIdentifier && teamIdentifier && signerCert && signerKey && wwdr
    ? {
        passTypeIdentifier,
        teamIdentifier,
        certificates: {
          signerCert,
          signerKey,
          signerKeyPassphrase: process.env.APPLE_PASS_KEY_PASSPHRASE || undefined,
          wwdr,
        },
      }
    : null
}

export function availableWallets(isStaff: boolean) {
  return {
    google: (GOOGLE_WALLET_PUBLIC || isStaff) && !!googleWalletConfig(),
    apple: !!appleWalletConfig(),
  }
}
