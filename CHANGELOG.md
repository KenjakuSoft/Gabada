# Changelog

All notable changes to Gabada are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.7.6] - 2026-11-23

### Changed
- **All backend dependencies bumped to their current releases** across both venvs (fastapi, uvicorn, playwright, beautifulsoup4, httpx, aiosqlite, apscheduler, pydantic, python-multipart, pillow, openpyxl, pdfplumber, xlrd, seleniumbase) plus pyinstaller for packaging. Playwright's bundled Chromium was refreshed. Full test suite passes and live scraping verified against the upgraded stack.

## [0.7.5] - 2026-11-23

### Fixed
- **More reliable scraping against bot walls.** The scraper now uses Chromium's native user agent instead of a hardcoded spoofed string that some CDNs/WAFs reject, and retries transient transport errors during navigation so a one-off connection drop no longer aborts a scrape with no price.

## [0.7.4] - 2026-11-22

### Security
- **Currency inference bug fixed**: Unambiguous currency symbols (`$`, `€`, `£`, `₹`, `¥`) in scraped text now take precedence over the local configuration, preventing misclassification when local config is mismatched.
- **Frontend npm vulnerabilities resolved** (`npm audit` now reports 0 vulnerabilities) across axios, react-router-dom, @tailwindcss/vite, @tanstack/react-query, vite, tailwindcss, and transitive deps (follow-redirects, brace-expansion, source-map-js).

## [0.8.1] - 2026-12-01

### Fixed
- **Store creation API regression.** The `_row_to_store` helper crashed on older databases missing the `woo_write_enabled` / `woo_write_fields` columns (added in 0.8.0). Now uses safe `row.keys()` checks with defaults.

### Changed
- App version bumped to **0.8.1**.

## [0.8.0] - 2026-12-01

### Added
- **WooCommerce price write-back.** Stores with Woo sync enabled can now push manual price/stock overrides back to the WooCommerce catalog via `PUT /wp-json/wc/v3/products/{id}`. Configure `woo_write_fields` (default: `price,sale_price,stock`) per store, then click "Push to Woo" on any product-store row that has a mapped WooCommerce product ID.
- Per-store write control: `woo_write_enabled` toggle and `woo_write_fields` comma-separated list in store settings.

### Changed
- App version bumped to **0.8.0**.
- WooCommerce catalog import now stores the remote `woo_product_id` on each product-store link for write-back.

## [Unreleased]

Nothing yet.

## [0.7.3] - 2026-10-26

### Security
- **All 41 open Dependabot alerts fixed** by updating frontend dependencies inside their existing version ranges: axios 1.20.0 (18 alerts — proxy-credential inheritance, prototype pollution in auth and option handling, `maxBodyLength` bypasses, recursive form serialization), react-router 7.18.4 (5 — open redirects, RSC CSRF/XSS, route-matching denial of service), vite 8.3.5 (5 — dev-server file-allowlist bypasses and launch-editor credential disclosure), postcss 8.5.31, nanoid 3.3.20, js-yaml 4.3.2, brace-expansion 1.1.21/5.0.12, follow-redirects 1.16.1, source-map-js 1.2.2, and browserslist/baseline-browser-mapping updates. `npm audit` now reports 0 vulnerabilities, and no `package.json` ranges changed.
- **Backend dependencies were audited too.** `pip-audit` found no known vulnerabilities in `backend/requirements.txt` or the Windows packaging requirements.

### Changed
- **The Vite config no longer uses `__dirname`.** The `@` alias is resolved from `import.meta.url`, removing Vite 8.3's warning about the upcoming native config loader.
- App version bumped to **0.7.3**.

## [0.7.2] - 2026-10-26

### Fixed
- **Price changes are classified the same way everywhere.** Scraping, file imports, and API catalog sync each carried their own copy of the comparison logic, and the copies had drifted apart. They now share one classifier, so the same price and stock transition produces the same change type on every ingestion path.
- **The first real price is no longer reported as "price up".** When the previous snapshot had no usable price (a "call for price" page, or a stock-only import), the first number that appeared was logged as a directionless increase. It is now logged as "new".
- **Sub-cent float noise is no longer logged as a price move.** A change is only recorded after rounding to cents and checking the tolerance, so values like 12.300000000000001 and 12.30 stay "no change".
- **The latest price log is picked deterministically.** Two logs written in the same second were resolved by timestamp alone, so the "previous" row could flip between runs; imports and catalog sync now break the tie by `id DESC`.
- **A manual scrape that finds no price no longer fails.** Only links explicitly marked manual-only return `409`; a normal scrape that legitimately finds no price now returns its summary with a skipped status.
- **Out-of-range `limit` values are rejected for logs and activity.** A limit of `0` or below now returns `422` instead of an empty or confusing page.
- **One corrupt exchange rate no longer discards the rest.** Unusable entries are skipped individually instead of wiping the whole map, and non-finite values (`NaN`, `Infinity`) are rejected when rates are saved.
- **Deleting a store now removes its saved login session.** The Playwright storage-state file is deleted with the store instead of being left behind on disk.
- **Product store-link guards.** Linking a store to a missing product returns `404`, linking the same store twice returns `409` instead of a database error, and per-link overrides can no longer be reached through another product's id.

### Improved
- **Readable change labels in the logs table** ("Price up", "Back in stock", "First scrape") instead of raw snake_case values.
- **The logs API client now sends the required product-store id** plus the optional date range, so `logsApi.all()` can actually load a product's history.
- **The count-up animation resumes from the value on screen** when a new value arrives mid-animation, instead of restarting from the old origin.
- Added five regression test files covering the shared classifier, API limits, link guards, exchange rates, and session cleanup. Full backend suite: 196 tests.

## [0.7.1] - 2026-07-06

### Security
- **All 17 open Dependabot alerts fixed** by upgrading frontend dependencies: axios 1.16.0 (six high — proxy-credential leaks, ReDoS, prototype-pollution MITM), react-router-dom 7.15.1 (turbo-stream deserialization RCE, `__manifest` DoS, CSRF), vite 8.0.16 (`server.fs.deny` bypass, NTLMv2 hash disclosure via launch-editor), form-data 4.0.6 (CRLF injection), plus @babel/core, brace-expansion, and js-yaml patch bumps. `npm audit` now reports 0 vulnerabilities.
- **Stored links can no longer smuggle non-web URL schemes.** Every URL field on client payloads (products, stores, product-store links, quick-add, file-import rows, Woo/API import requests) rejects explicit schemes other than http/https — including control-character-smuggled forms like `jav\tascript:` — and catalog-sourced permalinks/image URLs from WooCommerce and custom JSON feeds are neutralized at the service layer before persisting (the internal `api://catalog/...` sentinel is preserved). A malicious imported URL previously rendered as a clickable `<a href>` inside the app origin, where a click would have executed with full local-API access. Store reads tolerate legacy rows so existing libraries keep loading.
- **Backup restore is zip-bomb resistant.** Bundle members are streamed to disk with hard decompression ceilings (2 GiB database, 10 MiB `sites.toml`) instead of being read whole into memory, so a tiny crafted archive can no longer exhaust RAM.
- **Drive OAuth secrets are now gitignored** (`backend/drive-credentials.json`, `backend/drive-tokens.json`, `backend/drive-last-push.json`) — in dev mode they live in `backend/`, where a `git add backend/` could previously have staged them.
- The Stores page no longer renders a store's base URL as a link unless it is http(s), matching the existing product-link guards.

### Tests
- Added `test_url_scheme_guard.py` (11 tests) and `test_backup_bundle_caps.py` (3 tests). Full backend suite: 137 tests.

## [0.7.0] - 2026-07-06

### Added
- **Client-rendered Next.js storefront support.** Verified against a live Next.js (App Router) store on Vercel with fully client-rendered product data — no JSON-LD and no product OpenGraph tags in the HTML shell. A saved profile anchoring `wait_for` on the product `<h1>` plus the extraction fixes below make the rendered "LKR …" buy area parse correctly. That store hides the price entirely on out-of-stock products, so those pages report a stock status without a price.
- **Meta-tag extraction strategy.** The waterfall now reads OpenGraph / Twitter product meta tags (`product:price:amount`, `og:price:amount`, `product:sale_price:amount`, `product:price:currency`, `og:availability`, and `twitter:label1`/`twitter:data1` price pairs) after JSON-LD and microdata. Shopify and many custom storefronts expose these even when richer structured data is absent.
- **Four new platform fingerprints with default selectors:** OpenCart (`#button-cart`), BigCommerce (`.productView-*`), Wix Stores (`data-hook` attributes), and Squarespace (`.ProductItem-*`). Wired into platform auto-detect, probe suggestions, and `sites.toml` profiles.

### Fixed
- **React/Next storefronts no longer lose their price to text-node splitting.** Frameworks render `{currency} {value}` as sibling DOM text nodes ("LKR" + "168,000.00"); the smart scan judged each text node alone, so the number node carried no currency signal and was discarded on utility-class (Tailwind) sites whose class names contain no price hints. The scan now judges each element's combined own text, once per element.
- **Long "free …" prose can no longer become a 0.00 price.** A warranty paragraph ("Provides free technical support …") matched the free-price signal and beat the real price on candidate score. Free-price candidates are now limited to short, label-like text (≤ 80 chars).
- **Buy-area items no longer classify model numbers as prices.** "B1503", "NS100", and "256GB" produced bogus price items (values 1503 / 100 / 256); digits glued to letters are now rejected as spec/model text. Currency codes glued to a price-formatted number ("LKR35,500") are still recognized as prices — only unformatted letter+digit runs ("RS1000") count as model text.

### Changed
- **SeleniumBase floor raised to 4.50.5** (was 4.30.0), and the stealth captcha clicker now targets the modern CDP API — `tab.solve_captcha()` on the Tab returned by `driver.get()` — with the legacy `uc_gui_*` names kept as fallbacks. On recent SeleniumBase releases the old names never existed on the cdp_driver Browser, so the Turnstile auto-clicker was silently a no-op. Verified live against a protected store's interactive Turnstile (price, sale price, and stock extracted through the stealth path).
- **Currency recognition broadened from 9 to ~48 currencies** (ISO codes plus the ₺ ₩ ₫ ₴ ₦ ₱ ₪ symbols) consistently across the smart scan, Selector Lab, buy-area classifier, and raw-price signal scoring.
- **Rendered-price polling is theme-agnostic.** The post-navigation poll now also accepts any visible currency-prefixed number, so client-rendered SPAs without WooCommerce-style class names extract as soon as the data fetch lands instead of paying the full poll timeout.
- App version bumped to **0.7.0**.

### Tests
- Added `backend/tests/test_meta_tag_extraction.py` (9 tests) and captcha-solver resolution-order coverage in `test_stealth_fallback.py` (4 tests). Full backend suite: 123 tests.

## [0.6.7] - 2026-05-10

### Fixed
- **Variant-level JSON-LD stock now stays authoritative through the whole scraper waterfall.** The 0.6.6 parser correctly read `ProductGroup.hasVariant[].offers`, but broad saved platform-default stock selectors could still overwrite that structured stock later in the waterfall. A live Shopify store exposed this: JSON-LD said every variant was `OutOfStock`, while stale inventory snippets elsewhere in the DOM said "1 in stock". Gabada now locks variant-offer structured stock against weaker platform defaults while preserving true custom selector overrides.
- **Mixed-variant stores keep their structured stock.** Several tracked stores also publish variant-level offers; the stock lock prevents a single stale platform-default `.stock` or inventory node from flipping an otherwise valid variant aggregate.

### Changed
- App version bumped to **0.6.7**.
- Update-check repository slug changed to `KenjakuSoft/Gabada` after the GitHub repository move.

### Tests
- Added stock-authority regression coverage for platform-default selectors versus variant-level structured stock. Full backend suite: 102 tests.

## [0.6.6] — 2026-05-10

### Fixed
- **Shopify `ProductGroup` JSON-LD variants now report stock correctly.** Some Shopify storefronts publish the product as a top-level `ProductGroup` and put the real `Offer` records under `hasVariant[].offers`. Gabada now aggregates those variant offers, uses the lowest variant price, and combines variant availability before falling through to smart scan. This fixes sold-out variant groups being misread as `in_stock` because the smart scan saw disabled "Add to cart" copy.

### Changed
- App version bumped to **0.6.6**.

### Tests
- Added `backend/tests/test_jsonld_product_group.py` covering all-out-of-stock variant groups, mixed availability, preorder precedence, plain `Product.offers`, `AggregateOffer.lowPrice`, and a real store's DualSense payload shape. Full backend suite: 97 tests.

## [0.6.5] — 2026-05-10

This release rolls up everything previously staged on `main` as 0.6.3 (security hardening) and 0.6.4 (axios bump) together with the new collapsible Activity feed. Versions 0.6.3 and 0.6.4 were never tagged separately — install 0.6.5 to receive all three sets of changes.

### Security
- **Path-confinement on Playwright `storage_state` files.** `resolve_storage_state_path` now rejects absolute paths and `..` traversal that escape the Gabada sessions directory (or `backend/` in source checkouts). Previously a request to `/api/scraper/login-session` could write a `storage_state.json` to any path the process could touch, with parent directories auto-created — an arbitrary-file-write primitive. The save path is also validated upfront on the endpoint so misuse surfaces as a 400 instead of a mid-flow exception.
- **DNS-rebinding defense on `/api/*`.** The local API guard now requires the `Host` header to point at a loopback interface on an allowed port. Without this, a rebound hostname (`evil.example` → `127.0.0.1`) could reach the API via clients that omit `Origin` and `Sec-Fetch-Site` (legacy browsers, some XHR shapes). `Sec-Fetch-Site` is now an allowlist (`same-origin` / `same-site` / `none`) instead of a single deny rule.
- **Security headers on every response.** `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a `Permissions-Policy` lockdown are applied through the API middleware, blocking clickjacking and tightening defaults across the SPA.
- **URL scheme allowlist for scraper inputs.** `/api/scraper/probe`, `/selector-lab`, `/selector-lab/test`, and `/login-session` now reject anything that isn't `http://` or `https://`. Previously Playwright would happily load `file:///etc/passwd`, `javascript:`, or `data:` URLs supplied by a caller.
- **Bumped `axios` to ^1.15.2** in `frontend-web/package.json` (was `^1.15.0`, lockfile resolved to 1.15.0). Closes 8 GitHub Dependabot alerts (2 high, 5 moderate, 1 low) covering header injection via prototype pollution, response/request hijacking, CRLF injection in multipart bodies, `no_proxy` SSRF bypass, JSON response tampering via `parseReviver`, `maxBodyLength` and `maxContentLength` bypasses on streamed adapters, and null-byte injection in `AxiosURLSearchParams`. `npm audit` now reports 0 vulnerabilities.

### Changed
- **Activity feed is now collapsible per product and per store.** Each product row defaults to a compact one-line header (product name, store count, change count, primary change badges, latest time) with a chevron toggle that mirrors the HomePage's Details pattern. Expanding a product reveals a list of per-store sub-rows that are themselves collapsible — clicking a store header reveals only that store's individual change lines. With many stores and many changes the previous always-expanded view was hard to scan; the new layout collapses to one line per product by default and lets the user drill in only where they care.
- **Expand-all / Collapse-all controls** added to the feed header alongside the existing search input. Typing in the search box also auto-opens the matching products and stores so hits are visible without an extra click; manual toggles override the auto-expand and survive subsequent keystrokes.
- App version bumped to **0.6.5**.

### Added
- `ActivityEntry.store_id` is now returned by `/api/activity/` and exposed in the frontend `ActivityEntry` type so the UI can group by store without colliding on identical store names.

### Tests
- Added `backend/tests/test_security_hardening.py` (14 tests) covering path-traversal rejection, Host-header validation, security-header presence, cross-origin/cross-site rejection, and URL-scheme guards. Updated `test_stealth_fallback.py` for the new path-confinement and added an explicit traversal-rejection case. Full backend suite: 90 tests.

## [0.6.2] — 2026-05-07

### Added
- **Product URL history control.** Editing a linked store's Product URL now shows a clear-logs option. When selected, Gabada deletes only that store link's existing price logs before future scrapes use the replacement URL, avoiding mixed history for different SKUs.

### Fixed
- **Epic Games Store extraction.** The scraper now focuses Epic scans on the purchase box, supports one-digit currency prices like `$4.79`, preserves 90%+ sale pairs, and treats real `Free` labels as `0.0` while ignoring non-price copy such as "Free Trial".
- **Call-for-price and unavailable pages.** Pages that show `CALL FOR PRICE` plus `Availability: No` now keep `price` empty and return `out_of_stock` instead of parsing item codes, spec numbers, or free-trial text.
- **Contact/help text no longer overrides real stock.** Store pages whose product box starts with `IN STOCK` but later contains "Contact Us via WhatsApp" now remain `in_stock` instead of being downgraded to `contact_store`.
- **Selector Lab buy-area picks can track free prices.** User-pinned free qualifier rows such as "Free with PS Plus" now replay as a zero price instead of being blanked as non-numeric.

### Changed
- **App version** bumped to **0.6.2** for the scraper hotfix and Product URL history-control release.

### Tests
- Backend suite now covers Epic deep-sale pairs, free-price parsing, call-for-price no-price/out-of-stock handling, contact-copy stock precedence, and URL-change log clearing. Full backend suite: 75 tests.

## [0.6.1] — 2026-05-07

### Fixed
- **Price extraction now stays inside the actual buy-box on more themes.** The hardcoded `_get_product_root` selector list (`.summary.entry-summary`, `.ty-product-block`, etc.) only matched a handful of templates. Themes that don't use those class hooks — WoodMart, Elementor — fell through to page-wide selector queries that picked up prices from related products, recently-viewed strips, mini-cart subtotals, and footer testimonials. A new anchor-based detector finds the longest visible product-title node and walks up to the smallest ancestor that contains both an add-to-cart control and a price-looking number, then `_apply_custom` refuses page-wide fallback for `price`, `discounted_price`, and `dealer_price` whenever a buy-box was detected. End-to-end verified across three live stores (WoodMart and Elementor themes) on both sale and non-sale products.
- **Smart-scan body fallback no longer overrides correct extractions.** Previously the JS smart scan re-scanned `document.body` whenever the focused buy-box scope produced fewer than two candidates — which is most product pages with a single visible price — and the reviewer happily adopted whatever stray "Rs 4" or related-product number it then latched onto. The fallback now only fires when the buy-box is genuinely empty, and the JS reports `used_body_fallback: true` so the Python reviewer can refuse override of price, discounted price, and dealer price (still allowed to fill missing fields).
- **Structured-data prices are no longer treated as "weak raw" by the reviewer.** JSON-LD and microdata return prices as plain `"275000.00"` with no currency prefix, which scored low on `_raw_price_signal`. The reviewer used that low score to justify overriding correct structured prices with whatever smart scan found — exactly the "fix one product, break another" pattern. Locked structured prices and user-pinned Selector Lab prices are now treated as authoritative regardless of the raw text formatting.
- **Removed the misleading "Smart scan suggests Rs X" alternative on sale items** when the smart-scan candidate matches the regular price already extracted. On Woody / WoodMart sale pages the smart scan's strike-detection sometimes mis-picks the regular as its "main", and the reviewer surfaced "Switch to Rs 275,000?" — which was the regular the user already had on file. The alternative is now suppressed when smart's value is within tolerance of the extracted regular and a discounted price is set.

### Changed
- Refreshed the `store.epicgames.com` selectors in `sites.toml` after Epic rotated their `css-*` class hashes again. Title, image, and stock_status were dropped from the profile pending re-mapping; the engine falls back to platform defaults until they're verified.
- App version bumped to **0.6.1**.

### Tests
- Added `backend/tests/test_scraper_scoping.py` (11 tests) covering buy-box detection nullability, body-fallback authority gating, structured-price weak-raw protection, dealer-price replacement gating, and the sale-pair note suppression. Full backend suite: 43 tests.

## [0.6.0] — 2026-05-03

### Added
- **Stealth Chrome fallback for Cloudflare-protected sites.** When the shared headless Chromium hits a bot-check that does not auto-clear (Cloudflare interstitial, DataDome, Turnstile), the engine now retries the same scrape once through a SeleniumBase-launched stealth Chrome via Playwright's `connect_over_cdp()`. SeleniumBase navigates first so its anti-bot warmup runs, then Playwright attaches and reads the already-cleared page. `uc_gui_click_captcha()` clicks interactive Turnstile checkboxes via pyautogui at the OS mouse layer. The fallback also runs from Probe and Selector Lab so diagnostics match scrape behaviour. The `seleniumbase` dependency is gated — the app still boots without it and falls back to the existing challenge result.
- **API catalog import for game stores.** New Import flow with built-in Steam, Apple App Store, and GOG providers, plus a Custom JSON template engine for PlayStation, Xbox, Epic, EA Play, Ubisoft, Nintendo, Apple Store, and Google Play. API-enabled product_stores skip Playwright and sync via HTTP from the daily scheduler. Per-store API config exposed in the Stores page.
- **Currency tagging across the price pipeline.** `price_logs` rows now carry a `currency_code` parsed from raw price text (Rs/LKR, USD, EUR, GBP, INR, JPY, ISO codes), falling back to a Settings-configured local currency. New Settings: `price_display_mode` (regional / source) and `exchange_rates`. Surfaced through `ProductStoreSummary`, `PriceLog`, `ActivityEntry`, and the matching frontend tiles, charts, and tables.
- **Five new site profiles** in `sites.toml`: two retail stores plus store.epicgames.com, store.playstation.com, and xbox.com.

### Fixed
- **Saved sites.toml selectors win over stale platform defaults** that got baked into `product_stores.scrape_config` at add-time, while still preserving truly custom per-link selectors. The Selector Lab's saved profile now applies as expected on subsequent scrapes.
- **"No price found" runs no longer overwrite the last good price log.** Previously, a transient render failure could blank a product's price. Scrapes that find no price and no stock change now skip the insert and keep the previous values; runs that find no price but a real stock change fail with a clear error instead of overwriting. Latest-row queries break ties by `id DESC` and ignore empty rows.
- **Auto-detect now applies the matched site profile** before falling back to platform defaults, so add-product probes use the saved store config instead of overwriting it.
- **Probe / Selector Lab timeouts** bumped from the 30-second axios default to 5 minutes so stealth retries on Cloudflare-protected sites complete instead of surfacing as "Probe failed - Check URL and backend".

### Changed
- **App version** bumped to **0.6.0** to reflect the new stealth fallback, API catalog, and currency-tagged price pipeline.
- **`backend/services/`** is a new package; `services/api_catalog.py` owns the API import provider layer and `scraper/stealth.py` owns the SeleniumBase integration. Both are kept out of the 4000-line `engine.py`.

## [0.5.0] — 2026-04-30

### Added
- **Store picker on Add Products.** Quick-add can now pin pasted URLs to an existing website-backed store instead of always deriving the store from the URL hostname.
- **Per-store product log sections.** Product history now separates logs by linked store when viewing all stores.
- **Expanded timezone presets.** Settings now includes Sri Lanka time (`Asia/Colombo`) and the browser-supported IANA timezone list.

### Fixed
- **Bot challenge handling.** Scrapes, Probe, and Selector Lab now stop on unresolved anti-bot challenge pages and direct users to save a visible browser session instead of parsing challenge text as product data.
- **Cleaner price previews.** Probe and Selector Lab now show parsed regular/discounted prices without duplicating raw scrape text in the main preview.
- **Scrape logging clarity.** Backend scrape logs now print regular, discounted, and dealer prices explicitly.
- **Structured sale-pair enrichment.** When JSON-LD only reports the current sale price, a visible struck higher price can now fill the regular price without being rejected as a mismatch.
- **Timestamp display drift.** Frontend date parsing now treats SQLite API timestamps as UTC and formats scheduled/log/activity times through the configured timezone.

## [0.4.0] — 2026-04-29

### Added
- **In-app update checks.** Settings now has an Updates card that asks the backend to compare the running app version with the latest GitHub Release and opens the recommended installer or portable asset for the current platform.
- **Release update manifests.** The release workflow now generates `gabada-update-<tag>-<platform>-<arch>.json` alongside each release artifact, including asset size, SHA-256, platform, arch, and download URL metadata for future updater flows.

### Fixed
- **Probe and Selector Lab price display clarity.** Regular/raw price now stays under the regular price row, and discounted price/raw discount only renders when a distinct sale price is actually present.

## [0.3.1] — 2026-04-29

### Fixed
- **Probe / Selector Lab price regression** — smart-scan no longer treats embedded text like `offers 4K` as a fake `rs 4` price. The same embedded-token guard now applies in Selector Lab so bogus fragments are not suggested as selectors.
- **Structured prices are protected from extreme smart-scan mismatches even when platform defaults are active.** A WooCommerce default title/price profile should not let a 50x+ smart-scan mismatch overwrite JSON-LD or selector-backed prices unless the user actually pinned a price selector.

### Changed
- **App version** bumped to **0.3.1** (FastAPI `app.version`, Inno Setup `MyAppVersion`) for the scraper hotfix release.

## [0.3.0] — 2026-04-28

### Added
- **Manual Google Drive sync for multi-device editing.** New Settings → Drive Sync section pushes a complete backup bundle (SQLite DB + `sites.toml` + metadata) as a timestamped snapshot to a `Gabada` folder in your Google Drive, and lets you restore any snapshot from another machine signed into the same Google account. Workflow is intentionally **manual** (push when done editing, restore on the next machine before editing) to avoid SQLite/cloud-sync corruption — no live two-way sync, no conflict resolution. Snapshots are pruned to the last 30 automatically.
- **Google Drive sync internals.** `backend/services/drive_sync.py` runs the OAuth 2.0 Installed App flow with a loopback redirect on a random local port (no port collision with the uvicorn server), persists tokens at `data_dir()/drive-tokens.json` (chmod 0600), refreshes the access token automatically, and uses the `drive.file` scope so Gabada can only see files it created. New endpoints under `/api/drive`: `status`, `credentials` (CRUD), `auth/start`, `auth/poll`, `auth/cancel`, `auth/signout`, `snapshots`, `snapshots/push`, `snapshots/restore/{id}`, `snapshots/{id}` (DELETE). The push/restore flow shares the `_TRANSFER_LOCK` with manual import/export so they cannot interleave.
- **Shared backup-bundle module** at `backend/services/backup_bundle.py` consolidating `validate_backup_database`, `backup_sqlite_file`, `create_backup_bundle`, `extract_backup_bundle`, `restore_live_database`, `restore_site_profiles`, and `timestamp_slug`. Used by both `/api/settings` (manual export/import) and `/api/drive` (snapshot push/restore) so the same validation and zip layout governs both paths.

### Fixed
- **Selector Lab now respects user-pinned selectors.** Previously, a price selector pinned via Selector Lab was overwritten by the smart-scan review pass — the user's selection appeared to be ignored, and the preview popped a misleading "Review corrected a suspicious scrape result" banner. `_apply_custom` now returns a per-field `user_locks` set; `_review_result_with_smart_scan` honours those locks (skips price/dealer overrides, surfaces smart-scan as `review_alternative_price` for one-click switching instead of silently replacing). Verified end-to-end against two live stores with `review_status='ok'` across pure-smart, user-pinned, alt-pinned, and bogus-selector scenarios.
- **Dealer-price auto-fill no longer flips `review_status` to `corrected`.** Filling in a missing dealer field with a smart-scan guess was triggering the amber review banner as if something was actually wrong. The "corrected" status now only fires when an *existing* dealer price was replaced. When the user is driving Selector Lab (any lock set) the dealer auto-fill is skipped entirely.
- **Smart-scan focuses on the product card / buy box.** When no static `PRODUCT_ROOT_SELECTORS` match, the in-page scan now walks up from the strongest H1/title to an ancestor that contains both the heading and an add-to-cart control, then scans only inside that buy box. Stops smart-scan from picking up "related products" prices, footer pricing, and other off-card noise. Falls back to `document.body` if the focused scope yields fewer than 2 candidates so unusual templates still scrape.

### Changed
- **`api/settings.py`** trimmed: backup helpers moved to the shared module; settings.py now imports them as private aliases. Behaviour is unchanged.
- **App version** bumped to **0.3.0** (FastAPI `app.version`, Inno Setup `MyAppVersion`) to reflect the substantial new feature surface.
- **Regression coverage** in `backend/tests/test_review_extreme_divergence.py` extended to 8 cases (5 prior + user-locked price authority, user-driven dealer non-emission, user-locked dealer authority).

### Notes
- Drive sync requires the user to create their own **Desktop** OAuth client in the Google Cloud Console and paste the client ID/secret into Settings. Credentials stay on the local machine; tokens are stored alongside Gabada data, never inside the SQLite database.
- This is *not* real-time sync. Two devices editing simultaneously will overwrite each other on the next push. Use restore-before-edit, push-after-edit on each machine.

## [0.2.5] — 2026-04-28

### Fixed
- **Smart-scan no longer corrupts JSON-LD prices on extreme mismatches.** When a site published a structured price (e.g. JSON-LD `Rs 54,000`) and the smart-scan latched onto a stray fragment (e.g. `"Rs 4"` embedded in the product short-description), the review logic adopted the tiny value because its raw-text "signal" looked stronger than JSON-LD's plain `"54000"`. Added an extreme-divergence guardrail in `_review_result_with_smart_scan`: when a structured price is locked and the smart-scan candidate differs by 50× or more without a custom selector, the structured price is kept and a review note explains why. Bug surfaced on a live Elgato HD60 S+ listing (Rs 54,000 → Rs 4).

### Added
- **New WooCommerce site profile** in `sites.toml` pinned to the `woocommerce` platform with a `p.price, .price .amount` wait-for. This activates the WooCommerce default selectors (`del .amount` / `ins .amount`) so regular and discounted prices are picked up directly via `del`/`ins` markup instead of relying on the generic smart-scan.
- **Manual price choice when the review is uncertain.** `ScrapeResult` now carries `review_alternative_price` / `_raw` / `_label` whenever the review step picks one candidate over a competing one — both for the new extreme-divergence guardrail (alternative = rejected smart-scan candidate) and for the existing auto-correction path (alternative = original extracted price). The Probe page `ScrapeReviewNotice` renders both candidates as side-by-side buttons; clicking the alternative swaps the displayed price and raw value live. Lets the user override the auto-decision in either direction without leaving Probe.
- **Categories drill-in.** Category tiles on the Categories page are now clickable and navigate to `/?category=<id>` — Home reads the URL param and pre-applies the filter so the user lands on the products inside that category. URL stays in sync with the active filter (sharable / back-button friendly). Empty categories show a disabled state instead of a dead-end click.
- **Regression tests** at `backend/tests/test_review_extreme_divergence.py` covering all five branches (extreme divergence, moderate divergence sale, custom-selector bypass, no structured lock, alternative exposure).

## [0.2.4] — 2026-04-27

### Changed
- **Renamed remaining "dealer session/login" leftovers** to neutral "login session" wording in user-facing strings (`scraper_routes.py` probe note, the authenticated-scrape review note) and internal logs (`engine.py` login window logs). The dealer-price concept on price logs / imports / probe is preserved (it's a real wholesale-pricing concept).
- **README** refreshed: highlights call out Facebook Marketplace and per-store login sessions, the scraping model documents the FB fast path, and version pointers updated.

### Fixed
- **`packaging/output/`** added to `.gitignore` (the unix release script writes there; previously only `packaging/windows/output/` was ignored).

## [0.2.3] — 2026-04-27

### Fixed
- **Facebook Marketplace strikethrough price** — the previous regex used `[^}]` to scan inside the `strikethrough_price` object, but FB's GraphQL response nests sub-objects (e.g. `currency`) so the first inner `}` truncated the match before reaching `"amount"`. Replaced the regex set with a brace-balanced object extractor that handles arbitrary nesting (`_extract_fb_object_ranges`).
- **Listing pulled from recommendation cards** — when a marketplace page hydrates the main listing alongside "More from this seller" cards, the first `listing_price` in script order isn't always the target. New `_fb_select_listing_scope` anchors extraction to the item id parsed from the URL, scoring each candidate object by distance to the id/title.

### Added
- **DOM strikethrough fallback** for FB Marketplace — if JSON extraction misses `strikethrough_price` (FB renames GraphQL fields periodically), Gabada reads the visible line-through element straight from the rendered page.
- **More FB amount field names** — `formatted_amount_zeros_stripped`, `formattedAmountWithoutDecimals`, plus a `formatted_price.text` fallback.
- **`web.facebook.com` host** added to the recognised marketplace hosts.
- **`facebook-marketplace` platform** registered in `site_profiles.py` (`PLATFORM_WAIT_FOR` / `PLATFORM_SELECTORS`); `sites.toml` switched the FB profile to use it. Probe and Selector Lab now surface FB results as labelled candidates.

### Changed
- **Dealer-price suppression on Facebook Marketplace** — FB has no wholesale-pricing concept, so `_clear_dealer_price` now wipes `dealer_price` everywhere on FB scrapes (`scrape()`, `scrape_with_open_page()`, smart scan, common patterns) to remove a class of false positives.

## [0.2.2] — 2026-04-26

### Added
- **Facebook Marketplace scraper** — extracts title, price, discount price (via `strikethrough_price`), and stock status (`is_live` / `is_sold` / `is_pending`) from FB Marketplace listings by parsing the inline GraphQL JSON. Bypasses the generic waterfall when the URL is a `facebook.com/marketplace/…` listing.
- New `["facebook.com"]` profile in `sites.toml` to settle the page before extraction.

### Changed
- **Stores: dropped "dealer" terminology** — the per-store login feature now uses neutral language. DB columns (`dealer_login_url` → `login_url`, `dealer_storage_state_path` → `storage_state_path`, `dealer_session_updated_at` → `session_updated_at`) are renamed in place via `ALTER TABLE RENAME COLUMN` (no data loss). API fields, Pydantic models (`StoreLoginSessionRequest/Response`), the endpoints (`/stores/{id}/login-session`), the helper `_login_target`, and the frontend Stores page (variables, types, HTML ids, badge text) all rename in lockstep. The dealer-price concept on price logs / imports / probe is preserved (it's a real wholesale-pricing concept, not store metadata).

### Fixed
- **macOS build** — PyInstaller's bincache flatten broke the Playwright `Google Chrome for Testing.app` bundle and `codesign` failed with "bundle format unrecognized". The spec now skips the Playwright `datas` entry on Darwin, and `build_release.sh` copies the browser cache into `<bundle>/_internal/ms-playwright/` after PyInstaller finishes — the same path the runtime hook (`app_paths.configure_runtime_environment`) reads.

## [0.2.1] — 2026-04-26

### Changed
- Build script (`packaging/build_release.sh`) runs with `set -x` for trace output.
- Release workflow tees Linux/macOS build output to `packaging/output/build.log` and uploads workflow artifacts even on failure, so build logs survive when PyInstaller errors.

### Note
- v0.2.0's macOS job failed at the PyInstaller step. v0.2.1 keeps the same intent but adds the diagnostics needed to surface the actual error in CI.

## [0.2.0] — 2026-04-26

First multi-platform release. Windows installer + portable bundles for Linux and macOS.

### Added
- **Linux and macOS portable builds** in the release pipeline (`Gabada-vX.Y.Z-linux-x64.tar.gz`, `Gabada-vX.Y.Z-macos-arm64.tar.gz`).
- **Unix launchers** — `start_gabada.sh` and `stop_gabada.sh` for Linux/macOS.
- **Cross-platform PyInstaller spec** at [`packaging/gabada.spec`](./packaging/gabada.spec) replacing the Windows-only spec.
- **Linux/macOS build script** at [`packaging/build_release.sh`](./packaging/build_release.sh).
- **Unified release workflow** ([`.github/workflows/release.yml`](./.github/workflows/release.yml)) — builds Windows / Linux / macOS in parallel and attaches all artifacts to the GitHub Release.
- **Tag-push trigger** — pushing a `v*` tag now creates a release automatically.

### Changed
- README restyled with icon-keyed sections, badge row, and richer tables.
- Quick Start now uses `py -3` instead of pinning `py -3.11` (any installed Python ≥3.11 works).
- Documented `Start Gabada.vbs` (silent launcher) and `Stop Gabada.bat`.
- Documented environment variables: `GABADA_DATA_DIR`, `GABADA_NO_BROWSER`, `PLAYWRIGHT_BROWSERS_PATH`.

### Fixed
- Removed unused `os` import and dead `global` declarations in `backend/scraper/engine.py` (lint cleanup).
- Deleted unused `frontend-web/src/components/products/ProductCard.tsx` and `frontend-web/src/components/ui/card.tsx` (knip cleanup).

### Removed
- `.github/workflows/windows-release.yml` — superseded by `release.yml`.
- `packaging/windows/gabada.spec` — superseded by `packaging/gabada.spec`.

## [0.1.4] — 2026-04-23

### Changed
- Polished the importer, diagnostics, and desktop UX.
- Made the file import workflow easier to review.

## [0.1.3] — 2026-04-23

### Added
- Scheduled WooCommerce catalog sync — auto-add new products from a connected store.
- Portable backup / restore workflow — `Settings → Backup, restore, and share`.
- Improvements to imports, the activity feed, and documentation.

## [0.1.2] — 2026-04-23

### Added
- Full WooCommerce catalog fetching during import (no longer capped at the first page).

### Fixed
- Smart price review hardened against title-noise false positives.

## [0.1.1] — 2026-04-21

### Changed
- Hardened scraper detection and cleaned repo docs.

### Added
- Scraper review warnings and auto-correction for suspicious price/stock matches.

## [0.1.0] — 2026-04-21

First tagged Windows release line.

### Added
- Windows release automation via GitHub Actions.
- Windows desktop packaging — PyInstaller bundle + Inno Setup installer.
- Bento-driven interactive UI overhaul across all pages.
- `sites.toml` site-profile registry editable from the app.
- Full ISO 4217 currency list in settings.
- Bot-check bypass, preorder/backorder support, reverse-price fix, and edit UI.
- "Add another store" flow on the product detail page.
- React-based frontend (`frontend-web`) replacing the Flutter prototype.
- Settings form, probe debugger, and static frontend mount.
- Add-product flow, store CRUD, and import (WooCommerce + file).
- Torrent-style home and product detail pages with price chart and logs.
- Selector-aware deterministic smart scan, dealer price detection, probe + login-session endpoints.
- User-configurable currency, timezone, and scrape schedule.
- Auto-detection of platform when adding a store URL.
- Manual override bottom sheet on each store row (price, stock, note).
- Dealer price support, EMI/installment filtering, manual overrides, and bulk WooCommerce / file import.
- Activity feed, categories, LKR currency support.
- Initial scaffold of the price and stock tracker.

[Unreleased]: https://github.com/KenjakuSoft/Gabada/compare/v0.7.3...HEAD
[0.7.3]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.7.3
[0.7.2]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.7.2
[0.7.1]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.7.1
[0.7.0]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.7.0
[0.6.7]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.6.7
[0.6.6]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.6.6
[0.6.5]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.6.5
[0.6.2]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.6.2
[0.6.1]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.6.1
[0.6.0]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.6.0
[0.5.0]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.5.0
[0.4.0]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.4.0
[0.3.1]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.3.1
[0.3.0]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.3.0
[0.2.5]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.2.5
[0.2.4]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.2.4
[0.2.3]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.2.3
[0.2.2]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.2.2
[0.2.1]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.2.1
[0.2.0]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.2.0
[0.1.4]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.1.4
[0.1.3]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.1.3
[0.1.2]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.1.2
[0.1.1]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.1.1
[0.1.0]: https://github.com/KenjakuSoft/Gabada/releases/tag/v0.1.0
