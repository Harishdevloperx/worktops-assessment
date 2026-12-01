# Worktops Assessment — Shopify Theme

Dawn-based Online Store 2.0 theme with a made-to-measure worktop configurator, a
quote request flow, native collection filtering with metaobject swatches, SEO
structured data and a premium showroom treatment.

## Stack

Liquid, HTML, CSS and vanilla JavaScript on the Dawn theme. No build step, no
npm dependencies, no apps required for the theme code itself.

## Local setup

```bash
shopify theme dev --store YOUR-STORE.myshopify.com
```

1. Assign the `worktop` product template (`templates/product.worktop.json`) to
   the made-to-measure product.
2. Create the product options `Thickness` (`20mm`, `30mm`) and `Edge`
   (`Straight`, `Bullnose`, `Bevelled`) so every combination has a variant.
3. Give the product at least one image and a vendor.
4. In the theme editor open the product page → **Worktop configurator** block and
   choose the pricing model (see below).

## Task 1 — Made-to-measure ordering

Files: `snippets/worktop-order.liquid`, `assets/worktop-order.js`,
`assets/component-worktop.css`, `snippets/worktop-quote-form.liquid`,
`assets/worktop-quote.js`, `assets/worktop-cart-guard.js`.

### What the configurator does

- Thickness and edge radios, generated from the product's real option values.
  Option positions come from the product, so variants are matched correctly even
  if the option order changes.
- Options with no available variant are disabled with a visible, non-clickable
  state instead of failing silently at submit.
- Length and width inputs (default 300–3000 mm, configurable per block).
- Live area in m² (`length × width ÷ 1,000,000`) and a live price summary.
- Validation on every input and again on submit:
  - missing, non-numeric, zero or out-of-range length/width, with a message under
    the offending field (`aria-invalid`, `aria-describedby`);
  - minimum and maximum order area (default 0.3–12 m²);
  - unavailable or out-of-stock thickness/edge combination.
- Line item properties when a line can be purchased: `Worktop`, thickness, edge,
  `Length (mm)`, `Width (mm)`, `Area (m²)`. Shopify stores these with the line and
  they persist into checkout and the order.
- Accessible summary announcements (`aria-live`) and a labelled error alert.

### Pricing model — why there are two modes

Shopify charges a cart line's **stored variant price × quantity**. Theme
JavaScript and line item properties cannot change that. A 600 × 600 mm worktop at
£250 per m² is 0.36 m², so the correct area price is **£90**, while the cart would
charge the variant's stored price (£250). Showing £90 and charging £250 is
misleading, so the block has an explicit `pricing_model` setting:

| Model | Variant price means | Summary | Cart |
| --- | --- | --- | --- |
| `rate` | price per m² | area estimate, labelled as an estimate | **no add to cart**; primary CTA opens the quote form |
| `fixed` | the amount Shopify charges | the real charged price | add to cart enabled, dimensions saved as properties |
| `band` | the price Shopify charges for that size band | the matching band's real price | add to cart enabled, band + dimensions saved as properties |

`templates/product.worktop.json` ships with `"pricing_model": "band"` and
`"allow_add_to_cart": true`. While the product has no `Size band` option the block
**falls back to the quote-only view**: Shopify would otherwise charge the £250
per-m² variant price for a custom size, so nothing can be added to the cart until
a correctly priced band variant exists. That is the safe path, not a missing
feature.

### Enable add to cart with size bands

The only way to charge the *right* amount from a theme is to let Shopify charge a
variant whose stored price already is the price for that size. Size bands do
that without calculating any price in JavaScript.

1. **Shopify Admin → Products →** the made-to-measure product → **Variants**.
2. Add a third option named `Size band` (or set `Size band option name` in the
   block to your own name). Give every value an area range in m², for example
   `0.3-1`, `1-2`, `2-4`, `4-12`. The theme reads the two numbers in the value.
3. Set the price of every band variant to the fixed price you charge for the
   whole band — for example `0.3-1` at £250/m² → £250 for anything up to 1 m².
   The theme charges exactly this stored price; it never multiplies or divides it.
4. **Theme editor → Product page → Worktop configurator**: set *Pricing model* to
   **Size band price (add to cart)**, tick **Allow add to cart**, and set the
   *Pricing note* to explain that the price is the fixed price for the size band.
5. Save. The Add to cart button appears once a band variant matches the entered
   size; a size outside every band is blocked with a message pointing to the quote
   form.

Line item properties on that path are `Worktop`, thickness, edge, `Length (mm)`,
`Width (mm)`, `Area (m²)` and `Size band`, so the chosen size is visible in the
cart, at checkout and on the order in Admin.

Do not use `fixed` or `band` with per-m² variant prices: the cart charges one
unit at the stored variant price, so a per-m² price becomes a flat charge.
`rate` + quote-only stays available as the safe default and needs no variants
beyond thickness and edge.

### Cart guard

`assets/worktop-cart-guard.js` runs on the cart page, reads the cart through the
AJAX API and validates worktop lines: the length/width must be numeric and inside
the configured range, the area must be inside the configured range and must match
`length × width`, and the worktop marker property must be present. Broken lines
pause the checkout buttons with an accessible explanation and a link back to the
product.

Limits are set on `.worktop-cart-guard` in `sections/main-cart-footer.liquid`
(`data-worktop-min-length`, `data-worktop-max-length`, `data-worktop-min-width`,
`data-worktop-max-width`, `data-worktop-min-area`, `data-worktop-max-area`) and
**must match** the configurator block settings.

The guard is a usability safeguard, not server-side enforcement: a buyer can post
to `/checkout` directly, and accelerated checkout buttons are not intercepted.
Hard enforcement needs a Cart and Checkout Validation Function.

## Task 2 — Quote request flow

`snippets/worktop-quote-form.liquid` + `assets/worktop-quote.js`
(+ `assets/worktop-order.js` inside the configurator) provide:

- Name, email, postcode and notes, all with labels and required-field markup.
- A read-only summary of product, thickness, edge, size and area, filled live
  from the configurator; hidden fields carry the same values.
- Client-side validation for required fields, email format and postcode format,
  with inline messages and focus on the first invalid field; Shopify's own
  `contact` form validation still runs server-side for email.
- Spam protection: a visually hidden honeypot plus Shopify's server-side contact
  form handling. Honeypot blocking is client-side only and is a deterrent, not a
  security control.
- Success message on `form.posted_successfully?`; the configurator opens the
  quote panel and focuses the confirmation after the redirect.
- Server-side errors from Shopify are rendered with links to the relevant field.
- On submit the script appends a plain-text `Worktop specification` block
  (product, variant, thickness, edge, size, area) to the message body, so the
  details reach the store even if Shopify does not include custom `contact[...]`
  fields in the notification.

Delivery destination: Shopify sends `contact` form submissions to the store's
**contact email address** (Settings → Store details → Contact information). That
address and the store's email notifications must be configured in Shopify Admin;
theme code cannot verify delivery.

## Task 3 — Collection filtering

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

Admin configuration required:

1. Define metaobject definitions `worktop_colour` and `worktop_finish` with a
   title field plus `hex` (colour) and/or `swatch_image` (file) fields.
2. Define product metafields `custom.colour` and `custom.finish` as references to
   those definitions and fill them on each product.
3. Add a `custom.thickness` metafield (for example single line text or a
   metaobject reference) and enable its product filter.
4. Enable Colour, Finish and Thickness filters in Search & Discovery; set the
   presentation to swatch for colour/finish (the theme also falls back to
   metaobject swatches for text presentation).
5. In the collection section set `colour_metaobject_type` / `finish_metaobject_type`
   if the definition handles differ from the defaults.

## Task 4 — UI, accessibility and responsiveness

- Configurator, price summary, quote form and cart guard use one neutral showroom
  palette (white surfaces, grey panels, hairline borders, uppercase micro-labels)
  and keep Dawn's colour-scheme variables for text and buttons.
- Layout: the Length and Width fields sit in two equal columns above 750 px and
  stack below it; the quote name/email row collapses at 480 px; option pills go
  full width on small screens; price summary padding and type scale down on
  mobile.
- Mega menu, mobile drawer and FAQ keep Dawn's native disclosure behaviour,
  keyboard support and focus states (see `assets/mega-menu.js`, `assets/faq.js`).
- No horizontal overflow is introduced: all new grids use `minmax(0, 1fr)` and
  long values use `overflow-wrap: anywhere`.

## Task 5 — Written answers

See `docs/TASK-5-ANSWERS.md`. The source audit is in `docs/ASSESSMENT-AUDIT.md`.

## Task 6 — SEO and performance

- `layout/theme.liquid` outputs a page title, meta description, canonical,
  `noindex, follow` for filtered/tag/search URLs with a clean collection
  canonical, Open Graph/Twitter tags and Organization, BreadcrumbList and Product
  JSON-LD.
- Product JSON-LD uses `AggregateOffer` so multi-variant price ranges are
  accurate; it never emits the area estimate as a price.
- Product media and product cards use responsive `image_url`/`image_tag` markup
  with `sizes`, width/height attributes (no layout shift) and lazy loading below
  the fold.
- Worktop CSS and JS load only where the configurator renders; the cart guard
  loads only on the cart page. New scripts are deferred.
- One `h1` per template: product title in `main-product`, collection title in
  `main-collection-banner`, and the section headings use `h2`.

## Live URLs

| Target | URL |
| --- | --- |
| Storefront under test | `http://127.0.0.1:9292` (`shopify theme dev`, theme `189658595513`) |
| Theme preview | `https://worktops-assessment.myshopify.com?preview_theme_id=189658595513` (storefront password required) |
| Theme editor | `https://worktops-assessment.myshopify.com/admin/themes/189658595513/editor` |
| GitHub | Not available — this folder is not a Git repository and no remote is configured (see `docs/FINAL-QA-REPORT.md`) |

## Verification performed

Full results, including every blocked item and the exact manual action, are in
[`docs/FINAL-QA-REPORT.md`](docs/FINAL-QA-REPORT.md). Everything below was run on
1 December 2026 against the live storefront served by `shopify theme dev` on port
9292, plus static checks. Nothing here is inferred from source code alone.

### Live storefront (headless Chrome, real events, real form submit)

| Area | Result |
| --- | --- |
| Product page renders `band` mode with the `Size band` option at position 3 | PASS |
| 600 × 600 mm → 0.36 m², band price $250.00, total $250.00, submit enabled | PASS |
| Real Add to cart click → one cart line at $250.00 with `Worktop`, `Thickness=20mm`, `Edge=Straight`, `Length (mm)=600`, `Width (mm)=600`, `Area (m²)=0.36`, `Size band=0.3-1` | PASS |
| Cart page shows the line and the cart guard stays hidden (checkout enabled) | PASS |
| 30mm + Bullnose → $280 variant and updated properties | PASS |
| 200 mm length → `aria-invalid`, total `—`, submit disabled | PASS |
| 0.09 m², 1.44 m² and 9.00 m² sizes → blocked with a message | PASS |
| Malformed cart line (200 × 600) → guard visible, checkout disabled, `aria-describedby` set | PASS |
| Valid cart line → guard hidden, checkout enabled | PASS |
| Cart guard limits equal the configurator limits (300/3000/300/3000/0.3/12) | PASS |
| Availability filter applies via AJAX, URL updates, back/forward restore state | PASS |
| Price filter → empty state via AJAX with Clear all filters, no reload | PASS |
| FAQ: `aria-expanded`, panel visibility, Arrow keys, Escape | PASS |
| Mega menu script: ArrowDown/ArrowUp, Escape, one panel at a time | PASS (real script, injected markup — store menu has no child links yet) |
| Responsive images: `srcset`, `sizes`, `width`, `height` | PASS |
| JSON-LD: Organization, BreadcrumbList, Product (AggregateOffer), ProductGroup | PASS |
| Canonical and `noindex, follow` on filtered URLs | PASS |
| Product meta description | **FAIL** — none; product description and SEO description are empty in Admin |

### Lighthouse

[`docs/lighthouse-storefront-product.html`](docs/lighthouse-storefront-product.html)
— the actual product page, mobile emulation: Performance **63**, Accessibility
**97**, Best Practices **54**, SEO **92**. The target is the local `theme dev`
proxy (unminified assets, no CDN, `http://`), so the transport-related scores are
not production figures; the report explains each audit, including why the
`color-contrast` hit is the off-screen reveal animation at `opacity: 0.01` rather
than a real contrast failure.

### Static checks

- `shopify theme check`: 208 files, 35,015 offenses — 35,006 pre-existing
  `MatchingTranslations` errors in partial `locales/*.json` files and 9
  pre-existing Dawn warnings. **0 issues in any assessment file.**
- `node --check`: `worktop-order.js`, `worktop-quote.js`, `worktop-cart-guard.js`,
  `faq.js`, `mega-menu.js`, `facets.js` — all pass.
- 17/17 JSON files in `templates/`, `config/` and `sections/` parse.
- Secret scan: no tokens, API keys or private keys; `.shopify/` ignores itself.

## Submission checklist

- [x] Worktop configurator, Add to Cart, line-item properties and cart validation
      verified on the live storefront.
- [x] Collection filter AJAX, URL state, back/forward and empty state verified.
- [x] FAQ and mega-menu keyboard accessibility verified.
- [x] Product/Breadcrumb JSON-LD, canonical and robots directives verified on the
      rendered HTML.
- [x] Lighthouse run on the real product page and saved to `docs/`.
- [x] Theme Check, JavaScript syntax and JSON validation run.
- [x] README, Task 5 answers and this report updated with actual results.
- [ ] **Store data:** set the `1-2`, `2-4` and `4-12` size-band variants in stock
      (they are all unavailable, so any worktop above 1 m² cannot be bought) and
      confirm each band price is the price you intend to charge.
- [ ] **Meta description:** add one to the product (Products → Search engine
      listing → Edit) — currently absent.
- [ ] **Metaobject filters:** create the colour/finish metaobjects and metafields
      and enable those filters in Search & Discovery.
- [ ] **Mega menu:** add child links under Catalog in `main-menu`, then set Header
      → Desktop menu type = Mega menu.
- [ ] **Quote delivery:** submit the quote form once and confirm the email arrives.
- [ ] **Storefront password:** remove or share it so the preview URL can be
      reviewed.
- [ ] **GitHub:** initialise/point the folder at the repository and push.
