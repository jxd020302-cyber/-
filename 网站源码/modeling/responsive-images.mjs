import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../dist/client/', import.meta.url));
const output = join(root, 'assets', 'previews');
mkdirSync(output, { recursive: true });
const site = JSON.parse(readFileSync(new URL('../site.json', import.meta.url), 'utf8'));
const images = new Set(site.products.flatMap(product => product.images.map(image => image.src)));
const files = new Set();
for (const product of site.products) {
  const angles = product.images.filter(view => view.source !== 'workshop').length >= 2 ? [18] : [0, 26];
  for (const angle of angles) images.add('/assets/studio-views/' + product.code + '-' + angle + '.webp');
}
for (const image of images) {
  const input = sharp(join(root, image));
  const {width} = await input.metadata();
  const stem = basename(image, extname(image));
  const widths = image.endsWith('.webp') ? [112, 360] : [112, 360, 640, 900];
  for (const size of widths) {
    if (width < size) continue;
    const file = stem + '-' + size + '.webp';
    if (files.has(file)) throw Error('Conflicting preview name ' + file);
    files.add(file);
    await input.clone().resize({width:size}).webp({quality:size === 112 ? 74 : 83}).toFile(join(output,file));
  }
}
console.log('Generated', files.size, 'responsive previews from', images.size, 'door views.');
