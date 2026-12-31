'use client'

import { useEffect, useState } from 'react'
import { WORDS } from '@/lib/arabic-words'

const STORAGE_KEY = 'rommana-daily-word'

// `day` is the last day answered. Days are whole numbers, so the day before is day - 1.
type Saved = { day: number; streak: number; answer: string }

function readSaved(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
}

export function DailyWord({ day }: { day: number }) {
  const [saved, setSaved] = useState<Saved | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    setSaved(readSaved())
    setReady(true)
  }, [])

  const word = WORDS[day % WORDS.length]
  // Put the right answer in a different place each day.
  const options = [...word.others]
  options.splice(day % 3, 0, word.meaning)

  const answer = saved?.day === day ? saved.answer : null
  const streak = saved && saved.day >= day - 1 ? saved.streak : 0
  const days = `${streak} ${streak === 1 ? 'day' : 'days'}`

  function choose(option: string) {
    if (answer) return
    const next = { day, streak: streak + 1, answer: option }
    setSaved(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Private browsing: the streak won't be kept.
    }
  }

  return (
    <section className="rommana-card rounded-3xl p-6">
      <p className="text-sm uppercase tracking-[0.18em] text-[#620b0b]/70">Today&apos;s Arabic word</p>
      <p lang="ar" dir="rtl" className="arabic-hero mt-4 text-center text-[#620b0b]">
        {word.arabic}
      </p>
      <p className="mt-1 text-center text-[#4d3f38]">{word.say}</p>

      <div className="mt-5 grid gap-2">
        {options.map((option) => {
          const colours =
            answer && option === word.meaning
              ? 'border-[#2f6b3c] bg-[#e3f0e3] text-[#1d4a28]'
              : answer === option
                ? 'border-[#620b0b]/40 bg-[#f7e3df] text-[#620b0b]'
                : 'border-[#620b0b]/15 bg-white text-[#2f241f]'
          return (
            <button
              key={option}
              type="button"
              disabled={!ready || !!answer}
              onClick={() => choose(option)}
              className={`min-h-12 rounded-2xl border px-4 py-2 text-left font-medium ${colours}`}
            >
              {option}
            </button>
          )
        })}
      </div>

      <p aria-live="polite" className="mt-4 text-sm text-[#4d3f38]">
        {answer
          ? `${answer === word.meaning ? 'Right!' : `It means ${word.meaning.toLowerCase()}.`} ${word.fact} Your streak: ${days}. New word tomorrow.`
          : streak
            ? `Your streak: ${days}. Answer to keep it going.`
            : 'Pick the meaning. A new word comes every day.'}
      </p>
    </section>
  )
}
