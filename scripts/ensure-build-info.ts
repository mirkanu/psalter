// Makes sure `src/generated/build-info.json` exists, so the type check can
// resolve the import in `src/components/DeployStatus.tsx`.
//
// Why this exists (issue #63):
//   The file is generated at build time and gitignored. `scripts/capture-deploy-info.ts`
//   (the prebuild step) writes it, so a build always has it — but a type
//   check run on a checkout that has never been built does not, and the
//   import fails to resolve:
//
//     src/components/DeployStatus.tsx(23,29): error TS2307: Cannot find
//     module '@/generated/build-info.json' or its corresponding type declarations.
//
//   That is the one type error in this repository that is not in a test file,
//   so it is the one the production build's type check would hit on a fresh
//   checkout.
//
// What it does:
//   - If the file is missing, it writes a placeholder carrying the current
//     HEAD's commit, so that a bundle accidentally built on top of the
//     placeholder still reports the right commit.
//   - If the file is already there, it does nothing: the real values (the
//     commit and the build's id) are never overwritten.
//
// The build's own prebuild step overwrites the placeholder with the real
// values before `next build` runs, so nothing built by `npm run build` ever
// carries the placeholder.

import { execSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const clientOutPath = join(process.cwd(), 'src', 'generated', 'build-info.json')

if (existsSync(clientOutPath)) {
  console.log(`[ensure-build-info] ${clientOutPath} already exists — leaving it alone`)
  process.exit(0)
}

function safeExec(cmd: string): string {
  try {
    return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {
    return ''
  }
}

const commitLong = safeExec('git rev-parse HEAD')
const commitShort = commitLong ? commitLong.slice(0, 7) : 'unknown'

mkdirSync(dirname(clientOutPath), { recursive: true })
writeFileSync(
  clientOutPath,
  JSON.stringify({ commit: commitShort, deployedAt: 0 }, null, 2) + '\n',
  'utf8',
)

console.log(
  `[ensure-build-info] wrote a placeholder to ${clientOutPath} (commit ${commitShort}). ` +
    'A real build overwrites it with the build id.',
)
