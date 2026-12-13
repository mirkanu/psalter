// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

const { prefetch, failPrefetch } = vi.hoisted(() => ({
  prefetch: vi.fn(),
  failPrefetch: { value: false },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    prefetch: (...args: unknown[]) => {
      if (failPrefetch.value) throw new Error('prefetch failed')
      return prefetch(...args)
    },
  }),
}))

import { useTapImminentPrefetch } from './use-tap-imminent-prefetch'

beforeEach(() => {
  prefetch.mockClear()
  failPrefetch.value = false
})

describe('useTapImminentPrefetch', () => {
  it('prefetches the route when the pointer goes down', () => {
    const { result } = renderHook(() => useTapImminentPrefetch('/psalms/23'))
    act(() => result.current.onPointerDown())
    expect(prefetch).toHaveBeenCalledTimes(1)
    expect(prefetch.mock.calls[0][0]).toBe('/psalms/23')
  })

  it('prefetches the route when it takes keyboard focus', () => {
    const { result } = renderHook(() => useTapImminentPrefetch('/psalms/23'))
    act(() => result.current.onFocus())
    expect(prefetch).toHaveBeenCalledTimes(1)
    expect(prefetch.mock.calls[0][0]).toBe('/psalms/23')
  })

  it('asks for a full prefetch, not the default partial one', () => {
    const { result } = renderHook(() => useTapImminentPrefetch('/psalms/23'))
    act(() => result.current.onPointerDown())
    expect(prefetch.mock.calls[0][1]).toEqual({ kind: 'full' })
  })

  it('prefetches a given route only once', () => {
    const { result } = renderHook(() => useTapImminentPrefetch('/psalms/23'))
    act(() => result.current.onPointerDown())
    act(() => result.current.onFocus())
    act(() => result.current.onPointerDown())
    expect(prefetch).toHaveBeenCalledTimes(1)
  })

  it('prefetches nothing when there is no route', () => {
    const { result } = renderHook(() => useTapImminentPrefetch(null))
    act(() => result.current.onPointerDown())
    act(() => result.current.onFocus())
    expect(prefetch).not.toHaveBeenCalled()
  })

  it('survives a prefetch that throws, and allows a retry', () => {
    failPrefetch.value = true
    const { result } = renderHook(() => useTapImminentPrefetch('/psalms/23'))
    expect(() => act(() => result.current.onPointerDown())).not.toThrow()
    expect(prefetch).not.toHaveBeenCalled()

    failPrefetch.value = false
    act(() => result.current.onPointerDown())
    expect(prefetch).toHaveBeenCalledTimes(1)
  })
})
