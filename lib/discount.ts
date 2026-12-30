export const POINTS_PER_DOLLAR = 20
export const MIN_DISCOUNT_POINTS = 50

export function discountDollars(points: number) {
  return (points / POINTS_PER_DOLLAR).toFixed(2)
}
