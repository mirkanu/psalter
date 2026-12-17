/**
 * changelog-date — the date a changelog post carries.
 *
 * A post's date is a **calendar day**, not a moment: the admin picks a day,
 * and the post reads as that day for every visitor. A day is not a time
 * zone, so the value must not drift with the reader's:
 *
 *   - it is STORED as that day at 00:00:00 UTC — midnight UTC is the start
 *     of the day, and it is an instant the database can hold;
 *   - it is SHOWN in UTC, so the same day is printed for everybody.
 *
 * The alternative — storing noon UTC and formatting in the reader's own zone
 * — puts a post a day out for anyone east of UTC+11, and storing midnight
 * UTC while formatting locally puts it a day out for anyone west of UTC.
 * Fixing the zone on both sides is the only combination that shows the
 * chosen day everywhere.
 *
 * The formatting is done from the UTC parts by hand rather than with
 * `Intl` or a date library's locale machinery, because the output must be
 * the same everywhere: "16 December 2026", in English, whatever the host's
 * locale and whatever ICU data it carries.
 *
 * The date lives in `changelog_posts.created_at` — the column the site
 * already publishes as the post's date — so the feature needs no schema
 * change, and the deploy path does not push the schema.
 */

/** The shape a date input speaks: 'YYYY-MM-DD'. */
export const CHANGELOG_DATE_INPUT_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value)
}

/**
 * Parse a date input's value into the day it names, at midnight UTC.
 *
 * Returns the day, or an error saying why the value is not a day. A value
 * that is well-formed but names a day that does not exist ('2026-02-30') is
 * refused — `new Date('2026-02-30')` would silently roll it into March.
 */
export function parseChangelogDate(value: unknown): { date: Date } | { error: string } {
  if (typeof value !== 'string') return { error: 'date must be a string' }
  const trimmed = value.trim()
  if (!trimmed) return { error: 'date is empty' }
  if (!CHANGELOG_DATE_INPUT_PATTERN.test(trimmed)) {
    return { error: 'date must be a calendar day (YYYY-MM-DD)' }
  }
  const [year, month, day] = trimmed.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  // Date.UTC rolls an impossible day into the next month (30 February into
  // March), so the round trip is what tells the truth.
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return { error: 'date is not a real day' }
  }
  return { date }
}

/**
 * The value a date input should hold for a post's date.
 *
 * The day is read in UTC, because that is the zone the date is stored in.
 */
export function changelogDateInputValue(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

/**
 * The date as the site shows it: '16 December 2026', in UTC, so that every
 * visitor reads the same day.
 */
export function formatChangelogDate(date: Date): string {
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`
}

/** Today, as a date input's value — in UTC, the zone the date is stored in. */
export function todayChangelogDateValue(now: Date = new Date()): string {
  return changelogDateInputValue(now)
}
