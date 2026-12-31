'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { SurpriseBox } from '@/components/surprise-box'
import {
  COLUMNS,
  MIN_PURCHASE,
  PATTERNS,
  ROWS,
  VISITS_PER_PATTERN,
  getProgress,
  getStitches,
} from '@/lib/tatreez'

// How many stitches this customer has sewn. Kept on their phone; visits are what earn treats.
const SEWN_KEY = 'rommana-tatreez-sewn'
const SEWING_MS = 3500

type Stitch = { column: number; row: number; colour: string }

const clamp = (value: number) => Math.min(Math.max(value, 0), 1)

// The two legs of a cross, drawn one after the other. `sewn` runs from 0 to 1.
function Cross({ column, row, colour, sewn }: Stitch & { sewn: number }) {
  const x = column * 10 + 2
  const y = row * 10 + 2
  if (sewn <= 0) return <circle cx={x + 3} cy={y + 3} r="1" fill="#b9a690" />
  const first = clamp(sewn * 2) * 6
  const second = clamp(sewn * 2 - 1) * 6
  return (
    <path
      d={`M${x} ${y + 6}l${first} ${-first}${second ? `M${x} ${y}l${second} ${second}` : ''}`}
      stroke={colour}
      strokeWidth="2.7"
      strokeLinecap="round"
    />
  )
}

function Needle({ stitches, progress }: { stitches: Stitch[]; progress: number }) {
  const stitch = stitches[Math.min(Math.floor(progress), stitches.length - 1)]
  const part = progress % 1
  const secondLeg = part >= 0.5
  const along = clamp(secondLeg ? part * 2 - 1 : part * 2) * 6
  const x = stitch.column * 10 + 2 + along
  const y = stitch.row * 10 + 2 + (secondLeg ? along : 6 - along)
  // Lifts out of the cloth between legs.
  const lift = Math.sin(clamp(along / 6) * Math.PI) * 5

  return (
    <g transform={`translate(${x + lift} ${y - lift})`} fill="none" strokeLinecap="round">
      <path d={`M${-lift} ${lift}Q12 14 30 -28`} stroke={stitch.colour} strokeWidth="1.4" />
      <path d="M0 0L34 -34" stroke="#7d7f86" strokeWidth="3.4" />
      <path d="M2 -3L33 -34" stroke="#e8e9ec" strokeWidth="1.2" />
      <path d="M28.5 -28.5L31.5 -31.5" stroke="#4d3f38" strokeWidth="1.4" />
    </g>
  )
}

export function TatreezCard({ visits, boxesOpened }: { visits: number; boxesOpened: number }) {
  const [sewn, setSewn] = useState<number | null>(null)
  // While sewing: how far through the new part the needle is, in crosses (12.5 = halfway through the 13th).
  const [needle, setNeedle] = useState<number | null>(null)
  const frame = useRef(0)
  const waiting = sewn === null ? 0 : visits - sewn
  const { pattern, stitched } = getProgress(sewn ?? 0)
  const stitches = useMemo(() => getStitches(pattern), [pattern])
  const { name, note } = PATTERNS[pattern]
  const left = VISITS_PER_PATTERN - stitched
  // The box appears once its pattern has been sewn on this phone.
  const [opened, setOpened] = useState(boxesOpened)
  const hasBox = needle === null && sewn !== null && sewn >= (opened + 1) * VISITS_PER_PATTERN

  // The part being sewn, in the order the needle travels: back and forth, row by row.
  const newPart = useMemo(
    () =>
      stitches
        .filter((stitch) => stitch.visit === stitched)
        .sort((a, b) => b.row - a.row || (a.row % 2 ? b.column - a.column : a.column - b.column)),
    [stitches, stitched]
  )

  useEffect(() => {
    let saved = 0
    try {
      saved = Number(localStorage.getItem(SEWN_KEY)) || 0
    } catch {
      // Private browsing: start from an empty cloth.
    }
    // A shared phone may hold a higher count from another customer.
    setSewn(Math.min(saved, visits))
  }, [visits])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function sew() {
    if (sewn === null || waiting <= 0 || needle !== null) return
    setSewn(sewn + 1)
    try {
      localStorage.setItem(SEWN_KEY, String(sewn + 1))
    } catch {
      // Private browsing: it won't be remembered.
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const next = getProgress(sewn + 1)
    const total = getStitches(next.pattern).filter((s) => s.visit === next.stitched).length
    const start = performance.now()
    setNeedle(0)
    const move = (now: number) => {
      const progress = (Math.max(now - start, 0) / SEWING_MS) * total
      setNeedle(progress < total ? progress : null)
      if (progress < total) frame.current = requestAnimationFrame(move)
    }
    frame.current = requestAnimationFrame(move)
  }

  return (
    <section className="rommana-card rounded-3xl p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.18em] text-[#620b0b]/70">Your tatreez</p>
          <h3 className="mt-2 text-2xl font-semibold text-[#2f241f]">{name}</h3>
        </div>
        <p className="shrink-0 rounded-2xl bg-[#f3eee8] px-3 py-2 font-semibold text-[#620b0b]">
          {stitched} of {VISITS_PER_PATTERN}
        </p>
      </div>
      <p className="mt-1 text-sm text-[#4d3f38]">{note}</p>

      <svg
        viewBox={`0 0 ${COLUMNS * 10} ${ROWS * 10}`}
        role="img"
        aria-label={`${name}, ${stitched} of ${VISITS_PER_PATTERN} parts stitched`}
        className={`mx-auto my-5 block w-full max-w-72 overflow-visible ${sewn === null ? 'invisible' : ''}`}
      >
        {stitches.map((stitch, index) => (
          <Cross
            key={index}
            {...stitch}
            sewn={
              stitch.visit < stitched || (stitch.visit === stitched && needle === null)
                ? 1
                : stitch.visit === stitched && needle !== null
                  ? needle - newPart.indexOf(stitch)
                  : 0
            }
          />
        ))}
        {needle !== null && <Needle stitches={newPart} progress={needle} />}
      </svg>

      {hasBox ? (
        <SurpriseBox key={opened} onDone={() => setOpened(opened + 1)} />
      ) : (
      <button
        type="button"
        onClick={sew}
        disabled={waiting <= 0 || needle !== null}
        className="mb-4 min-h-12 w-full rounded-2xl bg-[#620b0b] px-5 py-3 font-medium text-[#f8f5f0] disabled:bg-[#f3eee8] disabled:text-[#4d3f38]"
      >
        {needle !== null
          ? 'Sewing...'
          : waiting > 0
          ? `Sew my stitch${waiting > 1 ? ` (${waiting} ready)` : ''}`
          : 'Visit us to earn your next stitch'}
      </button>
      )}

      <p aria-live="polite" className="font-medium text-[#2f241f]">
        {needle !== null
          ? 'Watch your stitch go in.'
          : hasBox
          ? 'Your pattern is finished. Time to open your box!'
          : left === 0
          ? 'You finished this pattern. Your next visit starts a new one.'
          : `${left} more ${left === 1 ? 'stitch' : 'stitches'} to a surprise box. There’s a gift in every one.`}
      </p>
      <p className="mt-2 text-sm text-[#4d3f38]">
        Show your member card when you spend ${MIN_PURCHASE} or more to earn a stitch. One a day.
      </p>
    </section>
  )
}
