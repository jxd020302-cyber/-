import { readFileSync } from 'node:fs';

const textures = new Map();
const normalScales = { stone: .35, plaster: .38, marble: .15 };
const sceneStyles = {
  villa: { wall: 'stone', wallTint: [224, 218, 206], floor: 'stone', ceiling: 3.42, bay: 1.59, canopy: 1.24, garden: true, glass: true, warmDaylight: true },
  dubai: { wall: 'marble', wallTint: [238, 227, 204], floor: 'marble', ceiling: 4.36, bay: 1.93, canopy: 1.59, colonnade: true, palms: true, brass: true },
  saudi: { wall: 'stone', wallTint: [230, 196, 150], floor: 'stone', floorTint: [221,196,159], ceiling: 4.73, bay: 2.12, canopy: 1.69, palace: true, warmDaylight: true },
  american: { wall: 'plaster', wallTint: [205, 208, 199], floor: 'stone', ceiling: 3.36, bay: 1.62, canopy: 1.14, gable: true, siding: true, garden: true },
  manor: { wall: 'stone', wallTint: [235, 225, 211], floor: 'marble', ceiling: 4.26, bay: 1.76, canopy: 1.19, colonnade: true, arch: true, garden: true, balusters: true },
  hotel: { wall: 'marble', wallTint: [212, 211, 205], floor: 'stone', ceiling: 4.1, bay: 1.98, canopy: 1.63, glass: true, brass: true, fins: true, hotel: true },
  courtyard: { wall: 'stone', wallTint: [210, 212, 192], floor: 'stone', ceiling: 3.13, bay: 1.98, canopy: .64, garden: true, seat: true },
  concrete: { wall: 'stone', wallTint: [198, 200, 199], floor: 'stone', floorTint: [104,111,113], ceiling: 3.39, bay: 1.61, canopy: 1.45, minimal: true },
  california: { wall: 'stone', wallTint: [228,220,207], floor: 'stone', ceiling: 3.39, bay: 1.8, canopy: 1.29, sunset: true, glass: true, garden: true, fins: true },
  wabi: { wall: 'plaster', wallTint: [191,181,160], floor: 'stone', floorTint: [170,162,147], ceiling: 3.23, bay: 1.77, canopy: .89, minimal: true, dryGarden: true },
  showroom: { wall: 'plaster', wallTint: [92,97,101], floor: 'marble', floorTint: [202,203,204], ceiling: 3.36, bay: 1.63, canopy: .93, gallery: true },
  night: { wall: 'stone', wallTint: [116, 125, 134], floor: 'stone', ceiling: 3.62, bay: 1.49, canopy: 1.21, night: true, glass: true, garden: true },
  arrival: { wall: 'stone', wallTint: [220, 212, 199], floor: 'stone', ceiling: 3.25, bay: 1.52, canopy: .91, glass: true, garden: true, seat: true },
  handover: { wall: 'plaster', wallTint: [231, 225, 212], floor: 'stone', ceiling: 3.37, bay: 1.47, canopy: 1.26, glass: true, fins: true, garden: true },
};

function mapFor(type) {
  if (!textures.has(type)) textures.set(type, readFileSync(new URL(`materials/${type}.jpg`, import.meta.url)));
  return textures.get(type);
}

function finish(model, label, color, { texture, tile = 1, roughness = .77, metal = 0, glow } = {}) {
  const index = model.material(label, color, roughness);
  const mat = model.doc.materials[index];
  mat.pbrMetallicRoughness.metallicFactor = metal;
  if (texture) mat.pbrMetallicRoughness.baseColorTexture = { index: model.texture(mapFor(texture), true) };
  if (normalScales[texture]) mat.normalTexture = { index: model.texture(mapFor(`${texture}-normal`), true), scale: normalScales[texture] };
  if (glow) mat.emissiveFactor = glow;
  return { index, tile: texture ? tile : 0, normalMap: Boolean(mat.normalTexture) };
}

const subtract = (a, b) => a.map((number, axis) => number - b[axis]);
const normalized = a => a.map(number => number / (Math.hypot(...a) || 1));
const cross = ([a,b,c], [d,e,f]) => [b*f-c*e, c*d-a*f, a*e-b*d];
const dot = (a, b) => a.reduce((sum, value, axis) => sum + value * b[axis], 0);
const add = (a, b) => a.map((value, axis) => value + b[axis]);
const scale = (a, factor) => a.map(value => value * factor);

function geometry(model) {
  const buffer = new Map();
  function triangle(a, b, c, mat, offset = 0) {
    const ab = subtract(b, a), ac = subtract(c, a);
    const face = cross(ab, ac);
    if (Math.hypot(...face) < 1e-7) return;
    const normal = normalized(face);
    if (!buffer.has(mat.index)) buffer.set(mat.index, { material: mat.index, positions: [], normals: [], uv: [], tangents: [] });
    const dest = buffer.get(mat.index);
    const magnitudes = normal.map(Math.abs);
    const dominant = magnitudes.indexOf(Math.max(...magnitudes));
    const u = dominant === 0 ? 2 : 0;
    const v = dominant === 1 ? 2 : 1;
    if (mat.normalMap) {
      const determinant = ac[u] * ab[v] - ab[u] * ac[v];
      const orientation = Math.sign(determinant);
      const tangent = normalized(scale(subtract(scale(ac,ab[v]),scale(ab,ac[v])),orientation));
      const bitangent = scale(subtract(scale(ac,ab[u]),scale(ab,ac[u])),orientation);
      const handedness = dot(cross(normal,tangent),bitangent) < 0 ? -1 : 1;
      for (let i = 0; i < 3; i++) dest.tangents.push(...tangent,handedness);
    }
    for (const point of [a, b, c]) {
      dest.positions.push(...point);
      dest.normals.push(...normal);
      if (mat.tile) dest.uv.push(point[u] / mat.tile + offset, -point[v] / mat.tile + offset * .67);
    }
  }
  const quad = (a, b, c, d, mat, offset = 0) => {
    triangle(a, b, c, mat, offset);
    triangle(a, c, d, mat, offset);
  };
  function prism(points, z0, z1, mat, offset = 0) {
    const front = points.map(p => [...p, z1]);
    const back = points.map(p => [...p, z0]);
    for (let i = 1; i < points.length - 1; i++) {
      triangle(front[0], front[i], front[i+1], mat, offset);
      triangle(back[0], back[i+1], back[i], mat, offset);
    }
    for (let i = 0; i < points.length; i++) {
      const next = (i + 1) % points.length;
      quad(front[i], back[i], back[next], front[next], mat, offset);
    }
  }
  function box(x0, y0, z0, x1, y1, z1, mat, offset = 0) {
    if (x1 <= x0 || y1 <= y0 || z1 <= z0) return;
    prism([[x0,y0],[x1,y0],[x1,y1],[x0,y1]],z0,z1,mat,offset);
  }
  function stem(start, end, radiusStart, radiusEnd, mat, sides = 8) {
    const axis = normalized(subtract(end, start));
    const right = normalized(cross(axis, Math.abs(axis[1]) > .94 ? [1,0,0] : [0,1,0]));
    const up = normalized(cross(axis, right));
    const ring = (origin, radius, i) => {
      const t = i * 2 * Math.PI / sides;
      return add(origin, add(scale(right, radius * Math.cos(t)), scale(up, radius * Math.sin(t))));
    };
    for (let i = 0; i < sides; i++) {
      const a = ring(start, radiusStart, i), b = ring(start, radiusStart, i+1);
      const c = ring(end, radiusEnd, i+1), d = ring(end, radiusEnd, i);
      quad(a, b, c, d, mat);
      triangle(start, b, a, mat);
      triangle(end, d, c, mat);
    }
  }
  const mesh = label => {
    model.mesh(label, buffer);
    buffer.clear();
  };
  return { box, prism, stem, triangle, mesh };
}

function lights(model, style, height, half) {
  const lights = [];
  model.doc.extensionsUsed ??= [];
  model.doc.extensionsUsed.push('KHR_lights_punctual');
  model.doc.extensions ??= {};
  model.doc.extensions.KHR_lights_punctual = { lights };
  function point(name, translation, color, intensity, range) {
    const index = lights.push({ type: 'point', name, color, intensity, range }) - 1;
    const node = model.doc.nodes.push({ name, translation, extensions: { KHR_lights_punctual: { light: index } } }) - 1;
    model.doc.scenes[model.doc.scene].nodes.push(node);
  }
  if (style.night) {
    point('Warm upper entrance light', [.03,height+.34,1.04], [1,.71,.47], 16, 4.9);
    for (const sign of [-1,1]) point('Warm wall light', [sign*(half+.36),1.77,.71], [1,.65,.37], 9.5, 3.25);
    for (const sign of [-1,1]) point('Recessed step lighting', [sign*(half+.62),-.05,1.45], [1,.73,.48], 1.15, 1.45);
  } else if (style.interior) {
    point('Foyer pendant', [0,2.98,-1.19], [1,.89,.75], 13, 5.9);
    point('Soft interior light', [0,1.91,-2.2], [1,.92,.80], 7.5, 4.2);
  } else {
    point('Warm interior bounce', [0,2.32,-1.35], [1,.83,.67], 6, 4.8);
    const daylight = style.sunset ? [1,.69,.45] : style.warmDaylight || style.brass ? [1,.86,.67] : [1,.95,.87];
    point('Natural light at the entrance', style.sunset ? [-3.1,2.15,3.75] : [-2.25,4.25,3.75], daylight, style.brass ? 34 : 25, 12);
    if (style.gallery) {
      for (const sign of [-1,1]) point('Showroom accent light', [sign*.47,height+.37,.92], [1,.94,.84], 5.2, 3.8);
    }
  }
  // Low warm light on the console beyond the open leaf.
  point('Hallway accent',[-.23,1.92,style.interior?2.14:-2.14],[1,.82,.62],2.7,1.62);
}

function planter(g, x, z, type, materials, seed) {
  const base = -.37;
  g.stem([x,base,z], [x,base+.43,z], .19, .27, materials.pot, 12);
  g.stem([x,base+.432,z], [x,base+.466,z], .277, .277, materials.pot, 12);
  g.stem([x,base+.467,z], [x,base+.475,z], .241, .241, materials.soil, 12);
  if (type === 'palm') {
    const crown = [x+.11,2.02,z-.12];
    g.stem([x,base+.45,z], crown, .075, .038, materials.bark);
    for (let i=0;i<10;i++) {
      const az = i*2.399 + seed;
      const r = [.83,.68,1.03][i%3];
      const mid = [crown[0]+Math.cos(az)*r*.5, crown[1]+.25, crown[2]+Math.sin(az)*r*.5];
      const end = [crown[0]+Math.cos(az)*r, crown[1]-(i%3)*.093, crown[2]+Math.sin(az)*r];
      const tip = [.103*Math.sin(az),0,-.103*Math.cos(az)];
      g.stem(crown,mid,.014,.009,materials.leaf[i%3],5);
      for (const sign of [-1,1]) {
        g.triangle(crown, add(mid,scale(tip,sign)), end, materials.leaf[(i+1)%3]);
        g.triangle(end, add(mid,scale(tip,sign)), crown, materials.leaf[i%3]);
      }
    }
    return;
  }
  for (let i=0;i<22;i++) {
    const az = i*2.399 + seed;
    const r = .12+(i%4)*.041;
    const height = type === 'olive' ? .56+(i%9)*.09 : .18+(i%8)*.082;
    const origin = [x+Math.cos(az)*.028,.095,z+Math.sin(az)*.028];
    const stem = [x+Math.cos(az)*r,.1+height,z+Math.sin(az)*r];
    const wide = [.046*Math.sin(az),0,-.046*Math.cos(az)];
    const tip = [stem[0]+Math.cos(az)*.13,stem[1]+.068,stem[2]+Math.sin(az)*.13];
    g.stem(origin,stem,.008,.003,materials.bark,5);
    for (const side of [-1,1]) {
      const edge = add(stem,scale(wide,side));
      g.triangle(origin, edge, tip, materials.leaf[i%3]);
      g.triangle(tip, edge, origin, materials.leaf[(i+1)%3]);
    }
  }
}

function hall(g,mats,width,reverse){
  // Furnish the view through the opening. Keep the first two metres clear
  // for the moving leaf. All depth coordinates face away from the threshold.
  const depth=z=>reverse?-z:z;
  const box=(x,y,z,X,Y,Z,m)=>g.box(x,y,depth(reverse?Z:z),X,Y,depth(reverse?z:Z),m);
  const stem=(a,b,r,R,m,n=12)=>g.stem([a[0],a[1],depth(a[2])],[b[0],b[1],depth(b[2])],r,R,m,n);
  const span=Math.max(.76,width*.5+.22);
  box(-span,-.03,-2.95,span,2.8,-2.85,mats.room);
  box(-span,-.11,-2.96,span,-.023,-2.11,mats.floor);
  box(-span,-.024,-2.85,span,.08,-2.82,mats.trim);
  for(let x=.17;x<span-.02;x+=.049)box(x,0,-2.85,x+.026,2.55,-2.817,mats.wood);
  box(-.54,.70,-2.75,.54,.755,-2.39,mats.wood);
  box(-.52,.64,-2.74,.52,.70,-2.42,mats.wood);
  for(const x of [-.46,.46]){
    for(const z of [-2.7,-2.45])box(x-.012,-.023,z,x+.012,.65,z+.024,mats.metal);
    box(x-.014,.03,-2.7,x+.014,.055,-2.422,mats.metal);
  }
  // Floating round mirror with a thin metal bezel.
  for(const [r,z,m] of [[.365,-2.789,mats.metal],[.348,-2.781,mats.glass]]){
    stem([-.13,1.47,z-.027],[-.13,1.47,z],r,r,m,48);
  }
  const vase=[ [.755,.063],[.81,.095],[.91,.079],[.97,.035],[1.01,.033] ];
  for(let i=1;i<vase.length;i++)stem([.28,vase[i-1][0],-2.57],[.28,vase[i][0],-2.57],vase[i-1][1],vase[i][1],mats.pot);
  for(let j=0;j<5;j++){
    const x=.27+(j-2)*.086,h=1.21+.072*((j*3)%4);
    stem([.28,.985,-2.57],[x,h,-2.58],.004,.002,mats.bark,5);
    for(let k=0;k<4;k++){
      const t=.51+k*.155,xx=.28+(x-.28)*t,yy=.985+(h-.985)*t;
      stem([xx,yy,-2.575],[xx+(k%2?.068:-.068),yy+.061,-2.55],.017,.002,mats.leaf[(j+k)%3],5);
    }
  }
  box(-.43,.756,-2.68,-.15,.79,-2.47,mats.art);
  box(-.41,.79,-2.68,-.12,.825,-2.46,mats.trim);
}

function room(g, mats, width, height, arch, foyer) {
  const half = width / 2;
  const span = half + (foyer ? 1.85 : 1.23);
  const roof = height + (foyer ? 1.26 : .50);
  const depth = foyer ? -3.02 : -2.11;
  g.box(-span,-.11,depth,span,-.024,.08,mats.floor);
  for (const sign of [-1,1]) {
    const start = sign < 0 ? -span : half;
    const end = sign < 0 ? -half : span;
    g.box(start,-.019,-.16,end,roof,.14,mats.room);
    const edge = sign < 0 ? -span : span-.126;
    g.box(edge,-.02,depth,edge+.126,roof,.03,mats.room);
    g.box(start,-.015,-.19,end,.091,-.162,mats.trim);
  }
  openingTop(g, width, height, foyer ? arch : 0, roof, -.16, .139, mats.room);
  if (!foyer) {
    const hall = Math.max(.38, Math.min(.68, width*.34));
    g.box(-span,-.02,depth,-hall,roof,depth+.13,mats.room);
    g.box(hall,-.02,depth,span,roof,depth+.13,mats.room);
    for (const sign of [-1,1]) {
      const edge = sign < 0 ? -hall-.061 : hall;
      g.box(edge,-.019,depth-.67,edge+.062,2.22,depth+.146,mats.wood);
    }
    g.box(-hall,2.19,depth, hall,roof,depth+.13,mats.room);
    g.box(-span,roof-.10,depth,span,roof,-.15,mats.room);
    return;
  }
  g.box(-half-.23,-.09,.08,half+.23,0,2.15,mats.trim);
  for(const x of [-half-.23,half+.10])g.box(x,-.01,.08,x+.13,roof,2.86,mats.room);
  g.box(-span,roof-.087,depth+.62,span,roof,-.155,mats.room);
  for (const side of [-1,1]) {
    const edge = side < 0 ? -span+.126 : span-.174;
    g.box(edge,roof-.159,depth+.58,edge+.046,roof-.141,-.173,mats.glow);
    g.box(edge,-.017,depth+.03,edge+.048,.115,-.17,mats.trim);
  }
  const h = roof - .38;
  g.stem([0,roof,-1.18],[0,h-.44,-1.18],.012,.012,mats.metal);
  for (let i=0;i<10;i++) {
    const angle = i * Math.PI / 5;
    const x = .45 * Math.cos(angle), z = -1.18+.45*Math.sin(angle);
    g.stem([0,h-.28,-1.18],[x,h-.43,z],.012,.011,mats.metal,5);
    g.stem([x,h-.50,z],[x,h-.33+(i%2)*.05,z],.036,.036,mats.glow,8);
  }
  const x = -half-.77;
  g.box(x-.38,.74,-1.02,x+.38,.83,-.52,mats.wood);
  for (let i=0;i<2;i++) {
    const leg = x-.27+i*.54;
    g.box(leg-.018,-.024,-.98,leg+.018,.76,-.93,mats.metal);
    g.box(leg-.018,-.024,-.61,leg+.018,.76,-.56,mats.metal);
  }
  g.stem([x,.83,-.80],[x,1.16,-.80],.13,.063,mats.pot,12);
  g.box(x-.35,1.30,-.183,x+.35,2.19,-.153,mats.metal);
  g.box(x-.32,1.33,-.191,x+.32,2.16,-.181,mats.trim);
  g.prism([[x-.29,1.37],[x+.28,1.37],[x+.28,1.87],[x-.29,1.66]],-.197,-.19,mats.art);
  const seat = half+.79;
  g.box(seat-.36,.13,-1.01,seat+.36,.48,-.44,mats.fabric);
  g.box(seat-.36,.36,-.52,seat+.36,.81,-.41,mats.fabric);
}

function openingTop(g, width, height, arch, roof, z0, z1, mat) {
  const half = width/2;
  g.box(-half,height,z0,half,roof,z1,mat);
  if (!arch) return;
  const lip = Math.max(.034, z0);
  const top = u => height*(1-arch*(1-Math.sqrt(Math.max(0,1-(2*u-1)**2))));
  for (let i=0;i<40;i++) {
    const u0 = i/40, u1 = (i+1)/40;
    g.prism([[(u0-.5)*width,top(u0)],[(u1-.5)*width,top(u1)],[(u1-.5)*width,height],[(u0-.5)*width,height]],lip,z1,mat);
  }
}

function facade(g, mats, style, width, height, arch) {
  const half = width/2, span = half + style.bay;
  const roof = Math.max(style.ceiling,height+.63);
  const standoff = .154;
  g.box(-span,-.02,-.50,-half,roof,standoff,mats.wall);
  g.box(half,-.02,-.50,span,roof,standoff,mats.wall);
  openingTop(g,width,height,arch,roof,-.50,standoff,mats.wall);
  g.box(-span,-.02,-1.39,-span+.18,roof,.152,mats.wall);
  g.box(span-.18,-.02,-1.39,span,roof,.152,mats.wall);
  if (style.gable) {
    const eave = span+.16, ridge = roof+.79;
    g.prism([[-span,roof],[span,roof],[0,ridge]],-.54,.154,mats.wall);
    g.prism([[-eave,roof], [0,ridge], [0,ridge+.14], [-eave,roof+.14]].reverse(),-1.51,.34,mats.metal);
    g.prism([[0,ridge],[eave,roof],[eave,roof+.14],[0,ridge+.14]],-1.51,.34,mats.metal);
  } else {
    g.box(-span-.09,roof,-1.47,span+.09,roof+.17,.30,mats.metal);
    if (style.arch || style.brass) g.box(-span-.14,roof-.095,.13,span+.14,roof+.05,.47,mats.trim);
  }

  const portalHalf = half+(style.palace ? 1.27 : style.colonnade ? .79 : .59);
  const cap = style.colonnade || style.palace ? roof-.49 : height+.43;
  if (style.arch) {
    const pivotY=height-.065, radius=half+.57;
    for (let i=0;i<32;i++) {
      const a=i*Math.PI/32, b=(i+1)*Math.PI/32;
      const coordinate=(angle,r) => [r*Math.cos(angle),pivotY+r*Math.sin(angle)*.73];
      const ring=[coordinate(a,radius),coordinate(a,radius+.225),coordinate(b,radius+.225),coordinate(b,radius)];
      g.prism(ring,.152,style.canopy,mats.trim,i*.046);
    }
    g.box(-half-1.23,cap-.018,.152,half+1.23,cap+.097,style.canopy+.044,mats.trim);
  } else {
    g.box(-portalHalf,cap-.08,.138,portalHalf,cap,style.canopy-.055,style.minimal || style.palace ? mats.trim : mats.wood);
    g.box(-portalHalf-.09,cap,.122,portalHalf+.09,cap+.16,style.canopy,style.minimal || style.palace ? mats.wall : mats.metal);
    g.box(-portalHalf+.17,cap-.084,style.canopy-.22,portalHalf-.17,cap-.079,style.canopy-.136,mats.glow);
  }
  for (const sign of [-1,1]) {
    const [inset,outer] = sign < 0 ? [-span,-half] : [half,span];
    const trimStart = sign < 0 ? -half-.14 : half;
    g.box(trimStart,-.01,.153,trimStart+.14,height+.008,.238,mats.trim);
    if (style.colonnade) {
      const columnX = sign*(half+.91);
      const z = style.canopy-.285;
      g.box(columnX-.31,-.005,z-.31,columnX+.31,.16,z+.31,mats.trim);
      g.stem([columnX,.14,z],[columnX,cap-.155,z],.204,.167,mats.trim,16);
      if (style.arch) for(let i=0;i<14;i++) {
        const angle=i*Math.PI/7;
        const radial = r => [columnX+r*Math.cos(angle),z+r*Math.sin(angle)];
        const p=radial(.193), q=radial(.166);
        g.stem([p[0],.24,p[1]],[q[0],cap-.22,q[1]],.012,.012,mats.wall,5);
      }
      g.stem([columnX,cap-.207,z],[columnX,cap-.117,z],.198,.219,mats.trim,16);
      g.box(columnX-.257,cap-.12,z-.257,columnX+.257,cap+.01,z+.257,mats.trim);
    }
    if (style.palace || style.gallery) {
      const x = sign*(half+1.14);
      g.box(x-.31,0,.155,x+.31,cap,style.palace ? 1.17 : .32,mats.trim);
      const face = style.palace ? 1.173 : .325;
      g.box(x-.268,.45,face,x+.268,cap-.26,face+.022,mats.metal);
      for (let i=0;i<8;i++) {
        const y = .81+i*.34;
        const panel = [[x,y-.11],[x+.135,y],[x,y+.11],[x-.135,y]];
        g.prism(panel,face+.024,face+.045,style.palace ? mats.trim : mats.wall);
      }
    }

    if (style.siding || style.wall==='stone' || style.brass) {
      const increment = style.siding ? .183 : style.brass ? .92 : .56;
      for(let row=0;row<Math.floor(roof/increment);row++) {
        const y=row*increment;
        g.box(inset+.018,y,.154,outer-.015,y+.009,.159,mats.joint);
        if (style.siding) g.box(inset+.015,y+.011,.155,outer-.013,y+.04,.171,mats.trim);
      }
    }
    if (style.glass || style.siding) {
      const center = sign*(half+style.bay*.63);
      const w = style.sunset ? .53 : style.hotel ? .51 : .42;
      const y0 = style.siding ? .74 : .25;
      const y1 = style.hotel ? roof-.73 : height+.31;
      g.box(center-w-.044,y0-.05,.156,center+w+.044,y1+.044,.243,mats.metal);
      g.box(center-w,y0,.245,center+w,y1,.265,mats.glass);
      g.box(center-.012,y0,.266,center+.012,y1,.279,mats.metal);
      const y=(y0+y1)*.50;
      g.box(center-w,y-.012,.266,center+w,y+.012,.279,mats.metal);
      g.box(center-w-.07,y0-.077,.155,center+w+.07,y0-.03,.319,mats.trim);
    }
    if (style.fins || style.siding) {
      for(let fin=0;fin<4;fin++) {
        const center=sign*(half+.33+fin*.067);
        g.box(center-.017,.025,.164,center+.017,height+.286,.226,style.brass?mats.metal:mats.wood);
      }
    }
    if (!style.minimal) {
      const x=sign*(half+.265);
      g.box(x-.086,1.54,.232,x+.086,1.884,.321,mats.metal);
      g.box(x-.041,1.606,.321,x+.041,1.817,.347,mats.glow);
    }
  }
  if (!arch) g.box(-half-.14,height,.153,half+.14,height+.116,.238,mats.trim);
  if (style.balusters) {
    for (const sign of [-1,1]) for (let i=0;i<6;i++) {
      const x=sign*(half+1.02+i*.135);
      g.stem([x,.018,1.17],[x,.51,1.17],.035,.031,mats.trim,8);
    }
    for(const sign of [-1,1]) {
      const x=sign*(half+1.37);
      g.box(x-.426,.50,1.107,x+.426,.551,1.23,mats.trim);
    }
  }
}

function forecourt(g, mats, style, width) {
  const half=width/2, span=half+style.bay+.25;
  if (style.gallery) {
    g.box(-span,-.14,-1.57,span,-.022,2.71,mats.floor);
    g.box(-half-.32,-.023,-.11,half+.32,0,.77,mats.trim);
    for (const side of [-1,1]) {
      const x=side*(span-.2);
      g.box(x-.07,-.024,-.08,x+.07,3.32,1.25,mats.wall);
      g.box(x-.12,3.17,.32,x+.12,3.23,1.21,mats.metal);
      g.stem([x,3.13,.91],[x,3.02,.91],.065,.052,mats.glow,10);
    }
    return;
  }
  const stair=half+(style.colonnade || style.palace ? .92 : .63);
  const depth = style.seat ? 2.8 : 2.51;
  g.box(-span,-.46,-1.59,span,-.38,depth,mats.joint);
  g.box(-stair,-.382,-.17,stair,0,.82,mats.floor,.15);
  g.box(-stair-.055,-.382,.82,stair+.055,-.122,1.12,mats.floor,.47);
  g.box(-stair-.11,-.382,1.12,stair+.11,-.252,1.42,mats.floor,.77);
  for(let row=0;row<3;row++) {
    const z=1.445+row*.335;
    const tiles=style.hotel?6:4;
    for(let col=0;col<tiles;col++) {
      const x = -stair+2*stair*col/tiles;
      g.box(x+.008,-.38,z, x+2*stair/tiles-.008,-.348,z+.313,mats.floor,row*.337+col*.18);
    }
  }
  for(const sign of [-1,1]) {
    const inset=sign<0?-span:stair+.13, outer=sign<0?-stair-.13:span;
    g.box(inset,-.379,.28,outer,-.359,style.garden?2.43:2.16,style.garden?mats.grass:mats.floor);
    if (style.garden || style.palms || style.hotel) planter(g, sign*(half+style.bay*.71),1.43,style.palms?'palm':style.seat?'olive':'grasses',mats,sign*2.09);
    if (style.night) {
      const x = sign*(stair+.034);
      for (let i=0;i<3;i++) {
        const z=.75+i*.32, y=-i*.121;
        g.box(x-.021,y-.033,z,x+.021,y-.027,z+.08,mats.glow);
      }
    }
    if (style.dryGarden) {
      g.box(inset,-.378,.26,outer,-.348,2.35,mats.gravel);
      for (let line=0;line<9;line++) {
        const z=.38+line*.195;
        g.box(inset+.06,-.348,z,outer-.06,-.343,z+.016,mats.trim);
      }
      const x = sign*(half+1.26);
      for (let rock=0;rock<3;rock++) {
        const z=1.02+rock*.37;
        g.stem([x+rock*.09,-.349,z],[x+rock*.08,-.16+rock*.02,z-.045],.143-rock*.023,.078,mats.wall,7);
      }
    }
  }
}

export function addArchitecture(model, { width, height, arch = 0 }, scene) {
  const style = scene.interior ? { interior:true, wall:'plaster', wallTint:[218,208,194], floor:'marble' } : sceneStyles[scene.id];
  if (!style) throw new Error(`Unknown architecture scene ${scene.id}.`);
  const stone = [230,224,216];
  const wall = finish(model, 'Exterior surface with real tiled detail',style.wallTint,{texture:style.wall,tile:1.54});
  const trim = finish(model,'Honed entrance trim',style.brass?[232,218,193]:[218,211,190],{texture:style.arch?'marble':'stone',tile:.91,roughness:.46});
  const metal = finish(model,'Architectural metal',style.brass?[157,117,73]:[51,54,55],{metal:style.brass ? .74 : .46,roughness:.39});
  const wood = finish(model,'Oiled timber', [203,183,154],{texture:'wood',tile:1.27,roughness:.47});
  const floor = finish(model,'Stone slabs with individual joints',style.floorTint ?? (style.night?[155,162,168]:stone),{texture:style.floor,tile:1.18,roughness:style.floor==='marble' ? .31 : .65});
  const glow = finish(model,'Warm architectural luminaires', [255,232,191], {glow:style.night?[1,.62,.27]:[.68,.43,.20]});
  const mats = {
    wall,trim,metal,wood,floor,glow,
    room:finish(model,'Foyer walls', [221,211,195],{texture:'plaster',tile:1.61}),
    glass:finish(model,'Reflective architectural glazing',style.night?[40,47,54]:[80,101,103],{metal:.55,roughness:.28}),
    joint:finish(model,'Stone joints and foundation', [83,78,71]),
    grass:style.garden?finish(model,'Lawn',[178,181,156],{texture:'grass',tile:1.02}):trim,
    pot:finish(model,'Matte ceramic planter',[75,69,60],{roughness:.56}),
    soil:finish(model,'Planter soil',[69,54,39]),
    gravel:style.dryGarden?finish(model,'Warm gravel bed',[197,188,169],{texture:'stone',tile:.23,roughness:.95}):trim,
    bark:finish(model,'Branches and trunks',[94,76,57]),
    leaf:[[48,75,43],[64,98,51],[84,115,61]].map((t,i)=>finish(model,`Plant leaf tone ${i+1}`,t)),
    fabric:finish(model,'Warm gray upholstery',[146,139,120]),
    art:finish(model,'Clay wall art',[144,96,62]),
  };
  const g=geometry(model);
  room(g,mats,width,height,arch,scene.interior);
  hall(g,mats,width,!!scene.interior);
  g.mesh('Full-depth interior and floor threshold');
  if (!scene.interior) {
    facade(g,mats,style,width,height,arch);
    g.mesh('Architectural entrance and facade');
    forecourt(g,mats,style,width);
    g.mesh('Individual pavers, steps and landscaping');
  }
  lights(model, style, height, width*.5);
}
export {geometry, finish, lights};
