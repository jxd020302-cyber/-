import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jpeg from 'jpeg-js';

// Display-study proportions estimated from the April 23 workshop photos.
// Values are illustrative model units, not measurements or production drawings.
// +Y is up; +Z is the decorative exterior. Leaf nodes rotate around their jambs.
const params = {
  width: 1.43,
  height: 2.48,
  jamb: 0.039,
  frameDepth: 0.115,
  leafDepth: 0.062,
  bottomClearance: 0.022,
  seamGap: 0.009,
  mainLeafShare: 0.72,
  fanHeight: 0.47,
  fanRadius: 0.237,
  fanInnerRadius: 0.123,
  radialLineCount: 320,
  reliefRise: 0.0015,
  openAngle: Math.PI / 3,
};

const palette = {
  frame: ['#272423', .54, .36],
  frameRim: ['#46403a', .49, .40],
  leafEdge: ['#514139', .51, .37],
  bronze: ['#775d50', .60, .38],
  ridges: ['#9a7a6c', .51, .41],
  ridgeShade: ['#84675b', .58, .40],
  back: ['#524034', .69, .23],
  fanBase: ['#393b37', .53, .53],
  fanGreen: ['#8ea99f', .51, .49],
  fanLight: ['#aec0b6', .46, .47],
  fanDark: ['#6c8279', .52, .48],
  lock: ['#27282a', .50, .36],
  lockRim: ['#858780', .48, .67],
};
const linear = byte => {
  const channel = byte / 255;
  return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
};
const document = {
  asset: { version: '2.0', generator: 'ED-13 procedural visual study' },
  scene: 0,
  scenes: [{ name: 'ED-13 Bronze Fan-Pull Double Door', nodes: [] }],
  nodes: [],
  meshes: [],
  materials: Object.entries(palette).map(([name, [hex, roughnessFactor, metallicFactor]]) => ({
    name,
    pbrMetallicRoughness: {
      baseColorFactor: [...hex.slice(1).match(/../g).map(pair => linear(parseInt(pair, 16))), 1],
      metallicFactor,
      roughnessFactor,
    },
  })),
  bufferViews: [],
  accessors: [],
  buffers: [{ byteLength: 0 }],
  animations: [],
  extras: {
    product: 'ED-13 Bronze Fan-Pull Double Door',
    reference: '2026-04-23 workshop stills, front, pull detail, and open main leaf',
    proportions: 'Illustrative display geometry. Dimensions, material composition, and hardware specifications are unverified.',
  },
};
const materialIndices = new Map(document.materials.map(({ name }, index) => [name, index]));
const vertexChunks = [];
let bytes = 0;

// Rectify the workshop photo to the metal substrate. The measured fan center
// anchors the two pieces of the photo to the hingeable leaves. Under the
// projected fan, continue the reference grain along its existing radial lines.
const original = jpeg.decode(readFileSync(new URL('../dist/client/assets/doors/bronze-fan-pull-double-door.jpg', import.meta.url)));
const surface = { width: 720, height: 1272, data: Buffer.alloc(720*1272*4, 255) };
const fanU = (.039 + (params.width - .078)*params.mainLeafShare) / params.width;
const fanV = 1 - params.fanHeight;
for (let y = 0; y < surface.height; y++) for (let x = 0; x < surface.width; x++) {
  let u = (x+.5)/surface.width, v = (y+.5)/surface.height;
  const dx = (u-fanU)*params.width, dy = (fanV-v)*params.height;
  const radius = Math.hypot(dx,dy);
  if (dy > -.05 && radius < .27) {
    const extension = .27 + radius*.31;
    u = fanU + dx / Math.max(radius,.00001) * extension / params.width;
    v = fanV - dy / Math.max(radius,.00001) * extension / params.height;
  }
  const left = .052+v*.009, right = .924+v*.055, seam = .677+v*.046;
  const srcU = u < fanU ? left+(seam-left)*u/fanU : seam+(right-seam)*(u-fanU)/(1-fanU);
  const srcV = v < fanV ? .017+(.497-.017)*v/fanV : .497+(.953-.497)*(v-fanV)/(1-fanV);
  const sx = Math.min(original.width-1, Math.max(0, Math.round(srcU*(original.width-1))));
  const sy = Math.min(original.height-1, Math.max(0, Math.round(srcV*(original.height-1))));
  const from = (sy*original.width+sx)*4, to = (y*surface.width+x)*4;
  surface.data.set(original.data.subarray(from,from+4), to);
}
const substrate = jpeg.encode(surface,89).data;
document.bufferViews.push({ buffer: 0, byteOffset: 0, byteLength: substrate.length });
vertexChunks.push(substrate, Buffer.alloc((4-substrate.length%4)%4));
bytes = Math.ceil(substrate.length/4)*4;
document.images = [{ mimeType: 'image/jpeg', bufferView: 0 }];
document.samplers = [{ magFilter:9729, minFilter:9987, wrapS:33071, wrapT:33071 }];
document.textures = [{ sampler:0, source:0 }];
const photographed = new Set(['bronze','ridges','ridgeShade']);
for (const key of photographed) {
  const pbr = document.materials[materialIndices.get(key)].pbrMetallicRoughness;
  pbr.baseColorTexture = { index:0 };
  pbr.baseColorFactor = [1,1,1,1];
}

function addFloats(data, type, target, withBounds = false) {
  const widths = { SCALAR: 1, VEC2:2, VEC3: 3, VEC4: 4 };
  const width = widths[type];
  const values = Float32Array.from(data);
  const chunk = Buffer.from(values.buffer, values.byteOffset, values.byteLength);
  const viewIndex = document.bufferViews.length;
  const view = { buffer: 0, byteOffset: bytes, byteLength: chunk.length };
  if (target) view.target = target;
  document.bufferViews.push(view);
  vertexChunks.push(chunk);
  bytes += chunk.length;

  const accessorIndex = document.accessors.length;
  const accessor = { bufferView: viewIndex, componentType: 5126, count: values.length / width, type };
  if (withBounds) {
    accessor.min = Array(width).fill(Infinity);
    accessor.max = Array(width).fill(-Infinity);
    values.forEach((value, index) => {
      const coordinate = index % width;
      accessor.min[coordinate] = Math.min(accessor.min[coordinate], value);
      accessor.max[coordinate] = Math.max(accessor.max[coordinate], value);
    });
  }
  document.accessors.push(accessor);
  return accessorIndex;
}

class Shape {
  constructor(pivotX = 0, pivotZ = 0) {
    this.pivotX = pivotX;
    this.pivotZ = pivotZ;
    this.byMaterial = new Map();
  }

  triangle(material, a, b, c) {
    const [ux, uy, uz] = b.map((component, axis) => component - a[axis]);
    const [vx, vy, vz] = c.map((component, axis) => component - a[axis]);
    const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const length = Math.hypot(...normal);
    if (length < 1e-12) return;
    if (!this.byMaterial.has(material)) this.byMaterial.set(material, { positions: [], normals: [], uv: [] });
    const { positions, normals, uv } = this.byMaterial.get(material);
    const unitNormal = normal.map(component => component / length);
    for (const [x, y, z] of [a, b, c]) {
      positions.push(x - this.pivotX, y, z - this.pivotZ);
      normals.push(...unitNormal);
      if (photographed.has(material)) uv.push(.5 + x/params.width, 1 - y/params.height);
    }
  }

  quad(material, a, b, c, d) {
    this.triangle(material, a, b, c);
    this.triangle(material, a, c, d);
  }

  box(material, x0, x1, y0, y1, z0, z1, front = material, back = material) {
    const a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y1, z0], d = [x0, y1, z0];
    const e = [x0, y0, z1], f = [x1, y0, z1], g = [x1, y1, z1], h = [x0, y1, z1];
    this.quad(front, e, f, g, h);
    this.quad(back, b, a, d, c);
    this.quad(material, a, e, h, d);
    this.quad(material, f, b, c, g);
    this.quad(material, h, g, c, d);
    this.quad(material, a, b, f, e);
  }

  sector(material, cx, cy, inner, outer, from, to, z0, z1, steps) {
    const point = (radius, angle, z) => [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle), z];
    for (let index = 0; index < steps; index += 1) {
      const a = from + (to - from) * index / steps;
      const b = from + (to - from) * (index + 1) / steps;
      const ia0 = point(inner, a, z0), ib0 = point(inner, b, z0);
      const oa0 = point(outer, a, z0), ob0 = point(outer, b, z0);
      const ia1 = point(inner, a, z1), ib1 = point(inner, b, z1);
      const oa1 = point(outer, a, z1), ob1 = point(outer, b, z1);
      this.quad(material, ia1, oa1, ob1, ib1);
      this.quad(material, oa0, ia0, ib0, ob0);
      this.quad(material, oa0, ob0, ob1, oa1);
      this.quad(material, ib0, ia0, ia1, ib1);
      if (index === 0) this.quad(material, ia0, oa0, oa1, ia1);
      if (index === steps - 1) this.quad(material, ob0, ib0, ib1, ob1);
    }
  }

  finish(name) {
    const primitives = [...this.byMaterial].map(([material, { positions, normals, uv }]) => ({
      attributes: { POSITION: addFloats(positions, 'VEC3', 34962, true), NORMAL: addFloats(normals, 'VEC3', 34962),
        ...(uv.length ? { TEXCOORD_0:addFloats(uv,'VEC2',34962) } : {}) },
      material: materialIndices.get(material),
      mode: 4,
    }));
    return document.meshes.push({ name, primitives }) - 1;
  }
}

function addNode(name, attributes = {}) {
  return document.nodes.push({ name, ...attributes }) - 1;
}

const {
  width, height, jamb, frameDepth, leafDepth, bottomClearance, seamGap, mainLeafShare,
  fanHeight, fanRadius, fanInnerRadius, radialLineCount, reliefRise, openAngle,
} = params;
const halfWidth = width / 2;
const leftInner = -halfWidth + jamb;
const rightInner = halfWidth - jamb;
const seam = leftInner + (rightInner - leftInner) * mainLeafShare;
const top = height - jamb - .006;
const face = leafDepth / 2;
const rear = -leafDepth / 2;
const pullY = height * fanHeight;
const frameFront = frameDepth / 2;
const frameBack = -frameDepth / 2;

const frame = new Shape();
frame.box('frame', -halfWidth, leftInner, 0, height, frameBack, frameFront);
frame.box('frame', rightInner, halfWidth, 0, height, frameBack, frameFront);
frame.box('frame', leftInner, rightInner, height - jamb, height, frameBack, frameFront);
frame.box('frame', leftInner, rightInner, 0, .014, frameBack, frameFront - .005);
frame.box('frameRim', -halfWidth + .007, -halfWidth + .017, 0, height, frameFront, frameFront + .004);
frame.box('frameRim', halfWidth - .017, halfWidth - .007, 0, height, frameFront, frameFront + .004);
frame.box('frameRim', -halfWidth + .017, halfWidth - .017, height - .017, height - .007, frameFront, frameFront + .004);
document.scenes[0].nodes.push(addNode('Fixed dark perimeter frame', { mesh: frame.finish('Frame profiles and threshold') }));

function addRelief(shape, left, right, wideLeaf) {
  const margin = .006;
  const segments = 4;
  for (let index = 0; index < radialLineCount; index += 1) {
    const angle = (index + .43) * Math.PI * 2 / radialLineCount;
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    if ((x < 0) !== wideLeaf) continue;
    const toSide = (x < 0 ? left + margin - seam : right - margin - seam) / x;
    const toEnd = (y < 0 ? bottomClearance + margin - pullY : top - margin - pullY) / y;
    const stop = Math.min(toSide, toEnd);
    const start = Math.max(.044 + (index % 5) * .0015, (seamGap / 2 + margin) / Math.abs(x));
    if (stop <= start) continue;

    const lineWidth = .00068 + (index % 6) * .00015;
    const lineHeight = reliefRise * (.65 + (index % 7) * .082);
    const material = index % 4 ? 'ridges' : 'ridgeShade';
    const crossSection = fraction => {
      const distance = start + (stop - start) * fraction;
      const wave = Math.sin(fraction * Math.PI * 2 + index * 1.63) * .00115;
      const centerX = seam + distance * x - wave * y;
      const centerY = pullY + distance * y + wave * x;
      const tip = face + lineHeight * (.6 + .4 * Math.sin(fraction * Math.PI));
      return [
        [centerX + y * lineWidth, centerY - x * lineWidth, face],
        [centerX, centerY, tip],
        [centerX - y * lineWidth, centerY + x * lineWidth, face],
      ];
    };
    for (let step = 0; step < segments; step += 1) {
      const a = crossSection(step / segments);
      const b = crossSection((step + 1) / segments);
      shape.quad(material, a[0], b[0], b[1], a[1]);
      shape.quad(material, a[1], b[1], b[2], a[2]);
    }
  }
}

function addFan(shape, wideLeaf) {
  const boundary = Math.asin((seamGap / 2 + .004) / fanInnerRadius);
  const lower = wideLeaf ? Math.PI / 2 + boundary : -.015;
  const upper = wideLeaf ? Math.PI + .015 : Math.PI / 2 - boundary;
  const segmentCount = 6;
  const patina = ['fanGreen', 'fanLight', 'fanGreen', 'fanDark', 'fanLight', 'fanGreen'];
  const side = wideLeaf ? -1 : 1;
  for (const [offset, y] of [[.101, .129], [.167, .072]]) {
    const x = seam + side * offset * fanRadius / .237;
    const mountY = pullY + y * fanRadius / .237;
    shape.box('fanBase', x - .010, x + .010, mountY - .010, mountY + .010, face, face + .023);
  }
  shape.sector('fanBase', seam, pullY, fanInnerRadius - .008, fanRadius + .003, lower, upper, face + .016, face + .031, 28);
  for (let index = 0; index < segmentCount; index += 1) {
    const a = lower + (upper - lower) * index / segmentCount + .012;
    const b = lower + (upper - lower) * (index + 1) / segmentCount - .012;
    const outer = fanRadius - (index % 3) * .0013;
    shape.sector(patina[(index + (wideLeaf ? 1 : 0)) % patina.length], seam, pullY, fanInnerRadius, outer, a, b,
      face + .029, face + .048, 6);
  }
}

function addLeaf(wideLeaf) {
  const left = wideLeaf ? leftInner + .005 : seam + seamGap / 2;
  const right = wideLeaf ? seam - seamGap / 2 : rightInner - .005;
  const pivotX = wideLeaf ? left : right;
  const pivotZ = face + .005;
  const name = wideLeaf ? 'Wide active leaf' : 'Narrow companion leaf';
  const slab = new Shape(pivotX, pivotZ);
  slab.box('leafEdge', left, right, bottomClearance, top, rear, face, 'bronze', 'back');
  const backRim = .007;
  slab.box('leafEdge', left, left + backRim, bottomClearance, top, rear - .001, rear);
  slab.box('leafEdge', right - backRim, right, bottomClearance, top, rear - .001, rear);
  addRelief(slab, left, right, wideLeaf);

  const hardware = new Shape(pivotX, pivotZ);
  addFan(hardware, wideLeaf);
  if (wideLeaf) {
    const lockX = seam - .105;
    const lockY = pullY - .052;
    hardware.sector('lockRim', lockX, lockY, 0, .010, 0, 2 * Math.PI, face + .001, face + .008, 16);
    hardware.box('lock', lockX - .0011, lockX + .0011, lockY - .004, lockY + .003, face + .008, face + .0087);
    hardware.box('lock', right - .072, right - .030, pullY - .17, pullY + .055, rear - .013, rear);
    hardware.box('lockRim', right - .063, right - .044, pullY - .161, pullY - .078, rear - .027, rear - .013);
    hardware.box('lock', right - .003, right, pullY - .10, pullY + .020, rear + .011, face - .012);
  }
  const children = [
    addNode(name + ' slab and radial relief', { mesh: slab.finish(name + ' slab and radial relief') }),
    addNode(name + ' fan pull and hardware', { mesh: hardware.finish(name + ' fan pull and hardware') }),
  ];
  const node = addNode(name + ' pivot', { children, translation: [pivotX, 0, pivotZ] });
  document.scenes[0].nodes.push(node);
  return node;
}

const wideLeaf = addLeaf(true);
addLeaf(false);

// The supplied workshop images prove motion of the wide leaf. The second leaf
// remains a separate editable pivot but is not animated based on those images.
const keyTimes = addFloats([0, .45, 1.75, 2.45, 3.65, 4], 'SCALAR', undefined, true);
const quaternion = angle => [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)];
const keyRotations = addFloats([0, 0, -openAngle, -openAngle, 0, 0].flatMap(quaternion), 'VEC4');
document.animations.push({
  name: 'Open main leaf',
  channels: [{ sampler: 0, target: { node: wideLeaf, path: 'rotation' } }],
  samplers: [{ input: keyTimes, output: keyRotations, interpolation: 'LINEAR' }],
});

document.buffers[0].byteLength = bytes;
const json = Buffer.from(JSON.stringify(document), 'utf8');
const paddedJson = Buffer.alloc(Math.ceil(json.length / 4) * 4, 0x20);
json.copy(paddedJson);
const bin = Buffer.concat(vertexChunks);
const glb = Buffer.alloc(12 + 8 + paddedJson.byteLength + 8 + bin.byteLength);
glb.writeUInt32LE(0x46546c67, 0);
glb.writeUInt32LE(2, 4);
glb.writeUInt32LE(glb.byteLength, 8);
glb.writeUInt32LE(paddedJson.byteLength, 12);
glb.writeUInt32LE(0x4e4f534a, 16);
paddedJson.copy(glb, 20);
const binHeader = 20 + paddedJson.byteLength;
glb.writeUInt32LE(bin.byteLength, binHeader);
glb.writeUInt32LE(0x004e4942, binHeader + 4);
bin.copy(glb, binHeader + 8);
const path = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../dist/client/assets/models/ed-13-study.glb', import.meta.url));
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, glb);
const triangleCount = document.meshes.flatMap(mesh => mesh.primitives)
  .reduce((sum, primitive) => sum + document.accessors[primitive.attributes.POSITION].count / 3, 0);
console.log(JSON.stringify({
  path,
  bytes: glb.byteLength,
  nodes: document.nodes.length,
  meshes: document.meshes.length,
  triangles: triangleCount,
  animations: document.animations.map(({ name }) => name),
}));

