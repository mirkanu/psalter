// Two-build A/B of the tap-imminent prefetch (issue #150).
//
// `probe-nav-transitions.mjs --arm off` separates the arms on ONE build by
// aborting the prefetch's request at the network layer. That is a fair
// proxy, but it is not the same state as "this build has no prefetch at
// all": an aborted request leaves a failed entry in the client router
// cache, where a build without the prefetch leaves no entry.
//
// This harness removes that doubt. It alternates between TWO preview slots —
// one built with the tap-imminent prefetch, one built without it — round by
// round, so drift in the host cancels out and both arms run on the same
// server, the same browser and the same page.
//
// The slots are swapped by pointing PSALTER_DIST_DIR at the other slot and
// restarting the preview unit, exactly as `psalter-preview` does.
//
// Usage:
//   node scripts/probe-tap-prefetch-arms.mjs \
//        [--url https://psalter-beta.gsdlabs.dev/psalms] \
//        [--rounds 9] [--tap-hold 120] \
//        [--with-slot .next-preview-a] [--without-slot .next-preview-b] \
//        [--unit psalter-preview] [--env-file /home/gsd/.config/psalter-preview.env]

import { execFileSync } from 'node:child_process'

const argv = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`)
  if (i === -1) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}

const url = String(flag('url', 'https://psalter-beta.gsdlabs.dev/psalms'))
const rounds = Number(flag('rounds', 9))
const tapHoldMs = Number(flag('tap-hold', 120))
const withSlot = String(flag('with-slot', '.next-preview-a'))
const withoutSlot = String(flag('without-slot', '.next-preview-b'))
const unit = String(flag('unit', 'psalter-preview'))
const envFile = String(flag('env-file', '/home/gsd/.config/psalter-preview.env'))
const baseTile = Number(flag('tile', 30))

function median(xs) {
  if (!xs.length) return null
  const s = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2)
}

async function swapTo(slot) {
  execFileSync('sudo', ['sed', '-i', `s|^PSALTER_DIST_DIR=.*|PSALTER_DIST_DIR=${slot}|`, envFile])
  execFileSync('sudo', ['systemctl', 'restart', unit])
  // Wait for the preview to answer again before the next measurement. The
  // local origin is used rather than the public one: the tunnel adds latency
  // and the zone may challenge a non-browser client.
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch('http://127.0.0.1:3012/api/build-version')
      if (res.ok) {
        const body = await res.text()
        if (body.includes('buildId')) return
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000))
  }
  throw new Error(`the preview did not come up on slot ${slot}`)
}

function oneRound(slot, round) {
  const out = execFileSync('node', [
    'scripts/probe-nav-transitions.mjs', url, slot,
    '--tap-hold', String(tapHoldMs), '--rounds', '1', '--arm', 'on',
    '--tile', String(baseTile + round),
  ], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const json = out.slice(out.indexOf('{'))
  return JSON.parse(json)
}

const arms = { with: [], without: [] }
const detail = { with: [], without: [] }

for (let round = 0; round < rounds; round++) {
  for (const arm of ['with', 'without']) {
    const slot = arm === 'with' ? withSlot : withoutSlot
    await swapTo(slot)
    const r = oneRound(slot, round)
    const sample = r.clickToPsalm.on.clickToPsalm[0]
    arms[arm].push(sample)
    detail[arm].push({
      round,
      slot,
      clickMs: sample,
      tapToPsalm: r.clickToPsalm.on.tapToPsalm[0],
      raw: r,
      rscDuringHold: r.rscDuringHold.on[0],
      rscDuringTap: r.rscDuringTap.on[0],
      rscOnListingLoad: r.rscOnListingLoad,
    })
    console.error(
      `round ${round + 1}/${rounds} ${arm.padEnd(7)} slot=${slot} ` +
      `click=${sample}ms hold_rsc=${r.rscDuringHold.on[0]} tap_rsc=${r.rscDuringTap.on[0]}`
    )
  }
}

const summary = {
  url,
  rounds,
  tapHoldMs,
  arms: {
    with: { medianClick: median(arms.with), samples: arms.with },
    without: { medianClick: median(arms.without), samples: arms.without },
  },
  detail,
}

console.log(JSON.stringify(summary, null, 2))
