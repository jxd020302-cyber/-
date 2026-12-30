const epsilon = 1e-8;
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const srgbToLinear = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;

class Model {
  constructor(base) {
    this.chunks = [];
    this.bytes = 0;
    this.textures = new Map();
    if (base) {
      const end = 20 + base.readUInt32LE(12);
      this.doc = JSON.parse(base.toString('utf8', 20, end));
      const binary = base.subarray(end + 8, end + 8 + this.doc.buffers[0].byteLength);
      this.chunks.push(binary);
      this.bytes = binary.byteLength;
    } else {
      this.doc = {
        asset: { version: '2.0', generator: 'Architectural Entry Doors photo-based models' },
        scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [],
        accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
      };
    }
  }

  addBuffer(data, target) {
    const padding = (4 - this.bytes % 4) % 4;
    if (padding) this.chunks.push(Buffer.alloc(padding));
    const byteOffset = this.bytes + padding;
    const view = { buffer: 0, byteOffset, byteLength: data.byteLength };
    if (target) view.target = target;
    this.chunks.push(data);
    this.bytes = byteOffset + data.byteLength;
    return this.doc.bufferViews.push(view) - 1;
  }

  addAccessor(values, components, bounds = false) {
    const floats = new Float32Array(values);
    const view = this.addBuffer(Buffer.from(floats.buffer), 34962);
    const entry = { bufferView: view, componentType: 5126, count: floats.length / components, type: `VEC${components}` };
    if (bounds) {
      entry.min = Array(components).fill(Infinity);
      entry.max = Array(components).fill(-Infinity);
      for (let index = 0; index < floats.length; index++) {
        const axis = index % components;
        entry.min[axis] = Math.min(entry.min[axis], floats[index]);
        entry.max[axis] = Math.max(entry.max[axis], floats[index]);
      }
    }
    return this.doc.accessors.push(entry) - 1;
  }

  material(name, color, roughness = .8) {
    const baseColorFactor = [...color.map(channel => srgbToLinear(channel / 255)), 1];
    return this.doc.materials.push({ name, pbrMetallicRoughness: { baseColorFactor, roughnessFactor: roughness, metallicFactor: 0 } }) - 1;
  }

  texture(bytes, repeat = false) {
    if (this.textures.has(bytes)) return this.textures.get(bytes);
    this.doc.images ??= [];
    this.doc.samplers ??= [];
    this.doc.textures ??= [];
    const wrap = repeat ? 10497 : 33071;
    let sampler = this.doc.samplers.findIndex(entry => entry.magFilter === 9729 && entry.minFilter === 9987 && entry.wrapS === wrap && entry.wrapT === wrap);
    if (sampler < 0) sampler = this.doc.samplers.push({ magFilter: 9729, minFilter: 9987, wrapS: wrap, wrapT: wrap }) - 1;
    const source = this.doc.images.push({ bufferView: this.addBuffer(bytes), mimeType: 'image/jpeg' }) - 1;
    const index = this.doc.textures.push({ sampler, source }) - 1;
    this.textures.set(bytes, index);
    return index;
  }

  photoMaterial(bytes, maps) {
    const index = this.texture(bytes);
    return this.doc.materials.push({ name: 'Exterior relief finish', occlusionTexture:{index:this.texture(maps.occlusion),strength:.88}, normalTexture: { index: this.texture(maps.normal), scale: 1 }, pbrMetallicRoughness: {
      baseColorTexture: { index }, metallicRoughnessTexture: { index: this.texture(maps.packed) },
    } }) - 1;
  }

  mesh(name, surfaces) {
    const primitives = [];
    for (const { material, positions, normals, uv, tangents } of surfaces.values()) {
      if (!positions.length) continue;
      const attributes = { POSITION: this.addAccessor(positions, 3, true), NORMAL: this.addAccessor(normals, 3) };
      if (uv.length) attributes.TEXCOORD_0 = this.addAccessor(uv, 2);
      if (tangents?.length) attributes.TANGENT = this.addAccessor(tangents, 4);
      primitives.push({ attributes, material });
    }
    if (primitives.length === 0) return;
    const mesh = this.doc.meshes.push({ name, primitives }) - 1;
    const node = this.doc.nodes.push({ name, mesh }) - 1;
    this.doc.scenes[this.doc.scene ?? 0].nodes.push(node);
    return node;
  }

  bytesForGlb() {
    const bin = Buffer.concat(this.chunks);
    this.doc.buffers[0].byteLength = bin.byteLength;
    const json = Buffer.from(JSON.stringify(this.doc));
    const jsonSize = Math.ceil(json.length / 4) * 4;
    const binSize = Math.ceil(bin.length / 4) * 4;
    const result = Buffer.alloc(28 + jsonSize + binSize);
    result.writeUInt32LE(0x46546c67, 0);
    result.writeUInt32LE(2, 4);
    result.writeUInt32LE(result.length, 8);
    result.writeUInt32LE(jsonSize, 12);
    result.writeUInt32LE(0x4e4f534a, 16);
    result.fill(0x20, 20, 20 + jsonSize);
    json.copy(result, 20);
    result.writeUInt32LE(binSize, 20 + jsonSize);
    result.writeUInt32LE(0x004e4942, 24 + jsonSize);
    bin.copy(result, 28 + jsonSize);
    return result;
  }
}

function triangle(group, material, points, normal, textured = false) {
  const key = `${material}/${textured}`;
  if (!group.has(key)) group.set(key, { material, positions: [], normals: [], uv: [] });
  const surface = group.get(key);
  for (const [x, y, z, u, v] of points) {
    surface.positions.push(x, y, z);
    surface.normals.push(...normal);
    if (textured) surface.uv.push(u, v);
    if (textured) (surface.tangents ??= []).push(1, 0, 0, -1);
  }
}

function slab(group, points, front, back, materials, textured = false, bevel = 0) {
  const [outer, inner, sides] = materials;
  points = points.filter(([x,y], index) => {
    const previous = points[(index + points.length - 1) % points.length];
    return Math.hypot(x - previous[0], y - previous[1]) > epsilon;
  });
  if (points.length < 3) return;
  const rim = !bevel ? points : points.map(([x,y,u,v], i) => {
    const a = points[(i+points.length-1) % points.length], b = points[(i+1) % points.length];
    const before = Math.hypot(x-a[0],y-a[1]), after = Math.hypot(b[0]-x,b[1]-y);
    const nx = -(y-a[1])/before, ny = (x-a[0])/before;
    const mx = -(b[1]-y)/after, my = (b[0]-x)/after;
    const distance = bevel / Math.max(.5, 1 + nx*mx + ny*my);
    return [x+(nx+mx)*distance, y+(ny+my)*distance, u, v];
  });
  const at = ([x, y, u, v], z) => [x, y, z, u, v];
  for (let index = 1; index < points.length - 1; index++) {
    const [a, b, c] = [rim[0], rim[index], rim[index + 1]];
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area <= epsilon) continue;
    if(outer!==null) triangle(group, outer, [at(a, front), at(b, front), at(c, front)], [0, 0, 1], textured);
    triangle(group, inner, [at(a, back), at(c, back), at(b, back)], [0, 0, -1]);
  }
  for (let index = 0; index < points.length; index++) {
    const a = points[index];
    const b = points[(index + 1) % points.length];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const distance = Math.hypot(dx, dy);
    if (distance <= epsilon) continue;
    const normal = [dy / distance, -dx / distance, 0];
    const band = (a0, b0, a1, b1, n) => {
      triangle(group, sides, [a0,a1,b1], n);
      triangle(group, sides, [a0,b1,b0], n);
    };
    band(at(a,front-bevel),at(b,front-bevel),at(a,back+bevel),at(b,back+bevel),normal);
    if (bevel) {
      const ia = rim[index], ib = rim[(index+1)%rim.length];
      const chamfer = z => [normal[0]*Math.SQRT1_2, normal[1]*Math.SQRT1_2, z*Math.SQRT1_2];
      band(at(ia,front),at(ib,front),at(a,front-bevel),at(b,front-bevel),chamfer(1));
      band(at(a,back+bevel),at(b,back+bevel),at(ia,back),at(ib,back),chamfer(-1));
    }
  }
}


export {Model,slab,triangle};
