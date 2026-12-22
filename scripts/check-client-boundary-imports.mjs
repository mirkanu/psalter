// A server component must not import a *value* from a client module.
//
//   node scripts/check-client-boundary-imports.mjs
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
// The check reports the imports it finds; it does not change anything.

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const SRC = new URL('../src/', import.meta.url).pathname
// The scan covers the server-rendered tree: `src/app/**` is rendered on the
// server by definition. A component under `src/components` may be rendered on
// the server or in the browser depending on who imports it, so it is not
// scanned — and the test files, which run in jsdom, are not scanned either.
const SCAN_ROOT = join(SRC, 'app')

/** Every source file under `src/`. */
function walk(dir) {
  const out = []
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else if (/\.(tsx?|jsx?)$/.test(entry)) out.push(full)
  }
  return out
}

const allFiles = walk(SRC)

// The modules that are client boundaries — every module in the tree, because
// a client module may sit outside the scanned tree.
const clientModules = new Map()
for (const file of allFiles) {
  const source = readFileSync(file, 'utf8')
  if (/^\s*['"]use client['"]/m.test(source)) clientModules.set(file, source)
}

// The modules that are scanned for the crossing.
const files = walk(SCAN_ROOT)

/**
 * A value import is one that is not a component: a constant (SCREAMING_CASE)
 * or a hook (`use…`). A component reference is legal across the boundary.
 */
function isValueImport(name) {
  if (/^[A-Z0-9_]+$/.test(name)) return true
  if (/^use[A-Z]/.test(name)) return true
  return false
}

/** The names a module exports that are not components. */
function exportedNames(source) {
  const names = new Set()
  for (const m of source.matchAll(
    /export\s+(?:const|let|var|function|class)\s+([A-Za-z0-9_$]+)/g,
  )) {
    names.add(m[1])
  }
  for (const m of source.matchAll(
    /export\s*\{([^}]*)\}/g,
  )) {
    for (const part of m[1].split(',')) {
      const name = part.split(/\s+as\s+/).pop()?.trim()
      if (name) names.add(name)
    }
  }
  return names
}

const violations = findViolations()

/**
 * Finds every value a server module imports across the client boundary.
 */
export function findViolations() {
  const found = []
  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    if (/^\s*['"]use client['"]/m.test(source)) continue

    for (const m of source.matchAll(
      /import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g,
    )) {
      const [, typeOnly, names, specifier] = m
      if (typeOnly) continue

      // Resolve the specifier to a file.
      let target = null
      if (specifier.startsWith('@/')) {
        target = join(SRC, specifier.slice(2))
      } else if (specifier.startsWith('.')) {
        target = join(file, '..', specifier)
      }
      if (!target) continue

      let targetFile = null
      for (const ext of ['.ts', '.tsx', '.js', '.jsx']) {
        if (clientModules.has(target + ext)) {
          targetFile = target + ext
          break
        }
      }
      if (!targetFile) continue

      const exported = exportedNames(clientModules.get(targetFile))
      for (const part of names.split(',')) {
        const name = part.split(/\s+as\s+/)[0].trim()
        if (!name) continue
        if (!exported.has(name)) continue
        if (!isValueImport(name)) continue
        found.push({
          file: relative(SRC, file),
          imports: name,
          from: relative(SRC, targetFile),
        })
      }
    }
  }
  return found
}

// Run only when this file is the entry point, so a test can import it.
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  if (violations.length > 0) {
    console.error('A server module imports a value from a client module:\n')
    for (const v of violations) {
      console.error(`  ${v.file} → ${v.imports} from ${v.from}`)
    }
    console.error(
      '\nA value imported across the client boundary is a client reference, not the value.\n' +
        'Move it to a plain module both sides can import.',
    )
    process.exit(1)
  }

  console.log(
    `ok — ${files.length} server modules, ${clientModules.size} client modules, no value imported across the boundary`,
  )
}
