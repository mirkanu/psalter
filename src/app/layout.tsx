import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getLiveBuildId } from "@/lib/build-id";
import { SiteHeader } from "@/components/SiteHeader"
import { Providers } from "@/components/Providers";
// Phase 21 (D-07): TourProvider exposes { isOpen, show, dismiss } via
// React context so OnboardingTour (mounted inside SingingView) and
// DesktopOptimisedBanner (mounted here as a sibling host) can share the
// tour's open-state without prop-drilling.
import { TourProvider } from "@/components/TourProvider";
import { Toaster } from "sonner";
import Script from "next/script";
import { SiteFooter } from "@/components/SiteFooter";
import { ToastTapDismiss } from "@/components/ToastTapDismiss";
import { DesktopOptimisedBanner } from "@/components/DesktopOptimisedBanner";
import { InstallDialogHost } from "@/components/InstallDialogHost";
import { ReaderSignInPromptHost } from "@/components/reader/ReaderSignInPromptHost";
import { InstallAsAppBanner } from "@/components/InstallAsAppBanner";
import { BuildVersionGuard } from "@/components/BuildVersionGuard";

// The weights are asked for as the variable font's range, not as four
// separate weights.
//
// Google sometimes answers a multi-weight request with an *extensionless*
// font URL — `https://fonts.gstatic.com/l/font?kit=…&skey=…` — instead of the
// usual `…/v5/<hash>.woff2`. Next 16.2.5 puts that URL into a query string,
// and the `&` inside it splits the query into two entries, so Turbopack
// rejects it and the build dies with twenty near-identical errors:
//
//   Module not found: Can't resolve '@vercel/turbopack-next/internal/font/google/font'
//   next/font/google queries have exactly one entry
//
// Asking for the variable range (`wght@100..900`) avoids it: Google answers
// that request with ordinary `.woff2` URLs. One file per subset, one
// `@font-face` per file, and the whole 100–900 range in each — which covers
// every weight the site uses (400, 500, 600 and 700).
//
// The upstream fix is in Next 16.5.0 (`vercel/next.js#100158`), which
// percent-encodes the query and handles the extensionless URL form. Upgrading
// Next is the durable fix; this is what unblocks the build without one.
//
// See the "next/font/google" section of AGENTS.md.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
  preload: true,
  weight: "variable",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  weight: ["400"],
});

// Read <distDir>/BUILD_ID and surface it as a data-attribute on <html> so
// DeployStatus can verify the loaded HTML response matches the current build.
// If it is unreadable (e.g. dev server before the first build), we fall back
// to "unknown" and DeployStatus treats the verification as inconclusive
// rather than mismatching.
//
// The dist dir is NOT always `.next`: production deploys alternate between
// two slots (`.next` and `.next-build`). See src/lib/build-id.ts.
function getBuildId(): string {
  return getLiveBuildId() || "unknown";
}

export const viewport: Viewport = {
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL('https://psalter.cprc.co.uk'),
  title: "CPRC Psalter",
  description: "Scottish Psalter for CPRC congregation and precentors",
  appleWebApp: {
    capable: true,
    // 'default' — an OPAQUE status bar: iOS draws the band itself and the
    // web view starts BELOW it.
    //
    // It was 'black-translucent', which lays the site out edge to edge under
    // the status bar. That put the site's own chrome in the band: the header
    // painted the band (so its top strip looked shaded, being the blurred
    // page behind a 95%-opaque header), and the menu drawer and the modals
    // were drawn under the status bar, so the drawer's first entry and a
    // modal's grabber and close button were hidden by the clock (issue #247).
    //
    // With the band owned by iOS, the site paints nothing there: the header
    // starts under the status bar with no empty strip, and every overlay
    // starts below it too. 'black' would be the same mechanism with a black
    // bar; 'default' follows the system's light/dark appearance, which is
    // what the site's own theme follows too.
    statusBarStyle: 'default',
    title: 'CPRC Psalter',
  },
  other: {
    // appleWebApp.capable above already auto-emits the unprefixed
    // "mobile-web-app-capable=yes" tag. This adds the apple-prefixed
    // variant for older iOS Safari, which does not recognize the
    // unprefixed name. Do NOT add the unprefixed key again here —
    // that would duplicate the auto-generated tag.
    'apple-mobile-web-app-capable': 'yes',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Read at RENDER time, never at module scope. Next writes the BUILD_ID
  // file just before the "Generating static pages" phase, but this module is
  // imported much earlier, during "Collecting page data" — so a module-scope
  // read always misses the file and bakes "unknown" into every prerendered
  // page, while dynamic routes (rendered per request) read it correctly.
  // See src/lib/build-id.ts.
  const buildId = getBuildId();

  return (
    <html
      lang="en"
      data-build-id={buildId}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        {/* iOS 26 and later blur the top of an installed web app — about
            40pt past the status bar, at rest — and no meta tag turns it off.
            This fixed, full-width strip with a background (clipped to text,
            so it paints nothing) is the box WebKit looks for, and its
            presence stops the blur. See src/app/globals.css for the full
            explanation and the sources. */}
        <div className="psalter-edge-strip" aria-hidden />
        <Providers>
          {/* Phase 21 (D-07): must wrap every host that calls useTour() —
              OnboardingTour (mounted by SingingView via OnboardingTourClient)
              and DesktopOptimisedBanner (mounted here as a sibling host). */}
          <TourProvider>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            {/* 260717-mwv checkpoint round 2 (item A): SingingView's fixed
                GlassBottomBar (h-11/h-13 + safe-area padding) was overlapping
                the default bottom-right toast position, blocking interaction
                with the bar underneath. Verified against sonner's source that
                clicking the toast BODY does not dismiss it by default — only
                the closeButton's own X and swipe gestures do — so
                ToastTapDismiss adds tap-anywhere-on-the-toast dismissal on top
                of the visible closeButton affordance. */}
            <Toaster richColors closeButton offset={{ bottom: '88px' }} mobileOffset={{ bottom: '88px' }} />
            <ToastTapDismiss />
            <SiteFooter />
            {/* Quick task 260817-p17: fixed-positioned, so its place in the
                tree does not affect layout — placing it last keeps it above
                other content in paint order. */}
            <DesktopOptimisedBanner />
            <InstallAsAppBanner />
            <InstallDialogHost />
            {/* Issue #337 — the prompt that tells a visitor who is not
                signed in that the reader's own things need an account. It is
                mounted at the root because the Gear menu that opens it sits
                inside a popover of its own. */}
            <ReaderSignInPromptHost />
            {/* Phase 20 Plan 03: single mechanism covering both bfcache
                restore (iOS Safari pageshow persisted=true) and generic
                stale-build detection. Renders a no-op <span>; the
                mechanism lives in the registered window listener + the
                mount-time fetch. */}
            <BuildVersionGuard />
            {process.env.NEXT_PUBLIC_PSALTER_UMAMI_WEBSITE_ID && (
              <Script
                src="https://umami.gsdlabs.dev/script.js"
                data-website-id={process.env.NEXT_PUBLIC_PSALTER_UMAMI_WEBSITE_ID}
                strategy="afterInteractive"
              />
            )}
          </TourProvider>
        </Providers>
      </body>
    </html>
  );
}
