// @vitest-environment jsdom
// #192 — the YouTube player, with the failsafe.
//
// The rules the SoundCloud player has always had, applied to the second
// provider:
//   - a recording that is known to be dead is not shown, and a plain notice
//     takes its place;
//   - the player is not in the page while the answer is awaited, so the
//     provider's own error message never flashes on its way out.
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, waitFor } from '@testing-library/react'
import { YouTubeRecordingEmbed } from '@/components/recording/YouTubeRecordingEmbed'
import { resetRecordingHealthCache } from '@/hooks/useRecordingHealth'

const YOUTUBE = 'https://youtu.be/48H1SaT4Q8s?si=6md7Zpqzx4O_AlRr'
const EMBED = 'https://www.youtube.com/embed/48H1SaT4Q8s'

afterEach(() => {
  cleanup()
  resetRecordingHealthCache()
  vi.restoreAllMocks()
})

describe('YouTubeRecordingEmbed', () => {
  it('does not put the player in the page while the answer is awaited', () => {
    // The answer never arrives.
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      () => new Promise<Response>(() => {}),
    )
    const { container } = render(
      <YouTubeRecordingEmbed url={YOUTUBE} embedUrl={EMBED} tuneName="Ostend" />,
    )
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.querySelector('[data-recording-checking]')).not.toBeNull()
  })

  it('shows a plain notice for a recording that cannot play', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: false, status: 'dead', title: null, tune: 'Ostend' }),
      } as unknown as Response
    })
    const { container } = render(
      <YouTubeRecordingEmbed url={YOUTUBE} embedUrl={EMBED} tuneName="Ostend" />,
    )
    await waitFor(() => expect(container.querySelector('[data-recording-unavailable]')).not.toBeNull())
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.textContent).toContain('no longer available')
  })

  it('shows the player once the site says the recording can play', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, status: 'ok', title: 'Psalm 103', tune: 'Ostend' }),
      } as unknown as Response
    })
    const { container } = render(
      <YouTubeRecordingEmbed url={YOUTUBE} embedUrl={EMBED} tuneName="Ostend" />,
    )
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull())
    const iframe = container.querySelector('iframe')!
    expect(iframe.getAttribute('src')).toBe(EMBED)
    expect(iframe.getAttribute('title')).toContain('Ostend')
  })
})
