/**
 * Accessible FAQ accordion.
 *
 * Progressive enhancement: answers are visible without JavaScript. The script
 * collapses them on load and wires aria-expanded/aria-controls plus keyboard
 * navigation between questions.
 */
(function () {
  const SELECTOR = '.faq-section__items';

  function panelOf(trigger) {
    const id = trigger.getAttribute('aria-controls');
    return id ? document.getElementById(id) : null;
  }

  function setOpen(trigger, open) {
    const panel = panelOf(trigger);
    trigger.setAttribute('aria-expanded', String(open));
    trigger.closest('.faq-section__item')?.classList.toggle('faq-section__item--open', open);
    if (panel) panel.hidden = !open;
  }

  function closeOthers(container, activeTrigger) {
    if (container.dataset.faqSingleOpen !== 'true') return;
    container.querySelectorAll('[data-faq-trigger]').forEach((trigger) => {
      if (trigger !== activeTrigger && trigger.getAttribute('aria-expanded') === 'true') {
        setOpen(trigger, false);
      }
    });
  }

  function init(container) {
    if (container.dataset.faqReady === 'true') return;
    container.dataset.faqReady = 'true';

    const triggers = Array.from(container.querySelectorAll('[data-faq-trigger]'));

    triggers.forEach((trigger) => {
      // Collapse on enhancement. Without JS the panel stays visible.
      setOpen(trigger, false);
      trigger.addEventListener('click', () => {
        const isOpen = trigger.getAttribute('aria-expanded') === 'true';
        if (!isOpen) closeOthers(container, trigger);
        setOpen(trigger, !isOpen);
      });
    });

    container.addEventListener('keydown', (event) => {
      const index = triggers.indexOf(document.activeElement);
      if (index === -1) return;

      switch (event.code) {
        case 'ArrowDown':
          event.preventDefault();
          triggers[(index + 1) % triggers.length].focus();
          break;
        case 'ArrowUp':
          event.preventDefault();
          triggers[(index - 1 + triggers.length) % triggers.length].focus();
          break;
        case 'Home':
          event.preventDefault();
          triggers[0].focus();
          break;
        case 'End':
          event.preventDefault();
          triggers[triggers.length - 1].focus();
          break;
        case 'Escape':
          if (triggers[index].getAttribute('aria-expanded') !== 'true') return;
          event.preventDefault();
          setOpen(triggers[index], false);
          break;
        default:
          break;
      }
    });
  }

  function initAll() {
    document.querySelectorAll(SELECTOR).forEach(init);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll, { once: true });
  } else {
    initAll();
  }

  // Support sections re-rendered by the theme editor and Section Rendering API.
  document.addEventListener('shopify:section:load', (event) => {
    event.target.querySelectorAll(SELECTOR).forEach(init);
  });
})();
