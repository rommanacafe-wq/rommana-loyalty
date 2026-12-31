import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Gift, ArrowRight, Download } from 'lucide-react'
import QRCode from 'react-qr-code'
import { BirthdayBanner } from '@/components/birthday-banner'
import { HideInApp } from '@/components/hide-in-app'
import { PushSettings } from '@/components/push-settings'
import { WalletPrompt } from '@/components/wallet-prompt'
import { canSeeOrdering, getPickupMode } from '@/lib/pickup/access'
import { canSendAnnouncements } from '@/lib/announcement-access'
import { availableWallets } from '@/lib/wallet/config'
import { isBirthdayToday, torontoDayNumber, torontoToday } from '@/lib/toronto'
import { DailyWord } from '@/components/daily-word'
import { TatreezCard } from '@/components/tatreez-card'
import { loadTatreez } from '@/lib/tatreez-visits'

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

    const { data: isStaff } = await supabase
  .from('staff_users')
  .select('user_id')
  .eq('user_id', user.id)
  .maybeSingle()

  const canAnnounce = await canSendAnnouncements(supabase, user.id)

  const canOrder = canSeeOrdering(await getPickupMode(), !!isStaff)

  const firstName = profile?.first_name || ''
  const lastName = profile?.last_name || ''
  const memberName = `${firstName} ${lastName}`.trim() || user.email || 'Guest'
  const loyaltyCode =
    profile?.loyalty_code || `RMNA-${user.id.slice(0, 8).toUpperCase()}`
  const points = profile?.points_balance || 0

  const { data: rewards } = await supabase
    .from('rewards')
    .select('title, points_required')
    .eq('is_active', true)
    .order('points_required', { ascending: true })

  // The next reward they can't afford yet, and the best one they already can.
  const nextReward = rewards?.find((reward) => reward.points_required > points)
  const readyReward = rewards?.filter((reward) => reward.points_required <= points).at(-1)
  const goal = nextReward?.points_required ?? readyReward?.points_required ?? 0
  const progress = goal ? Math.min((points / goal) * 100, 100) : 0

  const isBirthday = isBirthdayToday(profile?.birthday)

  const { data: existingBirthdayReward } = await supabase
    .from('user_rewards')
    .select('id')
    .eq('user_id', user.id)
    .eq('reward_type', 'birthday_drink')
    .eq('reward_year', torontoToday().year)
    .maybeSingle()

  const hasClaimedThisYear = !!existingBirthdayReward

  // If this fails, the rest of the dashboard should still show.
  const tatreez = await loadTatreez(supabase, user.id).catch((error) => {
    console.error(error)
    return null
  })

  return (
    <div className="min-h-screen bg-[#f8f5f0] px-6 py-8 text-[#2f241f]">
      <div className="mx-auto max-w-7xl space-y-6">
        <section className="text-center">
          <p className="arabic-hero arabic-hero-small text-[#620b0b]/90">أهلاً وسهلاً</p>
          <h1 className="mt-2 text-2xl font-semibold text-[#2f241f] md:text-3xl">
            {firstName ? `Welcome, ${firstName}` : 'Welcome to Rommana'}
          </h1>
        </section>

        {isBirthday && (
          <BirthdayBanner
            userId={user.id}
            hasClaimedThisYear={hasClaimedThisYear}
          />
        )}

        {canOrder && (
          <Link
            href="/order"
            className="flex min-h-14 items-center justify-between rounded-2xl bg-[#620b0b] px-6 py-4 text-lg font-medium text-white transition hover:bg-[#4d0909]"
          >
            Order for pickup
            <ArrowRight className="h-5 w-5" />
          </Link>
        )}

        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rommana-premium relative overflow-hidden rounded-[32px] p-6 md:p-8">
            <div className="pointer-events-none absolute inset-0 opacity-10">
              <div className="h-full w-full bg-[radial-gradient(circle_at_top_right,white_0,transparent_40%)]" />
            </div>

            <div className="relative z-10">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.25em] text-white/70">
                    Member Card
                  </p>
                  <h2 className="text-xl font-semibold text-white sm:text-2xl md:text-3xl">
                    Rommana Rewards
                  </h2>
                </div>

                <div className="shrink-0 rounded-3xl bg-white p-3 shadow-sm">
                  <QRCode
                    value={`userId=${user.id}&code=${loyaltyCode}`}
                    size={120}
                    bgColor="#FFFFFF"
                    fgColor="#620b0b"
                  />
                </div>
              </div>

              <div className="mt-10 grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-white/70">Member</p>
                  <p className="mt-1 text-xl font-medium text-white">{memberName}</p>
                </div>

                <div>
                  <p className="text-sm text-white/70">Loyalty Code</p>
                  <p className="mt-1 text-lg font-semibold tracking-[0.2em] text-white">
                    {loyaltyCode}
                  </p>
                </div>
              </div>

              <div className="mt-10 flex items-end justify-between gap-6 border-t border-white/15 pt-6">
                <div>
                  <p className="text-sm text-white/70">Points Balance</p>
                  <p className="mt-1 text-5xl font-bold text-white">{points}</p>
                </div>

                {goal > 0 && (
                  <div className="text-right">
                    <p className="text-sm text-white/70">
                      {nextReward ? 'Next Reward' : 'Ready to redeem'}
                    </p>
                    <p className="mt-1 text-lg font-medium text-white">
                      {(nextReward ?? readyReward)?.title}
                    </p>
                    <p className="text-sm text-white/70">at {goal} points</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="rommana-card rounded-3xl p-6">
              <p className="text-sm uppercase tracking-[0.18em] text-[#620b0b]/70">
                Reward Progress
              </p>

              <h3 className="mt-2 text-2xl font-semibold text-[#2f241f]">
                {nextReward
                  ? `${nextReward.points_required - points} points to ${nextReward.title}`
                  : 'You can redeem any reward'}
              </h3>

              <div className="mt-5 h-4 w-full overflow-hidden rounded-full bg-[#eadfd6]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#620b0b] to-[#c8a96b] transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-4 flex items-center justify-between gap-4">
                <p className="text-sm text-[#4d3f38]">
                  {points}/{goal} points
                </p>
                {readyReward && (
                  <Link href="/rewards" className="text-sm font-medium text-[#620b0b] underline">
                    {readyReward.title} is ready
                  </Link>
                )}
              </div>
            </div>

            {tatreez && <TatreezCard {...tatreez} />}
            <DailyWord day={torontoDayNumber()} />

            <WalletPrompt {...availableWallets()} />
            <PushSettings onlyWhenOff />

            <div className="rommana-card rounded-3xl p-6">
              <p className="text-sm uppercase tracking-[0.18em] text-[#620b0b]/70">
                Quick Actions
              </p>

              <div className="mt-5 grid gap-3">
                <Link
                  href="/rewards"
                  className="inline-flex items-center justify-between rounded-2xl border border-[#620b0b]/10 bg-white px-4 py-4 transition hover:bg-[#f8f5f0]"
                >
                  <span className="font-medium text-[#2f241f]">View rewards</span>
                  <ArrowRight className="h-4 w-4 text-[#620b0b]" />
                </Link>

                <Link
                  href="/profile"
                  className="inline-flex items-center justify-between rounded-2xl border border-[#620b0b]/10 bg-white px-4 py-4 transition hover:bg-[#f8f5f0]"
                >
                  <span className="font-medium text-[#2f241f]">Open profile</span>
                  <ArrowRight className="h-4 w-4 text-[#620b0b]" />
                </Link>

                <HideInApp>
                <Link
                  href="/install"
                  className="inline-flex items-center justify-between rounded-2xl border border-[#620b0b]/10 bg-white px-4 py-4 transition hover:bg-[#f8f5f0]"
                >
                  <span className="flex items-center gap-2 font-medium text-[#2f241f]">
                    <Download className="h-4 w-4 text-[#620b0b]" />
                    Add to Home Screen
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#620b0b]" />
                </Link>
                </HideInApp>
                {canAnnounce && (
                  <Link
                    href="/staff/announcements"
                    className="inline-flex items-center justify-between rounded-2xl border border-[#620b0b]/10 bg-[#620b0b] px-4 py-4 transition hover:bg-[#4d0909]"
                  >
                    <span className="font-medium text-white">Send an announcement</span>
                    <ArrowRight className="h-4 w-4 text-white" />
                  </Link>
                )}
                {isStaff && (
  <Link
    href="/staff"
    className="inline-flex items-center justify-between rounded-2xl border border-[#620b0b]/10 bg-[#620b0b] px-4 py-4 transition hover:bg-[#4d0909]"
  >
    <span className="font-medium text-white">Staff Dashboard</span>
    <ArrowRight className="h-4 w-4 text-white" />
  </Link>
)}
              </div>
            </div>

            <HideInApp>
            <div className="rounded-3xl border border-[#620b0b]/10 bg-[#fffdf9] p-6 shadow-sm">
              <div className="flex items-start gap-3">
                <Gift className="mt-0.5 h-5 w-5 text-[#620b0b]" />
                <div>
                  <p className="font-medium text-[#2f241f]">Tip</p>
                  <p className="mt-1 text-sm text-[#4d3f38]">
                    Add Rommana Rewards to your home screen for quicker access in-store.
                  </p>
                </div>
              </div>
            </div>
            </HideInApp>
          </div>
        </section>
      </div>
    </div>
  )
}