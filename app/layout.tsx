import type { Metadata, Viewport } from 'next'
import { Inter, Playfair_Display, Geist_Mono, Noto_Naskh_Arabic } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const _inter = Inter({ subsets: ['latin'] })
const _playfair = Playfair_Display({ subsets: ['latin'] })
const _geistMono = Geist_Mono({ subsets: ['latin'] })
const notoNaskhArabic = Noto_Naskh_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-arabic',
})

const title = 'Rommana Rewards - Rommana Café, Kitchener'
const description =
  'Join free and start with 10 points. Earn 1 point for every $1 at Rommana Café, then trade them for drinks and pastries.'

export const metadata: Metadata = {
  metadataBase: new URL('https://rewards.rommana.ca'),
  title,
  description,
  openGraph: {
    title,
    description,
    siteName: 'Rommana Café',
    locale: 'en_CA',
    type: 'website',
    images: [{ url: '/share.png', width: 1200, height: 630, alt: 'Rommana Café rewards' }],
  },
  twitter: { card: 'summary_large_image' },
  manifest: '/manifest.json',
  icons: {
    icon: [
      {
        url: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        url: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
    apple: '/apple-touch-icon.png',
    shortcut: '/icon-192.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#620b0b',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={notoNaskhArabic.variable}>
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}