'use client'

// The build id, shown in the site header on anything that is not the
// canonical production host.
//
// Why: an iOS home-screen app caches its web app aggressively. A visitor
// (or the operator) can therefore be looking at a build that is weeks old
// while the preview is serving something new — and the symptom ("the top
// of the page looks wrong") has no visible cause. This chip answers the
// question in one glance: what build is this page running?
//
// The build id is the Next.js BUILD_ID, which the root layout already
// writes onto <html data-build-id>. It is read from the DOM after mount,
// so the server-rendered markup is unchanged (and the chip never causes a
// hydration mismatch).
//
// It is shown only off the canonical host: on psalter.cprc.co.uk there is
// one build, and the chip would be noise.

import { useEffect, useState } from 'react'

const CANONICAL_HOST = 'psalter.cprc.co.uk'

export function BuildIdChip() {
  const [buildId, setBuildId] = useState<string | null>(null)
  const [isPreview, setIsPreview] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    setIsPreview(window.location.hostname !== CANONICAL_HOST)
    const id = document.documentElement.getAttribute('data-build-id')
    setBuildId(id && id !== 'unknown' ? id : null)
  }, [])

  if (!isPreview || !buildId) return null

  return (
    <span
      data-build-id-chip
      title={`Build ${buildId}`}
      className="hidden font-mono text-[9px] uppercase tracking-tight text-muted-foreground/70 sm:inline"
    >
      {buildId.slice(0, 7)}
    </span>
  )
}
