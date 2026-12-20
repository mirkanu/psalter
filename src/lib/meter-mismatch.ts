/**
 * True when a psalm's stated meter and a tune's meter genuinely disagree.
 *
 * Null-safe by design: when either meter is missing (null, undefined, or blank) this returns
 * false. Missing data must never raise a warning — only a real disagreement does.
 *
 * The two meters are compared in their normalised form, so the two written
 * forms of one metre agree: a psalm version with the doubled suffix ("66 66 D"
 * — the same tune sung twice) and a tune without it ("66 66") are one metre,
 * not two. Before this, /psalms/143 raised a "Meter mismatch" banner for
 * Psalm 143 Second Version and *I Need Thee*, which are a correct pairing
 * (issue #249).
 *
 * Extracted from src/components/precent/SetItemRow.tsx so the precentor portal and the public
 * notation views (NotationRenderer) share one implementation. See
 * .planning/phases/10-tune-data-fixes/10-RESEARCH.md § "Don't Hand-Roll".
 */
import { normaliseMeter } from '@/lib/meter-abbrev'

export function isMeterMismatch(
  psalmMeter: string | null | undefined,
  tuneMeter: string | null | undefined,
): boolean {
  const psalm = normaliseMeter(psalmMeter)
  const tune = normaliseMeter(tuneMeter)
  if (!psalm || !tune) return false
  return psalm !== tune
}
