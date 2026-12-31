import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Delete your account - Rommana Café' }

export default function DeleteAccountPage() {
  return (
    <main className="min-h-screen bg-[#f8f5f0] px-6 py-10 text-[#2f241f]">
      <div className="mx-auto max-w-2xl space-y-5 leading-7">
        <h1 className="text-3xl font-semibold">Delete your Rommana Café account</h1>
        <ol className="list-decimal space-y-2 pl-5">
          <li>Log in to the Rommana Café app, or to Rommana Rewards on this website.</li>
          <li>Open your profile.</li>
          <li>Choose &quot;Delete my account&quot; and type DELETE to confirm.</li>
        </ol>
        <p>
          This permanently removes your profile, points, purchase history and rewards from Rommana
          Rewards. It can&apos;t be undone.
        </p>
        <p>
          Can&apos;t log in? Email{' '}
          <a className="font-medium text-[#620b0b] underline" href="mailto:rommana.cafe@gmail.com">
            rommana.cafe@gmail.com
          </a>{' '}
          from the address on your account.
        </p>
        <Link
          href="/profile"
          className="inline-flex min-h-12 items-center rounded-2xl bg-[#620b0b] px-6 py-3 font-medium text-white"
        >
          Go to my profile
        </Link>
      </div>
    </main>
  )
}
