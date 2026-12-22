'use client'

import dynamic from 'next/dynamic'
import { Suspense } from 'react'
import { useRouter } from 'next/navigation'
import PsalmsLoading from '@/app/psalms/loading'
import type { PsalmRow } from './PsalmListingGrid'
import { useStanzaSelectorLauncher } from './singing/useStanzaSelectorLauncher'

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
}

export function PsalmListingGridClient({ withStanzaSelector, ...props }: Props) {
  const router = useRouter()

  const launcher = useStanzaSelectorLauncher({
    onChosen: (target, selection) => {
      const query = selection && selection.length > 0 ? `?stanzas=${selection.join(',')}` : ''
      router.push(`/psalms/${target.slug}${query}`)
    },
  })

  return (
    <>
      <Suspense fallback={<PsalmsLoading />}>
        <LazyGrid
          {...props}
          onSelectWithStanzas={withStanzaSelector ? launcher.openFor : undefined}
        />
      </Suspense>
      {withStanzaSelector && launcher.modal}
    </>
  )
}
