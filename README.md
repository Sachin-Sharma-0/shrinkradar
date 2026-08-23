# ShrinkRadar

ShrinkRadar tracks "shrinkflation" — brands quietly reducing pack size or
raising price-per-unit while the sticker price looks unchanged. It scrapes
live product data across a D2C platform (Zepto) and a B2B platform
(IndiaMART), computes price-per-unit drift per product, and ranks brands by
a **Shrink Score** so the worst offenders are visible at a glance.

Built for the WeMakeDevs × Bright Data "Into the Scrape-Verse" hackathon.

## The Shrink Score

The Shrink Score is a computed metric: it compares each product's
price-per-unit at its first-ever scrape (the baseline) against its most
recent scrape, then averages that drift across all products tracked for a
brand. A higher score means a brand is delivering less value per rupee over
time than when we started tracking it. We deliberately don't fabricate
historical data — the baseline is a real, live scrape, not a backdated
number, so every figure on the leaderboard traces back to an actual page
Bright Data visited.

## Features

- **The Ledger** — brand leaderboard ranked by Shrink Score, worst
  offenders first, with an animated balance-scale hero reflecting the live
  ratio of offending vs. honest brands.
- **The Receipt** — per-brand drill-down showing baseline vs. current price
  and pack size for every tracked product.
- **Raw JSON view** — every product's untouched scraper output is viewable
  and copyable directly in the UI, not just in the repo.
- **Scraper Health panel** — live status for both collectors (last run,
  record counts, data quality), plus a manual "Trigger Heal" form that
  calls `bdata scraper heal`/`approve` directly from the app.

## Architecture

```
[User] -> [Next.js Frontend] -> [Next.js API Routes] -> [SQLite DB]
                                       |
                                       v
                             [Bright Data Scraper Studio]
                              (D2C collector: Zepto)
                              (B2B collector: IndiaMART)
```

Each collector is triggered against one listing/search page URL and
returns many products per call. The API layer normalizes that into
per-product snapshots, stores them in SQLite, and the frontend reads only
from our own database — never directly from Bright Data at request time.

## Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/Sachin-Sharma-0/shrinkradar.git
   cd shrinkradar
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables** — copy `.env.example` to `.env` and
   fill in real values:
   ```
   BRIGHTDATA_API_KEY=your_brightdata_api_key
   BRIGHTDATA_COLLECTOR_ID_D2C=your_d2c_collector_id
   BRIGHTDATA_COLLECTOR_ID_B2B=your_b2b_collector_id
   ```
   No external database setup needed — SQLite is a local file, created
   automatically on first run.

4. **Run the application**
   ```bash
   npm run dev
   ```

5. **Trigger a data refresh** — hit the "Refresh data" button in the UI,
   or `POST /api/refresh` directly.

## How Bright Data Scraper Studio is used

- **Two collectors, one field-description approach.** Both the D2C
  (Zepto) and B2B (IndiaMART) collectors were created via
  `bdata scraper create` with a plain-language field description (product
  name, price, pack size/quantity, product URL) — no hand-written
  selectors. The same approach generalizes across two structurally
  different site types: a consumer quick-commerce app and a B2B wholesale
  marketplace with MOQ-based listings.
- **Real self-healing, not staged.** During development, the Zepto
  collector started navigating into individual product detail pages
  instead of reading the search results listing directly — returning
  empty arrays for some products, malformed nested data for others, and
  eventually triggering a captcha from visiting too many product pages.
  We ran `bdata scraper heal` with a plain-language description of the
  actual problem, reviewed the preview, and approved the fix with
  `bdata scraper approve` — same Collector ID, zero changes to our
  application code. This is captured in our demo video and detailed in
  `docs/demo-heal.md`.
- **Runtime vs. development split.** The CLI (`bdata`) is used only during
  development — to create and heal collectors. At runtime, our app
  triggers the same collectors via Bright Data's REST API
  (`POST /dca/trigger`), which is what actually powers the live app.

## Example structured output

Real sample output is committed in [`examples/`](./examples):
- `sample-scrape-output-b2b.json` — raw output from a live b2b collector run
- `sample-scrape-output-d2c.json` — raw output from a live d2c collector run

## Demo video

YouTube: https://youtu.be/P9aWewl7zLs

## AI assistant disclosure

This project was built with the assistance of an AI coding IDE
(Trae/Antigravity) for implementation. The product concept, data model,
architecture decisions, target site selection, and scraper field
descriptions were directed by the human developer, who reviewed and
understood the generated code and the scraper's behavior, including
diagnosing and resolving the real self-healing event described above.