'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { Gift } from '@/lib/tatreez'

export function SurpriseBox({ onDone }: { onDone: () => void }) {
  const [state, setState] = useState<'closed' | 'opening' | 'failed'>('closed')
  const [gift, setGift] = useState<Gift | null>(null)
  const router = useRouter()

  async function open() {
    setState('opening')
    try {
      // Let the box shake for a moment, even on a fast connection.
      const [res] = await Promise.all([
        fetch('/api/tatreez/open', { method: 'POST' }),
        new Promise((resolve) => setTimeout(resolve, 1100)),
      ])
      if (!res.ok) throw new Error(String(res.status))
      setGift(await res.json())
    } catch (error) {
      console.error('Surprise box failed:', error)
      setState('failed')
    }
  }

  function finish() {
    onDone()
    router.refresh()
  }

  return (
    <div className="mb-4 rounded-3xl bg-[#f3eee8] p-5 text-center">
      <svg
        viewBox="0 0 160 150"
        aria-hidden="true"
        className={`mx-auto block w-40 overflow-visible ${state === 'opening' && !gift ? 'surprise-shake' : ''}`}
      >
        <rect x="30" y="66" width="100" height="72" rx="6" fill="#620b0b" />
        <path d="M80 66v72" stroke="#c8a96b" strokeWidth="14" />
        <path
          d="M46 84l8 8m0-8l-8 8M46 112l8 8m0-8l-8 8M106 84l8 8m0-8l-8 8M106 112l8 8m0-8l-8 8"
          stroke="#e9d9c2"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <g className={gift ? 'surprise-lid' : undefined}>
          <rect x="22" y="46" width="116" height="24" rx="6" fill="#7d1717" />
          <path d="M80 46v24" stroke="#c8a96b" strokeWidth="14" />
          <path
            d="M80 45C60 10 34 26 50 40c8 7 22 6 30 5c8 1 22 2 30-5c16-14-10-30-30 5z"
            fill="none"
            stroke="#c8a96b"
            strokeWidth="7"
            strokeLinejoin="round"
          />
        </g>
      </svg>

      <div aria-live="polite">
        {gift && (
          <div className="surprise-gift">
            <p className="text-sm text-[#4d3f38]">Mabrouk! You got</p>
            <p className="mt-1 text-2xl font-semibold text-[#620b0b]">{gift.title}</p>
            <p className="mt-2 text-sm text-[#4d3f38]">
              {gift.points ? (
                'They’re already in your balance.'
              ) : (
                <>
                  Show your member card at the counter to use it. It&apos;s saved in{' '}
                  <Link href="/rewards" className="font-medium text-[#620b0b] underline">
                    your rewards
                  </Link>
                  .
                </>
              )}
            </p>
          </div>
        )}
        {state === 'failed' && (
          <p className="mt-2 text-sm font-medium text-[#620b0b]">
            The box didn&apos;t open. Your gift is safe. Please try again.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={gift ? finish : open}
        disabled={state === 'opening' && !gift}
        className="mt-4 min-h-12 w-full rounded-2xl bg-[#620b0b] px-5 py-3 font-medium text-[#f8f5f0] disabled:opacity-60"
      >
        {gift ? 'Done' : state === 'opening' ? 'Opening...' : 'Open my surprise box'}
      </button>
    </div>
  )
}
