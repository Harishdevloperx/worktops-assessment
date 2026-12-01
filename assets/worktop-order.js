/**
 * Worktop configurator.
 *
 * Responsibilities:
 * - Map thickness/edge radios to the correct product variant.
 * - Calculate the area (m²) and the price for the selected variant.
 * - Validate dimensions with clear, field-level messages.
 * - Write dimensions and options into line item properties before add to cart.
 * - Keep the quote form in sync, validate it and append a specification block.
 * - Open the quote form from the primary call to action.
 *
 * Pricing: with `data-worktop-pricing-model="rate"` the variant price is a
 * price per m², so the summary is an estimate and this theme does not render an
 * add-to-cart form (Shopify would charge the stored variant price, not the
 * estimate). With `"fixed"` the variant price is what Shopify charges and add
 * to cart is enabled. With `"band"` the product carries a size band option whose
 * values are area ranges: the matching band variant is selected from the entered
 * area and its stored price is charged. No price is ever calculated in
 * JavaScript or through line item properties.
 */
class WorktopOrder extends HTMLElement {
  connectedCallback() {
    this.variants = this.parseJson('[data-worktop-variants]', []);
    this.positions = this.parseJson('[data-worktop-options]', { thickness: 0, edge: 0 });
    this.bandPosition = Number(this.dataset.worktopBandPosition) || 0;

    this.thicknessInputs = Array.from(this.querySelectorAll('[data-worktop-input="thickness"]'));
    this.edgeInputs = Array.from(this.querySelectorAll('[data-worktop-input="edge"]'));
    this.lengthInput = this.querySelector('[data-worktop-input="length"]');
    this.widthInput = this.querySelector('[data-worktop-input="width"]');

    if (!this.lengthInput || !this.widthInput) return;

    this.areaTarget = this.querySelector('[data-worktop-area]');
    this.rateTarget = this.querySelector('[data-worktop-rate]');
    this.totalTarget = this.querySelector('[data-worktop-total]');
    this.statusTarget = this.querySelector('[data-worktop-status]');
    this.errorTarget = this.querySelector('.worktop-order__error');
    this.submitButton = this.querySelector('.product-form__submit');
    this.variantInput = this.querySelector('[data-worktop-variant-id]');
    this.form = this.querySelector('form[data-type="add-to-cart-form"]');
    this.quoteDetails = this.querySelector('[data-worktop-quote-details]');
    this.quoteButton = this.querySelector('[data-worktop-quote-button]');

    const model = this.dataset.worktopPricingModel;
    this.model = model === 'fixed' || model === 'band' ? model : 'rate';
    this.interacted = false;

    this.limits = {
      minLength: Number(this.dataset.worktopMinLength) || 300,
      maxLength: Number(this.dataset.worktopMaxLength) || 3000,
      minWidth: Number(this.dataset.worktopMinWidth) || 300,
      maxWidth: Number(this.dataset.worktopMaxWidth) || 3000,
      minArea: Number(this.dataset.worktopMinArea) || 0.3,
      maxArea: Number(this.dataset.worktopMaxArea) || 12,
    };
    this.unit = this.dataset.worktopUnit || 'm²';
    this.productTitle = this.dataset.worktopProductTitle || '';
    this.currency = this.dataset.worktopCurrency || 'GBP';
    this.locale = (this.dataset.worktopLocale || document.documentElement.lang || 'en').replace('_', '-');
    this.initFormatting();

    this.onInput = this.onInput.bind(this);
    this.onSubmit = this.onSubmit.bind(this);
    this.onQuoteSubmit = this.onQuoteSubmit.bind(this);
    this.onQuoteButtonClick = this.onQuoteButtonClick.bind(this);

    this.addEventListener('input', this.onInput);
    this.addEventListener('change', this.onInput);
    if (this.form) this.form.addEventListener('submit', this.onSubmit, true);
    if (this.quoteButton) this.quoteButton.addEventListener('click', this.onQuoteButtonClick);

    this.applyQueryPrefill();
    this.syncAvailability();
    this.bindQuoteForm();
    this.update();
  }

  parseJson(selector, fallback) {
    const node = this.querySelector(selector);
    if (!node) return fallback;
    try {
      return JSON.parse(node.textContent);
    } catch (error) {
      console.error('Worktop configurator: invalid JSON payload', error);
      return fallback;
    }
  }

  initFormatting() {
    const options = { style: 'currency', currency: this.currency };
    try {
      this.numberFormat = new Intl.NumberFormat(this.locale, options);
    } catch (error) {
      this.numberFormat = new Intl.NumberFormat('en', options);
    }
    const resolved = this.numberFormat.resolvedOptions();
    this.currencyDecimals = typeof resolved.maximumFractionDigits === 'number' ? resolved.maximumFractionDigits : 2;
  }

  checkedValue(inputs) {
    const checked = inputs.find((input) => input.checked && !input.disabled);
    return checked ? checked.value : null;
  }

  optionValue(variant, position) {
    return variant ? variant[`option${position}`] : null;
  }

  get thicknessPosition() {
    return Number(this.positions.thickness) || 0;
  }

  get edgePosition() {
    return Number(this.positions.edge) || 0;
  }

  get selectedVariant() {
    const thickness = this.checkedValue(this.thicknessInputs);
    const edge = this.checkedValue(this.edgeInputs);
    const thicknessPosition = this.thicknessPosition;
    const edgePosition = this.edgePosition;

    const candidates = this.variants.filter((variant) => {
      const thicknessMatches =
        !thicknessPosition || !thickness || this.optionValue(variant, thicknessPosition) === thickness;
      const edgeMatches = !edgePosition || !edge || this.optionValue(variant, edgePosition) === edge;
      return thicknessMatches && edgeMatches;
    });

    if (this.model !== 'band' || !this.bandPosition) return candidates[0] || null;

    const { length, width } = this.dimensions;
    const area = this.computeArea(length, width);
    if (!area) return null;

    return this.bandVariant(candidates, area);
  }

  /**
   * Read the area range a band value describes, e.g. `1-2` or `2 – 4 m²`.
   * Returns null when the value carries no usable range.
   */
  bandRange(value) {
    if (!value) return null;
    const numbers = String(value).match(/\d+(?:[.,]\d+)?/g);
    if (!numbers || !numbers.length) return null;
    const toNumber = (raw) => Number.parseFloat(raw.replace(',', '.'));
    const first = toNumber(numbers[0]);
    const second = numbers.length > 1 ? toNumber(numbers[1]) : first;
    if (!Number.isFinite(first) || !Number.isFinite(second)) return null;
    return { min: Math.min(first, second), max: Math.max(first, second) };
  }

  /**
   * The band whose range covers the area. Ranges are half-open ([min, max), with
   * the highest band including its maximum), so a size exactly on a boundary
   * belongs to the next band instead of the cheaper one.
   */
  bandVariant(candidates, area) {
    const ranges = new Map();
    candidates.forEach((variant) => {
      const range = this.bandRange(this.optionValue(variant, this.bandPosition));
      if (range) ranges.set(variant, range);
    });

    const bands = candidates
      .filter((variant) => ranges.has(variant))
      .sort((a, b) => ranges.get(a).min - ranges.get(b).min);
    const highest = bands[bands.length - 1];

    return (
      bands.find((variant) => {
        const range = ranges.get(variant);
        if (area < range.min - 1e-9) return false;
        return area < range.max - 1e-9 || (variant === highest && area <= range.max + 1e-9);
      }) || null
    );
  }

  get dimensions() {
    const length = Number.parseInt(this.lengthInput.value, 10);
    const width = Number.parseInt(this.widthInput.value, 10);
    return { length, width };
  }

  syncAvailability() {
    const hasAvailableValue = (position, value) =>
      this.variants.some((variant) => variant.available && (!position || this.optionValue(variant, position) === value));

    const apply = (inputs, position) => {
      inputs.forEach((input) => {
        input.disabled = !hasAvailableValue(position, input.value);
      });
      // Never leave a disabled option checked.
      if (!this.checkedValue(inputs)) {
        const firstEnabled = inputs.find((input) => !input.disabled);
        if (firstEnabled) firstEnabled.checked = true;
      }
    };

    apply(this.thicknessInputs, this.thicknessPosition);
    apply(this.edgeInputs, this.edgePosition);
  }

  validate({ report = true } = {}) {
    const { length, width } = this.dimensions;
    const limits = this.limits;
    const fieldErrors = { length: '', width: '' };
    const errors = [];

    if (!Number.isFinite(length)) {
      fieldErrors.length = `Enter a length between ${limits.minLength} and ${limits.maxLength} mm.`;
    } else if (length < limits.minLength || length > limits.maxLength) {
      fieldErrors.length = `Length must be between ${limits.minLength} and ${limits.maxLength} mm.`;
    }

    if (!Number.isFinite(width)) {
      fieldErrors.width = `Enter a width between ${limits.minWidth} and ${limits.maxWidth} mm.`;
    } else if (width < limits.minWidth || width > limits.maxWidth) {
      fieldErrors.width = `Width must be between ${limits.minWidth} and ${limits.maxWidth} mm.`;
    }

    if (report) {
      this.setFieldError('length', fieldErrors.length);
      this.setFieldError('width', fieldErrors.width);
    }

    if (fieldErrors.length) errors.push(fieldErrors.length);
    if (fieldErrors.width) errors.push(fieldErrors.width);

    const area = this.computeArea(length, width);

    if (!fieldErrors.length && !fieldErrors.width) {
      if (area < limits.minArea) {
        errors.push(
          `That is ${area.toFixed(2)} ${this.unit}. The minimum online order is ${limits.minArea} ${this.unit}.`
        );
      } else if (area > limits.maxArea) {
        errors.push(
          `That is ${area.toFixed(2)} ${this.unit}, above the ${limits.maxArea} ${this.unit} online maximum. Request a quote for larger runs.`
        );
      }
    }

    const variant = this.selectedVariant;
    if (!variant && this.model === 'band' && this.bandPosition && area > 0 && !fieldErrors.length && !fieldErrors.width) {
      errors.push('This size has no matching price band. Request a quote and we will confirm a price for it.');
    } else if (!variant) {
      errors.push('This thickness and edge combination is not available. Choose a different combination.');
    } else if (!variant.available) {
      errors.push('That combination is out of stock. Choose a different thickness or edge.');
    }

    const valid = !fieldErrors.length && !fieldErrors.width && errors.length === 0;
    return { valid, fieldErrors, errors, area, variant };
  }

  computeArea(length, width) {
    if (!Number.isFinite(length) || !Number.isFinite(width)) return 0;
    if (length <= 0 || width <= 0) return 0;
    return (length * width) / 1000000;
  }

  setFieldError(key, message) {
    const input = key === 'length' ? this.lengthInput : this.widthInput;
    const target = this.querySelector(`[data-worktop-error="${key}"]`);
    if (input) {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      input.setCustomValidity(message || '');
    }
    if (target) {
      target.hidden = !message;
      target.textContent = message || '';
    }
  }

  formatMinor(minor) {
    const divisor = Math.pow(10, this.currencyDecimals);
    return this.numberFormat.format(minor / divisor);
  }

  onInput() {
    this.interacted = true;
    this.update();
  }

  update() {
    const { valid, errors, area, variant } = this.validate({ report: this.interacted });
    const areaRounded = Math.round(area * 100) / 100;

    if (this.areaTarget) {
      this.areaTarget.textContent = `${areaRounded.toFixed(2)} ${this.unit}`;
    }
    if (this.rateTarget && variant) {
      this.rateTarget.textContent =
        this.model === 'rate'
          ? `${this.formatMinor(variant.price)} / ${this.unit}`
          : this.formatMinor(variant.price);
    }

    const totalMinor = this.priceFor(area, variant);
    if (this.totalTarget) {
      this.totalTarget.textContent = variant && valid && totalMinor !== null ? this.formatMinor(totalMinor) : '—';
    }

    if (this.errorTarget && this.interacted) {
      this.errorTarget.hidden = errors.length === 0;
      this.errorTarget.textContent = errors[0] || '';
    }

    if (this.submitButton) {
      this.submitButton.disabled = !valid;
    }

    if (this.variantInput) {
      this.variantInput.value = variant ? variant.id : '';
      this.variantInput.disabled = !variant || !variant.available;
    }

    this.writeProperties(areaRounded, variant);
    this.announce(valid, areaRounded, totalMinor);
    this.syncQuote();
  }

  /**
   * Minor-unit price to display. `fixed` and `band` return what Shopify actually
   * charges; `rate` returns the area-based estimate.
   */
  priceFor(area, variant) {
    if (!variant) return null;
    if (this.model === 'fixed' || this.model === 'band') return variant.price;
    return Math.round(area * variant.price);
  }

  writeProperties(area, variant) {
    const { length, width } = this.dimensions;
    const values = {
      length: Number.isFinite(length) ? String(length) : '',
      width: Number.isFinite(width) ? String(width) : '',
      area: area > 0 ? area.toFixed(2) : '',
      thickness: this.checkedValue(this.thicknessInputs) || '',
      edge: this.checkedValue(this.edgeInputs) || '',
      band:
        variant && this.bandPosition && this.optionValue(variant, this.bandPosition)
          ? this.optionValue(variant, this.bandPosition)
          : '',
    };

    this.querySelectorAll('[data-worktop-property]').forEach((input) => {
      const value = values[input.dataset.worktopProperty];
      if (value !== undefined) input.value = value;
    });

    if (variant && this.rateTarget) {
      this.rateTarget.dataset.worktopVariantTitle = variant.title;
    }
  }

  announce(valid, area, totalMinor) {
    if (!this.statusTarget) return;
    window.clearTimeout(this.announceTimer);
    this.announceTimer = window.setTimeout(() => {
      if (!valid || totalMinor === null) {
        this.statusTarget.textContent = '';
        return;
      }
      const label = this.model === 'rate' ? 'Estimated price' : 'Total';
      this.statusTarget.textContent = `Area ${area.toFixed(2)} ${this.unit}. ${label} ${this.formatMinor(totalMinor)}.`;
    }, 400);
  }

  onSubmit(event) {
    this.interacted = true;
    const { valid, errors } = this.validate({ report: true });
    if (valid) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (this.errorTarget) {
      this.errorTarget.hidden = false;
      this.errorTarget.textContent = errors[0] || 'Check the highlighted fields before adding to cart.';
    }
    const firstInvalid = this.querySelector('[aria-invalid="true"]') || this.querySelector('[data-worktop-error]:not([hidden])');
    if (firstInvalid) firstInvalid.focus();
  }

  applyQueryPrefill() {
    const params = new URLSearchParams(window.location.search);
    const length = params.get('length');
    const width = params.get('width');
    const thickness = params.get('thickness');
    const edge = params.get('edge');

    if (length) this.lengthInput.value = length;
    if (width) this.widthInput.value = width;
    this.selectRadio(this.thicknessInputs, thickness);
    this.selectRadio(this.edgeInputs, edge);
  }

  selectRadio(inputs, value) {
    if (!value) return;
    const match = inputs.find((input) => input.value.toLowerCase() === value.toLowerCase() && !input.disabled);
    if (match) match.checked = true;
  }

  bindQuoteForm() {
    this.quoteForm = this.querySelector('[data-worktop-quote-form]');
    if (!this.quoteForm) return;
    this.quoteForm.addEventListener('submit', this.onQuoteSubmit);
    this.honeypot = this.quoteForm.querySelector('[data-worktop-honeypot]');
    this.quoteError = this.quoteForm.querySelector('[data-worktop-quote-error]');

    const success = this.quoteForm.querySelector('[data-worktop-quote-success]');
    if (success && this.quoteDetails) {
      this.quoteDetails.open = true;
      this.quoteDetails.dataset.worktopQuoteSuccess = 'true';
      window.requestAnimationFrame(() => {
        success.focus();
        this.quoteDetails.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
  }

  quoteFields() {
    const { length, width } = this.dimensions;
    const area = Math.round(this.computeArea(length, width) * 100) / 100;
    const variant = this.selectedVariant;
    const hasSize = Number.isFinite(length) && Number.isFinite(width) && length > 0 && width > 0;

    return {
      product: this.productTitle,
      variant: variant ? variant.title : '',
      dimensions: hasSize ? `${length} × ${width} mm` : '',
      area: area > 0 ? `${area.toFixed(2)} ${this.unit}` : '',
      thickness: this.checkedValue(this.thicknessInputs) || '',
      edge: this.checkedValue(this.edgeInputs) || '',
    };
  }

  syncQuote() {
    if (!this.quoteForm) return;
    const values = this.quoteFields();

    Object.entries(values).forEach(([key, value]) => {
      const input = this.quoteForm.querySelector(`[data-worktop-quote="${key}"]`);
      if (input) input.value = value;

      const display = this.quoteForm.querySelector(`[data-worktop-quote-display="${key}"]`);
      if (display) display.textContent = value || '—';
    });
  }

  onQuoteButtonClick(event) {
    event.preventDefault();
    if (!this.quoteDetails) return;
    this.quoteDetails.open = true;
    const firstField = this.quoteForm?.querySelector('input[name="contact[name]"]');
    window.requestAnimationFrame(() => {
      this.quoteDetails.scrollIntoView({ behavior: 'smooth', block: 'start' });
      firstField?.focus({ preventScroll: true });
    });
  }

  quoteValidation() {
    if (!this.quoteForm) return { valid: true, errors: [] };
    const nameInput = this.quoteForm.querySelector('input[name="contact[name]"]');
    const emailInput = this.quoteForm.querySelector('input[name="contact[email]"]');
    const postcodeInput = this.quoteForm.querySelector('input[name="contact[postcode]"]');

    const results = [];
    const nameValue = nameInput ? nameInput.value.trim() : '';
    const emailValue = emailInput ? emailInput.value.trim() : '';
    const postcodeValue = postcodeInput ? postcodeInput.value.trim() : '';

    results.push({ input: nameInput, key: 'name', message: nameValue ? '' : 'Enter your name.' });
    results.push({
      input: emailInput,
      key: 'email',
      message: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailValue) ? '' : 'Enter a valid email address.',
    });
    results.push({
      input: postcodeInput,
      key: 'postcode',
      message: /^[A-Za-z0-9][A-Za-z0-9\s-]{2,9}$/.test(postcodeValue) ? '' : 'Enter a valid postcode.',
    });

    return { valid: results.every((result) => !result.message), results };
  }

  showQuoteErrors(results) {
    if (!this.quoteForm) return;
    results.forEach(({ input, key, message }) => {
      if (input) input.setAttribute('aria-invalid', message ? 'true' : 'false');
      const target = this.quoteForm.querySelector(`[data-worktop-quote-error-for="${key}"]`);
      if (target) {
        target.hidden = !message;
        target.textContent = message || '';
      }
    });

    const firstInvalid = results.find((result) => result.message);
    if (firstInvalid && firstInvalid.input) firstInvalid.input.focus();
    if (firstInvalid && this.quoteError) {
      this.quoteError.hidden = true;
      this.quoteError.textContent = '';
    }
  }

  appendSpecification() {
    if (!this.quoteForm) return;
    const notes = this.quoteForm.querySelector('textarea[name="contact[body]"]');
    if (!notes) return;

    const marker = 'Worktop specification';
    if (notes.value.includes(marker)) return;

    const values = this.quoteFields();
    const postcode = this.quoteForm.querySelector('input[name="contact[postcode]"]');
    const postcodeValue = postcode ? postcode.value.trim() : '';
    const lines = [
      `— ${marker} —`,
      values.product ? `Product: ${values.product}` : '',
      postcodeValue ? `Postcode: ${postcodeValue}` : '',
      values.variant ? `Variant: ${values.variant}` : '',
      values.thickness ? `Thickness: ${values.thickness}` : '',
      values.edge ? `Edge: ${values.edge}` : '',
      values.dimensions ? `Size: ${values.dimensions}` : '',
      values.area ? `Area: ${values.area}` : '',
    ].filter(Boolean);

    if (lines.length <= 1) return;
    const body = notes.value.trim();
    notes.value = body ? `${body}\n\n${lines.join('\n')}` : lines.join('\n');
  }

  onQuoteSubmit(event) {
    this.syncQuote();

    const honeypotFilled = Boolean(this.honeypot && this.honeypot.value.trim());
    if (honeypotFilled) {
      event.preventDefault();
      if (this.quoteError) {
        this.quoteError.hidden = false;
        this.quoteError.textContent = 'This request looked automated. Please reload the page and try again.';
      }
      return;
    }

    const { valid, results } = this.quoteValidation();
    if (!valid) {
      event.preventDefault();
      this.showQuoteErrors(results);
      return;
    }

    this.showQuoteErrors(results);
    this.appendSpecification();
  }
}

if (!customElements.get('worktop-order')) {
  customElements.define('worktop-order', WorktopOrder);
}
