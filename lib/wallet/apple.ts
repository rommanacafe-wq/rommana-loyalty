import { readFile } from 'fs/promises'
import path from 'path'
import { PKPass } from 'passkit-generator'
import { appleWalletConfig } from './config'
import { CAFE_LOCATION, SITE_URL, getWalletMember } from './member'

const IMAGES = ['icon.png', 'icon@2x.png', 'icon@3x.png', 'logo.png', 'logo@2x.png', 'logo@3x.png']

export async function createApplePass(userId: string) {
  const config = appleWalletConfig()
  if (!config) return null

  const member = await getWalletMember(userId)
  const imageDir = path.join(process.cwd(), 'lib/wallet/apple-images')
  const images = Object.fromEntries(
    await Promise.all(
      IMAGES.map(async (name) => [name, await readFile(path.join(imageDir, name))] as const)
    )
  )

  const pass = new PKPass(images, config.certificates, {
    formatVersion: 1,
    passTypeIdentifier: config.passTypeIdentifier,
    teamIdentifier: config.teamIdentifier,
    serialNumber: member.id,
    organizationName: 'Rommana Café',
    description: 'Rommana Rewards loyalty card',
    logoText: 'Rommana Rewards',
    foregroundColor: 'rgb(255, 255, 255)',
    labelColor: 'rgb(200, 169, 107)',
    backgroundColor: 'rgb(98, 11, 11)',
    sharingProhibited: true,
  })

  pass.type = 'storeCard'
  // No points here: this card can't refresh itself yet, so a balance would go out of date.
  pass.secondaryFields.push(
    { key: 'member', label: 'MEMBER', value: member.name },
    { key: 'code', label: 'LOYALTY CODE', value: member.loyaltyCode }
  )
  pass.backFields.push(
    { key: 'points', label: 'Your points and rewards', value: `${SITE_URL}/dashboard` },
    { key: 'about', label: 'Rommana Café', value: '569 Lancaster St W, Kitchener. Show this card when you order to earn points.' }
  )
  pass.setLocations({
    ...CAFE_LOCATION,
    relevantText: "You're near Rommana. Drop in for a coffee!",
  })
  pass.setBarcodes({
    format: 'PKBarcodeFormatQR',
    message: member.qrValue,
    messageEncoding: 'iso-8859-1',
    altText: member.loyaltyCode,
  })

  return pass.getAsBuffer()
}
