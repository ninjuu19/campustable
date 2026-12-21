import Link from "next/link";
import { Wordmark } from "./app-shell";

/** Marketing header for the landing and the business plan page. Sits on a dark ground. */
export function SiteHeader({ current }: { current?: "plan" }) {
  return (
    <header className="relative z-10 mx-auto flex h-20 w-full max-w-7xl items-center gap-3 px-4 md:h-24">
      <Link href="/" className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-lg text-white sm:text-xl md:text-2xl">
        <span aria-hidden className="grid size-9 place-items-center rounded-lg bg-brand-500 text-ink">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M4 11h16M6 11v7M18 11v7M8 7.5c0-1.4 1.8-2.5 4-2.5s4 1.1 4 2.5" />
          </svg>
        </span>
        Campus Table
      </Link>
      <nav aria-label="Site" className="ml-auto flex items-center gap-1 whitespace-nowrap text-sm font-semibold md:gap-2">
        <Link href="/#how-title" className="hidden rounded-lg px-3 py-2 text-white/80 hover:text-white md:inline">
          How it works
        </Link>
        <Link
          href="/plan"
          aria-current={current === "plan" ? "page" : undefined}
          className="rounded-lg px-2 py-2 text-white/80 hover:text-white aria-[current=page]:text-brand-500 sm:px-3"
        >
          Business plan
        </Link>
        <Link href="/built" className="hidden rounded-lg px-3 py-2 text-white/80 hover:text-white lg:inline">
          How it&apos;s built
        </Link>
        <Link href="/login" className="ml-1 inline-flex h-10 items-center rounded-lg bg-white px-3 text-ink hover:bg-cream sm:px-4">
          Log in
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-[1fr_auto] md:items-start">
        <div className="space-y-3">
          <div className="[&_a]:text-white">
            <Wordmark />
          </div>
          <p className="max-w-md text-sm text-white/75">
            Campus Table is a student prototype for Swiggy Food for Thought 2.0. Not affiliated with or endorsed by Swiggy.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
          <Link href="/plan" className="text-white/90 hover:text-white">Business plan</Link>
          <Link href="/built" className="text-white/90 hover:text-white">How it&apos;s built</Link>
          <Link href="/login" className="text-white/90 hover:text-white">Sign in</Link>
          <a href="https://github.com/ninjuu19/campustable" className="text-white/90 hover:text-white">GitHub</a>
        </nav>
      </div>
    </footer>
  );
}
