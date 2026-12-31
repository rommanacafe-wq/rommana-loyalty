import { PREP_MINUTES, SLOT_MINUTES } from '@/lib/pickup/rules'
import { SQUARE_LOCATION, square } from '@/lib/pickup/square'
import { torontoToday } from '@/lib/toronto'

type Period = { day_of_week: string; start_local_time: string; end_local_time: string }

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

// The moment it is this many minutes past midnight today at the café.
function cafeMoment(minutes: number) {
  const { year, month, day } = torontoToday()
  const asUtc = Date.UTC(year, month - 1, day, 0, minutes)
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Toronto',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(asUtc))
  const get = (type: string) => Number(parts.find((part) => part.type === type)!.value)
  const shown = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'))
  return asUtc + (asUtc - shown)
}

// Pickup times left today, from the opening hours in Square.
export async function loadPickupTimes(leadMinutes = PREP_MINUTES) {
  const { location } = await square<{
    location: { business_hours?: { periods?: Period[] } }
  }>('GET', `/locations/${SQUARE_LOCATION}`, undefined, 300)

  const { year, month, day } = torontoToday()
  const today = DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
  const earliest = Date.now() + leadMinutes * 60_000

  return (location.business_hours?.periods ?? [])
    .filter((period) => period.day_of_week === today)
    .flatMap((period) => {
      const times: string[] = []
      const last = toMinutes(period.end_local_time) - SLOT_MINUTES
      for (let at = toMinutes(period.start_local_time) + SLOT_MINUTES; at <= last; at += SLOT_MINUTES) {
        const moment = cafeMoment(at)
        if (moment >= earliest) times.push(new Date(moment).toISOString())
      }
      return times
    })
    .sort()
}
