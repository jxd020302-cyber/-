import {copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname, join} from 'node:path';
import sharp from 'sharp';
import {MeshoptEncoder, MeshoptDecoder} from 'meshoptimizer';

const here=dirname(fileURLToPath(import.meta.url));
const assets=join(here,'../dist/client/assets');
const models=join(assets,'models');
const sourceModels=process.env.DOOR_MODEL_BUILD_DIR || join(here,'.build');
const budget = name => process.env.PIVOT_OUTPUT ? 1250000 : name.includes('entrance') ? 870000 : 575000;
const output=process.env.PIVOT_OUTPUT || join(models,'web');
const meshopt='EXT_meshopt_compression', webp='EXT_texture_webp';
const align=n=>Math.ceil(n/4)*4;
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
mkdirSync(output,{recursive:true});
for(const [source,dest] of [['meshopt_decoder.cjs','meshopt_decoder.js'],['LICENSE.md','meshopt-LICENSE.txt']]){
  copyFileSync(join(here,'node_modules/meshoptimizer',source),join(assets,'model-viewer',dest));
}

async function optimize(name, level=0){
  const bin=readFileSync(join(sourceModels,name));
  const end=20+bin.readUInt32LE(12);
  const doc=JSON.parse(bin.toString('utf8',20,end));
  // Preserve the source dimensions before mesh quantization. A fractional
  // millimetre near a rounding boundary must not change a printed sheet.
  const frame=doc.nodes.find(n=>/Door frame|Fixed dark perimeter frame/i.test(n.name||''));
  const bounds=doc.meshes[frame.mesh].primitives.map(p=>doc.accessors[p.attributes.POSITION]);
  doc.extras ??= {};
  doc.extras.previewSizeMM=[0,1].map(axis=>Math.round(1000*(Math.max(...bounds.map(a=>a.max[axis]))-Math.min(...bounds.map(a=>a.min[axis])))));
  const src=bin.subarray(end+8);
  const chunks=[];let bytes=0,fallbackBytes=0;
  const append=data=>{
    const offset=bytes;chunks.push(data,Buffer.alloc(align(data.length)-data.length));
    bytes+=align(data.length);return offset;
  };
  const semantic=new Map();
  for(const m of doc.meshes)for(const p of m.primitives){
    for(const [s,i] of Object.entries(p.attributes))semantic.set(doc.accessors[i].bufferView,s);
    if(p.indices!==undefined)semantic.set(doc.accessors[p.indices].bufferView,'INDICES');
  }
  const normalImages=new Set(),metalImages=new Set(),occlusionImages=new Set(),jpegImages=new Set();
  const roomMaps=new Set(doc.textures.filter(t=>doc.samplers[t.sampler]?.wrapS===10497).map(t=>t.source));
  for(const m of doc.materials){
    if(m.normalTexture)normalImages.add(doc.textures[m.normalTexture.index].source);
    if(m.occlusionTexture)occlusionImages.add(doc.textures[m.occlusionTexture.index].source);
    const mr=m.pbrMetallicRoughness?.metallicRoughnessTexture;
    if(mr)metalImages.add(doc.textures[mr.index].source);
  }
  const images=new Map((doc.images||[]).map((im,i)=>[im.bufferView,i]));
  const accessorFor=new Map(doc.accessors.map(a=>[a.bufferView,a]));
  for(const [vi,view] of doc.bufferViews.entries()){
    const start=view.byteOffset||0;
    let data=src.subarray(start,start+view.byteLength);
    if(images.has(vi)){
      const i=images.get(vi),normal=normalImages.has(i),metal=metalImages.has(i),occlusion=occlusionImages.has(i);
      // Height budget per map, not one shared square cap. A 2.24 m leaf needs the
      // relief map to carry well over a thousand rows; the metal/roughness pair is
      // almost smooth and can stay small.
      const room=roomMaps.has(i);
      const targetHeight=room?512:normal?1024:metal?448:occlusion?640:1440;
      const height=Math.round(targetHeight*(room ? .79 : .91)**level);
      const pipeline=sharp(data).resize({height,fit:'inside',withoutEnlargement:true});
      if(normal){
        // A tangent-space normal map must not be chroma subsampled. WebP is always
        // 4:2:0, which halves the red and green axes of the map and flattens the
        // relief; JPEG at 4:4:4 keeps both axes at full resolution.
        data=await pipeline.jpeg({quality:Math.max(69,80-level*3),chromaSubsampling:'4:4:4',trellisQuantisation:true,optimiseScans:true}).toBuffer();
        doc.images[i].mimeType='image/jpeg';
        jpegImages.add(i);
      }else{
        data=await pipeline.webp({quality:Math.max(68,(room?76:metal||occlusion?81:84)-level*3),effort:5,smartSubsample:true}).toBuffer();
        doc.images[i].mimeType='image/webp';
      }
    }else if(semantic.has(vi)){
      const acc=accessorFor.get(vi),sem=semantic.get(vi);
      let stride=data.length/acc.count;
      if(acc.count>0&&[2,4,8,12,16].includes(stride)){
        const mode=sem==='INDICES'?'TRIANGLES':'ATTRIBUTES';
        let filter='NONE';
        const oct=(sem==='NORMAL'||sem==='TANGENT')&&acc.componentType===5126&&acc.count>=64;
        if(oct){
          const floats=new Float32Array(data.buffer,data.byteOffset,data.length/4);
          const vectors=sem==='NORMAL'?new Float32Array(acc.count*4):floats;
          if(sem==='NORMAL')for(let k=0;k<acc.count;k++){
            vectors[k*4]=floats[k*3];vectors[k*4+1]=floats[k*3+1];vectors[k*4+2]=floats[k*3+2];
          }
          stride=sem==='NORMAL'?8:4;
          data=Buffer.from(MeshoptEncoder.encodeFilterOct(vectors,acc.count,stride,stride===8?11:8));
          filter='OCTAHEDRAL';
        }else if(mode==='ATTRIBUTES'&&acc.componentType===5126){
          // EXPONENTIAL preserves FLOAT accessors and physical coordinates. Shared
          // per-component exponents keep the indexed relief grid compact.
          data=Buffer.from(MeshoptEncoder.encodeFilterExp(new Float32Array(data.buffer,data.byteOffset,data.length/4),acc.count,stride,sem==='POSITION'?16:sem==='TEXCOORD_0'?14:10,'SharedComponent'));
          filter='EXPONENTIAL';
        }
        const encoded=Buffer.from(MeshoptEncoder.encodeGltfBuffer(data,acc.count,stride,mode,0));
        if(encoded.length<data.length){
          if(oct){
            acc.componentType=stride===8?5122:5120;
            acc.normalized=true;view.byteLength=data.length;view.byteStride=stride;
            for(const key of ['extensionsUsed','extensionsRequired']){
              doc[key] ??= [];
              if(!doc[key].includes('KHR_mesh_quantization'))doc[key].push('KHR_mesh_quantization');
            }
          }
          view.extensions={[meshopt]:{buffer:0,byteOffset:append(encoded),byteLength:encoded.length,byteStride:stride,count:acc.count,mode,filter}};
          view.buffer=1;view.byteOffset=fallbackBytes;fallbackBytes+=align(view.byteLength);
          if(sem==='POSITION'){
            const decoded=new Uint8Array(data.length);
            MeshoptDecoder.decodeGltfBuffer(decoded,acc.count,stride,encoded,mode,filter);
            const values=new Float32Array(decoded.buffer),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
            for(let n=0;n<values.length;n++){const k=n%3;lo[k]=Math.min(lo[k],values[n]);hi[k]=Math.max(hi[k],values[n]);}
            acc.min=lo;acc.max=hi;
          }
          continue;
        }
        data=src.subarray(start,start+view.byteLength);
      }
    }
    view.byteOffset=append(data);view.byteLength=data.length;
  }
  for(const t of doc.textures||[]){
    if(jpegImages.has(t.source))continue;
    t.extensions={...t.extensions,[webp]:{source:t.source}};delete t.source;
  }
  doc.extensionsUsed=[...new Set([...(doc.extensionsUsed||[]),meshopt,...(images.size?[webp]:[])])];
  doc.extensionsRequired=[...new Set([...(doc.extensionsRequired||[]),meshopt,...(images.size?[webp]:[])])];
  doc.buffers=[{byteLength:bytes},{byteLength:fallbackBytes,extensions:{[meshopt]:{fallback:true}}}];
  const json=Buffer.from(JSON.stringify(doc));const j=Buffer.alloc(align(json.length),32);json.copy(j);
  const head=Buffer.alloc(20),bh=Buffer.alloc(8);
  head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+j.length+bytes,8);
  head.writeUInt32LE(j.length,12);head.write('JSON',16);
  bh.writeUInt32LE(bytes);bh.write('BIN\0',4);
  const file=Buffer.concat([head,j,bh,...chunks]);
  if(file.length>budget(name)&&level<5)return optimize(name,level+1);
  writeFileSync(join(output,name),file);
  // Preserve older direct links without shipping two different generations.
  // The original hand-built ED-13 study remains the source for its own rebuild.
  if(!process.env.PIVOT_OUTPUT&&name!=='ed-13-study.glb')writeFileSync(join(models,name),file);
  return file.length;
}
if(!process.env.PIVOT_OUTPUT)await import('./build-light-env.mjs');
const names=readdirSync(sourceModels).filter(f=>f.endsWith('.glb')&&(!process.argv[2]||f.startsWith(process.argv[2]))).sort();
const results=[];
for(let i=0;i<names.length;i+=3){
  results.push(...await Promise.all(names.slice(i,i+3).map(async n=>[n,await optimize(n)])));
}
for(const scene of [false,true]){
  const r=results.filter(([n])=>n.includes('entrance')===scene).sort((a,b)=>b[1]-a[1]);
  console.log(scene?'Installation':'Door only',r.length,'largest',r.slice(0,3),'above budget',r.filter(([n,s])=>s>budget(n)).length);
}

