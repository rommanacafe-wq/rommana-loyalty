import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f5f0] px-6 text-[#2f241f]">
      <div className="max-w-md space-y-4 text-center">
        <p className="arabic-hero arabic-hero-small text-[#620b0b]/90">أهلاً</p>
        <h1 className="text-2xl font-semibold">This page isn&apos;t here</h1>
        <p className="text-[#4d3f38]">The link may be old, or typed wrong.</p>
        <Link href="/dashboard" className="inline-flex min-h-12 items-center rounded-2xl bg-[#620b0b] px-6 py-3 font-medium text-white">
          Go to my rewards
        </Link>
      </div>
    </main>
  )
}
