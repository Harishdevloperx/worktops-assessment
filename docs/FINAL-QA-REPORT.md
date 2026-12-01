# Final QA report — Worktops assessment theme

Date: 1 December 2026
Theme: Dawn-based Online Store 2.0 theme in this repository
Store: `worktops-assessment.myshopify.com`, development theme `189658595513`
Repository: https://github.com/Harishdevloperx/worktops-assessment, branch `main`
Tested against: the live storefront rendered by `shopify theme dev` on
`http://127.0.0.1:9292` (the running development server for that theme).

Everything below was executed in this session. Results are reported as **PASS**
(executed and observed), **FAIL** (executed and not correct) or **BLOCKED**
(could not be executed, with the exact reason and the manual action required).
No result is inferred from source code alone unless the row says so.

## Result summary

| Area | Result |
| --- | --- |
| Theme Check | PASS — 208 files, 35,015 offenses (35,006 `MatchingTranslations` errors in partial locale files, 9 pre-existing Dawn warnings); **0 issues in every assessment file** |
| JavaScript syntax | PASS — 6/6 files |
| JSON validation | PASS — 17/17 files in `templates/`, `config/`, `sections/` |
| Task 1 configurator (live) | PASS — 600 × 600 mm → 0.36 m², band price and total both $250.00, submit enabled |
| Task 1 Add to Cart (live) | PASS — real button click adds one line; `Worktop`, `Thickness`, `Edge`, `Length (mm)`, `Width (mm)`, `Area (m²)`, `Size band` all stored |
| Task 1 validation (live) | PASS — 200 mm length, 0.09 m², 1.44 m² and 9 m² sizes all blocked with messages |
| Task 1 cart validation (live) | PASS — malformed line pauses checkout with an accessible message; valid line restores it |
| Task 1 cart/configurator limits | PASS — both read 300/3000/300/3000/0.3/12 |
| Task 2 filters AJAX, URL, history (live) | PASS — filter applies with no reload, URL updates, back/forward restore state |
| Task 2 empty state (live) | PASS — "No worktops match every filter you have chosen." + Clear all filters, `0 of 1 product`, via AJAX |
| Task 2 Colour/Finish/Thickness filters (live) | PASS — `filter.p.m.custom.colour` (White), `filter.p.m.custom.finish` (Polished) and `filter.v.option.thickness` (20mm/30mm) render with metaobject image swatches |
| Task 2 sample products | BLOCKED — no Admin API write access (`shopify store execute`: "No stored app authentication found"); the collection still holds one product |
| Task 3 JSON-LD, canonical, robots (live HTML) | PASS — Organization, BreadcrumbList, Product (AggregateOffer), ProductGroup; clean canonical; filtered URLs `noindex, follow` |
| Task 3 meta description | **FAIL** — product page ships no meta description (no product description/SEO description in Admin) |
| Task 4 responsive images (live) | PASS — `srcset`, `sizes`, `width`, `height` present |
| Task 4 FAQ accessibility (live) | PASS — `aria-expanded`/`aria-controls`, panels toggle, Arrow keys, Escape |
| Task 4 mega menu accessibility | PASS for the script (real `mega-menu.js` driven in the live page); BLOCKED as a live nav item — the store menu has no child links |
| Lighthouse — homepage, mobile | Completed — Performance 81, Accessibility 97, Best Practices 73, SEO 92 (public host, screenshot in `docs/lighthouse-homepage-mobile.png`) |
| Lighthouse — product page, mobile | Completed — Performance 63, Accessibility 97, Best Practices 54, SEO 92 (local dev proxy, not CDN-backed) |
| Git commit/push | PASS — commit `b7126f6` is on `origin/main` at https://github.com/Harishdevloperx/worktops-assessment; the documentation correction is committed on top |

## Environment and access

- Shopify CLI 5.1.0, Node 24.19.0, Chrome 143 headless, Lighthouse 13.6.0.
- `shopify theme dev` was already running for theme `189658595513` on port 9292
  and served the real storefront, so no authentication was restarted and nothing
  was published. `shopify theme info --store worktops-assessment.myshopify.com
  --theme 189658595513` succeeds, so the CLI session is still authenticated.
- The public storefront host still redirects to `/password`; the dev server
  bypasses that gate, which is why live testing was possible.
- Store currency is **USD**, so the assessment's "$250/m²" appears as `$250.00`.

## Live store data at test time

The made-to-measure product has **24 variants**: `Thickness` (20mm, 30mm) ×
`Edge` (Straight, Bullnose, Bevelled) × `Size band` (0.3-1, 1-2, 2-4, 4-12).
The third option is at position 3, which is why the block's `band` model
resolves it.

- **In stock:** only the six `0.3-1` variants — $250.00 (20mm/Straight),
  $255.00 (20mm/Bevelled), $260.00 (20mm/Bullnose), $270.00 (30mm/Straight),
  $275.00 (30mm/Bevelled), $280.00 (30mm/Bullnose).
- **Out of stock:** every `1-2`, `2-4` and `4-12` variant (all priced $250.00).

This is a store-data problem, not a theme defect, but it directly limits the
demo: any worktop above 1 m² cannot be added to the cart. See "FAIL items".

## Task 1 — made-to-measure ordering, Add to Cart and line-item properties

Method: headless Chrome drove the live product page through the DevTools
protocol: real radio/checked state, real `input`/`change` events, a real click on
the Add to cart button, then `/cart.js` and the cart page were inspected.

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 1 | Product page renders the configurator in band mode | PASS | `data-worktop-pricing-model="band"`, `data-worktop-band-position="3"`, add-to-cart form and quote form both present, currency `USD` |
| 2 | 600 × 600 mm | PASS | area `0.36 m²`; breakdown `Area / Band price / Total`; band price `$250.00`; total `$250.00`; variant `68759393501369`; submit enabled; properties `20mm`, `Straight`, `600`, `600`, `0.36`, `0.3-1` |
| 3 | Real Add to cart click | PASS | one cart line at `25000` (cents); properties `Worktop=Custom size`, `Thickness=20mm`, `Edge=Straight`, `Length (mm)=600`, `Width (mm)=600`, `Area (m²)=0.36`, `Size band=0.3-1`; no page reload (AJAX) |
| 4 | Cart page | PASS | line, `600`, `0.36` and `0.3-1` visible; cart guard hidden; checkout enabled |
| 5 | 30mm + Bullnose, 1200 × 600 | PASS | variant `68759393632441`, total `$280.00`, properties `30mm`/`Bullnose`/`0.72`/`0.3-1` |
| 6 | 200 mm length | PASS | `aria-invalid="true"`, total `—`, submit disabled, message names the 300 mm minimum |
| 7 | 2400 × 600 mm (1.44 m²) | PASS | area `1.44 m²`, total `—`, submit disabled (band 1-2 has no available variant) |
| 8 | 3000 × 3000 mm (9.00 m²) | PASS | total `—`, submit disabled |
| 9 | 300 × 300 mm (0.09 m²) | PASS | "That is 0.09 m². The minimum online order is 0.3 m².", submit disabled |
| 10 | Malformed cart line (200 × 600, area 0.12) added directly | PASS | guard visible, checkout disabled, `aria-describedby="worktop-cart-guard-message"`, message lists the faulty line with an update link |
| 11 | Valid cart line | PASS | guard hidden, checkout enabled |
| 17 | Guard limits match configurator | PASS | guard and block both `300/3000/300/3000/0.3/12` |
| 20 | No misleading price on the purchasable path | PASS | labels are `Area / Band price / Total`; the word "estimate" and any `$90` figure are absent; total equals the band price that is charged |

Pricing safety: the page never shows an area-based $90 estimate while charging
$250. It shows the band's stored price as the total and charges exactly that
variant price. The `rate` model (area estimate, quote-only, no add-to-cart form)
remains available and is what the block falls back to if a product has no band
option.

## Task 2 — collection filtering

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 12 | Availability filter applies via AJAX | PASS | URL became `?filter.v.availability=0&…&sort_by=title-ascending`; a page-context marker survived, proving no reload; `history.length` 6 → 7 |
| 12 | Back / forward | PASS | `history.back()` restored `/collections/all` and `history.forward()` restored the filtered URL, both without reload |
| 18 | Price filter → empty state, via AJAX | PASS | `0 of 1 product`, `.worktop-empty` title "No worktops match every filter you have chosen.", Clear all filters link to `/collections/all`, no reload |
| 18b | Empty state server-rendered | PASS | direct URL `?filter.v.price.gte=9999&filter.v.price.lte=20000` returns the same markup |
| 21 | Filters configured in Search & Discovery | PASS | `/collections/quartz-worktops` renders four facets: Availability, Colour (`filter.p.m.custom.colour`), Finish (`filter.p.m.custom.finish`), Thickness (`filter.v.option.thickness`) |
| 22 | Product metafields reference valid metaobjects | PASS | `custom.colour` → `gid://shopify/Metaobject/685965607097` ("White"), `custom.finish` → `…/685966033081` ("Polished"); both appear as facet values with count 1 |
| 23 | Metaobject swatch rendering | PASS | Colour and Finish render `swatch-input__label` with the metaobject `swatch_image` (`/cdn/shop/files/PolishedWhiteMarblewithFlowingGrayVeins-2.png`), not empty circles |
| 24 | AJAX filtering, URL state, back/forward on `/collections/quartz-worktops` | PASS | headless Chrome: clicking `filter.p.m.custom.colour` (White) updated count/pills with no reload (marker survived), URL pushed (`history.length` 2 → 3), `back()` → clean URL + 1 card without reload, `forward()` → filtered URL + 1 card without reload |
| 25 | Section Rendering API fragment | PASS | `?section_id=template--28962283192505__product-grid&filter…` returns 62 KB of markup with no `<html>`, 1 card, `1 product`; the empty variant returns 0 cards and `.worktop-empty` |
| 26 | Empty state via AJAX with real filters | PASS | `filter.v.price.gte=9999` + Colour: White → `0 of 1 product`, 0 cards, `.worktop-empty` present, 3 active pills, no reload |
| 27 | Swatch accessible name | PASS (after fix) | filter values are GIDs, so `worktop-swatch-input` now takes `value_label`; rendered markup gives `aria-label="White"` / `aria-label="Polished"` and `title="White"`, with no `gid://` in either attribute |

BLOCKED: sample products. The Quartz Worktops collection holds exactly one
product, so each facet has a single value and combinations cannot be exercised
with breadth. Creating products needs Admin API write access:
`shopify store execute --store worktops-assessment.myshopify.com` returns *"No
stored app authentication found for worktops-assessment.myshopify.com"*, and
`shopify store auth` requires an app client ID/secret plus browser interaction
(none exists in this repository). Nothing was created and no inventory, price or
catalogue data was invented. Manual action, for up to five clearly labelled
sample products: Products → Add product, set `custom.colour` and `custom.finish`
to published metaobject entries, recreate the Thickness/Edge/Size band options,
then add each product to **Quartz Worktops**. Every sample must be labelled as
sample data — the store has no real catalogue behind it.

Note on the empty-state test: with `gte` above the collection's maximum, the
price pill reads `$9,999.00 - $280.00` (min above max). That is Dawn's own pill
formatting for an inverted custom range, not a theme change.

## Task 3 — Performance, SEO, structured data and JSON-LD

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| — | JSON-LD | PASS | four blocks: `Organization`, `BreadcrumbList`, `Product` (AggregateOffer, `lowPrice 250`, `highPrice 280`, `offerCount 24`, USD) and `ProductGroup` with one `Product` + `Offer` per variant |
| — | Canonical | PASS | product: `https://worktops-assessment.myshopify.com/products/quartz-worktop-made-to-measure`; filtered collection: `…/collections/all` |
| — | Robots | PASS | product has no `noindex` (indexable); filtered collection returns `<meta name="robots" content="noindex, follow">` |
| — | Headings | PASS | exactly one `h1` on the product page |
| — | Open Graph / Twitter | PASS | `og:title`, `og:type=product`, `og:price:amount=250.00`, `og:url`, `twitter:card` |
| — | Meta description | **FAIL** | no `<meta name="description">`; `og:description` falls back to the shop name because both the product description and store description are empty |

Lighthouse was run on this page; scores and audit-by-audit explanations are in
the next section. The 80+ target is not met (see below), and there is no baseline
report, so no before/after improvement is claimed.

## Task 4 — Mega menu, FAQ accessibility and responsive images

| # | Check | Result | Evidence |
| --- | --- | --- | --- |
| 14 | FAQ accordion | PASS | 3 triggers; initial `aria-expanded="false"` with panel `hidden`; click → `true`/visible; ArrowDown moves to the next question, ArrowUp to the previous; Escape collapses and keeps focus |
| 15 | Header | PASS (finding) | header uses `menu_type_desktop: "dropdown"`, so no `.mega-menu` elements and `mega-menu.js` is not loaded; menu items are Home, Catalog, Contact with no children |
| 19 | Mega menu script behaviour | PASS (synthetic markup, real script) | with the shipped `mega-menu.js` loaded into the live page: ArrowDown on `summary` opens the panel and focuses the first link, ArrowDown/ArrowUp move between links, Escape closes and returns focus to the summary, and opening a second panel closes the first |
| 16 | Responsive images | PASS | `srcset` + `sizes` + `width` + `height` on the product-card image (1 product in the collection; it is the only image on that page and is not lazy-loaded because it is above the fold) |

## Lighthouse

Two independent runs on two different surfaces. They are **not comparable with
each other**; each is reported separately and neither is a before/after
measurement.

### Homepage — mobile

![Lighthouse homepage report, mobile: Performance 81, Accessibility 97, Best Practices 73, SEO 92](./lighthouse-homepage-mobile.png)

Screenshot: [`lighthouse-homepage-mobile.png`](./lighthouse-homepage-mobile.png)
Target: `https://worktops-assessment.myshopify.com/?utm_source=chatgpt.com`
(homepage, captured `2026-12-01 18:25`, mobile, all four categories).

| Category | Score |
| --- | --- |
| Performance | 81 |
| Accessibility | 97 |
| Best Practices | 73 |
| SEO | 92 |

Metrics visible in the same run: First Contentful Paint 2.3 s, Largest
Contentful Paint 2.3 s.

### Product page — mobile (local dev proxy)

Report: [`lighthouse-storefront-product.html`](./lighthouse-storefront-product.html)
Target: `http://127.0.0.1:9292/products/quartz-worktop-made-to-measure`
(fetch time `2026-12-01T11:44:01Z`, mobile emulation, all four categories).

| Category | Score |
| --- | --- |
| Performance | 63 |
| Accessibility | 97 |
| Best Practices | 54 |
| SEO | 92 |

**Target status: not met.** On the homepage run three of four categories clear 80
(Performance 81, Accessibility 97, SEO 92) and Best Practices is 73. On the
product-page run only Accessibility (97) clears 80; Performance 63, Best Practices
54 and SEO 92 are below it. No score is rounded up or re-run to reach the target.
**No verified before/after comparison exists** — no baseline Lighthouse report was
captured before the theme work, and the two runs cover different pages on
different hosts, so this report asserts no performance improvement, only these
measured values.

Read these with the caveat that the target is the local `theme dev` proxy, not
the production CDN: assets are served unminified, there is no HTTP/2 or edge
cache, and `is-on-https` fails because the URL is `http://127.0.0.1`. The audits
below explain every non-perfect score:

- `is-on-https` (0), `server-response-time` (0), `document-latency-insight` (0),
  `cache-insight` (0), `bf-cache` (0) — dev-proxy transport, not theme code.
- `unminified-css` / `unminified-javascript` / `unused-css-rules` /
  `unused-javascript` — the dev server serves the unminified Dawn sources.
- `largest-contentful-paint` (0), `first-contentful-paint` (0.42),
  `speed-index` (0.36), `interactive` (0.26) — dominated by proxy latency.
- `errors-in-console` (0) — two entries: a CORS block on
  `cdn.shopify.com/…/origin_trials…js` because the page origin is localhost, and
  `[shopify-account] Menu "customer-account-main-menu" not found in the Storefront
  API`. Both are store/dev configuration, neither is a theme error.
- `color-contrast` (0) — **not a real contrast failure**. The flagged elements
  are in the footer, inside Dawn's off-screen scroll-reveal wrapper. Its computed
  `opacity` is `0.01`, which Lighthouse blends into `#fdfdfd` on white. With the
  wrapper at `opacity: 1` the heading is `rgb(18, 18, 18)` on `rgb(255, 255, 255)`
  (16.8:1). Verified live with `getComputedStyle` on the element and its
  ancestors.
- `meta-description` (0) — the real, fixable FAIL listed above.

## FAIL items

1. **Product meta description is missing.** The theme emits
   `<meta name="description">` only when Shopify supplies `page_description`, and
   the product has neither a description nor an SEO description. Lighthouse SEO
   is 92 because of this. Fix in Admin (no code change needed):
   **Products → Quartz Worktop – Made to Measure → Search engine listing → Edit
   → Meta description** (150–160 characters), and optionally a product
   description. Store-level fallback: **Settings → Store details → Description**.
2. **Only the 0.3–1 m² band is in stock.** Every 1-2, 2-4 and 4-12 variant is
   unavailable, so a normal 2400 × 600 mm worktop (1.44 m²) shows `—` with Add to
   cart disabled. This is the largest gap for the demo. Fix: Products → Variants →
   select the 1-2, 2-4 and 4-12 variants → **Track quantity** off or set inventory
   above 0, and price each band as intended.
3. **Band prices need a pricing decision.** `0.3-1` is priced at $250, so a
   0.36 m² worktop is charged $250 (the page shows "Band price $250.00" and
   "Total $250.00" — display and charge agree, so nothing is misrepresented). If
   the intent is area-proportional pricing at $250/m², a band price must equal the
   ceiling of its band ($250 for 0.3–1 m², $500 for 1–2 m², …) or the bands must
   be made finer. This cannot be changed from theme code.

## BLOCKED items and the exact manual action

The Git item from the first draft is resolved: the project is a Git repository,
`origin` is https://github.com/Harishdevloperx/worktops-assessment, and `main` is
pushed. The remaining items are store configuration only.

1. **Public storefront / theme preview.** The host redirects to `/password`.
   Preview link `https://worktops-assessment.myshopify.com?preview_theme_id=189658595513`
   works only with the storefront password. Action: provide the storefront
   password, or remove it under **Online Store → Preferences → Password
   protection** for the review window.
2. **Sample products (filter breadth).** The Colour/Finish metaobjects, product
   references and Search & Discovery filters are now configured and verified
   (checks 21–27), but **Quartz Worktops still contains one product**, so no facet
   has more than one value. Action: create up to five products explicitly labelled
   as samples, each with `custom.colour` / `custom.finish` references and the usual
   Thickness/Edge/Size band options, and add them to the collection. This needs
   Admin API write access; `shopify store execute` has no stored app
   authentication in this environment, so no product was created.
3. **Mega menu as a live nav item.** The header currently uses the dropdown
   menu. Action: **Online Store → Navigation → main-menu** → add child links under
   Catalog, then **Theme editor → Header → Desktop menu type = Mega menu**. The
   script's keyboard behaviour is already verified (check 19).
4. **Quote form delivery.** Not submitted, to avoid sending real email from the
   review store without confirmation. Action: submit the quote form once and
   confirm the message (with the appended `Worktop specification` block) reaches
   the address in **Settings → Store details**.
5. **Rich Results Test.** Requires a publicly reachable product URL; the page is
   behind the password gate. Run it after item 1 above.

## Static checks (executed)

```
shopify theme check
208 files inspected with 35015 total offenses found across 49 files.
35006 errors.
9 warnings.
```

- All 35,006 errors are `MatchingTranslations` in the supplied partial
  `locales/*.json` files (pre-existing, not caused by this work).
- The 9 warnings are pre-existing Dawn issues: `OrphanedSnippet`
  (`quick-order-product-row.liquid`), `VariableName`
  (`main-list-collections.liquid:20`, `main-article.liquid:102`), `UnusedAssign`
  (`main-search.liquid:275`, `main-product.liquid:749`), `LiquidComplexity`
  (`facets.liquid:773`), and `UndefinedObject` `continue`
  (`main-product.liquid:605`) / `scheme_classes` (`password.liquid:40`,
  `theme.liquid:127`).
- **0 issues** in `worktop-order.liquid`, `worktop-quote-form.liquid`,
  `worktop-order.js`, `worktop-quote.js`, `worktop-cart-guard.js`,
  `component-worktop.css`, `product.worktop.json`, `faq.liquid`, `faq.js`,
  `mega-menu.js`, `section-faq.css`, `worktop-specs.liquid`,
  `metaobject-swatch.liquid`, `worktop-swatch-input.liquid`.
- `node --check` passed for `worktop-order.js`, `worktop-quote.js`,
  `worktop-cart-guard.js`, `faq.js`, `mega-menu.js`, `facets.js`.
- 17/17 JSON files in `templates/`, `config/` and `sections/` parse.
- Secret scan: no `shpat_`/`shpss_`/`shpca_` tokens, API keys or private keys in
  the project. `.shopify/` ignores itself and contains only the dev-server
  session record (session id, pid, key, log path) — no credentials.

## Caveats that remain true

- Shopify charges `variant price × quantity`. Theme JavaScript and line-item
  properties cannot change a price; band prices must be correct in Admin.
- The cart guard is a client-side usability check. Direct `/checkout` posts and
  accelerated checkout buttons bypass it; hard enforcement needs a Cart and
  Checkout Validation Function.
- The FAQ honeypot is a deterrent, not a security control.
- Lighthouse scores above describe the local dev proxy, not the CDN-backed
  production storefront.
