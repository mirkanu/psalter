// @vitest-environment jsdom
// #122 — the visitor's side of the recording failsafe.
//
// The rules:
//   - a recording that is known to be dead is not shown; a plain notice
//     takes its place;
//   - a recording whose health cannot be established IS shown — a site that
//     cannot answer must not stop a visitor hearing the tune;
//   - the third party's error message never flashes on its way out.
import { describe, it, expect, afterEach, vi } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'
import { RecordingEmbed, RECORDING_UNAVAILABLE_TEXT } from '@/components/recording/RecordingEmbed'
import { resetRecordingHealthCache } from '@/hooks/useRecordingHealth'

const LIVE = 'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv'

afterEach(() => {
  cleanup()
  resetRecordingHealthCache()
  vi.restoreAllMocks()
})

function mockHealth(status: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => ({ status, title: 'Psalm 4', tune: 'Wallace' }),
    })),
  )
}

describe('RecordingEmbed', () => {
  it('shows the player when the recording can play', async () => {
    mockHealth('ok')
    const { container } = render(<RecordingEmbed url={LIVE} tuneName="Wallace" />)
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull())
    const src = decodeURIComponent(container.querySelector('iframe')!.getAttribute('src') ?? '')
    expect(src).toContain('soundcloud.com')
    expect(container.querySelector('[data-recording-unavailable]')).toBeNull()
  })

  it('shows a plain notice instead of the player when the recording is dead', async () => {
    mockHealth('dead')
    const { container } = render(<RecordingEmbed url={LIVE} tuneName="Wallace" />)
    await waitFor(() =>
      expect(container.querySelector('[data-recording-unavailable]')).not.toBeNull(),
    )
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.textContent).toContain(RECORDING_UNAVAILABLE_TEXT)
    // The third party's error message is nowhere to be seen.
    expect(container.textContent).not.toContain('valid SoundCloud URL')
  })

  it('shows the player when the check cannot be made at all', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('network down')
      }),
    )
    const { container } = render(<RecordingEmbed url={LIVE} tuneName="Wallace" />)
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull())
    expect(container.querySelector('[data-recording-unavailable]')).toBeNull()
  })

  it('shows the player when the server answers with an error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 500,
        json: async () => ({}),
      })),
    )
    const { container } = render(<RecordingEmbed url={LIVE} tuneName="Wallace" />)
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull())
    expect(container.querySelector('[data-recording-unavailable]')).toBeNull()
  })
})
