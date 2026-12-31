import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = { title: 'Privacy policy - Rommana Café' }

const sections: { title: string; items: string[] }[] = [
  {
    title: 'What we collect',
    items: [
      'Your name, email address and phone number, and your birthday if you choose to add it.',
      'Your loyalty code, points, rewards, and the amount and date of purchases you scan for.',
      'If you turn on notifications in the app, a code that lets us send them to your phone.',
      'If you order for pickup, what you ordered, your pickup time and any note you add.',
      'Basic, anonymous statistics about how the website and app are used, including your approximate city. We do not track your exact location.',
    ],
  },
  {
    title: 'How we use it',
    items: [
      'To run your account, add your points and give you rewards, including your birthday drink.',
      'To send account emails, and points notifications if you turn them on.',
      'To send café news and offers to the app, only if you choose them. You can turn them off in your profile at any time.',
      'We do not sell your information.',
    ],
  },
  {
    title: 'Who helps us run it',
    items: [
      'Supabase stores the data and Vercel hosts the website. Both may store or process it in the United States.',
      'Google Firebase and Apple deliver notifications if you turn them on.',
      'If you pay for a pickup order in the app, Square takes the payment on its own page. We never see or store your card number.',
      'If you add your card to Google Wallet, Google receives your name, loyalty code and points. An Apple Wallet card is saved to your device.',
    ],
  },
]

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#f8f5f0] px-6 py-10 text-[#2f241f]">
      <div className="mx-auto max-w-2xl space-y-8 leading-7">
        <div>
          <h1 className="text-3xl font-semibold">Privacy policy</h1>
          <p className="mt-3">
            This explains how Rommana Café, in Kitchener, Ontario, handles your information in the
            Rommana Rewards website and the Rommana Café app.
          </p>
        </div>

        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-xl font-semibold">{section.title}</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">
              {section.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}

        <section>
          <h2 className="text-xl font-semibold">Your choices</h2>
          <p className="mt-2">
            You can change your details in your profile, turn notifications off in the app, or{' '}
            <Link className="font-medium text-[#620b0b] underline" href="/delete-account">
              delete your account
            </Link>
            . We keep your information until you delete your account.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold">Contact us</h2>
          <p className="mt-2">
            Questions, or want a copy of your information? Email{' '}
            <a className="font-medium text-[#620b0b] underline" href="mailto:rommana.cafe@gmail.com">
              rommana.cafe@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  )
}
