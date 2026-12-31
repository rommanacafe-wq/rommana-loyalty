// The servers run on UTC, so "today" must be worked out in the café's time zone.
export function torontoToday() {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' })
    .format(new Date())
    .split('-')
    .map(Number)
  return { year, month, day }
}

// Whole days since 1970 at the café. Goes up by one at midnight in Toronto.
export function torontoDayNumber() {
  const { year, month, day } = torontoToday()
  return Date.UTC(year, month - 1, day) / 86_400_000
}

export function isBirthdayToday(birthday: string | null | undefined) {
  const [, month, day] = (birthday ?? '').split('-').map(Number)
  const today = torontoToday()
  return month === today.month && day === today.day
}
