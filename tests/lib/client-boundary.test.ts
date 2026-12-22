// A server component must not import a *value* from a client module.
//
// `'use client'` marks a module as a client boundary. A server component may
// import a *component* from such a module — that is what the boundary is
// for — but a *value* it imports is a client reference, not the value: the
// server gets a proxy that throws when it is called.
//
// The proxy is the reason this check exists. The precenting page imported the
// precenting bar's height from the bar's own module, which is a client
// module; the server wrote the proxy's source into a CSS custom property,
// the `calc()` that read it became invalid, the sing view's region fell back
// to `auto` and grew to the height of its content — and the document scrolled
// instead of the lyrics.
//
// The check is `scripts/check-client-boundary-imports.mjs`; this is the same
// rule, in the test suite, so a developer who runs `npm test` sees it.
import { describe, it, expect } from 'vitest'
// A plain .mjs script, imported for its one export.
// @ts-ignore — the script is not a module the type-checker knows about.
import { findViolations } from '../../scripts/check-client-boundary-imports.mjs'

describe('the client boundary', () => {
  it('is not crossed by a value', () => {
    const violations = findViolations()
    expect(
      violations.map((v) => `${v.file} → ${v.imports} from ${v.from}`),
    ).toEqual([])
  })
})
