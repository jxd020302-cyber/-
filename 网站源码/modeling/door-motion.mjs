const OPEN_CLIP = 'Open door';
const CLOSE_CLIP = 'Close door';
const LOOP_CLIP = 'Open and close';

const rightHinged = new Set([
  'ED-10', 'ED-14', 'ED-18', 'ED-20', 'ED-27', 'ED-31', 'ED-44', 'ED-45',
]);

export function singleDoorHingeSide(reference) {
  return rightHinged.has(reference) ? 'right' : 'left';
}

function floatAccessor(model, values, type, width) {
  const floats = new Float32Array(values);
  const bufferView = model.addBuffer(Buffer.from(floats.buffer));
  const accessor = { bufferView, componentType: 5126, count: floats.length / width, type };
  if (type === 'SCALAR') {
    accessor.min = [floats[0]];
    accessor.max = [floats.at(-1)];
  }
  return model.doc.accessors.push(accessor) - 1;
}

function wave(progress) {
  const t = Math.max(0, Math.min(1, progress));
  return t * t * (3 - 2 * t);
}

function aperture(time, phase) {
  const travel = 1.43;
  const settle = .09;
  const finishOpen = settle + travel;
  const startClose = finishOpen + .86;
  if (phase === OPEN_CLIP) return wave((time - settle) / travel);
  if (phase === CLOSE_CLIP) return 1 - wave((time - settle) / travel);
  if (time < startClose) return wave((time - settle) / travel);
  return 1 - wave((time - startClose) / travel);
}

function attachClips(model, hinges) {
  model.doc.animations ??= [];
  const stagger = .14;
  const delay = hinges.length > 1 ? stagger : 0;
  const clipLength = 1.61 + delay;
  const loopLength = 3.90 + 2 * delay;

  for (const [name, duration] of [[OPEN_CLIP, clipLength], [CLOSE_CLIP, clipLength], [LOOP_CLIP, loopLength]]) {
    if (model.doc.animations.some(animation => animation.name === name)) continue;
    const frames = Math.ceil(duration * 20);
    const seconds = Array.from({ length: frames + 1 }, (_, frame) => duration * frame / frames);
    const input = floatAccessor(model, seconds, 'SCALAR', 1);
    const channels = [];
    const samplers = [];

    for (const [index, { node, angle, passive }] of hinges.entries()) {
      const lead = passive ? delay : 0;
      const trailing = passive ? 0 : delay;
      const rotations = seconds.flatMap(time => {
        const offset = name === CLOSE_CLIP || (name === LOOP_CLIP && time >= 2.2) ? trailing : lead;
        const rotation = aperture(time - offset, name) * angle / 2;
        return [0, Math.sin(rotation), 0, Math.cos(rotation)];
      });
      const output = floatAccessor(model, rotations, 'VEC4', 4);
      samplers.push({ input, output, interpolation: 'LINEAR' });
      channels.push({ sampler: index, target: { node, path: 'rotation' } });
    }

    model.doc.animations.push({ name, channels, samplers });
  }
}

export function addDoorMotion(model, leaves, { angle = 72 } = {}) {
  if (!leaves.length) throw new Error('The door has no moving leaf.');
  const roots = model.doc.scenes[model.doc.scene ?? 0].nodes;
  const ordered = [...leaves].sort((a, b) => a.left - b.left);
  const midpoint = (ordered[0].left + ordered.at(-1).right) / 2;
  const active = ordered.reduce((primary, leaf) => leaf.right - leaf.left > primary.right - primary.left ? leaf : primary);
  const hinges = ordered.map(leaf => {
    const { node, left, right, outward = false } = leaf;
    const hingeSide = leaf.hingeSide ?? (ordered.length === 1
      ? singleDoorHingeSide(model.doc.extras?.reference)
      : (left + right) / 2 <= midpoint ? 'left' : 'right');
    const isLeft = hingeSide === 'left';
    const hingeZ = leaf.hingeZ ?? (outward ? .054 : -.055);
    const pivot = [isLeft ? left : right, 0, hingeZ];
    const child = model.doc.nodes[node];
    const root = roots.indexOf(node);
    if (!child || root === -1) throw new Error(`Door leaf ${node} must be a direct scene node.`);

    const originalTranslation = child.translation ?? [0, 0, 0];
    child.translation = originalTranslation.map((value, axis) => value - pivot[axis]);
    const hinge = model.doc.nodes.push({
      name: `${child.name} ${hingeSide} hinge pivot`,
      translation: pivot,
      children: [node],
    }) - 1;
    roots[root] = hinge;

    const direction = (isLeft ? 1 : -1) * (outward ? -1 : 1);
    return { node: hinge, angle: direction * (leaf.angle ?? angle) * Math.PI / 180, passive: leaf !== active };
  });

  attachClips(model, hinges);
  return hinges;
}

export function addExistingDoorMotion(model) {
  const { animations, accessors, bufferViews } = model.doc;
  if (animations?.some(animation => animation.name === OPEN_CLIP)) return;
  const source = animations?.find(animation => animation.name === 'Open main leaf');
  if (!source) throw new Error('The original opening animation was not found.');

  const bytes = Buffer.concat(model.chunks);
  const hinges = source.channels.filter(channel => channel.target.path === 'rotation').map(channel => {
    const accessor = accessors[source.samplers[channel.sampler].output];
    const view = bufferViews[accessor.bufferView];
    const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const stride = view.byteStride ?? 16;
    let maximum = 0;
    for (let index = 0; index < accessor.count; index++) {
      const frame = offset + index * stride;
      const angle = 2 * Math.atan2(bytes.readFloatLE(frame + 4), bytes.readFloatLE(frame + 12));
      if (Math.abs(angle) > Math.abs(maximum)) maximum = angle;
    }
    return { node: channel.target.node, angle: maximum, passive: false };
  });
  if (!hinges.length) throw new Error('The original opening animation has no hinge rotation.');

  attachClips(model, hinges);
}
