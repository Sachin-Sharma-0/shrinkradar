import Link from "next/link";
import { BrandScores } from "@/components/brand-scores";
import { ProductLeaderboard } from "@/components/product-leaderboard";
import { RefreshButton } from "@/components/refresh-button";

export default function HomePage() {
  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-5 py-6 sm:px-8 sm:py-10 space-y-12">
      <nav className="flex items-center justify-between font-data text-ink-muted text-sm uppercase tracking-wider">
        <Link href="/" className="font-semibold text-brass hover:text-ink transition-colors focus:outline-none focus:underline">
          SHRINK//RADAR
        </Link>
        <div className="flex items-center gap-6">
          <Link href="/health" className="hover:text-ink transition-colors focus:outline-none focus:underline">
            Back Office
          </Link>
          <RefreshButton />
        </div>
      </nav>

      <header className="grid gap-6 rounded-2xl border border-brass/25 bg-bg-surface/80 p-7 shadow-2xl shadow-black/10 sm:p-10 md:grid-cols-[1fr_auto] md:items-center">
        <div className="max-w-2xl">
          <p className="mb-3 font-data text-xs uppercase tracking-[0.2em] text-brass">Price intelligence, made visible</p>
          <h1 className="font-display text-4xl font-black leading-tight text-ink sm:text-5xl">Catch the quiet changes before your customers do.</h1>
          <p className="mt-4 font-body text-base leading-7 text-ink-muted">ShrinkRadar turns live Bright Data collector output into a clear product evidence trail for D2C and B2B markets.</p>
        </div>
        <div className="hidden md:block">
          <div className="relative h-48 w-48">
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-brass/5 to-brass/20"></div>
            <div className="absolute inset-2 rounded-full bg-bg-surface"></div>
            <div className="absolute inset-4 flex items-center justify-center rounded-full bg-bg-base">
              <svg
                className="h-24 w-24 text-brass"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 6H3" />
                <path d="M21 12H3" />
                <path d="M21 18H3" />
                <path d="M6 3v18" />
                <path d="M12 3v18" />
                <path d="M18 3v18" />
              </svg>
            </div>
          </div>
        </div>
      </header>

      <div className="space-y-14">
        <BrandScores />
        <div className="border-t border-brass/30 pt-8">
          <ProductLeaderboard />
        </div>
      </div>
    </main>
  );
}