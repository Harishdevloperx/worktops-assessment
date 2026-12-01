/**
 * Adds what native <details>/<summary> lacks in the header mega menu: one open
 * panel at a time, arrow-key link navigation, Escape-to-trigger, and closing
 * when focus leaves the panel.
 */
(function () {
  const SELECTOR = '.header__inline-menu .mega-menu';

  function linksOf(details) {
    return Array.from(details.querySelectorAll('.mega-menu__link'));
  }

  function closeOthers(openDetails) {
    document.querySelectorAll(`${SELECTOR}[open]`).forEach((details) => {
      if (details !== openDetails) details.open = false;
    });
  }

  function closeAll() {
    document.querySelectorAll(`${SELECTOR}[open]`).forEach((details) => {
      details.open = false;
    });
  }

  function init(details) {
    if (details.dataset.megaMenuReady === 'true') return;
    details.dataset.megaMenuReady = 'true';

    const summary = details.querySelector('summary');
    if (!summary) return;

    summary.addEventListener('keydown', (event) => {
      if (event.code !== 'ArrowDown' && event.code !== 'ArrowUp') return;
      event.preventDefault();
      event.stopPropagation();
      details.open = true;
      const links = linksOf(details);
      if (!links.length) return;
      (event.code === 'ArrowDown' ? links[0] : links[links.length - 1]).focus();
    });

    details.addEventListener('toggle', () => {
      if (details.open) closeOthers(details);
    });

    details.addEventListener('keydown', (event) => {
      const links = linksOf(details);
      const index = links.indexOf(document.activeElement);
      if (index === -1) return;

      switch (event.code) {
        case 'ArrowDown':
          event.preventDefault();
          links[(index + 1) % links.length].focus();
          break;
        case 'ArrowUp':
          event.preventDefault();
          if (index === 0) {
            summary.focus();
          } else {
            links[index - 1].focus();
          }
          break;
        case 'Home':
          event.preventDefault();
          links[0].focus();
          break;
        case 'End':
          event.preventDefault();
          links[links.length - 1].focus();
          break;
        case 'Escape':
          event.preventDefault();
          event.stopPropagation();
          details.open = false;
          summary.focus();
          break;
        default:
          break;
      }
    });

    details.addEventListener('focusout', (event) => {
      if (!details.open) return;
      if (event.relatedTarget && details.contains(event.relatedTarget)) return;
      details.open = false;
    });
  }

  function initAll(root) {
    (root || document).querySelectorAll(SELECTOR).forEach(init);
  }

  document.addEventListener('click', (event) => {
    document.querySelectorAll(`${SELECTOR}[open]`).forEach((details) => {
      if (!details.contains(event.target)) details.open = false;
    });
  });

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') closeAll();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initAll(), { once: true });
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', (event) => initAll(event.target));
})();
