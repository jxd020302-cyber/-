// Pull positions correspond to the rectified product photos. Keep uncertain or
// highly ornamental pieces in the reference texture rather than inventing parts.
const vertical = (u, top, bottom, width, finish, projection = .036) => ({
  kind: 'pull', from: [u, top], to: [u, bottom], width, finish, projection,
});
const horizontal = (left, right, v, width, finish, projection = .036) => ({
  kind: 'pull', from: [left, v], to: [right, v], width, finish, projection,
});
const plate = (u, top, bottom, width, finish, projection = .008) => ({
  kind: 'plate', from: [u, top], to: [u, bottom], width, finish, projection,
});

const products = {
  'ED-01': [vertical(.762, .324, .762, .027, 'dark', .054)],
  'ED-02': [plate(.535, .568, .695, .043, 'dark')],
  'ED-03': [{ kind: 'split disc', u: .506, v: .528, rx: .091, ry: .058, finish: 'dark', projection: .028 }],
  'ED-04': [vertical(.453, .481, .789, .032, 'bronze'), vertical(.527, .482, .789, .029, 'warm brass')],
  'ED-05': [plate(.646, .452, .612, .048, 'dark')],
  'ED-08': [plate(.550, .494, .547, .033, 'dark', .004)],
  'ED-09': [vertical(.562, .124, .806, .043, 'dark', .062)],
  'ED-10': [horizontal(.155, .830, .588, .029, 'gold', .036)],
  'ED-11': [horizontal(.377, .431, .543, .019, 'dark', .038), horizontal(.573, .623, .543, .019, 'dark', .038)],
  'ED-12': [vertical(.819, .281, .730, .034, 'gold', .054)],
  'ED-16': [vertical(.450, .095, .900, .018, 'bronze', .035), vertical(.609, .095, .899, .018, 'bronze', .035)],
  'ED-18': [plate(.075, .539, .685, .048, 'dark', .016)],
  'ED-20': [vertical(.183, .252, .744, .026, 'dark', .034)],
  'ED-23': [plate(.929, .610, .736, .033, 'dark', .013)],
  'ED-24': [plate(.378, .552, .668, .036, 'dark')],
  'ED-25': [plate(.452, .472, .565, .105, 'pewter', .022), plate(.534, .472, .565, .105, 'pewter', .022)],
  'ED-27': [vertical(.449, .172, .858, .014, 'light steel', .047), horizontal(.327, .414, .515, .020, 'dark', .044)],
  'ED-33': [vertical(.868,.27,.61,.03,'dark')],
  'ED-29': [plate(.673, .480, .650, .054, 'dark', .011)],
  'ED-30': [vertical(.438, .429, .677, .031, 'warm brass'), vertical(.542, .428, .678, .029, 'warm brass')],
  'ED-32': [vertical(.423, .348, .770, .039, 'gold'), vertical(.564, .348, .771, .039, 'gold')],
  'ED-36': [plate(.458, .632, .745, .027, 'bronze', .012), plate(.539, .632, .747, .027, 'bronze', .012)],
  'ED-37': [vertical(.443, .507, .628, .029, 'light steel', .029), vertical(.541, .507, .628, .029, 'light steel', .029)],
  'ED-38': [vertical(.444, .463, .759, .035, 'warm brass', .045), vertical(.569, .463, .759, .035, 'warm brass', .045)],
  'ED-40': [plate(.838, .506, .566, .029, 'dark', .006)],
  'ED-42': [vertical(.436, .530, .827, .022, 'bronze'), vertical(.575, .533, .828, .022, 'bronze')],
  'ED-44': [vertical(.205, .435, .875, .041, 'pewter', .047)],
  'ED-45': [vertical(.118, .450, .698, .025, 'dark', .036)],
  'ED-47': [{ kind: 'ring', u: .759, v: .581, finish: 'warm brass', projection: .028 }],
  'ED-48': [vertical(.759, .514, .873, .036, 'light steel', .051)],
  'ED-50': [
    vertical(.452, .391, .875, .055, 'warm wood', .045),
    vertical(.556, .391, .875, .055, 'warm wood', .045),
    plate(.449, .358, .475, .070, 'brushed bronze', .048),
    plate(.555, .358, .475, .070, 'brushed bronze', .048),
  ],
};

const finishes = {
  dark: { color: [45, 42, 39], metallic: .56, roughness: .36 },
  bronze: { color: [115, 81, 53], metallic: .69, roughness: .37 },
  'brushed bronze': { color: [152, 124, 89], metallic: .68, roughness: .31 },
  'warm brass': { color: [169, 125, 66], metallic: .70, roughness: .32 },
  gold: { color: [214, 164, 83], metallic: .67, roughness: .29 },
  'light steel': { color: [183, 180, 168], metallic: .71, roughness: .28 },
  pewter: { color: [161, 149, 132], metallic: .48, roughness: .35 },
  'warm wood': { color: [133, 95, 63], metallic: 0, roughness: .57 },
};

// Use a lock or an unmistakable pull only where the active leaf can be inferred.
// Centered or mirrored handles leave hinge selection to the paired-leaf logic.
const latchPositions = {
  'ED-01': .762, 'ED-09': .562, 'ED-10': .085, 'ED-12': .819, 'ED-18': .075,
  'ED-20': .183, 'ED-23': .929, 'ED-27': .346, 'ED-29': .673, 'ED-31': .157,
  'ED-33': .860, 'ED-40': .838, 'ED-44': .205, 'ED-45': .118, 'ED-47': .759, 'ED-48': .759,
};

export function knownHingeSide(code, left, right) {
  const latch = latchPositions[code];
  if (latch === undefined || latch <= left || latch >= right) return;
  const relative = (latch - left) / (right - left);
  if (relative >= .37 && relative <= .63) return;
  return relative < .5 ? 'right' : 'left';
}

function unit([x, y, z]) {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
}

function addTriangle(surface, a, b, c) {
  const [x, y, z] = b.map((value, index) => value - a[index]);
  const [u, v, w] = c.map((value, index) => value - a[index]);
  const normal = unit([y * w - z * v, z * u - x * w, x * v - y * u]);
  if (!normal.every(Number.isFinite)) return;
  surface.positions.push(...a, ...b, ...c);
  surface.normals.push(...normal, ...normal, ...normal);
}

function addBand(surface, back, front) {
  for (let index = 0; index < back.length; index++) {
    const next = (index + 1) % back.length;
    addTriangle(surface, back[index], back[next], front[next]);
    addTriangle(surface, back[index], front[next], front[index]);
  }
}

function addSolid(surface, points, fromZ, toZ, taper = .06) {
  const count = points.length;
  if (count < 3) return;
  const [cx, cy] = points.reduce(([sx, sy], [x, y]) => [sx + x / count, sy + y / count], [0, 0]);
  const shoulder = Math.max(fromZ, toZ - .003);
  const back = points.map(([x, y]) => [x, y, fromZ]);
  const rim = points.map(([x, y]) => [x, y, shoulder]);
  const face = points.map(([x, y]) => [x + (cx - x) * taper, y + (cy - y) * taper, toZ]);
  addBand(surface, back, rim);
  addBand(surface, rim, face);
  for (let index = 1; index < count - 1; index++) {
    addTriangle(surface, face[0], face[index], face[index + 1]);
    addTriangle(surface, back[0], back[index + 1], back[index]);
  }
}

function roundedBar(from, to, width) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const direction = [dx / length, dy / length];
  const half = width / 2;
  const radius = Math.min(.007, half * .75, length * .25);
  const corners = [[length - radius, half - radius], [radius, half - radius],
    [radius, -half + radius], [length - radius, -half + radius]];
  return corners.flatMap(([cx, cy], corner) => Array.from({ length: 4 }, (_, step) => {
    const angle = (corner + step / 3) * Math.PI / 2;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    return [from[0] + x * direction[0] - y * direction[1], from[1] + x * direction[1] + y * direction[0]];
  }));
}

function addPull(surface, shape, world, z) {
  const a = world(shape.from);
  const b = world(shape.to);
  const pull = shape.kind === 'pull';
  const projection = shape.projection;
  if (pull) {
    for (const at of [.08, .92]) {
      const position = axis => a[axis] + (b[axis] - a[axis]) * at;
      const x = position(0);
      const y = position(1);
      const mount = roundedBar([x - .01, y], [x + .01, y], shape.width * .82);
      addSolid(surface, mount, z - .001, z + projection - .006);
    }
  }
  const shapeBack = pull ? z + projection - Math.min(shape.width, .015) : z - .001;
  addSolid(surface, roundedBar(a, b, shape.width), shapeBack, z + projection, .025);
}

function clipX(points, limit, direction) {
  const clipped = [];
  for (let index = 0; index < points.length; index++) {
    const current = points[index];
    const after = points[(index + 1) % points.length];
    const startInside = (current[0] - limit) * direction >= 0;
    const endInside = (after[0] - limit) * direction >= 0;
    if (startInside) clipped.push(current);
    if (startInside !== endInside) {
      const fraction = (limit - current[0]) / (after[0] - current[0]);
      clipped.push([limit, current[1] + (after[1] - current[1]) * fraction]);
    }
  }
  return clipped;
}

function addDisc(surface, shape, world, left, right, z) {
  const disc = Array.from({ length: 32 }, (_, index) => {
    const angle = index / 32 * Math.PI * 2;
    return [shape.u + shape.rx * Math.cos(angle), shape.v - shape.ry * Math.sin(angle)];
  });
  const half = clipX(clipX(disc, left + .002, 1), right - .002, -1);
  addSolid(surface, half.map(world), z - .001, z + shape.projection);
}

function addRing(surface, shape, world, z) {
  const outline = [[.058, .027], [.071, .012], [.056, -.008], [.028, -.030],
    [.001, -.045], [-.021, -.032], [-.043, -.012], [-.065, .009], [-.056, .025],
    [-.028, .034], [.001, .035], [.033, .033]];
  const edge = (scale, depth) => outline.map(([u, v]) => [
    ...world([shape.u + u * scale, shape.v + v * scale]), z + depth,
  ]);
  const outerRear = edge(1, -.001);
  const outerFront = edge(.95, shape.projection);
  const innerRear = edge(.63, -.001).reverse();
  const innerFront = edge(.70, shape.projection).reverse();
  addBand(surface, outerRear, outerFront);
  addBand(surface, innerRear, innerFront);
  for (let index = 0; index < outline.length; index++) {
    const next = (index + 1) % outline.length;
    const inner = outline.length - index - 1;
    const nextInner = outline.length - next - 1;
    addTriangle(surface, outerFront[index], outerFront[next], innerFront[nextInner]);
    addTriangle(surface, outerFront[index], innerFront[nextInner], innerFront[inner]);
    addTriangle(surface, outerRear[index], innerRear[nextInner], outerRear[next]);
    addTriangle(surface, outerRear[index], innerRear[inner], innerRear[nextInner]);
  }
}

export function addDoorHardware(model, code, panel, { width, height, left, right, front }) {
  const shapes = products[code];
  if (!shapes) return;
  const world = ([u, v]) => [(u - .5) * width, (1 - v) * height];
  const surfaces = new Map();
  for (const shape of shapes) {
    const center = shape.u ?? (shape.from[0] + shape.to[0]) / 2;
    if (shape.kind === 'split disc' ? (center + shape.rx <= left || center - shape.rx >= right) : (center <= left || center >= right)) continue;
    if (!surfaces.has(shape.finish)) surfaces.set(shape.finish, { positions: [], normals: [], uv: [] });
    const surface = surfaces.get(shape.finish);
    if (shape.kind === 'split disc') {
      addDisc(surface, shape, world, left, right, front);
      continue;
    }
    if (shape.kind === 'ring') {
      addRing(surface, shape, world, front);
      continue;
    }
    addPull(surface, shape, world, front);
  }
  for (const [key, surface] of surfaces) {
    if (!surface.positions.length) continue;
    const { color, metallic, roughness } = finishes[key];
    const material = model.material('Pull hardware · ' + key, color, roughness);
    model.doc.materials[material].pbrMetallicRoughness.metallicFactor = metallic;
    panel.set('pull-hardware/' + material, { ...surface, material });
  }
}
