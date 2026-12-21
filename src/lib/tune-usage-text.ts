/**
 * tune-usage-text — the wording of a tune's usage.
 *
 * The tune page and the tune list carry the same signal, so they carry the
 * same words (issue #96, and the spec requirement that the list and the
 * tune's own page agree). The wording lives here, in one place, for that
 * reason.
 *
 * The figures are the ones recorded when the page was built: the pages are
 * prerendered, so the figures change at the next redeploy, as any other
 * figure on those pages does.
 */

export type TuneUsageFigures = {
  /** Recorded services that sang the tune. */
  serviceCount: number
  /** Precenting sets that chose it. */
  setCount: number
}

function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? singular : pluralForm
}

/**
 * The sentence a tune's own page says about its use.
 *
 * A tune nobody has sung says so plainly, rather than showing nothing that
 * could be read as missing.
 */
export function describeTuneUsage(usage: TuneUsageFigures): string {
  const { serviceCount, setCount } = usage
  const servicePart = `${serviceCount} recorded ${plural(serviceCount, 'service', 'services')}`
  const setPart = `${setCount} precenting ${plural(setCount, 'set', 'sets')}`

  if (serviceCount > 0 && setCount > 0) {
    return `Used in ${servicePart}, and chosen in ${setPart}.`
  }
  if (serviceCount > 0) {
    return `Used in ${servicePart}.`
  }
  if (setCount > 0) {
    return `Chosen in ${setPart}, but no recorded service has sung it.`
  }
  return 'No recorded service has sung this tune.'
}

/** The compact form the tune list carries in its Usage column. */
export function describeTuneUsageShort(usage: TuneUsageFigures): string {
  const { serviceCount, setCount } = usage
  if (serviceCount === 0 && setCount === 0) return '—'
  const parts: string[] = []
  if (serviceCount > 0) parts.push(`${serviceCount} sung`)
  if (setCount > 0) parts.push(`${setCount} chosen`)
  return parts.join(' · ')
}
