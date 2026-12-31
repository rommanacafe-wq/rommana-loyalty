'use client'

import { useEffect } from 'react'

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error])

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f5f0] px-6 text-[#2f241f]">
      <div className="max-w-md space-y-4 text-center">
        <p className="arabic-hero arabic-hero-small text-[#620b0b]/90">عفواً</p>
        <h1 className="text-2xl font-semibold">Something went wrong</h1>
        <p className="text-[#4d3f38]">Your points are safe. Please try again.</p>
        <button type="button" onClick={reset} className="inline-flex min-h-12 items-center rounded-2xl bg-[#620b0b] px-6 py-3 font-medium text-white">
          Try again
        </button>
      </div>
    </main>
  )
}
