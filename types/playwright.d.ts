/**
 * A minimal declaration of `playwright`, for the scripts that drive a
 * browser.
 *
 * **Why this exists.** Playwright is not a dependency of the site: it is a
 * tool, installed on the box, and the scripts that use it load it from
 * there (see `loadChromium` in `scripts/find-tune-recordings.ts`). The
 * project's type check covers `scripts/` and `tests/`, and a script that
 * imports a module the project does not depend on is a type error — so the
 * shape of the module is declared here instead.
 *
 * **Why it is not the real thing.** Playwright's own types are enormous,
 * and loading them costs the type check more memory than this box has to
 * spare: with the real package installed, `tsc --noEmit` ran out of heap.
 * The handful of members the scripts use are declared instead.
 *
 * Only what is used is declared, and it is declared loosely on purpose —
 * these are tools, not the product.
 */
declare module 'playwright' {
  export interface LaunchOptions {
    executablePath?: string
    headless?: boolean
    args?: string[]
  }

  export interface BrowserContextOptions {
    viewport?: { width: number; height: number }
    userAgent?: string
  }

  /**
   * The page's own API is deliberately loose: these are tools, and the
   * locator methods (click, fill, waitFor, …) are many and varied. What
   * matters to the type check is that the module exists.
   */
  /* eslint-disable @typescript-eslint/no-explicit-any */
  export interface Locator {
    [key: string]: any
  }

  export interface Page {
    goto(
      url: string,
      options?: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle'; timeout?: number },
    ): Promise<unknown>
    waitForTimeout(ms: number): Promise<void>
    evaluate(fn: (...args: any[]) => any): Promise<any>
    content(): Promise<string>
    locator(selector: string): Locator
    getByRole(role: string, options?: { name?: string | RegExp }): Locator
    getByText(text: string | RegExp): Locator
    keyboard: { [key: string]: any }
    mouse: { [key: string]: any }
    close(): Promise<void>
  }

  export interface BrowserContext {
    newPage(options?: BrowserContextOptions): Promise<Page>
    close(): Promise<void>
  }

  export interface Browser {
    newContext(options?: BrowserContextOptions): Promise<BrowserContext>
    newPage(options?: BrowserContextOptions): Promise<Page>
    close(): Promise<void>
  }

  export const chromium: {
    launch(options?: LaunchOptions): Promise<Browser>
  }
}
