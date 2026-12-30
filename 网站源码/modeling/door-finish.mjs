import jpeg from 'jpeg-js';
// Pane bounds measured on the rectified product photographs. Coordinates run
// from the top left of the full assembly. Radius gives the height of an arch.
const panes = {
  'ED-02': [[.11,.26,.43,.94], [.58,.26,.90,.94]],
  'ED-03': [[.15,.10,.39,.73,.17,'left'], [.63,.10,.85,.73,.17,'right']],
  'ED-11': [[.048,.09,.089,.82], [.22,.085,.425,.82], [.582,.085,.787,.82], [.912,.09,.953,.82]],
  'ED-17': [[.04,.29,.108,.78], [.249,.29,.425,.78], [.586,.29,.75,.78], [.903,.29,.965,.78]],
  'ED-26': [[.128,.081,.395,.92], [.63,.081,.887,.92]],
  'ED-27': [[.072,.05,.238,.965]],
  'ED-30': [[.123,.10,.37,.55], [.59,.10,.82,.55]],
  'ED-41': [[.16,.114,.41,.713], [.61,.114,.86,.713]],
  'ED-48': [[.045,.035,.14,.96], [.872,.035,.954,.96]],
};

export function glazed(code, u, v) {
  return panes[code]?.some(([left,top,right,bottom,arch,side]) => {
    if (u < left || u > right || v < top || v > bottom) return false;
    if (!arch) return true;
    const t = side === 'left' ? (right-u)/(right-left) : (u-left)/(right-left);
    return v > top + arch * (1 - Math.sqrt(Math.max(0,1-t*t)));
  });
}

// Metal values are close to the physical range now that a captured environment
// drives the reflections. A half-metallic paint over a blurred studio probe was
// what made the hardware read as flat plastic.
function surfaceFinish(product) {
  const name = product.name;
  if (/wood-look|walnut|honey|grain/i.test(name)) return { roughness: .58, metal: .04, relief: .36, metalRange: .06 };
  if (/copper|bronze|pewter|silver|gold medallion/i.test(name)) return { roughness: .46, metal: .46, relief: .76, metalRange: .10 };
  if (/relief|sculpted|carved|stepped|raised.panel|faceted/i.test(name)) return { roughness: .52, metal: .33, relief: .75, metalRange: .12 };
  if (/stone|veined/i.test(name)) return { roughness: .40, metal: .02, relief: .28, metalRange: .04 };
  return { roughness: .50, metal: .24, relief: .41, metalRange: .08 };
}

// Separable box blur running through a prefix sum, so the cost stays linear in
// the pixel count no matter how wide the kernel is.
function boxBlur(source, width, height, radius) {
  if (radius < 1) return Float32Array.from(source);
  const rows = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const line = y * width;
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += source[line + Math.min(width - 1, Math.max(0, x))];
    const span = radius * 2 + 1;
    for (let x = 0; x < width; x++) {
      rows[line + x] = sum / span;
      sum -= source[line + Math.min(width - 1, Math.max(0, x - radius))];
      sum += source[line + Math.min(width - 1, Math.max(0, x + radius + 1))];
    }
  }
  const out = new Float32Array(width * height);
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += rows[Math.min(height - 1, Math.max(0, y)) * width + x];
    const span = radius * 2 + 1;
    for (let y = 0; y < height; y++) {
      out[y * width + x] = sum / span;
      sum -= rows[Math.min(height - 1, Math.max(0, y - radius)) * width + x];
      sum += rows[Math.min(height - 1, Math.max(0, y + radius + 1)) * width + x];
    }
  }
  return out;
}

// Build a tangent-space normal map from the mid-frequency band of the photograph
// itself. Broad illumination is divided out first: a shadow is not a groove. The
// output keeps the atlas aspect ratio, because fitting these maps into a square
// stretches one axis of the tangent frame and tilts every highlight.
export function deriveFinishMaps(atlas, product) {
  const finish = surfaceFinish(product);
  const width = Math.min(1024, atlas.width);
  const height = Math.max(1, Math.round(width * atlas.height / atlas.width));
  const count = width * height;
  const luminance = new Float32Array(count);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(atlas.height - 1, Math.floor((y + .5) * atlas.height / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(atlas.width - 1, Math.floor((x + .5) * atlas.width / width));
      const i = (sy * atlas.width + sx) * 4;
      luminance[y * width + x] = (.213 * atlas.data[i] + .715 * atlas.data[i + 1] + .072 * atlas.data[i + 2]) / 255;
    }
  }
  const broad = boxBlur(luminance, width, height, Math.max(3, Math.round(width * .055)));
  const smoothed = boxBlur(luminance, width, height, 1);
  const detail = new Float32Array(count);
  for (let i = 0; i < count; i++) detail[i] = smoothed[i] - broad[i];

  // Robust scale: the 90th percentile of |detail| describes how much texture this
  // photograph actually carries, instead of one hard-coded divisor.
  const sample = Array.from({ length: 4096 }, (_, n) => Math.abs(detail[Math.floor(n * count / 4096)])).sort((a, b) => a - b);
  const scale = Math.max(.004, sample[Math.floor(sample.length * .9)]);
  const relief = finish.relief;

  const normal = Buffer.alloc(count * 4, 255);
  const packed = Buffer.alloc(count * 4, 255);
  const occlusion = Buffer.alloc(count * 4, 255);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x, offset = i * 4;
      const glass = glazed(product.code, (x + .5) / width, (y + .5) / height);
      const at = (px, py) => detail[Math.min(height - 1, Math.max(0, py)) * width + Math.min(width - 1, Math.max(0, px))];
      const dhdx = (at(x + 1, y) - at(x - 1, y)) / (2 * scale);
      const dhdy = (at(x, y + 1) - at(x, y - 1)) / (2 * scale);
      const strength = glass ? .35 : 3.4 + relief * 3.2;
      let nx = -dhdx * strength, ny = dhdy * strength;
      const length = Math.hypot(nx, ny, 1);
      nx /= length; ny /= length;
      normal[offset] = Math.round(127.5 * (1 + nx));
      normal[offset + 1] = Math.round(127.5 * (1 + ny));
      normal[offset + 2] = Math.round(127.5 * (1 + 1 / length));

      // Cavities darken, crests stay open. The floor is 0.6, not 0.97: a relief
      // that barely self-shadows reads as a photograph glued to a slab.
      const cavity = Math.min(1, Math.max(0, detail[i] / scale));
      occlusion[offset] = occlusion[offset + 1] = occlusion[offset + 2] =
        Math.round(255 * (glass ? .97 : Math.min(1, Math.max(.6, 1 - .42 * Math.max(0, -cavity)))));

      const grain = Math.min(.12, Math.abs(cavity) * .09);
      const base = glass ? .12 : finish.roughness;
      packed[offset] = 255;
      packed[offset + 1] = Math.round(255 * Math.min(1, Math.max(.05, base + grain + (glass ? 0 : .035 * cavity))));
      packed[offset + 2] = Math.round(255 * Math.min(1, Math.max(0, glass ? 0 : finish.metal + finish.metalRange * cavity)));
    }
  }
  // Raw pixels out: prepareSurface encodes each channel exactly once. Encoding
  // here and re-encoding there cost a second generation of JPEG artefacts on the
  // one map where banding is most visible.
  return {
    normal: { width, height, data: normal, channels: 4 },
    packed: { width, height, data: packed, channels: 4 },
    occlusion: { width, height, data: occlusion, channels: 4 },
    scale,
  };
}
