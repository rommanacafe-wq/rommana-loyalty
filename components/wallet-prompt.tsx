'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { Wallet } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { isNativeApp, openWalletInApp } from '@/lib/native-app'
import { RommanaRound } from '@/components/rommana-round'

const STORAGE_KEY = 'rommana-wallet-prompt'
const SNOOZE_DAYS = 14

type Platform = 'ios' | 'android' | 'other'

function getPlatform(): Platform {
  const ua = navigator.userAgent
  // iPads report themselves as Macs, but Macs have no touch screen.
  const isIpad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1
  if (/iPhone|iPad|iPod/.test(ua) || isIpad) return 'ios'
  return /Android/.test(ua) ? 'android' : 'other'
}

// Stored value is 'added', or the time (ms) until which the popup stays hidden.
function shouldPrompt() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved !== 'added' && !(Number(saved) > Date.now())
  } catch {
    return false
  }
}

function remember(value: string) {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Private browsing: nothing to remember.
  }
}

export function WalletPrompt({ google, apple }: { google: boolean; apple: boolean }) {
  const [platform, setPlatform] = useState<Platform | null>(null)
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const current = getPlatform()
    const hasError = new URLSearchParams(window.location.search).get('wallet') === 'error'
    setPlatform(current)
    setFailed(hasError)
    // The card wasn't created, so ask again next time.
    if (hasError) remember('0')

    const available = current === 'ios' ? apple : current === 'android' ? google : false
    if (available && !hasError && shouldPrompt()) setOpen(true)
  }, [google, apple])

  const showApple = apple && platform !== 'android'
  const showGoogle = google && platform !== 'ios'

  if (!platform || (!showApple && !showGoogle)) return null

  function snooze() {
    remember(String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000))
    setOpen(false)
  }

  function handleAdd(event: React.MouseEvent, wallet: 'apple' | 'google') {
    remember('added')
    setOpen(false)
    if (!isNativeApp()) return

    // The app can't save the card itself, so it opens the link outside its window.
    event.preventDefault()
    setFailed(false)
    openWalletInApp(wallet).catch((error) => {
      console.error('Wallet link failed:', error)
      remember('0')
      setFailed(true)
    })
  }

  // Plain links, not next/link, so the card isn't created by prefetching.
  const buttons = (
    <div className="grid gap-3">
      {showApple && (
        <a
          href="/api/wallet/apple"
          onClick={(event) => handleAdd(event, 'apple')}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-black px-5 py-3 font-medium text-white transition hover:opacity-90"
        >
          <Wallet className="h-5 w-5" />
          Add to Apple Wallet
        </a>
      )}
      {showGoogle && (
        <a
          href="/api/wallet/google"
          onClick={(event) => handleAdd(event, 'google')}
          className="-mx-1 block max-w-80 py-2 transition hover:opacity-90 sm:mx-auto sm:w-full"
        >
          {/* Google's own artwork. Its rules don't allow changing the shape, colours or text. */}
          <Image
            src="/add-to-google-wallet.png"
            alt="Add to Google Wallet"
            width={1658}
            height={302}
            sizes="320px"
            className="h-auto w-full"
          />
        </a>
      )}
    </div>
  )

  return (
    <>
      <div className="rommana-card rounded-3xl p-6">
        <p className="text-sm uppercase tracking-[0.18em] text-[#620b0b]/70">Digital Wallet</p>
        <p className="mb-5 mt-2 text-sm text-[#4d3f38]">
          Keep your member card on your phone and scan it without logging in.
        </p>
        {failed && (
          <p role="alert" className="mb-4 text-sm font-medium text-[#620b0b]">
            We couldn&apos;t create your card. Please try again in a minute.
          </p>
        )}
        {buttons}
      </div>

      <Dialog open={open} onOpenChange={(next) => !next && snooze()}>
        <DialogContent
          // Focus the popup itself, so no button looks pre-selected.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            ;(event.currentTarget as HTMLElement).focus()
          }}
          className="outline-none rounded-3xl border border-[#620b0b]/10 bg-[#fffdf9] text-[#2f241f] shadow-2xl sm:max-w-md"
        >
          <DialogHeader className="items-center text-center sm:text-center">
            <div className="mb-2 overflow-hidden rounded-2xl">
              <RommanaRound size={88} variant="bare" />
            </div>
            <DialogTitle className="text-2xl text-[#2f241f]">
              Add your Rommana card to your phone
            </DialogTitle>
            <DialogDescription className="text-[#4d3f38]">
              Next time, just open your wallet and scan to earn points. No login needed.
            </DialogDescription>
          </DialogHeader>
          {buttons}
          <button
            type="button"
            onClick={snooze}
            className="min-h-11 text-sm font-medium text-[#620b0b] hover:underline"
          >
            Not now
          </button>
        </DialogContent>
      </Dialog>
    </>
  )
}
