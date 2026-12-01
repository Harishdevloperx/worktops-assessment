/**
 * Cart integrity guard for made-to-measure worktop lines.
 *
 * Shopify accepts whatever line item properties a client sends, so a cart can
 * hold a custom-size worktop with missing, malformed or out-of-range
 * dimensions. A theme cannot reprice a cart, but it can refuse to hand an
 * obviously broken line to checkout: read the cart through the AJAX API,
 * validate the properties of worktop lines against the limits configured on
 * the cart page, and disable the checkout buttons with an accessible message
 * until the line is corrected or removed.
 *
 * This is a client-side guard, not server-side enforcement: a buyer can post to
 * /checkout directly. Real enforcement needs a Cart and Checkout Validation
 * Function. See the limitations section of README.md and docs/ASSESSMENT-AUDIT.md.
 */
(function () {
  const GUARD_SELECTOR = '[data-worktop-cart-guard]';
  const MESSAGE_ID = 'worktop-cart-guard-message';
  const CHECKOUT_SELECTOR = '.cart__ctas button[name="checkout"], .cart__checkout-button, #checkout';
  const DEFAULT_LIMITS = {
    minLength: 300,
    maxLength: 3000,
    minWidth: 300,
    maxWidth: 3000,
    minArea: 0.3,
    maxArea: 12,
  };

  const config = window.worktopCartGuard || {};
  const markerProperty = config.markerProperty || 'Worktop';
  const markerValue = config.markerValue || 'Custom size';
  const productType = String(config.productType || '').toLowerCase();

  const LENGTH = /^length\b/i;
  const WIDTH = /^width\b/i;
  const AREA = /^area\b/i;

  function propertiesOf(item) {
    return item && item.properties ? item.properties : {};
  }

  function propertyValue(item, pattern) {
    const properties = propertiesOf(item);
    const key = Object.keys(properties).find((name) => pattern.test(name));
    if (!key) return null;
    const value = properties[key];
    return value === null || value === undefined ? null : String(value);
  }

  function toNumber(value) {
    if (value === null) return NaN;
    const digits = value.replace(/[^0-9.,-]/g, '').replace(',', '.');
    const number = Number.parseFloat(digits);
    return Number.isFinite(number) ? number : NaN;
  }

  function readLimits(guard) {
    const read = (name, fallback) => {
      if (!guard) return fallback;
      const value = Number(guard.dataset[name]);
      return Number.isFinite(value) && value > 0 ? value : fallback;
    };
    return {
      minLength: read('worktopMinLength', DEFAULT_LIMITS.minLength),
      maxLength: read('worktopMaxLength', DEFAULT_LIMITS.maxLength),
      minWidth: read('worktopMinWidth', DEFAULT_LIMITS.minWidth),
      maxWidth: read('worktopMaxWidth', DEFAULT_LIMITS.maxWidth),
      minArea: read('worktopMinArea', DEFAULT_LIMITS.minArea),
      maxArea: read('worktopMaxArea', DEFAULT_LIMITS.maxArea),
    };
  }

  function isWorktopLine(item) {
    if (propertiesOf(item)[markerProperty] === markerValue) return true;
    if (!productType) return false;
    return String(item.product_type || '').toLowerCase() === productType;
  }

  function problemsFor(item, limits) {
    const problems = new Set();
    const length = toNumber(propertyValue(item, LENGTH));
    const width = toNumber(propertyValue(item, WIDTH));
    const area = toNumber(propertyValue(item, AREA));

    if (!Number.isFinite(length) || length < limits.minLength || length > limits.maxLength) {
      problems.add('length');
    }
    if (!Number.isFinite(width) || width < limits.minWidth || width > limits.maxWidth) {
      problems.add('width');
    }

    if (!Number.isFinite(area) || area <= 0) {
      problems.add('area');
    } else {
      if (area < limits.minArea || area > limits.maxArea) problems.add('area');
      if (Number.isFinite(length) && Number.isFinite(width)) {
        const expected = (length * width) / 1000000;
        if (Math.abs(expected - area) > 0.02) problems.add('area');
      }
    }

    return Array.from(problems);
  }

  function checkoutButtons() {
    return Array.from(document.querySelectorAll(CHECKOUT_SELECTOR));
  }

  function setCheckoutDisabled(disabled) {
    checkoutButtons().forEach((button) => {
      if (disabled) {
        if (button.dataset.worktopGuardDisabled === undefined) {
          button.dataset.worktopGuardDisabled = button.disabled ? 'true' : 'false';
        }
        button.disabled = true;
        button.setAttribute('aria-describedby', MESSAGE_ID);
      } else if (button.dataset.worktopGuardDisabled !== undefined) {
        button.disabled = button.dataset.worktopGuardDisabled === 'true';
        delete button.dataset.worktopGuardDisabled;
        button.removeAttribute('aria-describedby');
      }
    });
  }

  function productUrl(item) {
    const handle = item.product_handle || item.handle;
    if (!handle) return null;
    const root =
      (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) ||
      (window.routes && window.routes.root) ||
      '/';
    return `${root}products/${handle}?edit=1`;
  }

  function render(guard, broken) {
    const message = guard.querySelector('[data-worktop-cart-guard-message]');
    const list = guard.querySelector('[data-worktop-cart-guard-list]');

    if (list) list.textContent = '';

    if (!broken.length) {
      guard.hidden = true;
      return;
    }

    guard.hidden = false;

    if (message) {
      message.textContent =
        broken.length === 1
          ? 'This made-to-measure worktop has missing or out-of-range dimensions, so checkout is paused.'
          : `${broken.length} made-to-measure worktops have missing or out-of-range dimensions, so checkout is paused.`;
    }

    if (!list) return;

    broken.forEach(({ item, problems }) => {
      const entry = document.createElement('li');
      const label = item.product_title || item.title || 'Custom worktop';
      entry.textContent = `${label}: check the ${problems.join(' and ')}.`;

      const url = productUrl(item);
      if (url) {
        const link = document.createElement('a');
        link.href = url;
        link.className = 'link underlined-link';
        link.textContent = ' Update the size';
        entry.append(link);
      }

      list.append(entry);
    });
  }

  function apply(cart) {
    const guard = document.querySelector(GUARD_SELECTOR);
    const limits = readLimits(guard);
    const items = cart && Array.isArray(cart.items) ? cart.items : [];

    const broken = items
      .filter(isWorktopLine)
      .map((item) => ({ item, problems: problemsFor(item, limits) }))
      .filter((entry) => entry.problems.length > 0);

    setCheckoutDisabled(broken.length > 0);
    if (guard) render(guard, broken);
  }

  async function readCart() {
    const cartUrl = (window.routes && window.routes.cart_url) || '/cart';
    const response = await window.fetch(`${cartUrl}.js`, {
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
    });
    if (!response.ok) throw new Error(`Cart request failed with status ${response.status}`);
    return response.json();
  }

  function init() {
    if (!document.querySelector(GUARD_SELECTOR)) return;
    // A failed request must never block checkout: assume the cart is fine and
    // leave the server-rendered page exactly as it was.
    readCart()
      .then(apply)
      .catch((error) => console.warn('Worktop cart guard: could not read the cart.', error));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  // The cart footer is re-rendered by the Section Rendering API on quantity
  // changes, and in the theme editor; re-check after each render.
  document.addEventListener('shopify:section:load', init);
})();
