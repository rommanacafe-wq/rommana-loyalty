'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  COLUMNS,
  MIN_PURCHASE,
  PATTERNS,
  ROWS,
  TREAT,
  VISITS_PER_PATTERN,
  getProgress,
  getStitches,
} from '@/lib/tatreez'

const SEEN_KEY = 'rommana-tatreez-seen'

export function TatreezCard({ visits, treatWaiting }: { visits: number; treatWaiting: boolean }) {
  const { pattern, stitched } = getProgress(visits)
  const stitches = useMemo(() => getStitches(pattern), [pattern])
  const [isNew, setIsNew] = useState(false)
  const { name, note } = PATTERNS[pattern]
  const left = VISITS_PER_PATTERN - stitched
  const treat = TREAT.toLowerCase()

  // Sew the newest part in front of the customer, once.
  useEffect(() => {
    try {
      setIsNew(visits > Number(localStorage.getItem(SEEN_KEY) ?? 0))
      localStorage.setItem(SEEN_KEY, String(visits))
    } catch {
      // Private browsing: show it without the animation.
    }
  }, [visits])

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
        className="mx-auto my-5 block w-full max-w-72"
      >
        {stitches.map(({ column, row, colour, visit }, index) =>
          visit <= stitched ? (
            <path
              key={index}
              d={`M${column * 10 + 2} ${row * 10 + 2}l6 6m0-6l-6 6`}
              stroke={colour}
              strokeWidth="2.7"
              strokeLinecap="round"
              className={isNew && visit === stitched ? 'tatreez-new-stitch' : undefined}
              style={isNew && visit === stitched ? { animationDelay: `${(index % 60) * 15}ms` } : undefined}
            />
          ) : (
            <circle key={index} cx={column * 10 + 5} cy={row * 10 + 5} r="1" fill="#b9a690" />
          )
        )}
      </svg>

      <p className="font-medium text-[#2f241f]">
        {left === 0
          ? `Mabrouk! You finished your pattern and earned a ${treat}.`
          : `${left} more ${left === 1 ? 'visit' : 'visits'} for a ${treat}.`}
      </p>
      {treatWaiting && (
        <Link href="/rewards" className="mt-2 inline-block font-medium text-[#620b0b] underline">
          Your treat is ready to use
        </Link>
      )}
      <p className="mt-2 text-sm text-[#4d3f38]">
        Show your member card when you spend ${MIN_PURCHASE} or more. One visit counts each day.
      </p>
    </section>
  )
}
