// The servers run on UTC, so "today" must be worked out in the café's time zone.
export function torontoToday() {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' })
    .format(new Date())
    .split('-')
    .map(Number)
  return { year, month, day }
}

export function isBirthdayToday(birthday: string | null | undefined) {
  const [, month, day] = (birthday ?? '').split('-').map(Number)
  const today = torontoToday()
  return month === today.month && day === today.day
}
