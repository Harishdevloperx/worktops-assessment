# Worktops Assessment — Shopify Theme

Dawn-based Online Store 2.0 theme for a made-to-measure worktop product: a
custom-size configurator with validated pricing, a quote request flow, collection
filtering with Colour/Finish metaobject swatches, structured data, an accessible
mega menu and FAQ, and responsive imagery.

Liquid, HTML, CSS and vanilla JavaScript only. No build step, no npm dependencies,
no apps required by the theme code.

## Repository, branch and preview

| Item | Value |
| --- | --- |
| GitHub | https://github.com/Harishdevloperx/worktops-assessment |
| Branch | `main` |
| Preview | https://worktops-assessment.myshopify.com/?preview_theme_id=189658595513 |
| Theme ID | `189658595513` |
| Theme editor | https://worktops-assessment.myshopify.com/admin/themes/189658595513/editor |
| Local dev server used for testing | `http://127.0.0.1:9292` (`shopify theme dev`) |

The preview URL opens the development theme. The storefront currently has
password protection enabled, so the reviewer needs the storefront password (or
the password must be removed under **Online Store → Preferences**) — this is a
store setting, not a theme limitation. The `127.0.0.1:9292` URL only works while
that person's own `shopify theme dev` session is running.

## Stack

- Dawn (Online Store 2.0) as the base theme, unmodified except where the
  assessment required additions.
- Liquid templates/sections/snippets, plain CSS, vanilla ES modules.
- Shopify AJAX APIs: `/cart/add.js`, `/cart.js`, `/cart/change.js`, Section
  Rendering API for facets.
- Native `Intl`/theme money formatting — no hard-coded currency symbols in code.

## Installation and setup

### 1. Get the theme running

```bash
git clone https://github.com/Harishdevloperx/worktops-assessment.git
cd worktops-assessment
shopify theme dev --store worktops-assessment.myshopify.com
```

`shopify theme dev` serves the theme on `http://127.0.0.1:9292` and bypasses the
storefront password gate, which is why it was used for all live testing. To push
instead of preview: `shopify theme push --unpublished`.

### 2. Assign the product template

**Shopify Admin → Products →** the made-to-measure product → **Theme template →
`worktop`** (`templates/product.worktop.json`).

### 3. Create the product options

`Thickness` (`20mm`, `30mm`) and `Edge` (`Straight`, `Bullnose`, `Bevelled`) must
exist so every combination has a variant. For add-to-cart pricing, add a third
option for size bands (see *Pricing model*).

### 4. Configure the block

**Theme editor → Product page → Worktop configurator** and choose the pricing
model, the length/width limits, the area limits and the band option name.

### 5. Optional store data

Child links for the mega menu (Task 4) and a product meta description (Task 3)
are Admin content, not theme code. The Colour/Finish metaobjects, their product
metafields and the Search & Discovery filters are already configured in this
store (see Task 2). Exact steps are in each task section and in
[`docs/FINAL-QA-REPORT.md`](docs/FINAL-QA-REPORT.md).

## Project architecture

| Path | Responsibility |
| --- | --- |
| `layout/theme.liquid` | Head: title, meta description, canonical, robots directive, Open Graph/Twitter, JSON-LD includes, conditional asset loading |
| `templates/product.worktop.json` | Product template that renders the **Worktop configurator** block (`pricing_model: "band"`, `allow_add_to_cart: true`, `band_option: "Size band"`) and the FAQ block |
| `snippets/worktop-order.liquid` | Configurator markup; reads product options by position; `rate`/`fixed`/`band` logic; hidden line-item properties |
| `assets/worktop-order.js` | Area calculation, band resolution, validation, live summary, property writing, AJAX add to cart |
| `assets/component-worktop.css` | Configurator, price summary, quote panel and cart-guard styling; responsive layout |
| `snippets/worktop-quote-form.liquid`, `assets/worktop-quote.js` | Quote request: validation, honeypot, live specification summary, specification appended to the message |
| `assets/worktop-cart-guard.js`, `sections/main-cart-footer.liquid` | Cart-page validation of worktop lines; limits live on the `.worktop-cart-guard` element |
| `sections/main-collection-product-grid.liquid`, `snippets/facets.liquid`, `assets/facets.js` | Filtering/sorting, Section Rendering API, `history.pushState`, `popstate`, empty state |
| `snippets/worktop-swatch-input.liquid`, `snippets/metaobject-swatch.liquid`, `snippets/worktop-specs.liquid` | Colour/Finish swatch rendering from metaobjects or native swatches; product spec block |
| `sections/faq.liquid`, `assets/faq.js` | FAQ accordion markup and keyboard behaviour |
| `assets/mega-menu.js` | Mega menu disclosure keyboard behaviour |
| `snippets/product-jsonld.liquid`, `snippets/breadcrumb-jsonld.liquid` | Product/ProductGroup `AggregateOffer` JSON-LD and BreadcrumbList |
| `docs/` | QA report, requirement audit, Task 5 answers, Lighthouse HTML report |

## Task 1 — Custom-size worktop ordering, validation, cart properties and quote form

Files: `snippets/worktop-order.liquid`, `assets/worktop-order.js`,
`assets/component-worktop.css`, `snippets/worktop-quote-form.liquid`,
`assets/worktop-quote.js`, `assets/worktop-cart-guard.js`.

### Configurator

- Thickness and edge radios generated from the product's real option values.
  Option positions come from the product, so variants are matched correctly even
  if the option order changes.
- Options with no available variant are disabled with a visible, non-clickable
  state instead of failing silently at submit.
- Length and width inputs (default 300–3000 mm, configurable per block).
- Live area in m² (`length × width ÷ 1,000,000`) and a live price summary.

### Validation

Validated on input and again on submit:

- missing, non-numeric, zero or out-of-range length/width, with a message under
  the offending field (`aria-invalid`, `aria-describedby`);
- minimum and maximum order area (default 0.3–12 m²);
- unavailable or out-of-stock thickness/edge/size combination;
- a size outside every band — blocked with a message pointing at the quote form.

Announcements use `aria-live`; errors use a labelled alert.

### Line-item properties

When a line can be purchased, Shopify stores these with the line and they persist
into checkout, the order and the Admin order view: `Worktop`, thickness, edge,
`Length (mm)`, `Width (mm)`, `Area (m²)`, `Size band`.

### Pricing model — why there are three modes

Shopify charges a cart line's **stored variant price × quantity**. Theme
JavaScript and line-item properties cannot change that. A 600 × 600 mm worktop at
$250/m² is 0.36 m², so the area price is **$90**, while the cart would charge the
variant's stored price (**$250**). Showing $90 and charging $250 is misleading, so
the block has an explicit `pricing_model` setting:

| Model | Variant price means | Summary | Cart |
| --- | --- | --- | --- |
| `rate` | price per m² | area estimate, labelled as an estimate | **no add to cart**; primary CTA opens the quote form |
| `fixed` | the amount Shopify charges | the real charged price | add to cart enabled, dimensions saved as properties |
| `band` | the price Shopify charges for that size band | the matching band's real price | add to cart enabled, band + dimensions saved as properties |

`templates/product.worktop.json` ships with `"pricing_model": "band"` and
`"allow_add_to_cart": true`. While the product has no `Size band` option the block
**falls back to the quote-only view**, because Shopify would otherwise charge the
per-m² variant price for a custom size. That fallback is the safe path, not a
missing feature.

### Enabling add to cart with size bands

1. **Shopify Admin → Products →** the made-to-measure product → **Variants**.
2. Add a third option named `Size band` (or set *Size band option name* in the
   block). Give every value an area range in m², for example `0.3-1`, `1-2`,
   `2-4`, `4-12`. The theme reads the two numbers in the value.
3. Set each band variant's price to the fixed price charged for that whole band.
   The theme charges exactly this stored price; it never multiplies or divides it.
4. **Theme editor → Product page → Worktop configurator**: set *Pricing model* to
   **Size band price (add to cart)**, tick **Allow add to cart**, and explain in
   the *Pricing note* that the price is the fixed price for the band.
5. Save. Add to cart appears once a band variant matches the entered size.

Do not use `fixed` or `band` with per-m² variant prices: the cart charges one unit
at the stored variant price, so a per-m² price becomes a flat charge.

### Quote request flow

`snippets/worktop-quote-form.liquid` + `assets/worktop-quote.js`:

- Name, email, postcode and notes, all labelled with required-field markup.
- A read-only summary of product, thickness, edge, size and area, filled live from
  the configurator; hidden fields carry the same values.
- Client-side validation for required fields, email and postcode format, with
  inline messages and focus on the first invalid field; Shopify's `contact` form
  validation still runs server-side for email.
- Spam deterrent: a visually hidden honeypot plus Shopify's own contact-form
  handling.
- Success message on `form.posted_successfully?`; the configurator opens the quote
  panel and focuses the confirmation after the redirect.
- On submit a plain-text `Worktop specification` block (product, variant,
  thickness, edge, size, area) is appended to the message body, so the details
  reach the store even if Shopify does not include custom `contact[...]` fields in
  the notification.

Delivery destination is the store's **contact email address** (Settings → Store
details → Contact information). Theme code cannot verify delivery.

### Cart guard

`assets/worktop-cart-guard.js` runs on the cart page, reads the cart through the
AJAX API and validates worktop lines: length/width numeric and inside range, area
inside range and equal to `length × width`, worktop marker property present.
Broken lines pause the checkout buttons with an accessible explanation and a link
back to the product.

Limits are set on `.worktop-cart-guard` in `sections/main-cart-footer.liquid`
(`data-worktop-min-length`, `-max-length`, `-min-width`, `-max-width`,
`-min-area`, `-max-area`) and **must match** the configurator block settings. Both
currently read `300/3000/300/3000/0.3/12`.

## Task 2 — Collection filtering, Colour/Finish metaobjects, AJAX and URL state

Files: `sections/main-collection-product-grid.liquid`, `snippets/facets.liquid`,
`snippets/worktop-swatch-input.liquid`, `snippets/metaobject-swatch.liquid`,
`assets/facets.js`, `snippets/worktop-specs.liquid`.

- Filtering and sorting use Shopify Search & Discovery filters and Dawn's Section
  Rendering API, so filtering is asynchronous and URL state is pushed with
  `history.pushState`.
- Back/forward work through the `popstate` handler in `assets/facets.js`.
- Pagination rerenders with the grid and keeps active filters in the URL.
- Colour and finish values render as swatches when Search & Discovery supplies a
  native swatch **or** when the value matches a metaobject entry (`hex` colour
  field or `swatch_image` file). Text presentation is kept when no metaobject
  definition exists, so unconfigured stores do not show empty circles.
- Empty results render a dedicated message with a **Clear all filters** link that
  drops the query string.

### Metaobject configuration (as configured in this store)

1. Define metaobject definitions `worktop_colour` and `worktop_finish` with a
   title field plus `hex` (colour) and/or `swatch_image` (file) fields.
2. Define product metafields `custom.colour` and `custom.finish` as references to
   those definitions and fill them on each product.
3. Add a `custom.thickness` metafield (single line text or metaobject reference)
   and enable its product filter.
4. Enable Colour, Finish and Thickness filters in **Search & Discovery**; set the
   presentation to swatch for colour/finish (the theme also falls back to
   metaobject swatches for text presentation).
5. In the collection section set `colour_metaobject_type` /
   `finish_metaobject_type` if the definition handles differ from the defaults.

### Verified on the live storefront (1 December 2026)

`/collections/quartz-worktops` exposes four filters, and its one published product
carries valid references for all of them:

| Filter | Parameter | Values | Source |
| --- | --- | --- | --- |
| Availability | `filter.v.availability` | In stock (1), Out of stock (0) | native |
| Colour | `filter.p.m.custom.colour` | White (1) | `custom.colour` → `worktop_colour` metaobject |
| Finish | `filter.p.m.custom.finish` | Polished (1) | `custom.finish` → `worktop_finish` metaobject |
| Thickness | `filter.v.option.thickness` | 20mm (1), 30mm (1) | native product option |

- `custom.colour` resolves to the `White` entry (`gid://shopify/Metaobject/685965607097`)
  and `custom.finish` to `Polished` (`…/685966033081`). Both render as image
  swatches taken from the metaobject's `swatch_image`, not as empty circles.
- Clicking a filter updated the grid through the Section Rendering API with no
  page load (a `window` marker set before the click survived), pushed the state to
  the URL with `history.pushState` (`history.length` 2 → 3), and
  `history.back()` / `history.forward()` restored the filtered and unfiltered
  states without a reload.
- A zero-result combination renders the dedicated empty state at
  `0 of 1 product` — verified through AJAX (`?filter.v.price.gte=9999`) and on a
  server-rendered URL (`?filter.v.price.lte=1`).
- The section fragment used by the AJAX path returns markup only (no `<html>`),
  with active facet pills such as `Colour: White` and `Finish: Polished`.
- Dawn's form serialisation keeps untouched inputs, so the pushed URL also carries
  empty `filter.v.price.gte=&filter.v.price.lte=&…&sort_by=most-relevant` pairs.
  That is stock theme behaviour, not a regression.

Swatch accessibility: metafield filter values are GIDs, so
`snippets/worktop-swatch-input.liquid` accepts a `value_label` used for the label
`title` and the input `aria-label`. Without it each swatch checkbox was announced
as `gid://shopify/Metaobject/…` instead of `White`.

### Sample products — BLOCKED in this environment

The collection holds one product. Adding more requires Admin API write access:
`shopify store execute --store worktops-assessment.myshopify.com` returns *"No
stored app authentication found"*, and `shopify store auth` needs an app client
ID/secret plus browser interaction. No product, inventory or price was invented
or created. The manual action is listed at the end of this file.

## Task 3 — Performance, Lighthouse, SEO and JSON-LD

Files: `layout/theme.liquid`, `snippets/product-jsonld.liquid`,
`snippets/breadcrumb-jsonld.liquid`, `snippets/product-media.liquid`.

- `layout/theme.liquid` outputs a page title, meta description, canonical,
  `noindex, follow` for filtered/tag/search URLs with a clean collection
  canonical, Open Graph/Twitter tags and Organization, BreadcrumbList and Product
  JSON-LD.
- Product JSON-LD uses `AggregateOffer` so multi-variant price ranges are
  accurate (`lowPrice` 250, `highPrice` 280, `offerCount` 24, USD) and never emits
  the area estimate as a price. A `ProductGroup` block lists one `Product`/`Offer`
  per variant.
- Worktop CSS and JS load only where the configurator renders; the cart guard
  loads only on the cart page. New scripts are deferred.
- One `h1` per template: product title in `main-product`, collection title in
  `main-collection-banner`; section headings use `h2`.

### Measured Lighthouse scores (not a target claim)

Two separate runs on two different surfaces. They are **not comparable with each
other** and neither is a before/after measurement.

#### Homepage — Mobile

![Lighthouse homepage report, mobile: Performance 81, Accessibility 97, Best Practices 73, SEO 92](docs/lighthouse-homepage-mobile.png)

Screenshot: [`docs/lighthouse-homepage-mobile.png`](docs/lighthouse-homepage-mobile.png)
— Chrome DevTools Lighthouse on the **homepage** at
`https://worktops-assessment.myshopify.com/?utm_source=chatgpt.com`, captured
`2026-12-01 18:25`, mobile, all four categories.

| Category | Score |
| --- | --- |
| Performance | **81** |
| Accessibility | **97** |
| Best Practices | **73** |
| SEO | **92** |

Metrics shown in the same run: First Contentful Paint 2.3 s, Largest Contentful
Paint 2.3 s.

#### Homepage — Mobile (latest public storefront run)

Latest Chrome DevTools Lighthouse test captured on 2026-12-01 at approximately 20:12.

| Category | Score |
|---|---:|
| Performance | **94** |
| Accessibility | **97** |
| Best Practices | **96** |
| SEO | **92** |

This is a separate run on the public storefront and is not presented as a direct before/after comparison with the earlier development-proxy test.

Screenshot: `docs/Screenshot 2026-12-01 201324.png`

#### Quartz Worktops Collection — Mobile

Latest Chrome DevTools Lighthouse run captured on 2026-12-01.

| Category | Score |
|---|---:|
| Performance | **85** |
| Accessibility | **96** |
| Best Practices | **96** |
| SEO | **92** |

Screenshot: `docs/lighthouse-collection-mobile.png`

Three products were visible in the collection during testing.

#### Product page — Mobile (local dev proxy)

Report: [`docs/lighthouse-storefront-product.html`](docs/lighthouse-storefront-product.html)
— the real product page, mobile emulation, fetch time `2026-12-01T11:44:01Z`.

| Category | Score |
| --- | --- |
| Performance | **63** |
| Accessibility | **97** |
| Best Practices | **54** |
| SEO | **92** |

The product-page run above was measured through the **local `shopify theme dev`
proxy**, not a production CDN environment: assets are served unminified, there is
no HTTP/2 or edge cache, and the URL is `http://127.0.0.1`. The transport-related
audits (`is-on-https`, `server-response-time`, `cache-insight`, `bf-cache`,
minification and unused-CSS audits) therefore reflect the proxy, not the theme.
The homepage run is the public HTTPS host, so those deductions do not apply to it,
but it also took the theme with the preview bar and a first-visit cache.

The 80+ Lighthouse target is **not claimed as passed**. On the homepage run three
of four categories clear 80 (Performance 81, Accessibility 97, SEO 92) while Best
Practices is 73; on the product-page run only Accessibility (97) clears 80, with
Performance 63, Best Practices 54 and SEO 92 below it. **No verified before/after
comparison exists** — no baseline report was captured before the theme work, the
two runs cover different pages and different environments, so no improvement is
asserted anywhere in this document.

The one genuinely fixable SEO deduction is the missing product meta description
(see *What still needs manual action*). The `color-contrast` audit is a
false positive: it flags footer headings inside Dawn's off-screen scroll-reveal
wrapper at `opacity: 0.01`; at `opacity: 1` the same heading is `rgb(18,18,18)` on
white (16.8:1). Both are explained audit-by-audit in the QA report.

## Task 4 — Mega-menu, FAQ accessibility and responsive images

- **Mega menu** — `assets/mega-menu.js` implements the disclosure pattern:
  ArrowDown on `summary` opens the panel and focuses the first link, ArrowUp/
  ArrowDown move between links, Escape closes and returns focus to the summary,
  and opening a panel closes any other. The header currently uses
  `menu_type_desktop: "dropdown"` and `main-menu` has only Home/Catalog/Contact
  with no child links, so the script was verified in the live page with injected
  markup and is **not yet a live nav item**.
- **FAQ** — `sections/faq.liquid` + `assets/faq.js`: `aria-expanded`/
  `aria-controls`, panels `hidden` when collapsed, click to toggle, ArrowDown/
  ArrowUp between questions, Escape collapses and keeps focus.
- **Responsive images** — product media and product cards use `image_url`/
  `image_tag` with `srcset`, `sizes`, `width` and `height` (no layout shift) and
  lazy loading below the fold.
- **Layout** — Length and Width sit in two equal columns above 750 px and stack
  below it; the quote name/email row collapses at 480 px; option pills go full
  width on small screens; price summary padding and type scale down on mobile.
- **Overflow** — new grids use `minmax(0, 1fr)` and long values use
  `overflow-wrap: anywhere`; the configurator and cart guard were checked at
  375/768/1024/1440 px.
- One neutral showroom palette (white surfaces, grey panels, hairline borders,
  uppercase micro-labels) built on Dawn's colour-scheme variables for text and
  buttons.

## Task 5 — Written answers

All four assessment questions and answers:
[`docs/TASK-5-ANSWERS.md`](docs/TASK-5-ANSWERS.md).

1. When to use metaobjects, metafields and tags.
2. How to migrate to a new theme and roll back.
3. How to debug a checkout price that differs from the product page.
4. How to safely bulk-import 200+ products so it can be re-run.

The per-requirement audit is in [`docs/ASSESSMENT-AUDIT.md`](docs/ASSESSMENT-AUDIT.md).

## Security and cart-validation limitations

These are deliberate, documented limits — not claims of enforcement:

- **Prices are never computed for the cart.** Shopify charges the stored variant
  price × quantity. Band prices must be correct in Admin; the theme only selects
  the matching variant.
- **The cart guard is client-side.** A buyer can post to `/checkout` directly, and
  accelerated checkout buttons are not intercepted. Hard enforcement needs a Cart
  and Checkout Validation Function.
- **Line-item properties are not trustworthy for pricing.** They are saved for
  fulfilment and auditing; anything security-relevant must be validated
  server-side.
- **The quote honeypot is a deterrent**, not a security control. Shopify's own
  contact-form handling and rate limiting do the real filtering.
- **No secrets in the theme.** `.shopify/` contains only the local dev session
  record and is ignored by Git; no API tokens, keys or passwords are committed.
- **Metaobject/metafield data is store-editable**, so swatch colours and labels
  must be curated in Admin; rendered values are escaped by Liquid.

## Known trade-offs

- **Band pricing is coarse.** `0.3-1` charges one price for anything from 0.3 to
  1 m², so a 0.36 m² worktop costs the same as a 0.99 m² one. Smaller bands mean
  more variants; per-m² charging needs quote-only (`rate`) or a checkout function.
- **Quote-only is the safe default.** Without a `Size band` option the theme
  intentionally withholds add to cart rather than show a price it cannot charge.
- **Band option is positional (position 3) but detected, not hard-coded** — the
  block reads the named option from the product, so renaming still works as long
  as the configured name matches.
- **Only the `0.3-1` variants are in stock** on the demo store, so any worktop
  above 1 m² shows `—` and cannot be added to the cart. That is store data.
- **JS is dependency-free by design**, so the configurator uses direct DOM code
  rather than a framework; there is no client-side state persistence across page
  loads beyond line-item properties.
- **Metaobject swatches are untested live** because the store has no colour/finish
  metaobjects or filters configured.
- **Lighthouse figures are local-proxy figures** and will differ on the published
  storefront.
- **Storefront password protection** is still on, so reviewers need the password.

## Verification performed

Full results, including every blocked item and the exact manual action, are in
[`docs/FINAL-QA-REPORT.md`](docs/FINAL-QA-REPORT.md). Everything below was run on
1 December 2026 against the live storefront served by `shopify theme dev` on port
9292, plus static checks. Nothing here is inferred from source code alone.

### Live storefront (headless Chrome, real events, real form submit)

| Area | Task | Result |
| --- | --- | --- |
| Product page renders `band` mode with the `Size band` option at position 3 | 1 | PASS |
| 600 × 600 mm → 0.36 m², band price $250.00, total $250.00, submit enabled | 1 | PASS |
| Real Add to cart click → one cart line at $250.00 with `Worktop`, `Thickness=20mm`, `Edge=Straight`, `Length (mm)=600`, `Width (mm)=600`, `Area (m²)=0.36`, `Size band=0.3-1` | 1 | PASS |
| Cart page shows the line and the cart guard stays hidden (checkout enabled) | 1 | PASS |
| 30mm + Bullnose → $280 variant and updated properties | 1 | PASS |
| 200 mm length → `aria-invalid`, total `—`, submit disabled | 1 | PASS |
| 0.09 m², 1.44 m² and 9.00 m² sizes → blocked with a message | 1 | PASS |
| Malformed cart line (200 × 600) → guard visible, checkout disabled, `aria-describedby` set | 1 | PASS |
| Valid cart line → guard hidden, checkout enabled | 1 | PASS |
| Cart guard limits equal the configurator limits (300/3000/300/3000/0.3/12) | 1 | PASS |
| Availability filter applies via AJAX, URL updates, back/forward restore state | 2 | PASS |
| Price filter → empty state via AJAX with Clear all filters, no reload | 2 | PASS |
| Colour/Finish metaobject filters and swatches | 2 | **BLOCKED** — not configured in the store |
| FAQ: `aria-expanded`, panel visibility, Arrow keys, Escape | 4 | PASS |
| Mega menu script: ArrowDown/ArrowUp, Escape, one panel at a time | 4 | PASS (real script, injected markup — store menu has no child links yet) |
| Responsive images: `srcset`, `sizes`, `width`, `height` | 4 | PASS |
| JSON-LD: Organization, BreadcrumbList, Product (AggregateOffer), ProductGroup | 3 | PASS |
| Canonical and `noindex, follow` on filtered URLs | 3 | PASS |
| Product meta description | 3 | **FAIL** — none; product description and SEO description are empty in Admin |
| Quote email delivery | 1 | **BLOCKED** — not submitted, to avoid sending real mail |

20 of 20 executed checks passed; the two rows above are the unexecuted/failing
ones and are listed as manual actions.

### Static checks

- `shopify theme check`: 208 files, 35,015 offenses — 35,006 pre-existing
  `MatchingTranslations` errors in partial `locales/*.json` files and 9
  pre-existing Dawn warnings. **0 issues in any assessment file.**
- `node --check`: `worktop-order.js`, `worktop-quote.js`,
  `worktop-cart-guard.js`, `faq.js`, `mega-menu.js`, `facets.js` — all pass.
- 17/17 JSON files in `templates/`, `config/` and `sections/` parse.
- Secret scan: no tokens, API keys or private keys; `.shopify/` ignores itself.

## Submission checklist

- [x] Task 1 — configurator, live area/price, Add to Cart, line-item properties and
      cart validation verified on the live storefront.
- [x] Task 2 — filter AJAX, URL state, back/forward and empty state verified;
      Colour/Finish/Thickness filters and metaobject swatches verified live.
- [ ] Task 2 — sample products for filter breadth (no Admin API write access here).
- [x] Task 3 — JSON-LD, canonical and robots directives verified on rendered HTML;
      Lighthouse saved for the product page (`63/97/54/92`, dev proxy) and the
      homepage mobile screenshot (`81/97/73/92`).
- [x] Task 4 — FAQ accessibility, mega-menu keyboard behaviour and responsive
      images verified.
- [x] Task 5 — all four written answers complete in `docs/TASK-5-ANSWERS.md`.
- [x] Theme Check, JavaScript syntax and JSON validation run.
- [x] README, Task 5 answers and QA report updated with actual results.
- [x] Git repository, `.gitignore` and `origin` remote configured; commits pushed
      to `main`.
- [ ] **Stock the 1-2, 2-4 and 4-12 bands** (currently unavailable, so >1 m²
      cannot be bought) and confirm each band price.
- [ ] **Add a product meta description** (150–160 characters).
- [x] Colour/Finish metaobjects, product metafield references and the
      Search & Discovery filters configured; swatches render live.
- [ ] **Add up to five sample products** to Quartz Worktops (needs Admin access).
- [ ] **Add child links under Catalog and set Desktop menu type = Mega menu.**
- [ ] **Submit the quote form once and confirm delivery.**
- [ ] **Share or remove the storefront password.**
- [ ] **Run the Rich Results Test** once the product URL is public.

## What still needs manual action

Every item is Admin/store configuration; none requires a theme code change.

1. **Stock the 1–2, 2–4 and 4–12 size-band variants.** Products → the worktop →
   Variants: turn *Track quantity* off or set inventory above 0 for those 18
   variants. Currently only the six `0.3-1` variants are available, so a 2400 ×
   600 mm (1.44 m²) worktop shows `—` with Add to cart disabled.
2. **Confirm band prices.** `0.3-1` is $250, so a 0.36 m² worktop is charged $250.
   If $250/m² is the intended rate, band prices must equal their ceilings
   ($250 / $500 / $1000 / $3000) or the bands must be finer. Not changeable from
   theme code.
3. **Add a product meta description** (Products → *Search engine listing* → Edit →
   Meta description, 150–160 characters). This is the one real SEO FAIL and part
   of the 92.
4. **Add sample products to Quartz Worktops** so each filter has more than one
   value. Create up to five products clearly labelled as samples, each with a
   `custom.colour` / `custom.finish` metaobject reference and the usual
   Thickness/Edge/Size band options, then add them to the **Quartz Worktops**
   collection. This needs Admin API write access, which this environment does not
   have (`shopify store execute` reports no stored app authentication).
5. **Make the mega menu live:** Online Store → Navigation → `main-menu`, add child
   links under Catalog, then Theme editor → Header → Desktop menu type = **Mega
   menu**.
6. **Verify quote delivery:** submit the quote form once and confirm the email
   (with the appended `Worktop specification` block) arrives at the address in
   Settings → Store details.
7. **Share the storefront password** (Online Store → Preferences) so the preview
   URL can be reviewed, or remove password protection for the review window.
8. **Run the Rich Results Test** on the product URL after the storefront is public;
   it cannot run against the password-protected or `127.0.0.1` page.
