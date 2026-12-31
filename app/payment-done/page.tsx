import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Payment - Rommana Café', robots: 'noindex' }

// Square sends app customers here after paying. This tab isn't signed in, so it can't show the order.
export default function PaymentDonePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f5f0] px-6 text-center text-[#2f241f]">
      <div>
        <h1 className="font-serif text-3xl font-semibold">Thank you</h1>
        <p className="mt-3 text-lg">Close this page to go back to the app and see your order.</p>
      </div>
    </main>
  )
}
