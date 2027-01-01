// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent, waitFor, screen } from '@testing-library/react'
import { CustomPlanView } from './CustomPlanView'
import type { PlanDayView } from './CustomPlanView'

const { fetchMock, refreshMock, pushMock } = vi.hoisted(() => ({
  fetchMock: vi.fn(async () => ({
    ok: true,
    json: async () => ({
      plan: { mode: 'days', stanzasPerDay: null, built: true, singlePsalmPerDay: true },
      ticks: [],
    }),
  })),
  refreshMock: vi.fn(),
  pushMock: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock, push: pushMock }),
}))

/** A day of the plan. */
function day(
  index: number,
  opts: { groups?: PlanDayView['groups']; stanzaCount?: number; lastTickedAt?: number | null } = {},
): PlanDayView {
  const groups = opts.groups ?? [
    {
      psalmId: index,
      verseLabel: 'vv. 1-2',
      stanzaLabel: 'stanzas 1–2',
      href: `/psalms/${index}?stanzas=1,2`,
      keys: [`${index + 6}:1`, `${index + 6}:2`],
    },
  ]
  return {
    index,
    readingDayNumber: index,
    stanzaCount:
      opts.stanzaCount ?? groups.reduce((total, group) => total + group.keys.length, 0),
    groups,
    lastTickedAt: opts.lastTickedAt ?? null,
  }
}

const twoDays: PlanDayView[] = [day(1), day(2)]

/** The props a built plan is rendered with. */
const builtProps = {
  mode: 'days' as const,
  stanzasPerDay: null,
  built: true,
  singlePsalmPerDay: true,
  daysPlanDays: 365,
  stanzasPlanDays: { 1: 2044, 2: 1022, 4: 511 },
  stanzasPlanDaysSingle: { 1: 2044, 2: 1022, 4: 540 },
}

/** The body of the request the component sent. */
function bodyOf(call: unknown[]): string {
  const init = call[1] as { body?: string } | undefined
  return init?.body ?? ''
}

/** Every request the component sent, parsed. */
function bodies(): Record<string, unknown>[] {
  return fetchMock.mock.calls.map((call) => JSON.parse(bodyOf(call)))
}

beforeEach(() => {
  fetchMock.mockClear()
  refreshMock.mockClear()
  pushMock.mockClear()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('CustomPlanView — building a plan', () => {
  it('offers the choice of plan and no days, when the plan is not built', () => {
    const { container } = render(
      <CustomPlanView days={[]} ticks={[]} {...builtProps} built={false} />,
    )
    expect(container.textContent).toContain('Build Custom Version')
    expect(container.textContent).toContain('365 days')
    expect(container.textContent).toContain('Custom split')
    expect(container.querySelectorAll('ol > li').length).toBe(0)
    expect(container.textContent).not.toContain('days sung')
  })

  it('names the custom split "Custom split" rather than describing the setting', () => {
    const { container } = render(
      <CustomPlanView days={[]} ticks={[]} {...builtProps} built={false} />,
    )
    const buttons = Array.from(container.querySelectorAll('button')).map((b) => b.textContent)
    expect(buttons.some((b) => b?.includes('Custom split'))).toBe(true)
    expect(buttons.some((b) => b?.includes('stanzas a day'))).toBe(false)
  })

  it('sets the stanza count with minus and plus buttons', () => {
    const { container } = render(
      <CustomPlanView days={[]} ticks={[]} {...builtProps} built={false} mode="stanzas" stanzasPerDay={4} />,
    )
    const minus = screen.getByLabelText('One stanza fewer a day')
    const plus = screen.getByLabelText('One stanza more a day')
    expect(container.textContent).toContain('4')
    fireEvent.click(plus)
    expect(container.textContent).toContain('5')
    fireEvent.click(minus)
    fireEvent.click(minus)
    expect(container.textContent).toContain('3')
  })

  it('offers the limit to a single psalm a day, selected by default', () => {
    const { container } = render(
      <CustomPlanView days={[]} ticks={[]} {...builtProps} built={false} mode="stanzas" stanzasPerDay={4} />,
    )
    const box = container.querySelector('#single-psalm') as HTMLElement | null
    expect(box).not.toBeNull()
    expect(container.textContent).toContain('Limit to a single psalm a day')
  })

  it('says how many days the plan will have', () => {
    const { container } = render(
      <CustomPlanView days={[]} ticks={[]} {...builtProps} built={false} mode="stanzas" stanzasPerDay={4} />,
    )
    // The single-psalm count, because the option is on by default.
    expect(container.textContent).toContain('in 540 days')
  })

  it('builds the plan when the reader confirms it', async () => {
    const { container } = render(
      <CustomPlanView days={[]} ticks={[]} {...builtProps} built={false} />,
    )
    const build = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Build my plan'),
    )
    fireEvent.click(build!)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    const body = bodies()[0]!
    expect(body.built).toBe(true)
    expect(body.mode).toBe('days')
  })

  it('tells its host that the plan has changed', async () => {
    const changed = vi.fn()
    const { container } = render(
      <CustomPlanView days={[]} ticks={[]} {...builtProps} built={false} onPlanChanged={changed} />,
    )
    const build = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Build my plan'),
    )
    fireEvent.click(build!)
    await waitFor(() => expect(changed).toHaveBeenCalled())
    // A host that shows the plan itself refreshes the page instead.
    expect(refreshMock).not.toHaveBeenCalled()
  })
})

describe('CustomPlanView — the plan', () => {
  it('shows the days and hides the options behind "Edit plan"', () => {
    const { container } = render(<CustomPlanView days={twoDays} ticks={[]} {...builtProps} />)
    expect(container.textContent).toContain('Your custom version')
    expect(container.textContent).toContain('0 of 2 days sung')
    expect(container.textContent).not.toContain('Custom split')
    const buttons = Array.from(container.querySelectorAll('button')).map((b) => b.textContent)
    expect(buttons.some((b) => b?.includes('Edit plan'))).toBe(true)
  })

  it('shows the options again when the reader edits the plan', () => {
    const { container } = render(<CustomPlanView days={twoDays} ticks={[]} {...builtProps} />)
    const edit = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Edit plan'),
    )
    fireEvent.click(edit!)
    expect(container.textContent).toContain('Custom split')
    const buttons = Array.from(container.querySelectorAll('button')).map((b) => b.textContent)
    expect(buttons.some((b) => b?.includes('Save plan'))).toBe(true)
  })

  it('shows ten days at a time, and more when asked', () => {
    const many = Array.from({ length: 25 }, (_, i) => day(i + 1))
    const { container } = render(<CustomPlanView days={many} ticks={[]} {...builtProps} />)
    expect(container.querySelectorAll('[data-day-index]').length).toBe(10)
    const loadMore = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Load more'),
    )
    fireEvent.click(loadMore!)
    expect(container.querySelectorAll('[data-day-index]').length).toBe(20)
  })

  it('shows the last three sung days at the top, and the rest behind "Show previous"', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      day(i + 1, { lastTickedAt: 1000 + i * 1000 }),
    )
    // Days 1..5 are sung; the three most recently marked off are days 5, 4, 3.
    const ticks = many
      .slice(0, 5)
      .flatMap((d) => d.groups.flatMap((g) => g.keys))
    const { container } = render(
      <CustomPlanView days={many} ticks={ticks} {...builtProps} />,
    )
    const shown = Array.from(container.querySelectorAll('[data-day-index]')).map(
      (el) => el.getAttribute('data-day-index'),
    )
    expect(shown.slice(0, 3)).toEqual(['5', '4', '3'])
    const showPrevious = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Show previous'),
    )
    expect(showPrevious).toBeTruthy()
    fireEvent.click(showPrevious!)
    const all = Array.from(container.querySelectorAll('[data-day-index]')).map((el) =>
      el.getAttribute('data-day-index'),
    )
    expect(all).toContain('1')
    expect(all).toContain('2')
  })

  it('carries no hyperlink to the psalm', () => {
    const { container } = render(<CustomPlanView days={twoDays} ticks={[]} {...builtProps} />)
    const links = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'))
    expect(links).not.toContain('/psalms/1?stanzas=1,2')
  })
})

describe('CustomPlanView — ticking a day', () => {
  it('posts a tick for every stanza of the day', async () => {
    const { container } = render(<CustomPlanView days={twoDays} ticks={[]} {...builtProps} />)
    fireEvent.click(container.querySelectorAll('[data-slot="checkbox"]')[0]!)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(bodies()[0]!.ticks).toEqual([
      { versionId: 7, stanzaIndex: 1, ticked: true },
      { versionId: 7, stanzaIndex: 2, ticked: true },
    ])
  })

  it('opens the psalm half a second after the day is ticked', async () => {
    const { container } = render(<CustomPlanView days={twoDays} ticks={[]} {...builtProps} />)
    fireEvent.click(container.querySelectorAll('[data-slot="checkbox"]')[0]!)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(pushMock).not.toHaveBeenCalled()
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/psalms/1?stanzas=1,2'), {
      timeout: 2000,
    })
  })

  it('asks which psalm to open when the day holds two', async () => {
    const two = day(1, {
      groups: [
        {
          psalmId: 3,
          verseLabel: 'vv. 1-2',
          stanzaLabel: 'stanzas 1–2',
          href: '/psalms/3?stanzas=1,2',
          keys: ['7:1', '7:2'],
        },
        {
          psalmId: 4,
          verseLabel: 'vv. 3-4',
          stanzaLabel: 'stanzas 1–2',
          href: '/psalms/4?stanzas=1,2',
          keys: ['9:1', '9:2'],
        },
      ],
    })
    const { container } = render(<CustomPlanView days={[two]} ticks={[]} {...builtProps} />)
    fireEvent.click(container.querySelectorAll('[data-slot="checkbox"]')[0]!)
    await waitFor(() => expect(container.textContent).toContain('choose the one to sing'))
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(pushMock).not.toHaveBeenCalled()
    const choose = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Psalm 4'),
    )
    fireEvent.click(choose!)
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/psalms/4?stanzas=1,2'), {
      timeout: 2000,
    })
  })

  it('opens nothing when a sung day is unticked', async () => {
    const { container } = render(
      <CustomPlanView days={twoDays} ticks={['7:1', '7:2']} {...builtProps} />,
    )
    fireEvent.click(container.querySelectorAll('[data-slot="checkbox"]')[0]!)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 700))
    expect(pushMock).not.toHaveBeenCalled()
  })
})

describe('CustomPlanView — resetting', () => {
  it('asks before it resets, and resets when confirmed', async () => {
    const { container } = render(<CustomPlanView days={twoDays} ticks={['7:1']} {...builtProps} />)
    const reset = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reset progress'),
    )
    fireEvent.click(reset!)
    // The dialog is in a portal, so it is read from the document.
    expect(document.body.textContent).toContain('Reset your progress?')
    expect(fetchMock).not.toHaveBeenCalled()

    const confirm = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Yes, reset my progress',
    )
    fireEvent.click(confirm!)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(bodies()[0]!.reset).toBe(true)
  })
})
