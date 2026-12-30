// Rebake the four captured photographic environments into light web variants.
//
// The originals are 1024x512 Radiance files of roughly 1.5 MB each. A product
// viewer needs their directionality and colour temperature, not their film
// grain. The images are box-filtered in linear light (the RGBE exponent is
// applied first) down to 192x96, which is still enough angular resolution for
// a polished metal reflection but a fraction of the bytes. No tiling is used:
// tiling would leave square patches on the highlight.
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const lightDir = join(here, '../dist/client/assets/light');
const presets = ['overcast', 'morning', 'window', 'evening'];
const budget = 80000;

function readHdr(file) {
  const bytes = readFileSync(file);
  const match = bytes.subarray(0, 1024).toString('latin1').match(/-Y (\d+) \+X (\d+)\n/);
  if (!match) throw new Error(`Unrecognised Radiance header in ${file}`);
  const height = Number(match[1]), width = Number(match[2]);
  let cursor = match.index + match[0].length;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const newRun = bytes[cursor] === 2 && bytes[cursor + 1] === 2 && !(bytes[cursor + 2] & 0x80);
    if (!newRun) throw new Error('Flat Radiance scanlines are not supported');
    cursor += 4;
    for (let channel = 0; channel < 4; channel++) {
      for (let x = 0; x < width;) {
        const count = bytes[cursor++];
        const run = count > 128 ? count - 128 : count;
        const value = count > 128 ? bytes[cursor] : -1;
        for (let k = 0; k < run; k++) pixels[4 * (y * width + x++) + channel] = count > 128 ? value : bytes[cursor++];
        if (count > 128) cursor++;
      }
    }
  }
  return { width, height, pixels };
}

function downsample({ width, height, pixels }, targetW) {
  const targetH = Math.round(targetW * height / width);
  const out = new Uint8Array(targetW * targetH * 4);
  for (let y = 0; y < targetH; y++) {
    const y0 = Math.floor(y * height / targetH), y1 = Math.max(y0 + 1, Math.floor((y + 1) * height / targetH));
    for (let x = 0; x < targetW; x++) {
      const x0 = Math.floor(x * width / targetW), x1 = Math.max(x0 + 1, Math.floor((x + 1) * width / targetW));
      const rgb = [0, 0, 0];
      let weight = 0, samples = 0;
      for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) {
        const i = (sy * width + sx) * 4, exponent = pixels[i + 3];
        samples++;
        if (!exponent) continue;
        const w = 2 ** (exponent - 136);
        for (let c = 0; c < 3; c++) rgb[c] += pixels[i + c] * w;
        weight += w;
      }
      // Divide by the sample count. Accumulating radiance without averaging is
      // how a 4x4 box filter silently multiplies the exposure by sixteen.
      if (samples) for (let c = 0; c < 3; c++) rgb[c] /= samples;
      const peak = Math.max(...rgb);
      const exponent = Math.floor(Math.log2(peak || 1e-6)) + 1;
      const offset = 4 * (y * targetW + x);
      if (peak > 1e-6) {
        for (let c = 0; c < 3; c++) out[offset + c] = Math.min(255, Math.round(rgb[c] * 2 ** (8 - exponent)));
        out[offset + 3] = 128 + exponent;
      }
      if (weight <= 0) out[offset + 3] = 0;
    }
  }
  return { width: targetW, height: targetH, pixels: out };
}

function encodeHdr({ width, height, pixels }) {
  const parts = [Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${height} +X ${width}\n`)];
  for (let y = 0; y < height; y++) {
    const bytes = [2, 2, width >> 8, width & 255];
    for (let c = 0; c < 4; c++) {
      for (let x = 0; x < width;) {
        const value = pixels[4 * (y * width + x) + c];
        let run = 1;
        while (run < 127 && x + run < width && pixels[4 * (y * width + x + run) + c] === value) run++;
        if (run >= 3) {
          bytes.push(run + 128, value);
          x += run;
        } else {
          // Radiance permits literal spans. Do not use a two-byte run for
          // every single pixel in a photographic scanline.
          const pos=bytes.length;
          bytes.push(0);
          while(x<width && bytes[pos]<128){
            const i=4*(y*width+x)+c;
            if(x+2<width && pixels[i]===pixels[i+4] && pixels[i]===pixels[i+8])break;
            bytes[pos]++;bytes.push(pixels[i]);x++;
          }
        }
      }
    }
    parts.push(Buffer.from(bytes));
  }
  return Buffer.concat(parts);
}

let total = 0;
for (const name of presets) {
  const source = readHdr(join(here,"light-source", `${name}.hdr`));
  let output = null, size = 0;
  for (const width of [192, 160, 128]) {
    output = encodeHdr(downsample(source, width));
    size = width;
    if (output.length <= budget) break;
  }
  if (!output || output.length > budget) throw new Error(`${name}: no resolution fits the budget`);
  writeFileSync(join(lightDir, `${name}-web.hdr`), output);
  total += output.length;
  const before = statSync(join(here,"light-source", `${name}.hdr`)).size;
  console.log(`${name.padEnd(9)} ${size}x${size / 2} · ${(before / 1024).toFixed(0)} KB -> ${(output.length / 1024).toFixed(0)} KB`);
}
console.log(`Four presets ${(total / 1024).toFixed(0)} KB total, loaded one at a time`);
