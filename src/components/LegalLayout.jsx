import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import { Outlet } from "react-router-dom";

/**
 * Chrome for the app legal pages: the homepage's floating bar, cut down to a
 * way back, on the same black ground with the same hairlines.
 */
export default function LegalLayout() {
  return (
    <div className="min-h-screen bg-black font-geist text-w1">
      <header className="fixed inset-x-0 top-3 z-50 flex justify-center px-3">
        <nav
          aria-label="Main"
          className="relative flex h-[46px] w-full max-w-[960px] items-center justify-between border border-white/10 bg-[rgba(17,17,18,0.72)] pl-4 pr-2 shadow-[0_20px_38px_rgba(0,0,0,0.5)] backdrop-blur-xl"
        >
          <a href="/" aria-label="Bolt Interactive home" className="text-[21px] font-bold leading-none tracking-[-0.055em] text-w1">
            bolt<span className="text-white/50">.</span>
          </a>
          <a
            href="/"
            className="inline-flex h-8 items-center gap-2 rounded-sm border border-black/80 bg-gradient-to-b from-[#2a2a2a] to-[#161616] px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.02em] text-[#dcdcda] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_0_#141414] transition hover:brightness-125 active:translate-y-[3px] active:shadow-none"
          >
            &larr; Back to the site
          </a>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="mx-auto max-w-4xl px-4 pb-12 font-mono text-[11px] uppercase tracking-[0.08em] text-g1 sm:px-6 lg:px-8">
        &copy; {new Date().getFullYear()} Bolt Interactive PLT &middot; Kuala Lumpur
      </footer>
    </div>
  );
}

export function NotFound() {
  return (
    <section className="grid min-h-[80vh] place-items-center px-6 text-center">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-signal">404 &middot; no such page</p>
        <h1 className="mt-5 text-4xl font-medium tracking-[-0.04em] text-w1 md:text-6xl">This page is not on the menu.</h1>
        <p className="mx-auto mt-5 max-w-md text-w2">
          It may have moved, or never existed. The lobby is still open.
        </p>
        <a
          href="/"
          className="mt-8 inline-flex h-10 items-center rounded-sm border border-black/80 bg-gradient-to-b from-[#2a2a2a] to-[#161616] px-4 font-mono text-xs font-semibold uppercase tracking-[0.04em] text-[#dcdcda] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_0_#141414] transition hover:brightness-125"
        >
          Back to the lobby
        </a>
      </div>
    </section>
  );
}
