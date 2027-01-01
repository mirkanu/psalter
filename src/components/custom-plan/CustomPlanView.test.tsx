// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { CustomPlanView } from './CustomPlanView'
import type { PlanDayView } from './CustomPlanView'

const { fetchMock, refreshMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(async () => ({
    ok: true,
    json: async () => ({ plan: { mode: 'days', stanzasPerDay: null }, ticks: [] }),
  })),
  refreshMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}))

const days: PlanDayView[] = [
  {
    index: 1,
    readingDayNumber: 1,
    stanzaCount: 2,
    groups: [
      { psalmId: 1, verseLabel: 'vv. 1-2', stanzaLabel: 'stanzas 1–2', href: '/psalms/1?stanzas=1,2', keys: ['7:1', '7:2'] },
    ],
  },
  {
    index: 2,
    readingDayNumber: 2,
    stanzaCount: 1,
    groups: [
      { psalmId: 2, verseLabel: 'vv. 1', stanzaLabel: 'stanza 1', href: '/psalms/2?stanzas=1', keys: ['8:1'] },
    ],
  },
]

/** The body of the request the component sent. */
function bodyOf(call: unknown[]): string {
  const init = call[1] as { body?: string } | undefined
  return init?.body ?? ''
}

beforeEach(() => {
  fetchMock.mockClear()
  refreshMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CustomPlanView', () => {
  it('shows how many days are done and how many are left', () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={[]} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    expect(container.textContent).toContain('0 of 2 days sung')
    expect(container.textContent).toContain('next: day 1')
  })

  it('names the next day to sing', () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={['7:1', '7:2']} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    expect(container.textContent).toContain('1 of 2 days sung')
    expect(container.textContent).toContain('next: day 2')
  })

  it('says the plan is finished when every day is ticked', () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={['7:1', '7:2', '8:1']} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    expect(container.textContent).toContain('Your plan is finished')
  })

  it('shows a partly done day as partly done', () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={['7:1']} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    const checkboxes = container.querySelectorAll('[data-slot="checkbox"]')
    expect(checkboxes[0]!.hasAttribute('data-indeterminate')).toBe(true)
  })

  it('names the psalms a day holds, each with its own link', () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={[]} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(links).toContain('/psalms/1?stanzas=1,2')
    expect(links).toContain('/psalms/2?stanzas=1')
  })

  it('posts a tick for every stanza of the day when it is ticked', async () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={[]} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    const checkbox = container.querySelectorAll('[data-slot="checkbox"]')[0]!
    fireEvent.click(checkbox)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const body = JSON.parse(bodyOf(fetchMock.mock.calls[0]!))
    expect(body.ticks).toEqual([
      { versionId: 7, stanzaIndex: 1, ticked: true },
      { versionId: 7, stanzaIndex: 2, ticked: true },
    ])
  })

  it('ticking a partly done day ticks the rest of it', async () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={['7:1']} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    const checkbox = container.querySelectorAll('[data-slot="checkbox"]')[0]!
    fireEvent.click(checkbox)

    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const body = JSON.parse(bodyOf(fetchMock.mock.calls[0]!))
    expect(body.ticks).toEqual([
      { versionId: 7, stanzaIndex: 1, ticked: true },
      { versionId: 7, stanzaIndex: 2, ticked: true },
    ])
  })

  it('offers the two ways of cutting the plan', () => {
    const { container } = render(
      <CustomPlanView days={days} ticks={[]} mode="days" stanzasPerDay={null} stanzasPlanDays={2} />,
    )
    const buttons = Array.from(container.querySelectorAll('button')).map((b) => b.textContent)
    expect(buttons.some((b) => b?.includes('365 days'))).toBe(true)
    expect(buttons.some((b) => b?.includes('stanzas a day'))).toBe(true)
  })
})
