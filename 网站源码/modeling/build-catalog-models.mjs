import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import jpeg from 'jpeg-js';
import {prepareSurface,sculptFace} from './sculpt.mjs';
import { addArchitecture } from './architecture-scenes.mjs';
import { addDoorHardware, knownHingeSide } from './door-hardware.mjs';
import { deriveFinishMaps } from './door-finish.mjs';
import { addDoorMotion, addExistingDoorMotion, singleDoorHingeSide } from './door-motion.mjs';

const sourceFolder = dirname(fileURLToPath(import.meta.url));
const project = dirname(sourceFolder);
const output = join(project, 'dist/client');
const models = process.env.DOOR_MODEL_BUILD_DIR || join(sourceFolder, '.build');
const readJson = file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const catalog = readJson(join(project, 'site.json'));
const views = readJson(join(sourceFolder, 'catalog-views.json'));
const scenes = readJson(join(sourceFolder, 'scene-catalog.json'));
const proof = process.argv[2] ? resolve(process.argv[2]) : null;
const displayHeight = 2.35;
import {Model,slab,triangle} from './glb-core.mjs';
const epsilon = 1e-8;
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const srgbToLinear = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;

function squareToQuad([topLeft, topRight, bottomLeft, bottomRight]) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = [topLeft, topRight, bottomRight, bottomLeft];
  const [dx1, dx2, sx] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [dy1, dy2, sy] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const determinant = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(determinant) < epsilon) throw new Error('The photo crop does not enclose a door face.');
  const g = (sx * dy2 - dx2 * sy) / determinant;
  const h = (dx1 * sy - sx * dy1) / determinant;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}

function paint(atlas, image, quad, box) {
  const [a, b, c, d, e, f, g, h] = squareToQuad(quad);
  const [left, top, right, bottom] = box.map((value, index) => Math.round(value * (index % 2 ? atlas.height : atlas.width)));
  for (let row = top; row < bottom; row++) {
    const v = (row + .5 - top) / (bottom - top);
    for (let column = left; column < right; column++) {
      const u = (column + .5 - left) / (right - left);
      const div = g * u + h * v + 1;
      const x = clamp((a * u + b * v + c) / div, 0, 1) * (image.width - 1);
      const y = clamp((d * u + e * v + f) / div, 0, 1) * (image.height - 1);
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const x1 = Math.min(x0 + 1, image.width - 1);
      const y1 = Math.min(y0 + 1, image.height - 1);
      const dx = x - x0;
      const dy = y - y0;
      const offset = 4 * (row * atlas.width + column);
      for (let channel = 0; channel < 3; channel++) {
        const first = image.data[4 * (y0 * image.width + x0) + channel] * (1 - dx) + image.data[4 * (y0 * image.width + x1) + channel] * dx;
        const second = image.data[4 * (y1 * image.width + x0) + channel] * (1 - dx) + image.data[4 * (y1 * image.width + x1) + channel] * dx;
        atlas.data[offset + channel] = Math.round(first * (1 - dy) + second * dy);
      }
      atlas.data[offset + 3] = 255;
    }
  }
}

function photoAtlas(image, guide, frameU, railV) {
  const height = Math.min(1440, image.height);
  const width = Math.round(height * guide.aspect);
  const atlas = { width, height, data: Buffer.alloc(width * height * 4) };
  const textureParts = guide.panelQuads;
  if (guide.leafOnly || textureParts) {
    atlas.data.fill(Buffer.from([54, 51, 48, 255]));
    const topOfLeaves = guide.transomQuad ? guide.transom : railV;
    if (guide.transomQuad) paint(atlas, image, guide.transomQuad, [frameU, railV, 1 - frameU, topOfLeaves]);
    if (textureParts) {
      const facadeEdges = [frameU, ...guide.verticalCuts.map(cut => cut.at), 1 - frameU];
      if (textureParts.length + 1 !== facadeEdges.length) throw new Error('Photo panels do not match the door boundaries.');
      textureParts.forEach((quad, index) => paint(atlas, image, quad, [facadeEdges[index], topOfLeaves, facadeEdges[index + 1], 1 - railV]));
    } else {
      paint(atlas, image, guide.quad, [frameU, topOfLeaves, 1 - frameU, 1 - railV]);
    }
  } else {
    paint(atlas, image, guide.quad, [0, 0, 1, 1]);
  }
  // Keep the original UVs. Where foreground foliage masks a narrow strip of
  // the frame, sample the matching clean rail, fading at the edge of the mask.
  for (const [u0,v0,u1,v1,offset] of guide.railSamples || []) {
    for (let y=Math.floor(v0*height); y<v1*height; y++) for(let x=Math.floor(u0*width); x<u1*width; x++){
      const u=x/width,v=y/height;
      const fade=clamp(Math.min(u0?u-u0:1,v0?v-v0:1,u1<1?u1-u:1,v1<1?v1-v:1)*65,0,1);
      const src=offset==='oppositeArc' ? (height-1-y)*width+x :
        offset ? (y+Math.round(offset*height))*width+x : y*width+width-x-1;
      const dst=y*width+x;
      for(let c=0;c<3;c++)atlas.data[dst*4+c]=Math.round(atlas.data[dst*4+c]*(1-fade)+atlas.data[src*4+c]*fade);
    }
  }
  return atlas;
}

function sampleColor({ data, width, height }, xRange, yRange) {
  const channels = [[], [], []];
  for (const u of xRange) for (const v of yRange) {
    const offset = 4 * (Math.round(u * (width - 1)) + Math.round(v * (height - 1)) * width);
    channels.forEach((channel, index) => channel.push(data[offset + index]));
  }
  return channels.map(channel => {
    channel.sort((a, b) => a - b);
    return clamp(channel[Math.floor(channel.length / 2)], 35, 190);
  });
}

const arcHeight = (u, arch) => arch * (1 - Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)));

// Soft elliptical darkening on the floor around the leaf footprint. It follows
// the old baked-shadow look of a product photograph: tight and dark at the sill,
// fading out well before the floor edge leaves the frame.
function contactShadow(width, back, front, half) {
  const size = 512;
  const data = Buffer.alloc(size * size * 4);
  const cx = .5, cy = (0 - back) / (front - back);
  const rx = (width * .5 + .75) / (2 * half), ry = 1.05 / (front - back);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + .5) / size, v = (y + .5) / size;
    const distance = Math.hypot((u - cx) / rx, (v - cy) / ry);
    const shade = .55 * Math.pow(Math.max(0, 1 - distance), 1.35);
    const offset = (y * size + x) * 4;
    const value = Math.round(253 * (1 - shade));
    data[offset] = data[offset + 1] = data[offset + 2] = value;
    data[offset + 3] = 255;
  }
  return jpeg.encode({ width: size, height: size, data }, 86).data;
}

function faceBoundary(arch, inset = 0) {
  const segments = arch ? 40 : 1;
  const roof = Array.from({ length: segments + 1 }, (_, i) => {
    const u = 1 - i / segments;
    return [u, arcHeight(u, arch) + inset];
  });
  return [[0, 1], [1, 1], ...roof];
}

function clipBoundary(polygon, [left, top, right, bottom]) {
  const planes = [[0, left, 1], [0, right, -1], [1, top, 1], [1, bottom, -1]];
  for (const [axis, limit, sign] of planes) {
    const clipped = [];
    for (let index = 0; index < polygon.length; index++) {
      const a = polygon[index];
      const b = polygon[(index + 1) % polygon.length];
      const startInside = (a[axis] - limit) * sign >= -epsilon;
      const endInside = (b[axis] - limit) * sign >= -epsilon;
      if (startInside !== endInside) {
        const t = (limit - a[axis]) / (b[axis] - a[axis]);
        clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (endInside) clipped.push(b);
    }
    polygon = clipped;
  }
  return polygon;
}

async function makeDoor(product, guide) {
  const crop=({9:[19,29,280,372],28:[15,47,284,353],29:[29,34,270,365],32:[15,37,285,349],33:[39,21,261,379],36:[54,12,246,372],50:[53,57,246,339]})[Number(product.code.slice(3))];
  if(crop){
    const [x,y,r,b]=crop,quad=[[x,y],[r,y],[x,b],[r,b]].map(([X,Y])=>[X/300,Y/400]);
    guide={...guide,quad,railSamples:[],aspect:(r-x)/(b-y)};
    if(product.code==='ED-29')guide.verticalCuts=[{at:.773,kind:'fixed'}]
  }
  if(product.code==='ED-03')guide={...guide,arch:0};
  const { aspect, arch, transom, verticalCuts } = guide;
  const width = displayHeight * aspect;
  const frameU = Math.min(.046, .054 / width);
  const railV = .022;
  const imagePath = guide.reference ? join(sourceFolder, 'reference', guide.reference) : join(output, product.images[guide.image].src);
  const original = crop ? await sharp(join(output,readFileSync(join(output,'products',product.slug,'index.html'),'utf8').match(/data-active-image src="([^"]+)/)[1])).ensureAlpha().raw().toBuffer({resolveWithObject:true}).then(({data,info})=>({...info,data})):jpeg.decode(readFileSync(imagePath), { useTArray: true });
  const atlas = photoAtlas(original, guide, frameU, railV);
  if(product.code==='ED-03')for(let x=0;x<atlas.width;x++)for(let y=0;y<atlas.height*arcHeight(x/atlas.width,.31);y++){let j=(y*atlas.width+x)*4;atlas.data.fill(30,j,j+3)}
  const maps = await prepareSurface(atlas,product,deriveFinishMaps(atlas,product));
  const texture = maps.color;
  const model = new Model();
  model.doc.scenes[0].name = `${product.code} ${product.name}`;
  model.doc.extras = { reference: product.code, purpose: 'Photo-based exterior appearance study', approximate: true };
  const front = model.photoMaterial(texture, maps);
  const pane = structuredClone(model.doc.materials[front]);
  pane.name='Door glazing';pane.extensions={KHR_materials_transmission:{transmissionFactor:.28},KHR_materials_ior:{ior:1.5},KHR_materials_volume:{thicknessFactor:.012}};
  // Keep the base colour photograph on the pane: it carries the reflection of
  // the building opposite and the metal branch mullions. Dropping it left a flat
  // white card where the reference shows clear glass. Smooth the pane right down
  // and remove the relief maps, which belong to the leaf and not to the glazing.
  delete pane.normalTexture;delete pane.occlusionTexture;
  delete pane.pbrMetallicRoughness.metallicRoughnessTexture;
  pane.pbrMetallicRoughness.metallicFactor=0;pane.pbrMetallicRoughness.roughnessFactor=.07;
  const glass=model.doc.materials.push(pane)-1;
  model.doc.extensionsUsed=Object.keys(pane.extensions);
  const surroundings = sampleColor(atlas, [.012, .032, .965, .986], [.25, .38, .54, .72]);
  const face = sampleColor(atlas, [.18, .33, .68, .84], [.19, .38, .59, .77]);
  // Side reveal takes the leaf tone rather than the photo margin. Sampling the
  // margin picked up the shadowed opening and turned every edge into blackboard.
  const frame = model.material('Frame edges', face.map(channel => Math.round(channel * .62)));
  const rear = model.material('Simplified rear panels', face.map(channel => Math.round(channel * .72)));
  const rearFinish = model.material('Interior face finish', face.map(channel => Math.round(channel * .86)), .69);
  const leafEdge = model.material('Finished leaf edge', face.map(channel => Math.round(channel * .83)), .43);
  const outline = faceBoundary(arch);
  const innerEdge = faceBoundary(arch, railV);
  const world = polygon => polygon.map(([u, v]) => [(u - .5) * width, (1 - v) * displayHeight, u, v]);
  const frameParts = new Map();
  const rail = [front, frame, frame];
  const addFrame = box => slab(frameParts, world(clipBoundary(outline, box)), .054, -.082, rail, true, .0022);

  addFrame([0, 0, frameU, 1]);
  addFrame([1 - frameU, 0, 1, 1]);
  addFrame([frameU, 1 - railV, 1 - frameU, 1]);
  const roofSegments = arch ? 36 : 1;
  const upperRear = arch && !transom ? .028 : -.082;
  for (let segment = 0; segment < roofSegments; segment++) {
    const left = frameU + (1 - frameU * 2) * segment / roofSegments;
    const right = frameU + (1 - frameU * 2) * (segment + 1) / roofSegments;
    const topLeft = arcHeight(left, arch);
    const topRight = arcHeight(right, arch);
    slab(frameParts, world([[left, topLeft + railV], [right, topRight + railV], [right, topRight], [left, topLeft]]), .054, upperRear, rail, true, .0022);
  }

  const cuts = verticalCuts.filter(cut => cut.at > frameU && cut.at < 1 - frameU).sort((a, b) => a.at - b.at);
  const below = transom > railV ? transom + .006 : 0;
  if (below) addFrame([frameU, transom - .006, 1 - frameU, below]);
  const edges = [frameU, ...cuts.map(cut => cut.at), 1 - frameU];
  const fixedCuts = cuts.filter(cut => cut.kind === 'fixed');
  for (const cut of fixedCuts) addFrame([cut.at - .005, below, cut.at + .005, 1 - railV]);
  model.mesh('Door frame', frameParts);

  if (below) {
    const top = new Map();
    slab(top, world(clipBoundary(innerEdge, [frameU, 0, 1 - frameU, transom - .006])), .034, -.052, [front, rear, leafEdge], true);
    model.mesh('Upper transom', top);
  }

  const hinges = [];
  for (let index = 0; index < edges.length - 1; index++) {
    const leftCut = cuts[index - 1], rightCut = cuts[index];
    let left = edges[index] + .002 + (leftCut?.kind === 'fixed' ? .005 : 0);
    let right = edges[index + 1] - .002 - (rightCut?.kind === 'fixed' ? .005 : 0);
    const center = (left + right) / 2;
    const fixed = fixedCuts.some(cut => cut.at < .40 ? center < cut.at : center > cut.at);
    const panel = new Map();
    const faceZ = fixed ? .026 : .048;
    const back = fixed ? -.04 : -.026;
    const hingeZ = back - .006;
    if (!fixed) {
      const leafWidth = (right - left) * width;
      // The latch-side corner travels slightly beyond the closed leaf width
      // before clearing the jamb. Reserve its swept radius, including relief.
      const radius = faceZ + .012 - hingeZ;
      const sweep = leafWidth - Math.sqrt(leafWidth ** 2 - radius ** 2);
      const paired = leftCut?.kind === 'leaf' || rightCut?.kind === 'leaf';
      const side = knownHingeSide(product.code,left,right) || singleDoorHingeSide(product.code);
      const clearance = Math.max(0, sweep + .0012 - .002 * width) / width;
      if (paired ? leftCut?.kind === 'leaf' : side === 'right') left += clearance;
      if (paired ? rightCut?.kind === 'leaf' : side === 'left') right -= clearance;
    }
    if(product.code==='ED-49'){
      const wood=model.material('Mahogany end grain',[118,50,35],.43),metal=model.material('Pull hardware',[77,54,37],.28);
      const bar=(u,v,r,b,m=wood,z=.048,Z=-.026)=>slab(panel,world([[u,b],[r,b],[r,v],[u,v]]),z,Z,[m,m,m],false,.0016);
      const start=.127,step=.143,top=.067,dy=.09;
      for(let i=0;i<=6;i++)bar(i?start+step*(i-1)+.079:left,.024,i===6?right:start+step*i,.976);
      for(let i=0;i<6;i++)for(let j=0;j<=9;j++)bar(start+step*i,j?top+dy*(j-1)+.053:.024,start+step*i+.079,j===9?.976:top+j*dy);
      for(let v of [.387,.546])bar(.89,v,.933,v+.012,metal,.108,.047);
      bar(.912,.386,.937,.558,metal,.124,.102);bar(.9,.586,.941,.623,metal,.062,.047);
    }else{
    slab(panel, world(clipBoundary(innerEdge, [left, below, right, 1 - railV - .002])), faceZ, back, [null, rear, leafEdge], true, .0024);
    if (!fixed) {
      const margin = Math.min(.028, (right - left) * .14);
      const inside = clipBoundary(faceBoundary(arch, railV + .022), [left+margin, below+.029, right-margin, 1-railV-.027]);
      slab(panel, world(inside), back+.001, back-.006, [rearFinish, rearFinish, leafEdge]);
      addDoorHardware(model, product.code, panel, { width, height: displayHeight, left, right, front: faceZ });
    }
    }
    const node = model.mesh(fixed ? `Fixed side panel ${index + 1}` : `Door leaf ${index + 1}`, panel);
    if(product.code!=='ED-49')sculptFace(model,node,{width,height:displayHeight,left,right,top:below,bottom:1-railV-.002,arch,rail:railV,z:faceZ,face:front,glass,sample:maps.sample,code:product.code});
    if (!fixed) hinges.push({ node, left: (left-.5)*width, right: (right-.5)*width, hingeZ, verifiedSide: knownHingeSide(product.code, left, right) });
  }
  if (hinges.length === 1) hinges[0].hingeSide = hinges[0].verifiedSide;
  addDoorMotion(model, hinges);

  // A matte studio floor under the leaf. Without a surface to receive it, the
  // viewer has nowhere to cast a contact shadow, and the door reads as a decal
  // floating over a grey field no matter how good the texture is. The shadow is
  // baked into the floor albedo because a shadow map that silently fails leaves
  // nothing behind to catch the eye.
  const floorParts = new Map();
  const floor = model.material('Studio floor', [222, 213, 196], .68);
  // Unlit on purpose. A seamless product backdrop does not change tone with the
  // sun; keeping it out of the PBR path lets the far edge match the CSS stage
  // colour exactly, so the horizon disappears instead of cutting the frame.
  model.doc.materials[floor].doubleSided = true;
  model.doc.materials[floor].extensions = { KHR_materials_unlit: {} };
  const half = 7, floorBack = -4, floorFront = 10, level = -.002;
  triangle(floorParts, floor, [[-half, level, floorBack, 0, 0], [-half, level, floorFront, 0, 1], [half, level, floorFront, 1, 1]], [0, 1, 0], true);
  triangle(floorParts, floor, [[-half, level, floorBack, 0, 0], [half, level, floorFront, 1, 1], [half, level, floorBack, 1, 0]], [0, 1, 0], true);
  model.mesh('Studio floor', floorParts);
  model.doc.materials[floor].pbrMetallicRoughness.baseColorTexture = { index: model.texture(contactShadow(width, floorBack, floorFront, half)) };
  model.doc.extensionsUsed = [...new Set([...(model.doc.extensionsUsed || []), 'KHR_materials_unlit'])];

  const side=({'ED-42':.31,'ED-44':.34,'ED-50':.29})[product.code]||0;
  if(side)addSides(model,width,displayHeight,side,frame,product.code);
  return { model, width:width+side*2, height: displayHeight, arch, texture };
}

mkdirSync(models, { recursive: true });
if (proof) mkdirSync(proof, { recursive: true });
const only = process.env.DOOR_CODES?.split(',').map(code => code.trim().toUpperCase()).filter(Boolean);
for (const product of catalog.products) {
  if (only && !only.includes(product.code)) continue;
  const code = product.code.toLowerCase();
  let door;
  let dimensions;
  if (product.code === 'ED-13') {
    door = readFileSync(join(output,'assets','models','ed-13-study.glb'));
    const existing = new Model(door);
    addExistingDoorMotion(existing);
    door = existing.bytesForGlb();
    writeFileSync(join(models, 'ed-13-study.glb'), door);
    dimensions = { width: 1.43, height: 2.48 };
  } else {
    const guide = views[product.code];
    if (!guide) throw new Error(`No product views for ${product.code}.`);
    const result = await makeDoor(product, guide);
    door = result.model.bytesForGlb();
    dimensions = result;
    writeFileSync(join(models, `${code}.glb`), door);
    if (proof) writeFileSync(join(proof, `${code}.jpg`), result.texture);
  }

  const entrance = new Model(door);
  // The installation scene builds its own ground, steps and planting; keeping the
  // studio floor would put two coplanar surfaces in a fight for the depth buffer.
  entrance.doc.scenes[entrance.doc.scene ?? 0].nodes =
    entrance.doc.scenes[entrance.doc.scene ?? 0].nodes.filter(node => entrance.doc.nodes[node]?.name !== 'Studio floor');
  const scene = scenes[product.code];
  if (!scene) throw new Error(`Missing architecture scene for ${product.code}.`);
  entrance.doc.scenes[0].name = `${product.code} | ${scene.name}`;
  const firstRoomNode = entrance.doc.nodes.length;
  addArchitecture(entrance, dimensions, scene);
  if (scene.interior) {
    // Turn the furnished room and its lights together, keeping the product
    // on its original hinges with the photographed face towards the viewer.
    const s = entrance.doc.scenes[0];
    const children = s.nodes.filter(n => n >= firstRoomNode);
    const foyer = entrance.doc.nodes.push({name:'Foyer and lighting',rotation:[0,1,0,0],children})-1;
    s.nodes = [...s.nodes.filter(n => n < firstRoomNode), foyer];
  }
  const sceneBytes = entrance.bytesForGlb();
  writeFileSync(join(models, `${code}-entrance.glb`), sceneBytes);
  console.log(`${product.code} ${product.name} · Door ${door.length} bytes · Entrance ${sceneBytes.length} bytes`);
}

function addSides(model,width,H,side,frame,code){
 const g=new Map(),glass=model.material('Fixed architectural glazing',[150,162,164],.17);
 Object.assign(model.doc.materials[glass],{alphaMode:'BLEND',doubleSided:true});model.doc.materials[glass].pbrMetallicRoughness.baseColorFactor[3]=.52;
 for(let sign of [-1,1]){
  const a=sign*width/2,b=a+sign*side,l=Math.min(a,b),r=Math.max(a,b);
  const rect=(x,y,X,Y,m=frame)=>slab(g,[[x,y],[X,y],[X,Y],[x,Y]],m===glass?.002:.042,m===glass?-.006:-.062,[m,m,m],false,.001);
  rect(l,.042,r,H-.042,glass);rect(l,0,r,.042);rect(l,H-.042,r,H);rect(sign>0?r-.04:l,.04,sign>0?r:l+.04,H-.04);
  if(code==='ED-44')rect(l,H*.495,r,H*.515)
 }
 model.mesh('Fixed glazed sidelights',g)
}