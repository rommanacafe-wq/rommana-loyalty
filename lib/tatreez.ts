// The tatreez card: each café visit stitches one part of a pattern.
// Progress is worked out from purchases, so there is nothing extra to store.

export const VISITS_PER_PATTERN = 5
export const MIN_PURCHASE = 5
export const GIFT_TYPE = 'tatreez_gift'

export type Gift = { title: string; points?: number }

// What is in each surprise box, in order, then round again. Everyone gets the same gifts in the
// same order. Keep it that way: picking gifts at random would make this a prize draw, which has
// its own rules in Canada.
export const GIFTS: Gift[] = [
  { title: 'A free cookie' },
  { title: '10 points', points: 10 },
  { title: '10% off one order (up to $5 off)' },
  { title: 'A free tea' },
]

// Boxes are numbered from 1.
export const getGift = (box: number) => GIFTS[(box - 1) % GIFTS.length]

// Purchases before this don't count, so everyone starts with an empty cloth.
export const STARTS_AT = '2026-12-31T00:00:00-05:00'

const cafeDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto' })

// One visit a day, however many purchases there are.
export function countVisits(purchases: { created_at: string }[]) {
  return new Set(purchases.map((purchase) => cafeDay.format(new Date(purchase.created_at)))).size
}

// A finished pattern stays on show until the next visit starts a new one.
export function getProgress(visits: number) {
  if (visits === 0) return { pattern: 0, stitched: 0 }
  const finishedBefore = Math.floor((visits - 1) / VISITS_PER_PATTERN)
  return {
    pattern: finishedBefore % PATTERNS.length,
    stitched: visits - finishedBefore * VISITS_PER_PATTERN,
  }
}

export const COLUMNS = 21
export const ROWS = 23
const CENTRE = 10

const RED = '#8e1414'
const GREEN = '#2f6b3c'
const GOLD = '#c08a2c'
const DARK = '#2f241f'

type Pattern = {
  name: string
  note: string
  // Colour of the stitch at this distance from the centre column and this row, if there is one.
  stitch: (x: number, y: number) => string | null
}

// Simplified drawings, not exact copies of traditional patterns.
export const PATTERNS: Pattern[] = [
  {
    name: 'Cypress of Jaffa',
    note: 'Jaffa embroidery is known for a cypress on a base.',
    stitch: (x, y) => {
      if (y < 1) return null
      if (y < 16) {
        const width = y < 3 ? 0 : Math.min(5, Math.floor((y - 1) / 2.6) + (y % 3 === 0 ? 1 : 0))
        if (x > width) return null
        return (x + y) % 4 === 0 && x < width ? RED : GREEN
      }
      if (y < 18) return x === 0 ? DARK : null
      if (y === 18) return x <= 3 ? RED : null
      if (y === 19) return x <= 5 ? (x % 2 ? GOLD : RED) : null
      if (y === 20) return x <= 7 ? RED : null
      return y === 22 && x % 2 === 0 ? RED : null
    },
  },
  {
    name: 'Palm of Ramallah',
    note: 'Ramallah embroidery is known for the palm tree.',
    stitch: (x, y) => {
      for (const start of [1, 4, 7]) {
        const drop = y - start - Math.floor((x * x) / 14)
        if (drop === 0 && x <= 9 - start / 3) return RED
        if (drop === 1 && x > 1 && x % 2 && x <= 8 - start / 3) return GREEN
      }
      if (y >= 2 && y <= 18 && x === 0) return DARK
      if (y > 10 && y <= 18 && x === 1 && y % 2) return GOLD
      if ((y === 10 || y === 11) && x === 2) return GOLD
      if (y === 19) return x <= 3 ? RED : null
      if (y === 20) return x <= 6 ? (x % 2 ? GOLD : RED) : null
      return y === 21 && x <= 8 ? RED : null
    },
  },
  {
    name: 'Pasha’s tent of Hebron',
    note: 'Hebron dress is known for the red Pasha’s tent stitch.',
    stitch: (x, y) => {
      const height = Math.abs(y - 11)
      if (height > 10) return null
      const ring = x + height
      if (ring === 7) return x % 2 ? GOLD : RED
      if ([4, 5, 9, 10].includes(ring)) return RED
      if (ring === 2) return GREEN
      if (ring === 0) return GOLD
      if (x >= 9 && height >= 9) return RED
      return x === 10 && height === 6 ? GOLD : null
    },
  },
  {
    name: 'The Rommana pomegranate',
    note: 'Our own pattern: rommana means pomegranate.',
    stitch: (x, y) => {
      if (y < 1) return x <= 1 ? RED : null
      if (y === 1) return x === 0 || x === 3 ? RED : null
      if (y === 2) return x === 0 || x === 2 || x === 3 ? RED : null
      if (y < 5) return x <= (y === 3 ? 2 : 1) ? RED : null
      const radius = Math.hypot(x, (y - 13) * 1.02)
      if (radius > 8.4 || (radius > 5.6 && radius <= 6.6)) return null
      return radius > 6.6 || !((x + y) % 2) || radius < 2.2 ? RED : GOLD
    },
  },
]

// Every stitch in a pattern, bottom row first. `visit` is the visit that sews it.
export function getStitches(pattern: number) {
  const stitches: { column: number; row: number; colour: string }[] = []
  for (let row = ROWS - 1; row >= 0; row--) {
    for (let column = 0; column < COLUMNS; column++) {
      const colour = PATTERNS[pattern].stitch(Math.abs(column - CENTRE), row)
      if (colour) stitches.push({ column, row, colour })
    }
  }

  return stitches.map((stitch) => {
    const below = stitches.filter((other) => other.row > stitch.row).length
    return {
      ...stitch,
      visit: Math.min(
        VISITS_PER_PATTERN,
        Math.floor((below / stitches.length) * VISITS_PER_PATTERN) + 1
      ),
    }
  })
}
