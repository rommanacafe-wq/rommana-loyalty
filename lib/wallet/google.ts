import { getGoogleAccessToken, signJwt } from '@/lib/google-auth'
import { googleWalletConfig } from './config'
import { CAFE_LOCATION, SITE_URL, getWalletMember, type WalletMember } from './member'

const SCOPE = 'https://www.googleapis.com/auth/wallet_object.issuer'
const API = 'https://walletobjects.googleapis.com/walletobjects/v1'

type Config = NonNullable<ReturnType<typeof googleWalletConfig>>

async function walletRequest(config: Config, method: string, path: string, body?: object) {
  return fetch(`${API}/${path}`, {
    method,
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${await getGoogleAccessToken(config, SCOPE)}`,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  })
}

const classId = (config: Config) => `${config.issuerId}.rommana_rewards`
const objectId = (config: Config, userId: string) => `${config.issuerId}.member_${userId}`

async function ensureClass(config: Config) {
  const existing = await walletRequest(config, 'GET', `loyaltyClass/${classId(config)}`)
  if (existing.ok) {
    const [saved] = (await existing.json()).merchantLocations ?? []
    if (
      saved?.latitude === CAFE_LOCATION.latitude &&
      saved?.longitude === CAFE_LOCATION.longitude
    ) {
      return
    }

    // The café moved. A failure here shouldn't stop someone adding their card.
    const moved = await walletRequest(config, 'PATCH', `loyaltyClass/${classId(config)}`, {
      merchantLocations: [CAFE_LOCATION],
      reviewStatus: 'UNDER_REVIEW',
    })
    if (!moved.ok) console.error('Google location update failed:', moved.status, await moved.text())
    return
  }
  if (existing.status !== 404) {
    throw new Error(`Google class lookup failed: ${existing.status} ${await existing.text()}`)
  }

  const created = await walletRequest(config, 'POST', 'loyaltyClass', {
    id: classId(config),
    issuerName: 'Rommana Café',
    programName: 'Rommana Rewards',
    programLogo: {
      sourceUri: { uri: `${SITE_URL}/rommana-round.jpg` },
      contentDescription: { defaultValue: { language: 'en', value: 'Rommana Café logo' } },
    },
    hexBackgroundColor: '#620b0b',
    countryCode: 'CA',
    // Google decides how close counts as nearby, and writes the notification.
    merchantLocations: [CAFE_LOCATION],
    reviewStatus: 'UNDER_REVIEW',
  })

  // 409 means another request created it first.
  if (!created.ok && created.status !== 409) {
    throw new Error(`Google class creation failed: ${created.status} ${await created.text()}`)
  }
}

function objectFields(member: WalletMember) {
  return {
    state: 'ACTIVE',
    accountId: member.loyaltyCode,
    accountName: member.name,
    barcode: { type: 'QR_CODE', value: member.qrValue, alternateText: member.loyaltyCode },
    loyaltyPoints: { label: 'Points', balance: { int: member.points } },
  }
}

export async function createGoogleSaveUrl(userId: string) {
  const config = googleWalletConfig()
  if (!config) return null

  const member = await getWalletMember(userId)
  await ensureClass(config)

  const id = objectId(config, userId)
  const created = await walletRequest(config, 'POST', 'loyaltyObject', {
    id,
    classId: classId(config),
    ...objectFields(member),
  })

  if (created.status === 409) {
    const updated = await walletRequest(config, 'PATCH', `loyaltyObject/${id}`, objectFields(member))
    if (!updated.ok) {
      throw new Error(`Google card update failed: ${updated.status} ${await updated.text()}`)
    }
  } else if (!created.ok) {
    throw new Error(`Google card creation failed: ${created.status} ${await created.text()}`)
  }

  const token = signJwt(
    {
      iss: config.clientEmail,
      aud: 'google',
      typ: 'savetowallet',
      iat: Math.floor(Date.now() / 1000),
      origins: [],
      payload: { loyaltyObjects: [{ id, classId: classId(config) }] },
    },
    config.privateKey
  )

  return `https://pay.google.com/gp/v/save/${token}`
}

// Refreshes the saved card. Never throws, so a Google problem can't break earning or redeeming.
export async function syncGoogleWalletPoints(userId: string) {
  const config = googleWalletConfig()
  if (!config) return

  try {
    const member = await getWalletMember(userId)
    const res = await walletRequest(
      config,
      'PATCH',
      `loyaltyObject/${objectId(config, userId)}`,
      objectFields(member)
    )

    // 404 means this customer hasn't added the card.
    if (!res.ok && res.status !== 404) {
      console.error('Google Wallet sync failed:', res.status, await res.text())
    }
  } catch (error) {
    console.error('Google Wallet sync failed:', error)
  }
}

// Marks the saved card as expired when a customer deletes their account.
export async function expireGoogleWalletCard(userId: string) {
  const config = googleWalletConfig()
  if (!config) return

  try {
    const res = await walletRequest(
      config,
      'PATCH',
      `loyaltyObject/${objectId(config, userId)}`,
      { state: 'EXPIRED', accountName: 'Deleted account' }
    )
    if (!res.ok && res.status !== 404) {
      console.error('Google Wallet expiry failed:', res.status, await res.text())
    }
  } catch (error) {
    console.error('Google Wallet expiry failed:', error)
  }
}
