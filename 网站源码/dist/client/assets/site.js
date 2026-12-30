const catalog = document.querySelector('[data-catalog-grid]');

if (catalog) {
  const tools = document.querySelector('[data-catalog-tools]');
  const filters = [...tools.querySelectorAll('[data-filter]')];
  const search = tools.querySelector('[data-search-input]');
  const cards = [...catalog.querySelectorAll('[data-product]')];
  const counter = document.querySelector('[data-result-count]');
  const emptyState = document.querySelector('[data-empty-state]');
  const more = document.querySelector('[data-catalog-more]');
  const showMore = more.querySelector('button');
  const pageSize = 16;
  const workshop=document.querySelector('[data-photos]');
  workshop.closest('label').hidden=!cards.some(card=>card.dataset.workshop==='true');
  let category = '';
  let limit = pageSize;

  const views=new Map();
  for(const card of cards){
    const photo=card.querySelector('.real-view')?.content.querySelector('img');
    if(photo)views.set(card,[card.querySelector('.card-image img'),photo]);
  }
  function filterCatalog() {
    const query = search.value.trim().toLowerCase().replace(/\bed[\s-]*(\d{1,2})\b/g, (_, number) => `ed-${number.padStart(2, '0')}`);
    const terms = (/^\d{1,2}$/.test(query)?'ed-'+query.padStart(2,'0'):query).split(/\s+/).filter(Boolean);
    let matchCount = 0;

    for (const card of cards) {
      const matchesCategory = !category || card.dataset.category === category;
      const text = card.dataset.search.toLowerCase()+' '+(card.dataset.localizedSearch||'');
      const matches = matchesCategory && (!workshop.checked || card.dataset.workshop==='true') &&
        terms.every(term => /^ed-\d{2}$/.test(term) ? card.dataset.code.toLowerCase()===term : text.includes(term));
      if (matches) matchCount += 1;
      card.hidden = !matches || matchCount > limit;
      if(!card.hidden&&views.has(card)){
        const [original,photo]=views.get(card);
        const image=workshop.checked?photo:original;
        const area=card.querySelector('.card-image');
        if(area.firstElementChild!==image)area.replaceChildren(image);
        card.classList.toggle('real-photo',workshop.checked);
      }
    }

    try { sessionStorage.setItem('door-filter:'+location.pathname,JSON.stringify({category,limit,query:search.value,photos:workshop.checked})) } catch {}
    const noun = matchCount === 1 ? 'design' : 'designs';
    counter.textContent = matchCount > limit ? `Showing ${limit} of ${matchCount} ${noun}` : `${matchCount} ${noun}`;
    emptyState.hidden = matchCount !== 0;
    more.hidden = matchCount <= limit;
    if (!more.hidden) showMore.textContent = `Show ${Math.min(pageSize, matchCount - limit)} more designs`;
  }

  function selectCategory(value) {
    category = value;
    limit = pageSize;
    for (const filter of filters) filter.setAttribute('aria-pressed', String(filter.dataset.filter === value));
    filterCatalog();
  }

  for (const filter of filters) filter.addEventListener('click', () => selectCategory(filter.dataset.filter));
  workshop.addEventListener('change',()=>{limit=pageSize;filterCatalog()});
  search.addEventListener('input', () => {
    limit = pageSize;
    filterCatalog();
  });
  showMore.addEventListener('click', () => {
    const lastVisibleCard = cards.filter(card => !card.hidden).at(-1);
    limit += pageSize;
    filterCatalog();
    if (lastVisibleCard) {
      const index = cards.indexOf(lastVisibleCard);
      cards.slice(index + 1).find(card => !card.hidden)?.querySelector('.card-title a')?.focus();
    }
  });
  emptyState.querySelector('[data-clear-filters]').addEventListener('click', () => {
    workshop.checked=false;search.value = '';
    selectCategory('');
    search.focus();
  });

  try {
    if(performance.getEntriesByType('navigation')[0]?.type==='back_forward'){
      const prev=JSON.parse(sessionStorage.getItem('door-filter:'+location.pathname));
      if(prev&&filters.some(f=>f.dataset.filter===prev.category)){
        search.value=prev.query;workshop.checked=prev.photos;category=prev.category;limit=prev.limit;
        filters.forEach(f=>f.setAttribute('aria-pressed',String(f.dataset.filter===category)));
      }
    }
  }catch{}
  const code=new URLSearchParams(location.search).get('model');
  if(code&&/^ed/i.test(code)&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward')search.value=code.slice(0,24);
  tools.hidden = false;
  filterCatalog();
}

const viewer = document.querySelector('[data-image-viewer]');
const surface = viewer?.querySelector('[data-viewer-surface]');
const zoomButton = viewer?.querySelector('[data-viewer-zoom]');
let openGallery = [];
let openImageIndex = 0;
let panStart;

function setDetailZoom(enabled, point) {
  endPan();
  zoomButton.setAttribute('aria-pressed', String(enabled));
  zoomButton.textContent = enabled ? 'Fit image' : 'Inspect detail';
  surface.classList.toggle('magnified', enabled);
  if (enabled) {
    const x = point?.x ?? .5;
    const y = point?.y ?? .5;
    surface.scrollTo(x * surface.scrollWidth - surface.clientWidth / 2, y * surface.scrollHeight - surface.clientHeight / 2);
  } else surface.scrollTo(0, 0);
}

function endPan() {
  if (panStart && surface.hasPointerCapture(panStart.id)) surface.releasePointerCapture(panStart.id);
  panStart = undefined;
}

const qrDialog = document.querySelector('[data-qr-dialog]');
if (qrDialog?.showModal) {
  const qrClose = qrDialog.querySelector('[data-qr-close]');
  qrClose.addEventListener('click', () => qrDialog.close());
  for (const trigger of document.querySelectorAll('[data-qr-open]')) {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      qrDialog.showModal();
      qrClose.focus();
    });
  }
}

function setViewerImage(index) {
  openImageIndex = index;
  const view = openGallery[index];
  const image = viewer.querySelector('[data-viewer-image]');
  image.src = view.src;
  image.alt = view.alt;
  setDetailZoom(false);
  viewer.querySelector('[data-viewer-caption]').textContent = [view.source, view.alt].filter(Boolean).join(' — ');
  viewer.querySelector('[data-viewer-position]').textContent = `${index + 1} of ${openGallery.length}`;
  viewer.querySelector('[data-viewer-prev]').hidden = openGallery.length < 2;
  viewer.querySelector('[data-viewer-next]').hidden = openGallery.length < 2;
}

function stepViewer(direction) {
  if (openGallery.length < 2) return;
  setViewerImage((openImageIndex + direction + openGallery.length) % openGallery.length);
}

if (viewer) {
  zoomButton.addEventListener('click', () => setDetailZoom(!surface.classList.contains('magnified')));
  surface.addEventListener('click', event => {
    if (surface.classList.contains('magnified')) return;
    const image = surface.querySelector('img');
    const rect = image.getBoundingClientRect();
    if (event.target === image) setDetailZoom(true, { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height });
  });
  surface.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !surface.classList.contains('magnified')) return;
    event.preventDefault();
    surface.focus();
    surface.setPointerCapture(event.pointerId);
    panStart = { id: event.pointerId, x: event.clientX, y: event.clientY, left: surface.scrollLeft, top: surface.scrollTop };
  });
  surface.addEventListener('pointermove', event => {
    if (panStart?.id === event.pointerId) surface.scrollTo(panStart.left + panStart.x - event.clientX, panStart.top + panStart.y - event.clientY);
  });
  surface.addEventListener('pointerup', endPan);
  surface.addEventListener('pointercancel', endPan);
  viewer.addEventListener('close', () => setDetailZoom(false));
  viewer.querySelector('[data-viewer-close]').addEventListener('click', () => viewer.close());
  viewer.querySelector('[data-viewer-prev]').addEventListener('click', () => stepViewer(-1));
  viewer.querySelector('[data-viewer-next]').addEventListener('click', () => stepViewer(1));
  viewer.addEventListener('keydown', event => {
    if (surface.classList.contains('magnified') && event.target === surface) return;
    if (event.key === 'ArrowLeft') stepViewer(-1);
    if (event.key === 'ArrowRight') stepViewer(1);
  });
}

for (const group of document.querySelectorAll('[data-scene-gallery]')) {
  group.querySelector('[data-gallery-open]').addEventListener('click', event=>{
    if(!viewer?.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openGallery=Array.from(group.querySelectorAll('[data-scene-image]'),item=>({
      src:item.dataset.sceneImage,alt:item.dataset.alt,source:item.dataset.source
    }));
    setViewerImage(0);
    viewer.showModal();
    viewer.querySelector('[data-viewer-close]').focus();
  });
}

for (const container of document.querySelectorAll('[data-product-gallery]')) {
  const activeImage = container.querySelector('[data-active-image]');
  const gallery = [...container.querySelectorAll('[data-gallery-image]')];
  const fullImage = container.querySelector('[data-gallery-open]');
  const caption = container.querySelector('[data-gallery-caption]');
  function fitProductImage() {
    if (!activeImage.naturalWidth || !activeImage.naturalHeight) return;
    fullImage.style.setProperty('--ref-ratio', activeImage.naturalWidth / activeImage.naturalHeight);
  }
  activeImage.addEventListener('load', fitProductImage);
  if (activeImage.complete) fitProductImage();

  fullImage.addEventListener('click', event => {
    if (!viewer?.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openGallery = gallery.length
      ? gallery.map(button => ({ src: button.dataset.galleryImage, alt: button.dataset.galleryAlt, source: button.dataset.gallerySource }))
      : [{ src: fullImage.getAttribute('href'), alt: activeImage.alt, source: caption.textContent }];
    const index = openGallery.findIndex(view => view.src === fullImage.getAttribute('href'));
    setViewerImage(Math.max(0, index));
    viewer.showModal();
    viewer.querySelector('[data-viewer-close]').focus();
  });

  for (const button of gallery) {
    button.hidden = false;
    button.addEventListener('click', () => {
      activeImage.removeAttribute('srcset');
      activeImage.src = button.dataset.galleryImage;
      activeImage.alt = button.dataset.galleryAlt;
      caption.textContent = button.dataset.gallerySource;
      fullImage.href = button.dataset.galleryImage;
      const thumbnail = button.querySelector('img');
      if (thumbnail.hasAttribute('width')) {
        activeImage.width = Number(thumbnail.getAttribute('width'));
        activeImage.height = Number(thumbnail.getAttribute('height'));
        const ratio = Number(thumbnail.getAttribute('width')) / Number(thumbnail.getAttribute('height'));
        fullImage.style.setProperty('--ref-ratio', ratio);
      } else if (thumbnail.naturalHeight) {
        fullImage.style.setProperty('--ref-ratio', thumbnail.naturalWidth / thumbnail.naturalHeight);
      }
      for (const item of gallery) item.setAttribute('aria-pressed', String(item === button));
    });
  }
}

const studio = document.querySelector('[data-studio]');

if (studio) {
  const controls = studio.querySelector('[data-studio-options]');
  const options = [...controls.querySelectorAll('[data-studio-option]')];
  const panels = [...studio.querySelectorAll('[data-studio-panel]')];

  function selectDesign(slug) {
    for (const panel of panels) panel.hidden = panel.dataset.studioPanel !== slug;
    for (const option of options) option.setAttribute('aria-pressed', String(option.value === slug));
  }

  for (const option of options) option.addEventListener('click', () => selectDesign(option.value));
  if (options.length) selectDesign(options[0].value);
  controls.hidden = false;
}

const films = [...document.querySelectorAll('.workshop-video video')];
for (const film of films) {
  film.addEventListener('play', () => {
    for (const other of films) if (other !== film && !other.paused) other.pause();
  });
}

if (typeof IntersectionObserver === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const sectionMotion = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.animate([{ opacity: .78, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], {
        duration: 390, easing: 'ease-out',
      });
      sectionMotion.unobserve(target);
    }
  }, { threshold: .1 });
  for (const section of document.querySelectorAll('[data-motion]')) sectionMotion.observe(section);
}

const copyButton = document.querySelector('[data-copy-link]');

if (copyButton) {
  const status = document.querySelector('[data-share-status]');
  let resetTimer;

  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    const link = new URL(window.location.pathname, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(link);
      status.textContent = 'Product link copied.';
      copyButton.textContent = 'Link copied';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        copyButton.textContent = 'Copy product link';
        status.textContent = '';
      }, 2000);
    } catch {
      window.prompt('Copy this product link', link);
    }
  });
}

// Reference numbers route to a series inquiry until photography is approved.
(() => {
  function reference(raw) {
    const ed=(raw||'').trim().match(/^(?:ed[ -]*)?(0?[1-9]|[1-4]\d|50)$/i);
    if(ed){
      const code='ED-'+ed[1].padStart(2,'0');
      const url=document.getElementById('model-links')?.content.querySelector('[data-number="'+code+'"]')?.href;
      if(url)return {code,url};
    }
    const match = (raw || '').trim().toUpperCase().match(/^(OPD|MMD|DED|GD|WGED|CKS|GZL)[ -]?(0?[1-9]|[1-4]\d|50)L?$/);
    if (!match) return;
    const prefix = match[1], code = prefix+'-'+match[2].padStart(2,'0')+'L';
    const direct=document.getElementById('model-links')?.content.querySelector('[data-number="'+code+'"]')?.href||document.querySelector('[data-op="'+code+'"]')?.href;
    if(direct)return {prefix,code,url:direct};
    if(document.getElementById('model-links'))return;
    return {prefix,code,url:prefix==='OPD'?'/series/opd/'+code.toLowerCase()+'/':'/series/'+prefix.toLowerCase()+'/?model='+code};
  }
  const form = document.querySelector('.series-search, [data-lookup]');
  if (form) {
    const field = form.querySelector('input');
    if(form.matches('.series-search')){
      const requested=new URLSearchParams(location.search).get('model');
      const match=reference(requested);
      if(match){const url=new URL(match.url,location.origin);for(const [k,v] of new URLSearchParams(location.search))if(k!=='model')url.searchParams.set(k,v);location.replace(url.href)}
    }
    field.addEventListener('input',()=>field.setCustomValidity(''));
    form.addEventListener('submit',event=>{
      const model = reference(field.value);

      event.preventDefault();
      event.stopImmediatePropagation();
      if (model) {
        const destination = new URL(model.url,location.origin);
        for(const [key,value] of new URLSearchParams(location.search)){
          if(/^(utm_(source|medium|campaign|content|term)|lang)$/.test(key))destination.searchParams.set(key,value);
        }
        location.assign(destination.href);
      }
      else {
        field.setCustomValidity(document.documentElement.lang==='ar'?'أدخل رقم الطراز مثل ED-03 أو OPD-01L':document.documentElement.lang.startsWith('zh')?'请输入有效型号，如 ED-03 或 OPD-01L':'Enter a model such as ED-03 or OPD-01L.');
        field.reportValidity();
      }
    },true);
  }
  const input = document.querySelector('[data-search-input]');
  if (input) {
    const link = document.createElement('a');
    link.className='button button-primary';
    document.querySelector('[data-empty-state] p').after(link);
    function update(){
      const model=reference(input.value);
      link.hidden=!model;
      link.style.display=model?'inline-flex':'none';
      if(model){link.href=model.url;link.textContent='Ask about '+model.code+' →'}
    }
    input.addEventListener('input',update);
    update();
  }
  const detail = document.querySelector('[data-family]');
  const selected = reference(new URLSearchParams(location.search).get('model'));
  if(detail && !detail.dataset.pivot && selected && detail.dataset.family===selected.prefix){
    if(document.querySelector('[data-op="'+selected.code+'"]')){location.replace(selected.url);return}
    detail.querySelector('.eyebrow').textContent=selected.code+' / Door series';
    detail.querySelectorAll('[data-series-chat],[data-series-mail]').forEach(link=>{
      link.href=link.href.replaceAll('('+selected.prefix+')','('+selected.code+')');
    });
  }
})();


;(()=>{
 const logo=document.querySelector('.site-header .brand');if(!logo)return;
 const css=document.createElement('style');
 css.textContent=`
 .site-header button.door-find{display:grid;place-items:center;width:44px;height:44px;flex:none;color:#f3e4c5;background:none;border:1px solid #ffffff50;cursor:pointer;order:1}
 .site-header .door-find:hover{background:#ffffff18}
 @media(max-width:370px){.site-header .brand img.mn-logo{width:73px;height:auto}.site-header>.container{column-gap:4px}}
 .door-picker{box-sizing:border-box;padding:0;background:#faf8f3;color:#21271f;margin:auto;width:min(580px,95vw);max-height:89dvh;border:0;box-shadow:0 24px 96px #0004}
 .door-picker::backdrop{background:#121612ad}
 .door-picker header{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:14px 20px;background:#1b211b;color:#fff2da;font:26px/1.1 var(--serif)}
 .door-picker button,.model-share,.quote-copy{font:600 14px/1.25 system-ui;cursor:pointer;min-height:44px;background:transparent;color:inherit;border:1px solid #a69679;padding:6px 12px}
 .door-picker main{padding:16px 20px}
 .door-picker input{box-sizing:border-box;width:100%;padding:12px;background:white;font:18px system-ui;border:1px solid #988768;color:#191a16}
 .door-picker output{display:block;font-size:14px;padding:10px 0}
 .door-picker section{max-height:45dvh;overflow:auto;overscroll-behavior:contain}
 .door-picker section a{display:flex;align-items:center;gap:16px;border-top:1px solid #dedad1;padding:9px 4px;color:inherit;text-decoration:none;font:22px var(--serif)}
 .door-picker section a:hover,.door-picker section a:focus-visible{background:#eee6d6}
 .door-picker section a:after{content:'↗';margin-inline-start:auto;font:18px system-ui}
 .door-picker img{width:58px;height:72px;object-fit:contain;background:#edeae2}
 .door-picker footer{background:none;color:inherit;padding:10px 0 0;display:flex;justify-content:space-between;align-items:center}
 .model-share,.quote-copy{display:inline-flex;align-items:center;gap:6px;margin-block:6px;margin-inline-end:8px;border:0;text-decoration:underline;text-underline-offset:4px;padding-inline:5px}
 `;
 document.head.append(css);
 const trigger=document.createElement('button'),dlg=document.createElement('dialog');
 trigger.type='button';trigger.className='door-find';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('translate','no');
 trigger.innerHTML='<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/></svg>';
 logo.after(trigger);dlg.className='door-picker';dlg.setAttribute('translate','no');
 dlg.innerHTML='<header><strong id="find-title"></strong><button type="button">×</button></header><main><input dir="ltr" type="search" autofocus autocomplete="off" placeholder="MMD-01L / ED-03 / GD"><output aria-live="polite"></output><section></section><footer><a href="/series/"></a><button type="button"></button></footer></main>';
 dlg.setAttribute('aria-labelledby','find-title');document.body.append(dlg);
 const field=dlg.querySelector('input'),grid=dlg.querySelector('section'),count=dlg.querySelector('output'),[close,more]=dlg.querySelectorAll('button');
 const directory=/*directory*/["OPD-01L","OPD-02L","OPD-03L","OPD-04L","OPD-05L","OPD-06L","OPD-07L","OPD-08L","OPD-09L","OPD-10L","OPD-11L","OPD-12L","OPD-13L","OPD-14L","OPD-15L","OPD-16L","OPD-17L","OPD-18L","OPD-19L","OPD-20L","OPD-21L","OPD-22L","OPD-23L","OPD-24L","OPD-25L","OPD-26L","OPD-27L","OPD-28L","OPD-29L","OPD-30L","OPD-31L","OPD-32L","OPD-33L","OPD-34L","OPD-35L","OPD-36L","OPD-37L","OPD-38L","OPD-39L","OPD-40L","OPD-41L","OPD-42L","OPD-43L","OPD-44L","OPD-45L","OPD-46L","OPD-47L","OPD-48L","OPD-49L","OPD-50L","MMD-01L","MMD-02L","MMD-03L","MMD-04L","MMD-05L","MMD-06L","MMD-07L","MMD-08L","MMD-09L","MMD-10L","MMD-11L","MMD-12L","MMD-13L","MMD-14L","MMD-15L","MMD-16L","MMD-17L","MMD-18L","MMD-19L","MMD-20L","MMD-21L","MMD-22L","MMD-23L","MMD-24L","MMD-25L","DED-01L","DED-02L","DED-03L","DED-04L","DED-05L","DED-06L","DED-07L","DED-08L","DED-09L","DED-10L","DED-11L","DED-12L","DED-13L","DED-14L","DED-15L","DED-16L","DED-17L","DED-18L","WGED-01L","WGED-02L","WGED-03L","WGED-04L","WGED-05L","WGED-06L","WGED-07L","WGED-08L","WGED-09L","GD-01L","GD-02L","GD-03L","GD-04L","CKS-01L","CKS-02L","CKS-03L","CKS-04L","CKS-05L","CKS-06L","CKS-07L","CKS-08L","CKS-09L","CKS-10L","CKS-11L","CKS-12L","CKS-13L","CKS-14L","CKS-15L","CKS-16L","CKS-17L","CKS-18L","CKS-19L","CKS-20L","CKS-21L","CKS-22L","CKS-23L","CKS-24L","CKS-25L","CKS-26L","CKS-27L","CKS-28L","CKS-29L","CKS-30L","CKS-31L","CKS-32L","CKS-33L","CKS-34L","CKS-35L","CKS-36L","CKS-37L","CKS-38L","CKS-39L","CKS-40L","CKS-41L","CKS-42L","CKS-43L","CKS-44L","CKS-45L","CKS-46L","CKS-47L","CKS-48L","CKS-49L","CKS-50L","GD-05L","GD-06L","GD-07L","GD-08L","GD-09L","GD-10L","GD-11L","GD-12L","GD-13L","GD-14L","GD-15L","GD-16L","GD-17L","GD-18L","GD-19L","GD-20L","GD-21L","GD-22L","GD-23L","GD-24L","GD-25L","GD-26L","GD-27L","GD-28L","GD-29L","GD-30L","GD-31L","GD-32L","GD-33L","GD-34L","GD-35L","GD-36L","GD-37L","GD-38L","GD-39L","GD-40L","GD-41L","GD-42L","GZL-01L","GZL-02L","GZL-03L","GZL-04L","GZL-05L","GZL-06L","GZL-07L","GZL-08L","GZL-09L","GZL-10L","GZL-11L","GZL-12L","GZL-13L","GZL-14L","GZL-15L","GZL-16L","GZL-17L","GZL-18L","GZL-19L","GZL-20L","GZL-21L","GZL-22L","GZL-23L","GZL-24L","GZL-25L","GZL-26L","GZL-27L","GZL-28L","GZL-29L","GZL-30L","GZL-31L","GZL-32L","GZL-33L","GZL-34L","GZL-35L","GZL-36L","GZL-37L","GZL-38L","GZL-39L","GZL-40L","GZL-41L","GZL-42L","GZL-43L","GZL-44L","GZL-45L","GZL-46L","GZL-47L","GZL-48L","GZL-49L","GZL-50L","MMD-26L","MMD-27L","MMD-28L","WGED-10L","WGED-11L","WGED-12L","WGED-13L","WGED-14L","WGED-15L","WGED-16L","WGED-17L","WGED-18L","WGED-19L","WGED-20L","WGED-21L","WGED-22L","WGED-23L","WGED-24L","WGED-25L","WGED-26L","WGED-27L","WGED-28L","WGED-29L","WGED-30L","WGED-31L","WGED-32L","WGED-33L","WGED-34L","WGED-35L","WGED-36L","WGED-37L","WGED-38L","WGED-39L","WGED-40L","WGED-41L",["ED-01","/products/copper-swirl-entry-door/","/assets/previews/ED-01-360.webp"],["ED-02","/products/botanical-scrollwork-double-door/","/assets/previews/botanical-scrollwork-double-door-2-112.webp"],["ED-03","/products/black-arched-light-double-door/","/assets/previews/black-arched-light-double-door-2-112.webp"],["ED-04","/products/topographic-relief-double-door/","/assets/previews/ED-04-360.webp"],["ED-05","/products/classic-brown-raised-panel-door/","/assets/previews/classic-brown-raised-panel-door-112.webp"],["ED-06","/products/taupe-arched-transom-entry-door/","/assets/previews/taupe-arched-transom-entry-door-112.webp"],["ED-07","/products/bronze-halo-double-door/","/assets/previews/bronze-halo-double-door-112.webp"],["ED-08","/products/gold-medallion-double-door/","/assets/previews/gold-medallion-double-door-112.webp"],["ED-09","/products/warm-gray-linear-pull-door/","/assets/previews/ED-09-360.webp"],["ED-10","/products/graphite-bar-pull-entry-door/","/assets/previews/graphite-bar-pull-entry-door-112.webp"],["ED-11","/products/black-textured-glass-double-door/","/assets/previews/black-textured-glass-double-door-112.webp"],["ED-12","/products/black-wave-relief-entry-door/","/assets/previews/black-wave-relief-entry-door-112.webp"],["ED-13","/products/bronze-fan-pull-double-door/","/assets/previews/bronze-fan-pull-double-door-112.webp"],["ED-14","/products/two-tone-faceted-entry-door/","/assets/previews/two-tone-faceted-entry-door-112.webp"],["ED-15","/products/black-radius-double-door/","/assets/previews/black-radius-double-door-112.webp"],["ED-16","/products/dark-bronze-linear-double-door/","/assets/previews/dark-bronze-linear-double-door-112.webp"],["ED-17","/products/gray-stained-glass-double-door/","/assets/previews/gray-stained-glass-double-door-112.webp"],["ED-18","/products/charcoal-flush-entry-door/","/assets/previews/ED-18-360.webp"],["ED-19","/products/copper-sunburst-entry-door/","/assets/previews/copper-sunburst-entry-door-112.webp"],["ED-20","/products/crescent-inlay-entry-door/","/assets/previews/ED-20-360.webp"],["ED-21","/products/charcoal-star-panel-double-door/","/assets/previews/charcoal-star-panel-double-door-112.webp"],["ED-22","/products/ebony-square-medallion-double-door/","/assets/previews/ebony-square-medallion-double-door-112.webp"],["ED-23","/products/curved-inlay-wood-look-entry-door/","/assets/previews/curved-inlay-wood-look-entry-door-112.webp"],["ED-24","/products/carved-wood-look-arched-entry-door/","/assets/previews/carved-wood-look-arched-entry-door-112.webp"],["ED-25","/products/pewter-swirl-double-door/","/assets/previews/pewter-swirl-double-door-112.webp"],["ED-26","/products/branch-mullion-glazed-double-door/","/assets/previews/branch-mullion-glazed-double-door-112.webp"],["ED-27","/products/walnut-look-sidelight-entry-door/","/assets/previews/walnut-look-sidelight-entry-door-112.webp"],["ED-28","/products/honey-grain-minimal-double-door/","/assets/previews/ED-28-360.webp"],["ED-29","/products/charcoal-amber-accent-entry-door/","/assets/previews/ED-29-360.webp"],["ED-30","/products/black-geometric-leaded-glass-double-door/","/assets/previews/ED-30-360.webp"],["ED-31","/products/slate-perforated-inset-entry-door/","/assets/previews/slate-perforated-inset-entry-door-112.webp"],["ED-32","/products/gray-gold-trim-double-door/","/assets/previews/ED-32-360.webp"],["ED-33","/products/dark-stone-look-facet-entry-door/","/assets/previews/ED-33-360.webp"],["ED-34","/products/ivory-halo-double-door/","/assets/previews/ED-34-360.webp"],["ED-35","/products/silver-fan-line-double-door/","/assets/previews/ED-35-360.webp"],["ED-36","/products/navy-sculpted-panel-double-door/","/assets/previews/ED-36-360.webp"],["ED-37","/products/branch-relief-wood-look-double-door/","/assets/previews/ED-37-360.webp"],["ED-38","/products/black-brass-stud-double-door/","/assets/previews/ED-38-360.webp"],["ED-39","/products/arched-ornamental-bronze-double-door/","/assets/previews/ED-39-360.webp"],["ED-40","/products/red-brown-block-relief-entry-door/","/assets/previews/ED-40-360.webp"],["ED-41","/products/blue-diamond-glazed-double-door/","/assets/previews/ED-41-360.webp"],["ED-42","/products/dark-brown-banded-double-door/","/assets/previews/ED-42-360.webp"],["ED-43","/products/silver-fan-relief-entry-door/","/assets/previews/ED-43-360.webp"],["ED-44","/products/honey-horizontal-panel-entry-door/","/assets/previews/ED-44-360.webp"],["ED-45","/products/black-stepped-square-entry-door/","/assets/previews/ED-45-360.webp"],["ED-46","/products/sage-arched-raised-panel-double-door/","/assets/previews/ED-46-360.webp"],["ED-47","/products/jade-contour-ring-pull-entry-door/","/assets/previews/ED-47-360.webp"],["ED-48","/products/black-veined-sidelight-entry-door/","/assets/previews/ED-48-360.webp"],["ED-49","/products/terracotta-square-lattice-door/","/assets/previews/ED-49-360.webp"],["ED-50","/products/light-wood-look-flat-panel-double-door/","/assets/previews/ED-50-360.webp"]]/*endDirectory*/;
 const rows=directory.map(item=>{
  if(Array.isArray(item))return item;
  const slug=item.toLowerCase();
  return [item,'/series/'+slug.split('-')[0]+'/'+slug+'/','/assets/pivot/'+item+'-thumb.webp'];
 });
 let limit,words;

 const locale=()=>document.documentElement.lang.split('-')[0];
 const localized=(en,zh,ar)=>({zh,ar})[locale()]||en;
 const copyQuote=document.createElement('button');
 const quote=document.querySelector('[data-series-chat],[data-product-quote][data-entry="product"]');
 async function copyText(button,text,caption){
  try{
   await navigator.clipboard.writeText(text);
   button.textContent='✓ '+words[6];
   setTimeout(()=>button.textContent=caption(),2100);
  }catch{
   const sheet=document.createElement('dialog');
   sheet.className='door-picker';
   sheet.setAttribute('translate','no');
   sheet.setAttribute('aria-label',caption());
   const note=document.createElement('p'),area=document.createElement('textarea'),done=document.createElement('button');
   sheet.style.padding='20px';
   note.textContent=localized('Select and copy the text below','请选中并复制下方内容','حدد النص أدناه وانسخه');
   area.readOnly=true;area.dir='ltr';area.value=text;area.rows=text.includes('\n')?10:4;
   area.setAttribute('aria-label',caption());
   area.style.cssText='width:100%;box-sizing:border-box;font:16px/1.5 system-ui;padding:10px;margin:12px 0';
   done.textContent=words[1];done.onclick=()=>sheet.close();sheet.onclose=()=>sheet.remove();
   sheet.append(note,area,done);document.body.append(sheet);sheet.showModal();area.focus();area.select();
  }
 }
 const quoteLabel=()=>localized('Copy quote request','复制询价内容','نسخ طلب السعر');
 if(quote){
  copyQuote.type='button';copyQuote.className='quote-copy';copyQuote.setAttribute('aria-live','polite');
  copyQuote.setAttribute('translate','no');
  quote.parentElement.after(copyQuote);
  copyQuote.onclick=()=>{
   for(const input of document.querySelectorAll('[data-pivot] fieldset input'))if(!input.reportValidity())return;
   const text=new URL(quote.href).searchParams.get('text');
   if(text)copyText(copyQuote,text,quoteLabel);
  };
 }
 const hero=document.querySelector('.op-stage a img');
 if(hero){
  const recover=()=>{
   if(hero.dataset.retried)return;
   hero.dataset.retried='true';
   hero.src=hero.closest('a').href.replace(/\.webp$/,'-thumb.webp');
  };
  hero.addEventListener('error',recover);
  if(hero.complete&&!hero.naturalWidth)recover();
 }
 const model=document.querySelector('h1')?.textContent.trim(),share=document.createElement('button');
 if(/^[A-Z]+-\d\dL?$/.test(model)){
  share.type='button';share.className='model-share';share.setAttribute('translate','no');share.setAttribute('aria-live','polite');
  (document.querySelector('.op-jump')||document.querySelector('h1')).after(share);
  share.onclick=()=>copyText(share,location.origin+location.pathname,()=>words[5]);
 }
 function label(){
  words=({zh:['搜索门款','关闭','款匹配','未找到该型号，请检查编号或浏览各系列','更多款式','复制产品链接','已复制','门系列','正在加载…','加载失败，请浏览门系列'],ar:['ابحث عن باب','إغلاق','نتيجة','تحقق من رقم الطراز أو تصفح المجموعات','عرض المزيد','نسخ رابط المنتج','تم النسخ','مجموعات الأبواب','جار التحميل…','تعذر التحميل، تصفح المجموعات']})[document.documentElement.lang.split('-')[0]]||['Find a door','Close','designs','Check the model number or browse all series','Show more','Copy product link','Copied','All series','Loading…','Could not load designs. Browse all series below.'];
  copyQuote.textContent=quoteLabel();
  trigger.title=dlg.querySelector('strong').textContent=words[0];trigger.setAttribute('aria-label',words[0]);field.setAttribute('aria-label',words[0]);
  close.setAttribute('aria-label',words[1]);more.textContent=words[4];share.textContent=words[5];dlg.querySelector('footer a').textContent=words[7];
 }
 label();new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const clean=s=>s.normalize('NFKC').toUpperCase().replace(/[٠-٩۰-۹]/g,c=>c.charCodeAt(0)&15).replace(/[\s_‐‑–—-]/g,'');
 function draw(){

  const q=clean(field.value).replace(/^([A-Z]+)([1-9])(L?)$/,(_,p,n,l)=>p+'0'+n+l);
  const matches=rows.filter(([id])=>!q||(/^[0-9]/.test(q)?clean(id).includes(q):clean(id).startsWith(q)));
  count.textContent=matches.length?matches.length+' '+(matches.length===1&&words[2]==='designs'?'design':words[2]):words[3];
  grid.replaceChildren();more.hidden=matches.length<=limit;
  for(const [code,path,src] of matches.slice(0,limit)){
   const a=document.createElement('a'),pic=new Image(),name=document.createElement('bdi'),url=new URL(path,location.origin);
   for(const [k,v] of new URLSearchParams(location.search))if(/^(lang|utm_source|utm_medium|utm_campaign|utm_content|utm_term)$/.test(k))url.searchParams.set(k,v);
   a.href=url.href;pic.alt='';pic.loading='lazy';pic.onerror=()=>pic.remove();pic.src=src;name.textContent=code;a.append(pic,name);grid.append(a)
  }
 }
 async function open(value=''){
  field.value=value;limit=10;grid.replaceChildren();more.hidden=true;count.textContent=words[8];dlg.showModal();field.focus();
  draw();grid.scrollTop=0;
 }
 trigger.onclick=()=>open();field.oninput=()=>{limit=10;draw();grid.scrollTop=0};
 field.onkeydown=e=>{if(e.key==='Enter'||e.key==='ArrowDown'){e.preventDefault();if(e.key==='Enter'&&grid.children.length===1)grid.firstChild.click();else grid.firstChild?.focus()}};
 more.onclick=()=>{const old=limit;limit+=10;draw();grid.children[old]?.focus()};close.onclick=()=>dlg.close();
 const search=document.querySelector('.series-search,[data-lookup]');
 if(search)document.addEventListener('submit',e=>{
  if(e.target!==search)return;
  const field=search.querySelector('input'),v=clean(field.value);
  const m=v.match(/^(OPD|MMD|DED|GD|WGED|CKS|GZL|ED)?(\d{1,2})L?$/);
  const prefix=m?.[1]||'ED';
  const code=m&&prefix+'-'+m[2].padStart(2,'0')+(prefix==='ED'?'':'L');
  if(code&&document.querySelector('#model-links')?.content.querySelector('[data-number="'+code+'"]')){field.value=code;return}
  e.preventDefault();e.stopImmediatePropagation();open(field.value);
 },true);
})();
