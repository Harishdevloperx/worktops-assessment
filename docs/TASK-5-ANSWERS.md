# Task 5 — Short written answers

## 1. When would you use metaobjects, metafields and tags?

I would use **metaobjects** for reusable structured entities such as worktop
colours and finishes. Each entry holds a title, a hex value and/or a swatch image,
and can be reused across products, filters and the product page. I would use
**metafields** to attach structured values to a product, such as references to its
colour and finish metaobjects, a thickness specification or technical details.
This keeps the data typed and filterable: Shopify Search & Discovery can build a
filter from a metafield, and the theme can resolve the reference to render a
swatch. I would use **tags** for lightweight operational grouping and simple
legacy workflows, such as campaigns, internal flags or collection membership. I
would not use tags as the primary source for structured colour/finish data,
because tags are unstructured strings, easy to misspell and hard to keep in sync
across products.

## 2. How would you migrate to a new theme and roll back?

I would duplicate the current theme and work on an unpublished staging theme.
Before launch I would inventory templates, sections, apps, navigation,
metafields/metaobjects, markets, tracking, forms, structured data and
cart/checkout behaviour. I would export or document URL mappings and create 301
redirects for changed URLs, avoiding redirect chains and loops. I would compare
page titles, meta descriptions, canonical tags, robots directives and JSON-LD on
representative product, collection, blog and page URLs. I would test
mobile/desktop, accessibility, analytics, search, filters, cart and checkout in
staging. At launch I would publish during a monitored window, keep the previous
theme unchanged, and monitor errors, conversion, search and support reports. If
critical issues occur, I would republish the previous theme and correct
redirects/configuration before trying again.

## 3. A customer says checkout price differs from the product page. How do you debug it?

I would reproduce the exact product, variant, dimensions, market, currency,
quantity and discount code. I would compare the product-page calculation with the
selected variant's stored price, the cart line price, line-item properties,
automatic/manual discounts, currency conversion, taxes, shipping and the checkout
total. I would inspect the cart/AJAX response and the resulting order in Shopify
Admin to see exactly where the value changed. The usual cause is client-side
JavaScript computing a display-only estimate (for example area × price per m²)
while Shopify charges the variant's stored price times quantity, because line-item
properties never change a price.

In this theme I fixed that structurally rather than by adjusting the display. The
configurator has an explicit pricing model:

- **`rate`** — the variant price is a per-m² rate. The summary is labelled an
  *estimate*, no add-to-cart form is rendered, and the customer requests a quote,
  so a per-m² rate can never be charged as a flat price.
- **`fixed`** — the variant price is the amount Shopify charges; the summary shows
  that amount and add to cart is enabled.
- **`band`** — a third product option holds area ranges (`0.3-1`, `1-2`, …). The
  configurator selects the variant whose band contains the entered area and shows
  its stored price, so the total on the page is exactly what Shopify charges and
  no price is calculated in JavaScript. A size outside every band is blocked with
  a message pointing at the quote form, and a product without the band option
  falls back to the quote-only view.

I would also add regression checks for representative sizes, variants, discounts
and currencies, and I would never rely on browser-submitted properties to set a
trusted price. On the live development store, 600 × 600 mm resolves to the
0.3-1 band and the page total, cart line price and variant price all agree.

## 4. How would you safely bulk-import 200+ products so it can be re-run?

I would prepare a validated source file with a stable unique key (SKU or external
product ID), handles, option names/values, prices, inventory, metafield values and
image URLs. I would normalize option ordering, metafield types, references and
image ordering, then validate required fields and duplicate keys before import. I
would test a small batch in a development store, record created/updated IDs and
errors, and then import in controlled batches with rate-limit handling and retry
logic. The process should be idempotent: upsert by stable identifiers rather than
blindly creating products on every run. I would log each row's outcome and keep a
checkpoint so failed rows can be retried safely. I would verify variant counts, SKU
uniqueness, prices, inventory, metafield references and image associations after
import. Common risks include duplicate products, mismatched variant combinations,
invalid metafield types, broken image URLs, wrong image ordering, rate limits and
partial imports.
