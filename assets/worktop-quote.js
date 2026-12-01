/**
 * Standalone behaviour for the reusable worktop quote form.
 *
 * - Prefills hidden product/variant/dimension fields and the visible summary
 *   from URL query parameters, so a quote can be linked from other pages.
 * - Validates name, email and postcode with inline messages.
 * - Blocks submissions that fill the honeypot and appends a plain-text
 *   specification to the message body so the details reach the store even if
 *   Shopify ignores unknown contact fields.
 *
 * Forms rendered inside the configurator are handled by worktop-order.js and
 * are skipped here to avoid duplicate listeners.
 */
(function () {
  const HONEYPOT_MESSAGE = 'This request looked automated. Please reload the page and try again.';

  function setDisplay(form, key, value) {
    const display = form.querySelector(`[data-worktop-quote-display="${key}"]`);
    if (display && value) display.textContent = value;
  }

  function setField(form, key, value) {
    if (!value) return;
    const input = form.querySelector(`[data-worktop-quote="${key}"]`);
    if (input && !input.value) input.value = value;
  }

  function prefill(form) {
    const params = new URLSearchParams(window.location.search);
    const product = params.get('product');
    const variant = params.get('variant');
    const length = params.get('length');
    const width = params.get('width');
    const thickness = params.get('thickness');
    const edge = params.get('edge');

    setField(form, 'product', product);
    setField(form, 'variant', variant);
    setField(form, 'thickness', thickness);
    setField(form, 'edge', edge);

    setDisplay(form, 'product', product);
    setDisplay(form, 'variant', variant);
    setDisplay(form, 'thickness', thickness);
    setDisplay(form, 'edge', edge);

    if (length || width) {
      const displayLength = length || '?';
      const displayWidth = width || '?';
      const dimensions = `${displayLength} × ${displayWidth} mm`;
      setField(form, 'dimensions', dimensions);
      setDisplay(form, 'dimensions', dimensions);

      const lengthNumber = Number.parseInt(length, 10);
      const widthNumber = Number.parseInt(width, 10);
      if (Number.isFinite(lengthNumber) && Number.isFinite(widthNumber)) {
        const area = `${((lengthNumber * widthNumber) / 1000000).toFixed(2)} m²`;
        setField(form, 'area', area);
        setDisplay(form, 'area', area);
      }
    }
  }

  function validate(form) {
    const checks = [
      {
        input: form.querySelector('input[name="contact[name]"]'),
        key: 'name',
        valid: (value) => value.length > 0,
        message: 'Enter your name.',
      },
      {
        input: form.querySelector('input[name="contact[email]"]'),
        key: 'email',
        valid: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value),
        message: 'Enter a valid email address.',
      },
      {
        input: form.querySelector('input[name="contact[postcode]"]'),
        key: 'postcode',
        valid: (value) => /^[A-Za-z0-9][A-Za-z0-9\s-]{2,9}$/.test(value),
        message: 'Enter a valid postcode.',
      },
    ];

    return checks
      .map((check) => {
        const value = check.input ? check.input.value.trim() : '';
        const ok = check.input ? check.valid(value) : true;
        return { ...check, ok, value };
      })
      .filter((check) => check.input);
  }

  function showErrors(form, checks) {
    checks.forEach(({ input, key, ok, message }) => {
      input.setAttribute('aria-invalid', ok ? 'false' : 'true');
      const target = form.querySelector(`[data-worktop-quote-error-for="${key}"]`);
      if (target) {
        target.hidden = ok;
        target.textContent = ok ? '' : message;
      }
    });

    const firstInvalid = checks.find((check) => !check.ok);
    if (firstInvalid) firstInvalid.input.focus();
  }

  function appendSpecification(form) {
    const notes = form.querySelector('textarea[name="contact[body]"]');
    if (!notes) return;
    const marker = 'Worktop specification';
    if (notes.value.includes(marker)) return;

    const read = (key) => form.querySelector(`[data-worktop-quote="${key}"]`)?.value || '';
    const postcode = form.querySelector('input[name="contact[postcode]"]');
    const postcodeValue = postcode ? postcode.value.trim() : '';
    const lines = [
      `— ${marker} —`,
      read('product') ? `Product: ${read('product')}` : '',
      postcodeValue ? `Postcode: ${postcodeValue}` : '',
      read('variant') ? `Variant: ${read('variant')}` : '',
      read('thickness') ? `Thickness: ${read('thickness')}` : '',
      read('edge') ? `Edge: ${read('edge')}` : '',
      read('dimensions') ? `Size: ${read('dimensions')}` : '',
      read('area') ? `Area: ${read('area')}` : '',
    ].filter(Boolean);

    if (lines.length <= 1) return;
    const body = notes.value.trim();
    notes.value = body ? `${body}\n\n${lines.join('\n')}` : lines.join('\n');
  }

  function bind(form) {
    if (form.dataset.worktopQuoteBound === 'true') return;
    if (form.closest('worktop-order')) return;
    form.dataset.worktopQuoteBound = 'true';

    prefill(form);

    form.addEventListener('submit', (event) => {
      // Re-apply the query prefill so dimensions are sent even if the form was
      // bound before the query string changed.
      prefill(form);

      const honeypot = form.querySelector('[data-worktop-honeypot]');
      const error = form.querySelector('[data-worktop-quote-error]');
      if (honeypot && honeypot.value.trim()) {
        event.preventDefault();
        if (error) {
          error.hidden = false;
          error.textContent = HONEYPOT_MESSAGE;
        }
        return;
      }

      const checks = validate(form);
      const invalid = checks.some((check) => !check.ok);
      showErrors(form, checks);
      if (invalid) {
        event.preventDefault();
        if (error) {
          error.hidden = true;
          error.textContent = '';
        }
        return;
      }

      appendSpecification(form);
    });
  }

  function init() {
    document.querySelectorAll('form[id^="WorktopQuoteForm-"]').forEach(bind);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
