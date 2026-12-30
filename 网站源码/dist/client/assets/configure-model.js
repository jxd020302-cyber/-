// Keep a single wire request per GLB. Every configuration reuses its original bytes.
const sources = new Map();
const finishes = {
  Graphite: [.095, .115, .13], Bronze: [.56, .31, .13], Ivory: [.97, .86, .65],
  Sage: [.30, .51, .33], Slate: [.19, .33, .48], Walnut: [.34, .16, .067]
};
const metals = {Black: [.031, .035, .039], Bronze: [.64, .30, .09], Stainless: [.78, .83, .86]};
// Per-finish response. The old ternary chain fell through to `true` on Ivory,
// which pushes metallicFactor to 1.0 and renders white lacquer as bare metal.
const finishMetal = {Graphite: .18, Bronze: .55, Ivory: .04, Sage: .16, Slate: .18, Walnut: .04};
const finishRough = {Graphite: .42, Bronze: .38, Ivory: .34, Sage: .44, Slate: .40, Walnut: .52};
const face = /^(Exterior relief finish|bronze|ridges|ridgeShade)$/;
const edge = /^(Finished leaf edge|Interior face finish|leafEdge|back|Mahogany end grain)$/;
const pull = /Pull hardware|^fan(Base|Green|Light|Dark)/i;
const align = length => Math.ceil(length / 4) * 4;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export function source(url) {
  // Keep a small LRU of recent assemblies, including their decoded finish maps.
  if(sources.has(url)){
    const cached=sources.get(url);sources.delete(url);sources.set(url,cached);
    return cached;
  }
  if(sources.size>=6){
    const oldest=sources.keys().next().value;
    sources.get(oldest).then(asset=>URL.revokeObjectURL(asset.objectUrl),()=>{});
    sources.delete(oldest);
  }
  const pending=fetch(url).then(async response => {
    if (!response.ok) throw Error('Model unavailable');
    let blob=await response.blob();
    if(url.includes('-entrance.glb'))try{blob=await (await import('/assets/estate46.js')).estate(blob,url)}catch(e){console.warn('Original installation loaded',e)}
    const bytes = await blob.arrayBuffer();
    const header = new DataView(bytes);
    const length = header.getUint32(12, true);
    const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
    const binary = new Uint8Array(bytes, 28 + length, header.getUint32(20 + length, true));
    const frame = doc.nodes.find(n => /Door frame|Fixed dark perimeter frame/i.test(n.name || ''));
    const fixed=doc.nodes.find(n=>n.name==="Fixed glazed sidelights");
    const bounds = [frame?.mesh ?? 0, fixed?.mesh].filter(i=>i!=null).flatMap(i=>doc.meshes[i].primitives).map(p => doc.accessors[p.attributes.POSITION]);
    const size = axis => doc.extras?.previewSizeMM?.[axis] ?? Math.round(1000 * (Math.max(...bounds.map(a => a.max[axis])) - Math.min(...bounds.map(a => a.min[axis]))));
    const pivots = doc.nodes.filter(n => /pivot/i.test(n.name || ''));
    const active = new Set(doc.meshes.flatMap(m => m.primitives.map(p => p.material)));
    return {
      doc, binary, plan:blob.plan,pathX:blob.pathX, objectUrl: URL.createObjectURL(blob), maps: new Map(),
      width: size(0), height: size(1),
      originalHand: pivots.length === 1 ? (/right/i.test(pivots[0].name) ? 'Right' : 'Left') : 'Double',
      hasGlass: doc.materials.some((m, i) => active.has(i) && m.name === 'Door glazing'),
      hasHardware: doc.materials.some((m, i) => active.has(i) && pull.test(m.name))
    };
  }).catch(error => { if(sources.get(url)===pending)sources.delete(url); throw error; });
  sources.set(url,pending);
  return pending;
}
function getPixels(context, x, y) {
  return context.getImageData(0, 0, x, y);
}
async function mapImage(src, index, style) {
  const key = index + ':' + style;
  if (src.maps.has(key)) return src.maps.get(key);
  const make = async () => {
    const image = src.doc.images[index];
    const view = src.doc.bufferViews[image.bufferView];
    const start = view.byteOffset || 0;
    const bitmap = await createImageBitmap(new Blob([src.binary.subarray(start, start + view.byteLength)], {type: image.mimeType}));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = getPixels(ctx, canvas.width, canvas.height);
    const data = pixels.data;
    // Local luminance removes the original cast and low-frequency baked light, retaining grooves.
    const low = document.createElement('canvas');
    low.width = 24;
    low.height = 32;
    const lowCtx = low.getContext('2d', {willReadFrequently: true});
    lowCtx.drawImage(canvas, 0, 0, low.width, low.height);
    const broad = getPixels(lowCtx, low.width, low.height).data;
    const luminance = (array, i) => array[i] * .213 + array[i + 1] * .715 + array[i + 2] * .072;
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        if (style === 'wired') {
          const xx=x/canvas.width, yy=y/canvas.height;
          const dx=Math.abs(((xx*32+yy*44+.5)%1)-.5);
          const dy=Math.abs((((xx*32-yy*44+.5)%1+1)%1)-.5);
          const wire=Math.min(dx,dy)<.042, v=wire?95:228;
          data[i]=v;data[i+1]=v+(wire?0:7);data[i+2]=v+(wire?0:5);
        } else {
          const bi = 4 * (Math.floor(y / canvas.height * low.height) * low.width + Math.floor(x / canvas.width * low.width));
          const lum = luminance(data,i), broadLum=luminance(broad,bi);
          const v = clamp(170 + .18 * (lum - 100) + .81 * (lum - broadLum), 78, 234);
          data[i] = data[i+1] = data[i+2] = v;
        }
      }
    }
    ctx.putImageData(pixels, 0, 0);
    const output = await new Promise(resolve => canvas.toBlob(resolve,'image/jpeg', .86));
    if (!output) throw Error('The texture could not be generated');
    return new Uint8Array(await output.arrayBuffer());
  };
  const pending = make().catch(error => { src.maps.delete(key); throw error; });
  src.maps.set(key, pending);
  return pending;
}
function pack(doc, chunks, length) {
  doc.buffers[0].byteLength = length;
  const json = new TextEncoder().encode(JSON.stringify(doc));
  const header = new Uint8Array(20 + align(json.length) + 8);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, header.length + align(length), true);
  view.setUint32(12, align(json.length), true);
  view.setUint32(16, 0x4e4f534a, true);
  header.fill(32,20,20 + align(json.length));
  header.set(json,20);
  view.setUint32(header.length-8,align(length),true);
  view.setUint32(header.length-4,0x004e4942,true);
  return URL.createObjectURL(new Blob([header,...chunks,new Uint8Array(align(length)-length)], {type:'model/gltf-binary'}));
}
export async function variant(src, config) {
  const doc = structuredClone(src.doc);
  doc.extras.previewSizeMM=[Number(config.width)||src.width,Number(config.height)||src.height];
  const chunks = [src.binary];
  let length = src.binary.length;
  const textures = new Map();
  async function replacement(original, style) {
    const texture = src.doc.textures[original];
    const image = texture.extensions?.EXT_texture_webp?.source ?? texture.source;
    const key = image + ':' + style;
    if (!textures.has(key)) {
      const bytes = await mapImage(src, image, style), offset = align(length);
      chunks.push(new Uint8Array(offset - length), bytes);
      length = offset + bytes.length;
      const bufferView = doc.bufferViews.push({buffer:0, byteOffset:offset, byteLength:bytes.length})-1;
      const imageIndex = doc.images.push({mimeType:'image/jpeg',bufferView})-1;
      textures.set(key,doc.textures.push({source:imageIndex, sampler:texture.sampler})-1);
    }
    return textures.get(key);
  }
  for (const m of doc.materials) {
    const p = m.pbrMetallicRoughness;
    if (!p) continue;
    if ((face.test(m.name) || edge.test(m.name)) && finishes[config.finish]) {
      if (p.baseColorTexture) p.baseColorTexture.index = await replacement(p.baseColorTexture.index,'neutral');
      p.baseColorFactor=[...finishes[config.finish],1];
      p.metallicFactor=finishMetal[config.finish]??.36;
      p.roughnessFactor=finishRough[config.finish]??.44;
    }
    if (pull.test(m.name) && metals[config.hardware]) {
      p.baseColorFactor=[...metals[config.hardware],1]; p.metallicFactor=config.hardware==='Black'?.55:.94;
      p.roughnessFactor=config.hardware==='Black'?.41:config.hardware==='Bronze'?.31:.2;
      delete p.baseColorTexture;
    }
    if (m.name==='Door glazing' && config.glazing && config.glazing!=='Original') {
      const kind=config.glazing, original=p.baseColorTexture?.index;
      const properties={Clear:[.97,.06,.008],Textured:[.65,.53,.01],Wired:[.78,.20,.009],IGU:[.85,.12,.032]}[kind];
      p.baseColorFactor=kind==='IGU'?[.69,.86,.87,1]:[.95,.98,.97,1];
      p.metallicFactor=.01;p.roughnessFactor=properties[1];
      m.extensions.KHR_materials_transmission.transmissionFactor=properties[0];
      m.extensions.KHR_materials_volume.thicknessFactor=properties[2];
      if(kind==='Wired' && original!==undefined) p.baseColorTexture.index=await replacement(original,'wired');
      else delete p.baseColorTexture;
      if(kind!=='Textured') delete m.normalTexture;
      else if(m.normalTexture) m.normalTexture.scale=1.3;
    }
  }
  const flip=src.originalHand!=='Double' && config.hand && config.hand!=='Original' && config.hand!==src.originalHand;
  const scale=[(Number(config.width)||src.width)/src.width*(flip?-1:1),(Number(config.height)||src.height)/src.height,1];
  const scene=doc.scenes[doc.scene||0];
  scene.nodes=[doc.nodes.push({name:'Configured door assembly',children:scene.nodes,scale})-1];
  return pack(doc,chunks,length);
}

