'use client'

import dynamic from 'next/dynamic'
import { Suspense } from 'react'
import { useRouter } from 'next/navigation'
import PsalmsLoading from '@/app/psalms/loading'
import type { PsalmRow } from './PsalmListingGrid'
import { useStanzaSelectorLauncher } from './singing/useStanzaSelectorLauncher'
import { useReaderMarks } from '@/components/reader/useReaderMarks'

const LazyGrid = dynamic(
  () => import('./PsalmListingGrid').then((m) => m.PsalmListingGrid),
  { ssr: false },
)

interface Props {
  psalms: PsalmRow[]
  onSelect?: (row: PsalmRow) => void
  hideExport?: boolean
  /**
   * Whether a tap on a psalm tile opens the Stanza Selector before the psalm.
   *
   * The listing does; a picker inside another surface does not — those
   * record a value and close, and a psalm page nobody asked for is a request
   * the visitor did not make.
   */
  withStanzaSelector?: boolean
  /**
   * Whether the listing shows the reader's own marks — issue #339.
   *
   * The psalm listing does; a picker inside another surface does not, and
   * its own load is left alone.
   */
  showReaderMarks?: boolean
}

export function PsalmListingGridClient({
  withStanzaSelector,
  showReaderMarks = false,
  ...props
}: Props) {
  const router = useRouter()

  const launcher = useStanzaSelectorLauncher({
    onChosen: (target, selection) => {
      const query = selection && selection.length > 0 ? `?stanzas=${selection.join(',')}` : ''
      router.push(`/psalms/${target.slug}${query}`)
    },
  })

  // Issue #339: the reader's own marks on the psalms. The listing is
  // statically rendered and edge-cached, so the marks are fetched in the
  // browser — and only for a reader who is signed in.
  const reader = useReaderMarks({ enabled: showReaderMarks })

  return (
    <>
      <Suspense fallback={<PsalmsLoading />}>
        <LazyGrid
          {...props}
          readerMarks={showReaderMarks ? reader.marks : null}
          onSelectWithStanzas={withStanzaSelector ? launcher.openFor : undefined}
        />
      </Suspense>
      {withStanzaSelector && launcher.modal}
    </>
  )
}
