export function productQuoteUrl(account, product, details = {}) {
  const url = new URL(account);
  const field = value => String(value ?? '').trim() || '___';
  url.searchParams.set('text', [
    `Hi, I’d like a quote for ${product.code}.`,
    `Quantity: ${field(details.quantity)}`,
    `Delivery city and country: ${field(details.destination)}`,
    `Opening size, if available: ${field(details.opening)}`,
    ...(details.configurations ?? []).map(option => 'Configuration: ' + option),
    product.url,
  ].join('\n'));
  return url.href;
}

if (typeof document !== 'undefined') {
  const links = document.querySelectorAll('[data-product-quote]');
  const email = document.querySelector('[data-product-email]');
  function refresh() {
    const brief = window.EntryDoorBrief;
    const state = brief?.read();
    for (const link of links) {
      const item = link.dataset;
      link.href = productQuoteUrl(item.account, item, state ? {
        quantity: brief.quantity(state, item.slug),
        destination: state.fields.destination,
        opening: brief.opening(state.fields),
        configurations: state.configurations[item.slug],
      } : {});
      if (email && item.entry === 'product') {
        const body = new URL(link.href).searchParams.get('text');
        email.href = email.dataset.productEmail + '&body=' + encodeURIComponent(body);
      }
    }
  }
  refresh();
  window.addEventListener('pageshow', refresh);
  window.addEventListener('entry-door-brief-change', refresh);
  for (const link of links) link.addEventListener('click', refresh);
  email?.addEventListener('click', refresh);
}
