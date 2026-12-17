// "Today" must mean today at the gym, not on the server (which is often in UTC).
import { env } from '../config/env.js'

/** Calendar date at the gym, as "YYYY-MM-DD". */
export function gymDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: env.timezone }).format(date)
}

/** A date-only value in the form Prisma expects for @db.Date columns. */
export const toDateOnly = (ymd) => new Date(`${ymd}T00:00:00.000Z`)

export function addDays(ymd, days) {
  const d = toDateOnly(ymd)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** The exact moment a gym calendar day begins (handles the timezone offset). */
export function startOfGymDay(ymd) {
  const utc = toDateOnly(ymd)
  const local = new Date(utc.toLocaleString('en-US', { timeZone: env.timezone }))
  const base = new Date(utc.toLocaleString('en-US', { timeZone: 'UTC' }))
  return new Date(utc.getTime() - (local - base))
}
