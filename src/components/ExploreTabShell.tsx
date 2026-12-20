'use client'

import { Suspense, useRef } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from '@/components/Link'
import { Palette, BookOpen, Library, Users, ScrollText, Gem } from "lucide-react"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { NavesExpand } from "@/components/NavesExpand"
import { QuotedInNT } from "@/components/QuotedInNT"
import { MessianicByTopic } from "@/components/MessianicByTopic"
import { AuthorsTable } from "@/components/AuthorsTable"
import { HeidelbergCatechism } from "@/components/HeidelbergCatechism"
import { HorizontalScrollCue } from "@/components/layout/HorizontalScrollCue"

interface TopicItem {
  id: number
  name: string | null
  count: number
  slug: string
}

interface NavesTopicItem {
  id: number
  name: string
  psalm_count: number
  slug: string
}

interface ExploreTabShellProps {
  whenYouTopics: TopicItem[]
  mainTopics: TopicItem[]
  moodTopics: TopicItem[]
  songTypeTopics: TopicItem[]
  quotedInNT: Array<{
    id: number
    sub_topic: string | null
    quotation: string | null
    verses: Array<{ verseId: number; psalmId: number; verseNumber: number | null }>
  }>
  messianicByTopic: Array<{ id: number; name: string; slug: string; messianic: string | null }>
  navesTopics: NavesTopicItem[]
  psalmsWithAuthors: Array<{ id: number; author: string | null; dateBC: number | null; occasion: string | null }>
  catechism: Array<{ question_number: number; url: string | null; verses: Array<{ psalmId: number; verseNumber: number | null }> }>
  messianicPsalmsCount: number
}

function TopicGrid({ topics }: { topics: TopicItem[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 mt-4">
      {topics.map(t => (
        <Link
          key={t.id}
          href={`/explore/topics/${t.slug}`}
          className="block px-3 py-2 rounded-md border border-border text-sm hover:bg-muted hover:border-primary/30 transition-colors active:bg-muted active:translate-y-px transition-all duration-75"
        >
          <Badge variant="secondary" className="float-right ml-2 mt-0.5 text-xs shrink-0">{t.count} psalms</Badge>
          <span className="leading-snug">{t.name}</span>
        </Link>
      ))}
    </div>
  )
}

function ExploreTabInner(props: ExploreTabShellProps) {
  const exploreTabsRef = useRef<HTMLDivElement>(null)
  const exploreSubTabsRef = useRef<HTMLDivElement>(null)
  const {
    whenYouTopics,
    mainTopics,
    moodTopics,
    songTypeTopics,
    quotedInNT,
    messianicByTopic,
    navesTopics,
    psalmsWithAuthors,
    catechism,
    messianicPsalmsCount,
  } = props

  const searchParams = useSearchParams()
  const router = useRouter()

  const tab = searchParams.get('tab') ?? 'themes'
  const subTab = searchParams.get('sub') ?? 'main-topic'

  function handleTabChange(value: string) {
    router.replace(`?tab=${value}`, { scroll: false })
  }

  function handleSubTabChange(value: string) {
    router.replace(`?tab=themes&sub=${value}`, { scroll: false })
  }

  return (
    <Tabs value={tab} onValueChange={handleTabChange}>
      {/* #167: the strip is read sideways on a phone (638px of tabs in a
          390px screen) with nothing to say so. The cue fades its trailing
          edge and adds a "swipe for more" hint — and the sticky block wraps
          both, so they stay with the strip while it is stuck.
          The strip's own background is transparent so that the block's
          translucent background reads through it exactly as the single
          element did before (the variant's own `bg-muted` would otherwise
          paint an opaque bar). */}
      <div className="sticky top-[64px] z-10 psalter-frost [--psalter-frost-blur:4px]">
        <HorizontalScrollCue scrollRef={exploreTabsRef}>
          <TabsList
            ref={exploreTabsRef}
            className="h-10 overflow-x-auto overflow-y-hidden flex whitespace-nowrap w-full rounded-none justify-start bg-transparent border-b border-border"
          >
            <TabsTrigger value="themes" className="flex items-center">
              <Palette className="w-4 h-4 mr-1.5" />
              Themes
            </TabsTrigger>
            <TabsTrigger value="in-the-nt" className="flex items-center">
              <BookOpen className="w-4 h-4 mr-1.5" />
              In the NT
            </TabsTrigger>
            <TabsTrigger value="messianic" className="flex items-center">
              <Gem className="w-4 h-4 mr-1.5" />
              Messianic
            </TabsTrigger>
            <TabsTrigger value="other-topics" className="flex items-center">
              <Library className="w-4 h-4 mr-1.5" />
              Other Topics
            </TabsTrigger>
            <TabsTrigger value="authors" className="flex items-center">
              <Users className="w-4 h-4 mr-1.5" />
              Authors
            </TabsTrigger>
            <TabsTrigger value="catechism" className="flex items-center">
              <ScrollText className="w-4 h-4 mr-1.5" />
              Catechism
            </TabsTrigger>
          </TabsList>
        </HorizontalScrollCue>
      </div>

      <TabsContent value="themes">
        <Tabs value={subTab} onValueChange={handleSubTabChange}>
          {/* The sub-tab strip is a list read sideways too, so it carries the
              same cue (which shows nothing while it fits). */}
          <HorizontalScrollCue scrollRef={exploreSubTabsRef}>
            <TabsList ref={exploreSubTabsRef} className="mt-4 overflow-x-auto overflow-y-hidden">
              <TabsTrigger value="main-topic">Main Topic</TabsTrigger>
              <TabsTrigger value="mood">Mood</TabsTrigger>
              <TabsTrigger value="song-type">Song Type</TabsTrigger>
              <TabsTrigger value="when-you">When you...</TabsTrigger>
            </TabsList>
          </HorizontalScrollCue>

          <TabsContent value="main-topic">
            <TopicGrid topics={mainTopics} />
          </TabsContent>

          <TabsContent value="mood">
            <TopicGrid topics={moodTopics} />
          </TabsContent>

          <TabsContent value="song-type">
            <TopicGrid topics={songTypeTopics} />
          </TabsContent>

          <TabsContent value="when-you">
            <TopicGrid topics={whenYouTopics} />
          </TabsContent>
        </Tabs>
      </TabsContent>

      <TabsContent value="in-the-nt">
        <div className="mt-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold mb-1">Quoted in the New Testament</h3>
            <p className="text-xs text-muted-foreground mb-3">From Nave&apos;s Topical Bible</p>
            <QuotedInNT entries={quotedInNT} />
          </div>
        </div>
      </TabsContent>

      <TabsContent value="messianic">
        <div className="mt-6 space-y-6">
          <div>
            <MessianicByTopic topics={messianicByTopic} />
          </div>
          <Separator />
          <Link
            href="/explore/messianic"
            className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-muted hover:border-primary/30 transition-colors active:bg-muted active:translate-y-px transition-all duration-75"
          >
            <span className="text-base font-medium">All Messianic Psalms</span>
            <Badge variant="secondary" className="ml-2 text-xs shrink-0">{messianicPsalmsCount} psalms</Badge>
          </Link>
        </div>
      </TabsContent>

      <TabsContent value="other-topics">
        <div className="mt-6">
          <p className="text-xs text-muted-foreground mb-3">From Nave&apos;s Topical Bible</p>
          <NavesExpand topics={navesTopics} />
        </div>
      </TabsContent>

      <TabsContent value="authors">
        <div className="mt-6">
          <AuthorsTable psalms={psalmsWithAuthors} />
        </div>
      </TabsContent>

      <TabsContent value="catechism">
        <div className="mt-6">
          <p className="text-sm text-muted-foreground mb-4">97 references across 35 questions</p>
          <HeidelbergCatechism rows={catechism} />
        </div>
      </TabsContent>
    </Tabs>
  )
}

export function ExploreTabShell(props: ExploreTabShellProps) {
  return (
    <Suspense fallback={null}>
      <ExploreTabInner {...props} />
    </Suspense>
  )
}
