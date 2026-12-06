export const dynamic = 'force-static'
export const revalidate = false
import { notFound } from "next/navigation"
import Link from '@/components/Link'
import type { Metadata } from "next"
import {
  fetchNavesTopicsWithCounts,
  fetchNavesSubTopics,
} from "@/db/queries/explore"
import { slugify, buildNavesSlugMap } from "@/lib/naves-slugs"
import { NavesSubTopicList } from "@/components/NavesSubTopicList"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  try {
    const topics = await fetchNavesTopicsWithCounts()
    const navesSlugMap = buildNavesSlugMap(topics)
    return topics.map((t) => ({ slug: navesSlugMap.get(t.id) ?? slugify(t.name) }))
  } catch (err) {
    console.error(`[generateStaticParams] DB unreachable for naves:`, err)
    return []
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const topics = await fetchNavesTopicsWithCounts()
  const navesSlugMap = buildNavesSlugMap(topics)
  const topic = topics.find((t) => navesSlugMap.get(t.id) === slug)
  return {
    title: topic
      ? `${topic.name} | Nave's Topics | CPRC Psalter`
      : "Nave's Topic | CPRC Psalter",
  }
}

export default async function NavesTopicPage({ params }: PageProps) {
  const { slug } = await params
  const topics = await fetchNavesTopicsWithCounts()
  const navesSlugMap = buildNavesSlugMap(topics)
  const topic = topics.find((t) => navesSlugMap.get(t.id) === slug)
  if (!topic) notFound()

  const entries = await fetchNavesSubTopics(topic.id)

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <div className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
        <Link href="/explore" className="hover:text-foreground active:bg-muted active:translate-y-px transition-all duration-75">Explore</Link>
        <span>›</span>
        <span className="text-foreground">Nave&apos;s Topics</span>
      </div>

      <h1 className="font-sans text-3xl md:text-4xl font-semibold text-foreground mb-6">
        {topic.name}
      </h1>

      {entries.length === 0 ? (
        <div className="py-16 text-center space-y-3">
          <h2 className="text-xl font-semibold">No entries in this category</h2>
          <p className="text-muted-foreground">
            This topic has no entries assigned in the current dataset.
          </p>
        </div>
      ) : (
        <NavesSubTopicList entries={entries} />
      )}
    </div>
  )
}
