import {hd} from './hd.mjs';
import {createHash} from 'node:crypto';
import {pivotItems} from './pivots.mjs';
import {story,companyName} from './munaige.mjs';
import { seriesPages } from './series.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { productQuoteUrl } from './dist/client/assets/product-quote.js';
import { companyNav, companyPages } from './company-pages.mjs';
import { procurement } from './product-specs.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, 'dist/client');
mkdirSync(join(root,'dist/server'),{recursive:true});
copyFileSync(join(root,'server/inquiries.mjs'),join(root,'dist/server/index.js'));
for(const suffix of ['', '-precomposed', '-120x120', '-120x120-precomposed']){
  copyFileSync(join(output,'assets/apple-touch-icon.png'),join(output,'apple-touch-icon'+suffix+'.png'));
}
const site = JSON.parse(readFileSync(join(root, 'site.json'), 'utf8').replace(/^\uFEFF/, ''));
const products = site.products.map(p=>({...p, name:p.code}));
const baseUrl = new URL(site.baseUrl).origin;
const bySlug = new Map(products.map(product => [product.slug, product]));
const byCode = new Map(products.map(product => [product.code, product]));
const heroProduct = bySlug.get(site.hero.product) ?? products[0];
const hero = site.hero.image ?? heroProduct.images[0];
const scene = site.hero.scene ?? hero;

if (!products.length || bySlug.size !== products.length || byCode.size !== products.length) {
  throw new Error('The showcase needs products with distinct URLs and design references.');
}

for (const product of products) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(product.slug) || !/^ED-\d{2,}$/.test(product.code) || !product.images.length) {
    throw new Error(`Invalid URL or missing images for ${product.name}.`);
  }

  for (const image of product.images) {
    if (!/^\/assets\/doors\/[a-z0-9-]+\.jpg$/.test(image.src) || !image.alt || !existsSync(join(output, image.src))) {
      throw new Error(`Invalid or missing image for ${product.name}: ${image.src}`);
    }
  }
}

if (!existsSync(join(output, hero.src))) throw new Error('The hero image is missing.');
for (const sceneImage of [scene.src, scene.mobileSrc].filter(Boolean)) {
  if (!existsSync(join(output, sceneImage))) throw new Error(`The entrance scene is missing: ${sceneImage}`);
}

const clips = site.workshopClips ?? [];
for (const clip of clips) {
  if (!/^\/assets\/workshop\/[a-z0-9-]+\.mp4$/.test(clip.src) || !/^\/assets\/workshop\/[a-z0-9-]+\.jpg$/.test(clip.poster.src)
    || !existsSync(join(output, clip.src)) || !existsSync(join(output, clip.poster.src))) {
    throw new Error(`Workshop clip or poster is missing: ${clip.title}`);
  }
}

const whatsapp = site.whatsapp;
if (whatsapp && !/^[1-9]\d{6,14}$/.test(whatsapp.number)) throw new Error('Invalid international WhatsApp number.');
const whatsappQr = whatsapp?.qr;
if (whatsappQr && !existsSync(join(output, whatsappQr))) throw new Error('The WhatsApp QR image is missing.');
const whatsappBase = whatsapp ? `https://wa.me/${whatsapp.number}` : '';
const whatsappWelcome = 'Hello! I would like to learn more about your entry door collection.';
const models = new Map();
if (site.modelCatalog) {
  const scenes = JSON.parse(readFileSync(join(root, 'modeling', 'scene-catalog.json'), 'utf8'));
  for (const { code } of products) {
    const file = `/assets/models/${code.toLowerCase()}`;
    const door = `${file}${code === 'ED-13' ? '-study' : ''}.glb`;
    const entrance = `${file}-entrance.glb`;
    if (![door, entrance].every(path => existsSync(join(output, path.replace('/models/','/models/web/'))))) {
      throw new Error(`The door or installation model is missing for ${code}.`);
    }
    const setting = scenes[code];
    if (!setting || !/^[a-z][a-z-]*$/.test(setting.id) || typeof setting.name !== 'string' || !setting.name.trim()) {
      throw new Error(`The architectural scene is missing for ${code}.`);
    }
    models.set(code, { door, entrance, setting });
  }
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const productUrl = product => `/products/${product.slug}/`;
const absoluteUrl = url => new URL(url, baseUrl).href;
const jsonForHtml = value => JSON.stringify(value).replace(/</g, '\\u003c');
const studioDesigns = products.slice(0, 4);
const visualDetails = {
  'ED-01': [['Face pattern', 'Sweeping relief'], ['Color accents', 'Copper and blue'], ['Pull', 'Long vertical pull']],
  'ED-02': [['Configuration', 'Double doors with arched transom'], ['Glazing', 'Branching metal scrollwork'], ['Pull', 'Vertical dark pulls']],
  'ED-03': [['Configuration', 'Double doors'], ['Glazing', 'Textured arched lights'], ['Pull', 'Split circular pulls']],
  'ED-05': [['Configuration', 'Main leaf and narrow side leaf'], ['Face pattern', 'Raised molding and crest']],
  'ED-09': [['Face pattern', 'Wide horizontal bands'], ['Color appearance', 'Warm gray-brown'], ['Pull', 'Long vertical pull']],
  'ED-11': [['Configuration', 'Double doors with two sidelights'], ['Glazing', 'Tall textured panels']],
};
const workshopDetails = [
  { code: 'ED-02', view: 3, title: 'Branching scrollwork', caption: 'Metal scrollwork and the pull viewed up close.' },
  { code: 'ED-03', view: 2, title: 'Textured glass', caption: 'A close view of the glass and split circular pulls.' },
  { code: 'ED-12', view: 0, title: 'Wave relief', caption: 'Flowing black ridges beside a slender gold-tone pull.' },
];

const assetVersions = new Map();
function versionAsset(attribute, path) {
  if (!assetVersions.has(path)) {
    const bytes = readFileSync(join(output,path));
    assetVersions.set(path,createHash('sha256').update(bytes).digest('hex').slice(0,12));
  }
  return attribute + '?v=' + assetVersions.get(path);
}

function write(relativeFile, content) {
  if (relativeFile.endsWith('.html')) {
    content = hd(content).replace(/(?:src|href)="(\/assets\/[a-z0-9-]+\.(?:js|css))(?=")/g, versionAsset);
  }
  const file = join(output, relativeFile);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content.replace(/[ \t]+$/gm, ''));
}

function responsiveImage(image, sizes) {
  if (!image.width || !/^\/assets\/(doors|studio-views|product-stills)\//.test(image.src)) return '';
  const stem = image.src.split('/').at(-1).replace(/\.[^.]+$/, '');
  const candidates = [112, 360, 640, 900].filter(width => width <= image.width)
    .map(width => ({url:'/assets/previews/' + stem + '-' + width + '.webp',width}))
    .filter(item => existsSync(join(output, item.url)));
  if (!candidates.length) return '';
  if (candidates.at(-1).width < image.width && image.src.endsWith('.webp')) {
    candidates.push({url:image.src, width:image.width});
  }
  return ` srcset="${candidates.map(item => item.url + ' ' + item.width + 'w').join(', ')}" sizes="${sizes}"`;
}

function imageTag(image, { lazy = true, hero = false, active = false, sizes = '(max-width: 800px) 45vw, 320px' } = {}) {
  const responsive = responsiveImage(image, active ? '(max-width: 800px) 88vw, 450px' : sizes);
  return `<img${active ? ' data-active-image' : ''} src="${escapeHtml(image.src)}"${responsive} alt="${escapeHtml(image.alt)}"${image.width && image.height ? ` width="${image.width}" height="${image.height}"` : ''}${lazy ? ' loading="lazy"' : ''}${hero ? ' fetchpriority="high"' : ''} decoding="async">`;
}

function whatsappLink(label, message, className) {
  if (!whatsappBase) return '';
  const href = message ? `${whatsappBase}?text=${encodeURIComponent(message)}` : whatsappBase;
  return `<a class="${className}" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

function quoteLink(product, location, className, label = `Get a Quote for ${product.code}`) {
  if (!whatsappBase) return '';
  const url = absoluteUrl(productUrl(product));
  const href = productQuoteUrl(whatsappBase, { ...product, url });
  return `<a href="${escapeHtml(href)}" class="${className}" target="_blank" rel="noopener noreferrer" data-product-quote data-entry="${location}" data-account="${escapeHtml(whatsappBase)}" data-code="${escapeHtml(product.code)}" data-name="${escapeHtml(product.name)}" data-slug="${escapeHtml(product.slug)}" data-url="${escapeHtml(url)}">${escapeHtml(label)}</a>`;
}

const wordmark = '<img class="mn-logo" src="/assets/munaige/logo.png" width="700" height="320" alt="MUNAIGE Doors">';
const chatIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.65"><path d="M4 17a9.4 9.4 0 1 1 3.1 3.1L2.6 21.5Z"/><path d="M8.3 6.7c-1.7 0-2.8 2.6-.5 5.9 1.8 2.6 5.4 5 7.6 4.4 1.3-.3 2-1.4 2-2.6l-3-1.4-1.2 1.2c-1.7-.6-3-1.8-3.8-3.4l1.1-1.4-1.2-2.7Z" stroke="none" fill="currentColor"/></svg>';
const qrIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 2h7v7H2zM2 15h7v7H2zM15 2h7v7h-7zM5.5 4v3m0 10v3m13-16v3M13 13h4v4h5m-9-1v6h4m0-2h5v2m-1-9v2"/></svg>';
const boxIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" stroke="currentColor" stroke-width="1.5" fill="none"><path d="m12 1 9.5 5.5v11L12 23l-9.5-5.5v-11L12 1Zm0 22V12l9.5-5.5M12 12 2.5 6.5M7.25 3.75l9.5 5.5"/></svg>';
function layout({ title, description, path, image, content, jsonLd, product, index = true, imageViewer = false, modelViewer = false }) {
  const canonical = absoluteUrl(path);
  const socialImage = absoluteUrl(image.src);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  ${path === '/' && site.googleVerification ? `<meta name="google-site-verification" content="${escapeHtml(site.googleVerification)}">` : ''}
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  ${index ? '' : '<meta name="robots" content="noindex,follow">'}
  <meta name="theme-color" content="#181914">
  <link rel="preload" href="/assets/type/eb-garamond.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/assets/type/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(socialImage)}">
  <meta property="og:image:alt" content="${escapeHtml(image.alt)}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
  <link rel="stylesheet" href="/assets/site.css">
  <link rel="stylesheet" href="/assets/collection-studio.css">
  ${modelViewer && models.size ? '<link rel="stylesheet" href="/assets/optics.css">' : ''}
  ${['/','/series/'].includes(path) ? '<link rel="stylesheet" href="/assets/splide/splide-core.min.css">' : ''}
  <link rel="stylesheet" href="/assets/trade.css">
  <link rel="stylesheet" href="/assets/audit.css">
  <link rel="stylesheet" href="/assets/trade-review.css">
  <script src="/assets/audit.js" defer></script>
  ${path === '/project/' ? '<link rel="stylesheet" href="/assets/brief-quote.css"><script src="/assets/inquiry.js" defer></script>' : ''}
  <link rel="stylesheet" href="/assets/atelier.css">
  <link rel="stylesheet" href="/assets/selection.css">
  <link rel="stylesheet" href="/assets/families.css">
  ${path === '/' ? '<link rel="stylesheet" href="/assets/arrival-studio.css"><script src="/assets/splide/splide.min.js" defer></script><script src="/assets/arrival.js" defer></script>' : ''}
  <link rel="stylesheet" href="/assets/munaige.css">
  <link rel="stylesheet" href="/assets/guide.css">
  ${path==='/series/'?'<script defer src="/assets/splide/splide.min.js"></script>':''}
  ${path.startsWith('/series/')?'<script defer src="/assets/guide.js"></script>':''}
  ${jsonLd ? `<script type="application/ld+json">${jsonForHtml(jsonLd)}</script>` : ''}
  <script src="/assets/site.js" defer></script>
  <script src="/assets/project-brief.js" defer></script>
  <script src="/assets/selection.js" defer></script>
  ${product || path === '/' ? '<script type="module" src="/assets/product-quote.js"></script>' : ''}
  ${modelViewer && models.size ? '<script src="/assets/door-model.js" defer></script>' : ''}
<link rel="stylesheet" href="/assets/language.css">
  <script defer src="/assets/languages.js"></script><script defer src="/assets/language.js"></script>
</head>
<body${path === '/' ? ' class="home-page"' : ''}>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="container">
      <a class="brand" href="/" aria-label="${escapeHtml(site.name)} home">${wordmark}</a>
      <button type="button" class="locale-open" aria-haspopup="dialog" aria-controls="choose-language" aria-label="Choose language" hidden><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20M4 6.5q8 3 16 0M4 17.5q8-3 16 0"/></svg><span>EN</span></button>
      <button type="button" class="menu-toggle" aria-label="Open navigation" aria-expanded="false" aria-controls="primary-nav" hidden>☰</button>
      <nav id="primary-nav" class="main-nav" aria-label="Main navigation">
        <a href="/#design-studio">Design studio</a>
        <details class="company-menu series-menu"><summary${(product||path.startsWith('/series/'))?' aria-current="true"':''}>Series</summary>
          <div class="series-grid">${groups.map(g=>`<a class="series-item" href="${seriesPath(g)}"${path.startsWith(seriesPath(g))?' aria-current="true"':''}><span class="series-shot"><img loading="lazy" decoding="async" width="90" height="120" src="${menuImage(g)}" alt=""></span><span class="series-label"><bdi translate="no">${g.prefix}</bdi><span>${escapeHtml(g.name)}</span></span></a>`).join('')}
          <a class="series-all" href="/series/"${path==='/series/'?' aria-current="page"':''}>Explore all series →</a></div>
        </details>
        <details class="company-menu"><summary>Company</summary><div>${companyNav.map(([slug,label]) => `<a href="/company/${slug}/"${path === '/company/'+slug+'/' ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div></details>
        <a href="/project/"${path === '/project/' ? ' aria-current="page"' : ''}>Project brief<span class="brief-count" data-brief-count aria-hidden="true"></span></a>
        ${(product ? quoteLink(product, 'header', 'nav-whatsapp', `WhatsApp · ${product.code}`) : whatsappLink('WhatsApp', whatsappWelcome, 'nav-whatsapp')).replace('>WhatsApp','>'+chatIcon+'WhatsApp')}${whatsappQr ? `<a class="nav-qr" href="/#contact" ${path==='/'?'data-qr-open':''} aria-label="WhatsApp QR code" title="WhatsApp QR code">${qrIcon}</a>` : ''}
      </nav>
    </div>
  </header>
  <dialog id="choose-language" aria-labelledby="locale-title" translate="no">
    <header><div><small>MUNAIGE</small><h2 id="locale-title">Choose language</h2></div><button type="button" aria-label="Close" data-dismiss>×</button></header>
    <button type="button" data-language="zh" lang="zh-Hans">简体中文</button>
    <button type="button" data-language="en" lang="en">English</button>
    <button type="button" data-language="ar" lang="ar"><bdi>العربية</bdi></button>
  </dialog>
  <main id="main">${content}</main>
  ${imageViewer ? `<dialog class="image-viewer" data-image-viewer aria-label="Door image viewer">
    <div class="viewer-toolbar"><output data-viewer-position aria-live="polite"></output><div class="viewer-actions"><button type="button" class="button button-secondary" data-viewer-zoom aria-pressed="false">Inspect detail</button><button type="button" class="button button-secondary" data-viewer-close>Close</button></div></div>
    <div class="viewer-surface" data-viewer-surface tabindex="0" role="region" aria-label="Product image"><img data-viewer-image alt="" decoding="async"></div>
    <p data-viewer-caption></p>
    <div class="viewer-controls"><button type="button" class="button button-secondary" data-viewer-prev>Previous view</button><button type="button" class="button button-secondary" data-viewer-next>Next view</button></div>
  </dialog>` : ''}
  ${modelViewer && models.size ? modelDialog(product ?? (path === '/' ? arrivalDoor : products[0])) : ''}
  ${path === '/' && whatsappQr ? `<dialog class="contact-dialog" data-qr-dialog aria-labelledby="qr-dialog-title">
    <button class="button button-secondary contact-close" type="button" data-qr-close>Close</button>
    <h2 id="qr-dialog-title">Scan to chat on WhatsApp</h2>
    <img src="${escapeHtml(whatsappQr)}" alt="WhatsApp contact QR code" width="592" height="592" decoding="async">
    ${whatsappLink(whatsapp.display, whatsappWelcome, 'contact-dialog-phone')}
  </dialog>` : ''}
  <footer class="site-footer">
    <div class="container footer-inner">
      <a class="brand" href="/">${wordmark}</a>
      <nav class="footer-links" aria-label="Footer navigation">
        <a href="/company/about/">About MUNAIGE</a><a href="/company/designs/">Design gallery</a><a href="/company/factory/">Factory</a><a href="/company/certifications/">Certifications</a><a href="/company/faq/">FAQ</a><a href="/series/">Door series</a><a href="/project/">Project brief</a>${site.email ? `\n        <a href="mailto:${escapeHtml(site.email)}">Email inquiries</a>` : ''}${product ? quoteLink(product, 'footer', 'footer-whatsapp', `WhatsApp · ${product.code}`) : whatsapp ? whatsappLink(`WhatsApp ${whatsapp.display}`, whatsappWelcome, 'footer-whatsapp') : ''}${whatsappQr ? '<a href="/#contact">Scan WhatsApp QR</a>' : ''}
      </nav>
    </div>
    <div class="container mn-signature">${companyName} · Wuyi County, Jinhua, Zhejiang, China</div>
  </footer>
</body>
</html>
`;
}

function modelDialog(defaultProduct) {
  const defaultModel = models.get(defaultProduct.code).door.replace('/models/', '/models/web/');
  return `<dialog class="model-dialog" data-model-dialog aria-labelledby="door-model-title" aria-describedby="door-model-note">
    <div class="model-dialog-head">
      <div><p class="eyebrow" data-model-reference></p><h2 id="door-model-title" data-model-title></h2></div>
      <button class="button button-secondary" type="button" data-model-close>Close</button>
    </div>
    <div class="model-view-bar">
      <div class="model-switch" role="group" aria-label="3D view">
        <button type="button" data-model-mode="door" aria-pressed="true">Studio 3D</button>
        <button type="button" data-model-mode="entrance" aria-pressed="false">Installed 3D</button>
        <button type="button" data-model-mode="reference" aria-pressed="false">Reference image</button>
      </div>
      <p class="model-setting" data-model-setting></p>
    </div>
    <div class="model-stage" data-model-stage>
      <div data-model-host></div>
      <figure class="model-poster" data-model-poster hidden><img alt="" decoding="async" data-model-poster-image><figcaption>Product reference image</figcaption></figure>
      <template data-model-template>
        <model-viewer camera-controls touch-action="pan-y" tone-mapping="neutral" shadow-intensity=".85" shadow-softness=".72" animation-crossfade-duration="0" interaction-prompt="none"></model-viewer>
      </template>
    </div>
    <div class="model-dialog-foot">
      <p class="model-status" role="status" data-model-status></p>
      <div class="model-controls" role="group" aria-label="Model controls" data-model-controls hidden>
        <button class="button button-primary" type="button" data-model-opening hidden>Open door</button>
        <button class="button button-secondary" type="button" data-model-camera="front">Front</button>
        <button class="button button-secondary" type="button" data-model-camera="angle">Angle</button>
        <button class="button button-secondary" type="button" data-model-camera="side">Side</button>
        <button class="button button-secondary" type="button" data-model-camera="detail">Close-up</button>
        <label class="model-light">Lighting
          <select data-model-light>
            <option value="overcast">Overcast sky</option>
            <option value="morning">Morning sun</option>
            <option value="window">Studio window</option>
            <option value="evening">Evening courtyard</option>
          </select>
        </label>
      </div>
      <details class="model-config" data-config><summary>Configure for a project quote</summary>
      <p>Explore the door on its own. Display dimensions are estimates. The factory will confirm your requested size, finish and hardware.</p>
      <form data-config-form><div class="config-grid">
      <label>Width (mm)<input type="number" name="width" min="100" max="10000" step="1"></label>
      <label>Height (mm)<input type="number" name="height" min="100" max="10000" step="1"></label>
      <label>Surface finish<select name="finish">${['Original','Graphite','Bronze','Ivory','Sage','Slate','Walnut'].map(x=>`<option>${x}</option>`).join('')}</select></label>
      <label>Glass appearance<select name="glazing"><option>Original</option><option>Clear</option><option>Textured</option></select></label>
      <label>Pull finish<select name="hardware"><option>Original</option><option>Black</option><option>Bronze</option><option>Stainless</option></select></label>
      <label>Opening layout<select name="hand"><option>Original</option><option>Left</option><option>Right</option></select></label>
      <label>Requested pull model<input name="pull" maxlength="80" placeholder="Product reference or custom"></label>
      <label>Glass build-up requested<select name="buildUp"><option>As shown</option><option>Clear</option><option>Patterned</option><option>Wired</option><option>Insulating glass unit</option></select></label></div>
      <p>FOB price, minimum order and lead time on request for this configuration.</p>
      <button type="submit" class="button button-primary">Add to project brief</button> <a href="/project/">View project brief</a></form></details>
      <div class="model-meta"><p id="door-model-note" data-model-note></p><a data-model-download href="${defaultModel}" download>Download 3D model (.glb · opens in Blender)</a><a data-model-spec href="${productUrl(defaultProduct)}#specifications">Printable specifications</a></div>
    </div>
  </dialog>`;
}

function modelLink(product, className, { detail = false } = {}) {
  const model = models.get(product.code);
  if (!model) return '';
  const reference = leadView(product);
  const href = detail ? model.door.replace('/models/','/models/web/') : `${productUrl(product)}#view-in-3d`;
  return `<a${detail ? ' id="view-in-3d"' : ''} class="${className}" href="${escapeHtml(href)}" data-model-launch
    data-model-slug="${escapeHtml(product.slug)}"
    data-model-setting-photo="${escapeHtml(product.images.find(i=>i.source==='visualization')?.src)}" data-model-setting-alt="${escapeHtml(product.images.find(i=>i.source==='visualization')?.alt)}"
    data-model-door="${model.door.replace('/models/','/models/web/')}" data-model-entrance="${model.entrance.replace('/models/','/models/web/')}" data-model-code="${product.code}"
    data-model-scene-id="${model.setting.id}" data-model-scene-name="${escapeHtml(model.setting.name)}" data-model-interior="${model.setting.interior === true}"
    data-model-name="${escapeHtml(product.name)}" data-model-photo="${escapeHtml(reference.src)}" data-model-photo-alt="${escapeHtml(reference.alt)}"
    aria-label="View in 3D · ${escapeHtml(product.name)}">${boxIcon}View in 3D</a>`;
}

const sizeCache=new Map();
function previewSize({code}){
  if(sizeCache.has(code))return sizeCache.get(code);
  const model=readFileSync(join(output,models.get(code).door.replace('/models/','/models/web/')));
  const gltf=JSON.parse(model.toString('utf8',20,20+model.readUInt32LE(12)));
  const frame=gltf.nodes.find(n=>/Door frame|Fixed dark perimeter frame/i.test(n.name||''));
  const bounds=gltf.nodes.filter(n=>n===frame||n.name==='Fixed glazed sidelights').flatMap(n=>gltf.meshes[n.mesh].primitives).map(prim=>gltf.accessors[prim.attributes.POSITION]);
  const size=axis=>gltf.extras?.previewSizeMM?.[axis] ?? Math.round(1000*(Math.max(...bounds.map(a=>a.max[axis]))-Math.min(...bounds.map(a=>a.min[axis]))));
  const dimensions=size(0)+' × '+size(1);
  sizeCache.set(code,dimensions);
  return dimensions;
}

function card(product, catalogView=false) {
  const photo=catalogView===true&&product.images.find(i=>i.source==='workshop');
  const { name, category, description, images, price, code } = product;
  const lead = leadView(product);
  const setting = models.get(code)?.setting.name ?? '';
  return `<article class="product-card" data-product data-code="${code}" data-source="${imageSourceLabel(lead)}" data-workshop="${product.images.some(i=>i.source==='workshop')}" data-dimensions="${previewSize(product)}" data-description="${escapeHtml(description)}" data-category="${escapeHtml(category)}" data-search="${escapeHtml(`${code} ${category} ${description} ${images[0].alt} ${setting}`)}">
      <a class="card-image" href="${productUrl(product)}" tabindex="-1" aria-hidden="true">${imageTag(lead)}</a>
      ${photo ? `<template class="real-view">${imageTag(photo)}</template>` : ''}
      <div class="card-meta">
        <div class="card-reference"><span class="card-tag">${escapeHtml(category)}</span></div>
        <h3 class="card-title"><a href="${productUrl(product)}">${escapeHtml(name)}</a></h3>${price ? `\n        <p class="card-price">${escapeHtml(price)}</p>` : ''}
        ${modelLink(product, 'model-card-link')}
        <button type="button" class="pick-door" data-save-design value="${product.slug}" data-ref="${code}" hidden>Save</button>
      </div>
    </article>`;
}

function saveDesign(product) {
  return `<button class="button button-primary" type="button" value="${escapeHtml(product.slug)}" data-save-design aria-pressed="false" hidden>Save to project</button>`;
}

function leadView(product) {
  return displayViews(product)[0];
}

function displayViews(product) {
  const clean = product.images.filter(view => view.source !== 'workshop');
  const scene = clean.filter(view => view.source === 'visualization');
  const details = product.images.filter(view => view.source === 'workshop' && /detail|close/i.test(view.alt));
  const crop = '/assets/detail-crops/' + product.code + '.webp';
  if (existsSync(join(output, crop))) details.push({src:crop,alt:product.name+' — workshop surface detail',source:'workshop'});
  const angles = clean.length >= 2 ? [18] : [0,26];
  const studio = angles.map(angle=>({src:'/assets/studio-views/'+product.code+'-'+angle+'.webp',width:640,height:800,source:'studio',alt:product.name+(angle?' at a three-quarter angle':' from the front')+' in the 3D studio'}));
  const main = [...scene,...clean.filter(view => !scene.includes(view))];
  const workshop=product.images.find(i=>i.source==='workshop');
  const still='/assets/product-stills/'+product.code+'.webp';
  const front=workshop || (existsSync(join(output,still))?{src:still,alt:product.code+' — product illustration',source:'illustration',width:1024,height:1536}:null);
  const available = [...(front?[front]:[]),...main,...studio,...details,...product.images.filter(i=>i.source==='workshop')];
  return available.filter((view,i)=>available.findIndex(item=>item.src===view.src)===i);
}

function imageSourceLabel(view) {
  if (view.source === 'illustration') return 'AI-generated product illustration';
  if (view.source === 'studio') return '3D product visualization';
  if (view.source === 'workshop') return 'Workshop photo';
  if (view.source === 'visualization') return 'Architectural visualization';
  return 'Product reference image';
}

function gallery(product, { hero = false } = {}) {
  const views = displayViews(product);
  const lead = views[0];
  return `<figure class="detail-image" data-product-gallery>
    <a class="reference-frame" style="--ref-ratio:${lead.width && lead.height ? lead.width / lead.height : .75}" href="${escapeHtml(lead.src)}" data-gallery-open aria-label="Inspect image of ${escapeHtml(product.name)}">
      ${imageTag(lead, { lazy: !hero, hero, active: true })}
      <span class="image-inspect" aria-hidden="true"><span>+</span> Inspect image</span>
    </a>
    ${views.length > 1 ? `<div class="gallery-thumbs" role="group" aria-label="Product views">${views.map((view, index) => `<button class="gallery-thumb" type="button" aria-pressed="${index === 0}" aria-label="${imageSourceLabel(view)} — ${escapeHtml(view.alt)}" data-gallery-source="${imageSourceLabel(view)}" data-gallery-image="${escapeHtml(view.src)}" data-gallery-alt="${escapeHtml(view.alt)}" hidden>${imageTag({ ...view, alt: '' }, {sizes:'50px'})}</button>`).join('')}</div>` : ''}
    <figcaption class="image-note" data-gallery-caption aria-live="polite">${imageSourceLabel(lead)}</figcaption>
  </figure>`;
}

function visualFacts(product) {
  return (visualDetails[product.code] ?? []).map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('');
}

const studio = `<section class="section container studio-section" id="design-studio" aria-labelledby="studio-title" data-studio>
    <div class="section-heading"><div><p class="eyebrow">Design studio</p><h2 id="studio-title">Find the right design for your entrance</h2><p>Switch between four styles. Open a view to study the shape, finish, and hardware.</p></div></div>
    <div class="studio-options" role="group" aria-label="Explore a door style" data-studio-options hidden>
      ${studioDesigns.map((product, index) => `<button type="button" value="${escapeHtml(product.slug)}" data-studio-option aria-pressed="${index === 0}"><span>${escapeHtml(product.category)}</span><span class="studio-option-code">${escapeHtml(product.code)}</span></button>`).join('')}
    </div>
    <div class="studio-panels">
      ${studioDesigns.map(product => `<article class="studio-panel" data-studio-panel="${escapeHtml(product.slug)}">
        ${gallery(product)}
        <div class="studio-copy">
          <p class="eyebrow">${escapeHtml(product.category)}</p>
          <div class="studio-quote-heading"><h3>${escapeHtml(product.name)}</h3>${quoteLink(product, 'studio', 'button button-whatsapp')}</div>
          <p>${escapeHtml(product.description)}</p>
          <dl class="details-list">${visualFacts(product)}</dl>
          <div class="studio-actions">${saveDesign(product)}${modelLink(product, 'button button-secondary')}<a class="button button-secondary" href="${productUrl(product)}">View design</a></div>
        </div>
      </article>`).join('')}
    </div>
  </section>`;

const workshop = `<section class="workshop-section" id="workshop" aria-labelledby="workshop-title">
    <div class="section container">
      <div class="section-heading" data-motion><div><p class="eyebrow">Workshop footage and photography</p><h2 id="workshop-title">A closer look at the doors</h2><p>Watch the workshop footage, then explore the glazing, relief, and hardware up close.</p></div></div>
      ${clips.length ? `<p class="workshop-hint">Swipe to see more workshop films</p><div class="workshop-videos" data-motion>
        ${clips.map(clip => `<figure class="workshop-video">
          <video controls playsinline preload="none" poster="${escapeHtml(clip.poster.src)}" width="${Number(clip.poster.width)}" height="${Number(clip.poster.height)}" aria-label="${escapeHtml(clip.title)}" aria-describedby="film-${escapeHtml(clip.src.split('/').at(-1).split('.').at(0))}">
            <source src="${escapeHtml(clip.src)}" type="video/mp4">
            <a href="${escapeHtml(clip.src)}">Watch ${escapeHtml(clip.title)}</a>
          </video>
          <figcaption><h3>${escapeHtml(clip.title)}</h3><p id="film-${escapeHtml(clip.src.split('/').at(-1).split('.').at(0))}">${escapeHtml(clip.description)}</p></figcaption>
        </figure>`).join('')}
      </div>` : ''}
      <div class="workshop-grid">
        ${workshopDetails.map(({ code, view, title, caption }) => {
          const product = byCode.get(code);
          const image = code === 'ED-12' ? displayViews(product).find(asset => asset.source === 'workshop') : product?.images[view];
          if (!image) return '';
          return `<a class="workshop-card" href="${productUrl(product)}" data-motion>
            ${imageTag(image, {sizes:'(max-width: 800px) 92vw, 420px'})}<div><span>${escapeHtml(code)}</span><h3>${escapeHtml(title)}</h3><p>${escapeHtml(caption)}</p></div>
          </a>`;
        }).join('')}
      </div>
    </div>
  </section>`;

const featured = site.featured.map(slug => bySlug.get(slug)).filter(Boolean);
const arrivalDoor = byCode.get('ED-03') ?? heroProduct;
const arrivalDoors = [arrivalDoor,byCode.get('ED-01'),byCode.get('ED-39')];
const lenses = ['Sunlit courtyard','Modern villa','Palace at dusk'];
const arrivalPhoto = (p,i) => {
  const file='/assets/hero/'+p.code.toLowerCase();
  for(const size of ['small','medium','wide'])if(!existsSync(join(output,file+'-'+size+'.webp')))throw Error('Missing scene for '+p.code);
  const deferred = i ? "data-" : "";
  return `<div class="splide__slide" data-scene="${p.code}">
    <picture>
      <source media="(min-width: 500px) and (max-width: 760px) and (orientation: landscape)" ${deferred}srcset="${file}-medium.webp">
      <source media="(max-width: 760px)" ${deferred}srcset="${file}-small.webp">
      <source media="(max-width: 1240px)" ${deferred}srcset="${file}-medium.webp">
      <img ${deferred}src="${file}-wide.webp" width="1774" height="887" alt="Architectural visualization of ${escapeHtml(p.name)}" ${i?'fetchpriority="low" loading="lazy"':'fetchpriority="high"'} decoding="async">
    </picture>
  </div>`;
};
const cameraIcon='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 7h5l1.5-3h7L17 7h5v13H2Z"/><circle cx="12" cy="13" r="4"/></svg>';
function arrivalCaption(p,i) {
  const shots=p.images.filter(image=>image.source==='workshop');
  const extra=shots.length?shots:p.images;
  return `<div class="salon-caption" data-for="${p.code}" ${i?'hidden':''}>
    <div class="salon-id"><small>Architectural visualization</small><a href="${productUrl(p)}">${escapeHtml(p.name)}</a></div>
    <div class="salon-tools">
      <div class="salon-source" data-scene-gallery>
        <a href="${escapeHtml(extra[0].src)}" data-gallery-open title="${shots.length?'Workshop photo':'Original visualization'}" aria-label="${shots.length?'Workshop photo':'Original visualization'} · ${p.code}">${cameraIcon}<span>${shots.length?'Workshop photo':'Original view'}</span>
        </a>
        ${extra.map(im=>`<span data-scene-image="${escapeHtml(im.src)}" data-alt="${escapeHtml(im.alt)}" data-source="${imageSourceLabel(im)}" hidden></span>`).join('')}
      </div>
      ${modelLink(p,'exhibit-model')}
    </div>
  </div>`;
}
const groups=JSON.parse(readFileSync(join(root,'series.json'),'utf8').replace(/^\uFEFF/,''));
const bySeries={
  GD:[2,3,11,17,26,30,41,48],
  WGED:[14,23,24,27,28,37,42,44,50],
  DED:[2,3,4,5,6,7,8,11,13,15,16,17,19,21,22,24,25,26,28,30,32,34,35,36,37,38,39,41,42,43,46,50],
  MMD:[1,9,10,12,14,15,16,18,20,27,28,29,31,33,40,42,44,45,47,48,49,50]
};
const membership=new Map(products.map(p=>[p.code,Object.keys(bySeries).filter(k=>bySeries[k].includes(Number(p.code.slice(3))))]));
for(const [code,list] of membership)if(!list.length)throw Error('Missing series for '+code);
const inGroup=g=>products.filter(p=>membership.get(p.code).includes(g.prefix));
const navModels={OPD:'49',MMD:'02',DED:'14',GD:'01',WGED:'03',CKS:'43',GZL:'03'};
function menuImage(g){
  const src='/assets/pivot/'+g.prefix+'-'+navModels[g.prefix]+'L-thumb.webp';
  if(!existsSync(join(output,src)))throw Error('Missing navigation image '+src);
  return src;
}
const seriesPath=g=>'/series/'+g.prefix.toLowerCase()+'/';
const modelLinks=`<template id="model-links">${pivotItems.map(p=>`<a data-number="${p.code}" href="${p.url}"></a>`).join('')}${products.map(p=>`<a data-number="${p.code}" href="${productUrl(p)}"></a>`).join('')}</template>`;
function seriesGallery(g){
  const items=inGroup(g);
  if(!items.length)return '';
  return `<section class="catalog series-designs" id="designs">
    <div class="series-head"><div><p class="eyebrow">${g.prefix} / Door series</p><h1>${escapeHtml(g.name)}</h1></div><a class="button button-secondary" href="#configure">Request a Project Quote</a></div>
    <!--collection-->
    <h2>ED designs</h2>
    <div class="catalog-tools" data-catalog-tools hidden>
      <div class="filters" role="group" aria-label="Filter by style">
        ${['All designs', ...new Set(items.map(p=>p.category))].map((label, index) => `<button class="filter" type="button" data-filter="${index ? escapeHtml(label) : ''}" aria-pressed="${index ? 'false' : 'true'}">${escapeHtml(label)}</button>`).join('\n        ')}
      </div>
      <label class="catalog-search"><span class="visually-hidden">Search designs, reference numbers, or settings</span><input type="search" placeholder="Search by model or style, e.g. ED-03" data-search-input></label>
    </div>
    <div class="selection-tools"><p class="result-count" data-result-count role="status">${items.length} designs</p>
      <label hidden data-photo-label><input type="checkbox" data-photos> Workshop photos</label>
    </div>
    <template id="comparison-references">${products.filter(p=>!items.includes(p)).map(p=>`<article data-ref-slug="${p.slug}" data-code="${p.code}" data-workshop="${p.images.some(i=>i.source==='workshop')}" data-source="${imageSourceLabel(leadView(p))}" data-category="${escapeHtml(p.category)}" data-dimensions="${previewSize(p)}" data-description="${escapeHtml(p.description)}"><div class="card-image">${imageTag(leadView(p))}</div><div class="card-title"><a href="${productUrl(p)}">${escapeHtml(p.name)}</a></div></article>`).join('')}</template>
    <aside class="selection-bar" hidden aria-label="Your project">
      <button type="button" data-review aria-haspopup="dialog">Review saved</button><a href="/project/">Project quote →</a>
    </aside>
    <dialog class="design-review" aria-labelledby="review-name">
      <header><h2 id="review-name">Compare saved doors</h2><form method="dialog"><button aria-label="Close comparison">×</button></form></header>
      <div class="pair"></div>
      <footer><p>3D sizes are illustrative. Confirm your opening before ordering.</p><a href="/project/">Quote saved doors →</a></footer>
    </dialog>
    <h2 class="visually-hidden">Door designs</h2>
    <div class="product-grid" data-catalog-grid>${items.map(product=>card(product,true)).join('\n')}</div>
    <div class="catalog-more" data-catalog-more hidden><button class="button button-secondary" type="button">Show more designs</button></div>
    <div class="empty-state" data-empty-state hidden><p>No designs match your search.</p><button class="button button-secondary" type="button" data-clear-filters>Clear filters</button></div>
  </section>`;
}
const families=seriesPages({groups,menuImage,modelLinks,inGroup,seriesGallery,escapeHtml,whatsappBase,email:site.email,write,layout,hero,siteName:site.name});

const home = `<section class="entry-salon" aria-labelledby="home-title">
    <div class="salon-exhibit splide" aria-label="Featured entry doors">
      <div class="splide__track"><div class="splide__list">${arrivalDoors.map(arrivalPhoto).join('')}</div></div>
      <div class="sunfall" aria-hidden="true"></div>
    </div>
    <div class="salon-layout container">
      <div class="salon-intro">
        <p class="salon-kicker">Wholesale &amp; custom projects</p>
        <h1 id="home-title"><span>Factory-Direct</span> <span>Entry Doors</span> <em>for Dealers and Builders</em></h1>
        <p class="salon-description">Explore ${products.length+pivotItems.length} door designs for your showroom or next project. Send us the model, quantity, and delivery location to discuss wholesale pricing and custom options.</p>
        <div class="salon-actions"><a href="/series/" class="salon-primary">Browse Door Designs</a><a href="/project/" class="salon-secondary">Request a Project Quote</a></div>
      </div>
      <div class="salon-rail">
        <div class="salon-controls" hidden>
          <button class="salon-motion-control" type="button" aria-label="Pause slideshow" title="Pause slideshow"><span aria-hidden="true"></span></button>
          <div role="group" aria-label="Choose featured door" class="salon-picks">${arrivalDoors.map((p,i)=>`<button type="button" aria-label="${p.code} · ${lenses[i]}" aria-pressed="${i===0}" data-pick="${i}"><span>${lenses[i]}</span><i></i></button>`).join('')}</div>
        </div>
        <div class="salon-info" aria-live="off">${arrivalDoors.map(arrivalCaption).join('')}</div>
      </div>
    </div>
  </section>
  ${whatsappQr ? `<aside class="salon-contact" id="contact" aria-label="WhatsApp contact">
    <div class="container"><div class="salon-contact-copy"><p>Discuss a door for your project</p>${whatsappLink(whatsapp.display, whatsappWelcome, 'salon-phone')}${site.email?`<a href="mailto:${escapeHtml(site.email)}">${escapeHtml(site.email)}</a>`:''}</div>
      <a class="salon-contact-qr" href="${escapeHtml(whatsappQr)}" data-qr-open aria-label="Enlarge WhatsApp QR code"><img src="${escapeHtml(whatsappQr)}" width="84" height="84" alt=""><span>WhatsApp QR code</span></a>
    </div>
  </aside>` : ''}

  <section class="container video-lookup" aria-labelledby="lookup-heading">
    <div><p class="eyebrow">Model finder</p><h2 id="lookup-heading">Seen a door in a video?</h2></div>
    <form action="/series/" method="get" data-lookup><label for="lookup-code">Enter the model number from the video</label>
      <div><input id="lookup-code" type="search" name="model" placeholder="e.g. ED-03" maxlength="24" required><button type="submit">Find door →</button></div>
    </form>
    ${modelLinks}
  </section>
  ${families.strip}
  ${studio}
  ${story}
  ${workshop}
  <section class="section container" aria-labelledby="featured-title">
    <div class="section-heading">
      <div><p class="eyebrow">Featured designs</p><h2 id="featured-title">Find your style</h2></div>
      <a class="button button-secondary" href="/series/">Explore all series →</a>
    </div>
    <div class="product-grid">${featured.map(card).join('\n')}</div>
  </section>`;

write('index.html', layout({
  title: `Factory-Direct Entry Doors for Dealers and Builders | ${site.name}`,
  description: `Explore ${products.length+pivotItems.length} door designs and custom options, compare finishes in 3D and request a wholesale quote for your showroom or building project.`,
  path: '/', image: arrivalDoor.images[0], content: home, imageViewer: true, modelViewer: true,
  jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: site.name, url: absoluteUrl('/'),
    publisher: { '@type': 'Organization', '@id': absoluteUrl('/#organization'), name:companyName, alternateName:'MUNAIGE', logo:absoluteUrl('/assets/munaige/logo.png'), foundingDate:'2013', url:absoluteUrl('/'),
      contactPoint:{'@type':'ContactPoint',contactType:'Sales',email:site.email,telephone:whatsapp?.display} } },
}));

// Keep shared links to the retired listing working on static hosts.
write('products/index.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Door series</title><script>location.replace('/series/'+location.search+location.hash)</script><meta http-equiv="refresh" content="0;url=/series/"><a href="/series/">Door series</a></html>`);

for (const product of products) {
  const primary=groups.find(g=>g.prefix===membership.get(product.code)[0]);
  const { name, description, images, category, price, code } = product;
  const path = productUrl(product);
  const matching = products.filter(candidate => candidate !== product && candidate.category === category);
  const relatedProducts = [...matching, ...featured.filter(candidate => candidate !== product && !matching.includes(candidate))].slice(0, 3);
  const paymentMethods = site.payment?.enabled ? (site.payment.methods ?? []) : [];
  const dimensions=previewSize(product);
  const spec = procurement(product, products, dimensions);
  const emailLink = `mailto:${site.email}?subject=${encodeURIComponent(`Door inquiry — ${code}`)}`;
  const details = `<div class="section container detail-section">
      <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><a href="/series/">Door series</a><span aria-hidden="true">/</span><a href="${seriesPath(primary)}">${escapeHtml(primary.name)}</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHtml(name)}</span></nav>
      <article class="product-detail">
        <div class="product-identity">
          <p class="eyebrow">${escapeHtml(category)}</p>
          <h1>${escapeHtml(name)}</h1>
          <div class="product-start">${quoteLink(product, 'product', 'button button-whatsapp')}${modelLink(product, 'button button-secondary', { detail: true })}</div>
        </div>
        ${gallery(product, { hero: true })}
        <div class="detail-copy">
          <p class="detail-description">${escapeHtml(description)}</p>
          <dl class="details-list">
            <div><dt>Design reference</dt><dd>${escapeHtml(code)}</dd></div>
            <div><dt>Style</dt><dd>${escapeHtml(category)}</dd></div>
            ${visualFacts(product)}
            ${price ? `<div><dt>Listed price</dt><dd class="detail-price">${escapeHtml(price)}</dd></div>` : ''}
          </dl>
          ${paymentMethods.length ? `<div class="payment-methods"><h2>Payment information</h2><ul>${paymentMethods.map(method => `<li>${escapeHtml(method)}</li>`).join('')}</ul></div>` : ''}
          <div class="hero-actions detail-actions">
            ${saveDesign(product)}
            ${site.email ? `<a class="button button-primary" href="${escapeHtml(emailLink)}" data-product-email="${escapeHtml(emailLink)}">Inquire by email</a>` : ''}
            <button class="button button-secondary" type="button" data-copy-link hidden>Copy product link</button>
          </div>
          <a href="#specifications">Read specifications</a>
          <p class="visually-hidden" data-share-status role="status"></p>
        </div>
      </article>
    </div>
    <section class="section container product-specs" id="specifications" aria-labelledby="spec-title"><div><p class="eyebrow">${escapeHtml(code)} · Project information</p><h2 id="spec-title">Specifications</h2>
      ${spec.paragraphs.map(text=>`<p>${escapeHtml(text)}</p>`).join('')}
      <p class="procurement-link">For factory size limits, construction, minimum order and dispatch timing, send your opening schedule and destination. <a href="/project/">Prepare a project inquiry</a>.</p>
      <button type="button" class="button button-secondary" data-print-spec>Print or save PDF</button></div>
      <dl class="details-list">${spec.rows.map(([key,value])=>`<div><dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl></section>
    <section class="section container related" aria-labelledby="related-title">
      <div class="section-heading"><h2 id="related-title">Explore other designs</h2><a class="button button-secondary" href="/series/">Explore all series →</a></div>
      <div class="product-grid">${relatedProducts.map(card).join('\n')}</div>
    </section>`;

  write(`products/${product.slug}/index.html`, layout({
    title: `${code} | ${site.name}`, description, path, product, image: leadView(product), content: details, imageViewer: true, modelViewer: true,
    jsonLd: {
      '@context':'https://schema.org', '@graph':[
        {'@type':'Product','@id':absoluteUrl(path)+'#product',name,sku:code,url:absoluteUrl(path),description,category,
        image:displayViews(product).map(view=>absoluteUrl(view.src)),
        additionalProperty:spec.rows.map(([name,value])=>({'@type':'PropertyValue',name,value})),
        ...(price && product.currency && Number.isFinite(Number(price)) && Number(price)>0 ? {
          offers:{'@type':'Offer',url:absoluteUrl(path),price:Number(price),priceCurrency:product.currency,
            seller:{'@id':absoluteUrl('/#organization')}}
        } : {}),
        potentialAction:{'@type':'AskAction',target:absoluteUrl('/project/'),name:'Request a project quote'}},
        {'@type':'BreadcrumbList',itemListElement:[['Home','/'],['Door series','/series/'],[primary.name,seriesPath(primary)],[name,path]].map(([name,url],index)=>({'@type':'ListItem',position:index+1,name,item:absoluteUrl(url)}))}
      ]
    },
  }));
}

const projectBrief = `<section class="section container project-section" aria-labelledby="project-title">
    <div class="section-heading"><div><p class="eyebrow">Factory-direct inquiries</p><h1 id="project-title">Your door project brief</h1><p>Choose your quantities and delivery location to request wholesale pricing or discuss a custom project.</p></div></div>
    <div class="brief-layout">
      <section class="brief-panel" aria-labelledby="saved-title">
        <h2 id="saved-title">Saved designs</h2>
        <div data-brief-empty hidden><p>Save a design from a door series or enter a model number below.</p><a class="button button-secondary" href="/series/">Browse door designs</a></div>
        <form class="quick-model" data-quick hidden><label for="quick-code">Add by model number</label><div><input id="quick-code" placeholder="ED-03 or OPD-01L" maxlength="12" required autocomplete="off"><button type="submit">Add door</button></div><p role="status"></p></form>
        <ul class="brief-list" data-brief-list hidden>
          ${[...products,...pivotItems].map(product => `<li class="brief-item" data-brief-item="${escapeHtml(product.slug)}" data-brief-name="${escapeHtml(product.name)}" data-brief-code="${escapeHtml(product.code)}" data-brief-url="${escapeHtml(absoluteUrl(product.url||productUrl(product)))}" hidden>
            <a href="${product.url||productUrl(product)}">${product.thumb?'<img loading="lazy" alt="" width="70" src="'+product.thumb+'">':imageTag(leadView(product), {sizes:'70px'})}<span>${escapeHtml(product.code)}</span></a>
            <label class="brief-item-quantity">Quantity<input type="text" inputmode="numeric" maxlength="30" placeholder="e.g. 4" aria-label="Quantity for ${escapeHtml(product.code)}" data-item-quantity></label>
            <button type="button" value="${escapeHtml(product.slug)}" data-remove-design aria-label="Remove ${escapeHtml(product.name)}" hidden>Remove</button>
          </li>`).join('')}
        </ul>
        <noscript><p>Enable JavaScript to save designs and create a brief in your browser.</p><a href="/series/">Browse door designs</a></noscript>
        <h2 id="brief-details-title">Project details</h2>
        <form class="brief-form" data-brief-form hidden>
          <label class="brief-wide">Delivery city and country<input name="destination" maxlength="140" placeholder="e.g. Riyadh, Saudi Arabia"></label>
          <label data-total-quantity class="brief-wide">Project-wide quantity<input name="quantity" inputmode="numeric" maxlength="30" placeholder="e.g. 12"></label>
          <fieldset class="brief-wide brief-dimensions"><legend>Opening size <span>(optional)</span></legend>
            <div><label>Opening width<input name="width" type="text" inputmode="decimal" maxlength="24"></label>
            <label>Opening height<input name="height" type="text" inputmode="decimal" maxlength="24"></label>
            <label>Unit<select name="unit"><option value="mm">mm</option><option value="in">in</option></select></label></div>
          </fieldset>
          <label class="brief-wide" data-legacy-opening hidden>Previously saved opening size<input name="opening" maxlength="100"></label>
          <label class="brief-wide">Project name (optional)<input name="project" maxlength="100" placeholder="e.g. Courtyard Residence"></label>
          <label class="brief-wide">Notes (optional)<textarea name="notes" rows="3" maxlength="1200" placeholder="Finish, hardware, or other project requirements"></textarea></label>
        </form>
        <p class="brief-storage" data-brief-storage role="status" hidden></p>
      </section>
      <section class="brief-panel" aria-labelledby="brief-preview-heading">
        <h2 id="brief-preview-heading"><label class="brief-preview-label" for="brief-preview">Your inquiry preview</label></h2>
        <textarea id="brief-preview" class="brief-output" aria-label="Project brief preview" data-brief-output rows="7" readonly hidden></textarea>
        <div class="studio-actions">
          ${whatsappBase ? `<a class="button button-whatsapp" href="${escapeHtml(whatsappBase)}" aria-describedby="brief-send-hint" target="_blank" rel="noopener noreferrer" data-brief-whatsapp>Continue in WhatsApp</a>` : ''}
          <button class="button button-secondary" type="button" data-brief-copy hidden>Copy brief</button>
          <button class="button button-secondary" type="button" data-brief-download hidden>Download text</button>
        </div>
        ${whatsappBase ? '<p id="brief-send-hint">Your brief will open in WhatsApp. Tap Send to share it with our team.</p>' : ''}
        <p class="brief-status" data-brief-status role="status" hidden></p>
        <form id="trade-inquiry" method="post" action="/api/inquiries" enctype="multipart/form-data" class="brief-form formal-inquiry" data-inquiry-form data-recipient="${escapeHtml(site.email)}">
          <div class="brief-wide"><h2>Contact the factory</h2><p>Submit the brief above with a drawing, or send it from your email app to <a href="mailto:${escapeHtml(site.email)}">${escapeHtml(site.email)}</a>.</p></div>
          <label>Company name<input name="company" autocomplete="organization" maxlength="200" required></label>
          <label>Contact name (optional)<input name="contact" autocomplete="name" maxlength="150"></label>
          <label>Business email<input name="email" type="email" autocomplete="email" maxlength="250" required></label>
          <label>Country<input name="country" autocomplete="country-name" maxlength="100" required></label>
          <label class="brief-wide">Delivery port (optional)<input name="port" maxlength="140"></label>
          <label class="brief-wide">Message (optional)<textarea name="message" rows="3" maxlength="1200"></textarea></label>
          <label class="brief-wide">Upload drawing (PDF, DWG or JPG · up to 8 MB)<input type="file" name="drawing" accept=".pdf,.dwg,.jpg,.jpeg"></label>
          <input name="website" type="text" tabindex="-1" autocomplete="off" hidden aria-hidden="true">
          <div class="brief-wide studio-actions"><button type="submit" disabled class="button button-primary">Submit inquiry</button><a class="button button-secondary" data-inquiry-email href="mailto:${escapeHtml(site.email)}">Send inquiry by email</a></div>
          <noscript><p>Use the email link to share your door references and attach your drawings.</p></noscript>
          <p class="brief-wide" role="status" aria-live="polite"></p></form>
      </section>
    </div>
  </section>`;

write('project/index.html', layout({
  title: `Project Brief | ${site.name}`, description: 'Save door designs and create a brief with reference numbers and project details.',
  path: '/project/', image: hero, content: projectBrief, index: false,
}));

const company = companyPages({workshop,whatsappBase,email:site.email,escapeHtml});
for (const page of company) {
  const path='/company/'+page.slug+'/';
  const content = `<article class="container company-page"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <span>Company</span></nav><header><p class="eyebrow">Company</p><h1>${page.title}</h1><p>${page.intro}</p></header><div class="company-body">${page.body}</div></article>`;
  write(path.slice(1)+'index.html',layout({title:page.title+' | '+site.name,description:page.intro,path,image:typeof page.image==="string"?{src:page.image,alt:page.title}:hero,content}));
}
const indexedPaths = ['/', ...families.paths, ...products.map(productUrl), ...company.map(p=>'/company/'+p.slug+'/')];
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexedPaths.map(path => `  <url><loc>${escapeHtml(absoluteUrl(path))}</loc></url>`).join('\n')}\n</urlset>\n`);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`);

console.log(`Built the homepage, series, ${products.length} product pages, project brief, and sitemap.`);
mkdirSync(join(root,'dist/.openai'),{recursive:true});
copyFileSync(join(root,'.openai/hosting.json'),join(root,'dist/.openai/hosting.json'));

await import('./finder.mjs');
