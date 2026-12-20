/**
 * The standalone marker.
 *
 * The site runs as an installed app on iPhones ("Add to Home Screen"), and in
 * that mode it is laid out under the iOS status bar on purpose — the site
 * owns that band, so it must reserve it. The reserved amount is a CSS custom
 * property (see src/app/globals.css), and the standalone case is the one
 * that needs a guaranteed band rather than whatever the environment reports.
 *
 * The marker is set by a tiny inline script that runs during HTML parsing,
 * before the site header is painted, so the reserved space is right from the
 * first frame — there is no jump after hydration.
 *
 * Two ways to be standalone, both checked:
 *   - `navigator.standalone` — iOS Safari's own flag.
 *   - `(display-mode: standalone)` — every other standalone-capable browser,
 *     and iOS from 16.4.
 */

/**
 * The inline script, as a string. Kept as a string (rather than a component
 * that sets state) so it can be rendered inside <body> and run before the
 * header is drawn.
 */
export const STANDALONE_MARKER_SCRIPT = `(function(){try{var s=(window.navigator&&window.navigator.standalone===true)||(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches);if(s){document.documentElement.setAttribute('data-standalone','true');}}catch(e){}})()`

/**
 * True when the document is running as an installed app. The same question
 * `isStandaloneDisplayMode()` in src/lib/device.ts answers for components;
 * this is the DOM half of it, for the marker.
 */
export function isStandaloneDocument(): boolean {
  if (typeof document === 'undefined') return false
  return document.documentElement.getAttribute('data-standalone') === 'true'
}
