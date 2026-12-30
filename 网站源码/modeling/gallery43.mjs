import fs from 'node:fs';
import sharp from 'sharp';
import {Model,slab} from './glb-core.mjs';
import {MeshoptDecoder as D,MeshoptEncoder as E} from 'meshoptimizer';
await Promise.all([E.ready,D.ready]);
const art=await sharp('modeling/materials/mountain43.png').resize(256).jpeg({quality:84}).toBuffer();
const root='dist/client/assets/',ext='EXT_meshopt_compression';
fs.writeFileSync(root+'pivot/mountain43.jpg',art);
let extra=0,count=0;
for(const dir of ['pivot','models/web'])for(const file of fs.readdirSync(root+dir).filter(f=>f.endsWith('-entrance.glb'))){
 const path=root+dir+'/'+file,b=fs.readFileSync(path),m=new Model(b),d=m.doc;
 if(d.meshes.some(x=>x.name==='Gallery lighting'))continue;
 const garage=file.startsWith('CKS'),ed=dir==='models/web',g=new Map();
 const mat=name=>d.materials.findIndex(x=>x.name===name);
 const glow=mat(garage?'Sconce':'Warm architectural luminaires'),bronze=mat(garage?'Brushed trim':'Architectural metal');
 function positions(p){
  const a=d.accessors[p.attributes.POSITION],v=d.bufferViews[a.bufferView],e=v.extensions?.[ext],src=e||v;
  let bytes=m.chunks[0].subarray(src.byteOffset||0,(src.byteOffset||0)+src.byteLength);
  if(e){const raw=new Uint8Array(v.byteLength);D.decodeGltfBuffer(raw,e.count,e.byteStride,bytes,e.mode,e.filter);bytes=raw}
  return new Float32Array(bytes.buffer,bytes.byteOffset+(a.byteOffset||0),a.count*3)
 }
 // Soft contact shading only on stationary architecture. Product faces and hardware stay untouched.
 for(const mesh of d.meshes.filter(x=>/Full-depth|Architectural entrance|Individual pavers|vehicle bay/.test(x.name)))for(const p of mesh.primitives){
  const name=d.materials[p.material].name;
  if(!['Foyer walls','Stone slabs with individual joints','Honed entrance trim','Exterior surface with real tiled detail','Stone','Concrete'].includes(name))continue;
  const xyz=positions(p),colors=Buffer.alloc(xyz.length/3*4);
  for(let i=0;i<xyz.length;i+=3){
   const [x,y,z]=xyz.subarray(i,i+3),floor=name.startsWith('Stone slabs')||name==='Concrete';
   let k=floor?.91-.34*Math.exp(-Math.abs(z)*2)-.23*(z<-.4?1:0):.93-.29*Math.exp(-Math.abs(y)*2.3)-.18*Math.min(1,Math.max(0,y-1.65));
   if(name==='Foyer walls')k*=.72;
   if(garage&&z<-.5)k*=.6;
   if(!floor)k*=.88+.12*Math.cos(1.25*x+.56*y);
   const v=Math.round(255*k);
   colors.set([v,v,v,255],i/3*4);
  }
  const encoded=Buffer.from(E.encodeGltfBuffer(colors,colors.length/4,4,'ATTRIBUTES',0));
  const id=m.addBuffer(encoded,34962),view=d.bufferViews[id];
  view.extensions={[ext]:{buffer:0,byteOffset:view.byteOffset,byteLength:encoded.length,byteStride:4,count:colors.length/4,mode:'ATTRIBUTES',filter:'NONE'}};
  view.buffer=1;view.byteOffset=d.buffers[1].byteLength;view.byteLength=colors.length;d.buffers[1].byteLength+=colors.length;
  p.attributes.COLOR_0=d.accessors.push({bufferView:id,componentType:5121,normalized:true,count:colors.length/4,type:'VEC4'})-1;
 }
 const box=(l,y,r,Y,z,Z,a)=>slab(g,[[l,y],[r,y],[r,Y],[l,Y]],Z,z,[a,a,a]);
 const lights=d.extensions.KHR_lights_punctual.lights;
 if(garage){
  const w=[3.15,3.65,4.65,3.35,4.25][Math.floor((parseInt(file.slice(4))-1)%25/5)]/2;
  box(-w,1.842,w,1.9,-5.86,-5.45,bronze);
  box(-w+.04,.886,w-.04,.909,-5.55,-5.46,glow);
  for(const s of [-1,1]){
   const x=s*(w+.13);
   box(x-.016,.09,x+.016,2.95,-5.89,-5.84,glow);
   box(x-.02,3.39,x+.02,3.449,-5.8,-.7,glow);
  }
  const light=lights.find(x=>x.name==='Hallway accent');
  if(light){light.intensity=5;light.range=3.4;d.nodes.find(x=>x.name===light.name).translation=[.2,2.55,-4.75]}
 }else{
  const room=d.meshes.find(x=>x.name.startsWith('Full-depth')),mirror=room.primitives.find(p=>p.material===mat('Reflective architectural glazing'));
  const reverse=d.accessors[mirror.attributes.POSITION].max[2]>0;
  if(!reverse){
   const texture=ed?m.texture(art):d.textures.push({source:d.images.push({uri:'mountain43.jpg',mimeType:'image/jpeg'})-1})-1;
   const painting=m.material('Mountain mist on linen',[216,215,212],.96);
   d.materials[painting].pbrMetallicRoughness.baseColorTexture={index:texture};
   box(-.559,1.041,.299,1.899,-2.816,-2.765,bronze);
   slab(g,[[-.539,1.061,0,1],[.279,1.061,1,1],[.279,1.879,1,0],[-.539,1.879,0,0]],-2.761,-2.764,[painting,bronze,bronze],true);
   box(-.4,1.966,.14,1.984,-2.814,-2.707,bronze);
   box(-.38,1.957,.12,1.966,-2.732,-2.711,glow);
   const light=lights.find(x=>x.name==='Hallway accent');
   if(light){light.intensity=1.25;light.color=[1,.89,.76]}
   const steps=d.meshes.find(x=>x.name.startsWith('Individual pavers')).primitives.find(p=>p.material===mat('Stone slabs with individual joints'));
   if(steps&&d.accessors[steps.attributes.POSITION].min[1]<-.35){
    const pts=positions(steps),w=Math.abs(pts[0])-.08;
    for(const [y,z] of [[-.035,.82],[-.157,1.12],[-.287,1.42]]){
     box(-w,y-.007,w,y+.009,z+.001,z+.004,bronze);
     box(-w+.02,y-.003,w-.02,y+.004,z+.004,z+.005,glow);
    }
   }
  }else{
   box(-.58,.04,.58,.058,-3.005,-2.998,glow);
  }
 }
 // Encode repeated positions and normals without quantizing the new geometry.
 const add=m.addBuffer.bind(m);
 m.addBuffer=(data,target)=>{
  if(target!==34962||data.length<400)return add(data,target);
  const stride=12,count=data.length/stride,encoded=Buffer.from(E.encodeGltfBuffer(data,count,stride,'ATTRIBUTES',0));
  const id=add(encoded,target),view=d.bufferViews[id];
  view.extensions={[ext]:{buffer:0,byteOffset:view.byteOffset,byteLength:encoded.length,byteStride:stride,count,mode:'ATTRIBUTES',filter:'NONE'}};
  view.buffer=1;view.byteOffset=d.buffers[1].byteLength;view.byteLength=data.length;d.buffers[1].byteLength+=data.length;
  return id;
 };
 m.mesh('Gallery lighting',g);
 const out=m.bytesForGlb();extra+=out.length-b.length;count++;fs.writeFileSync(path,out)
}
console.log({count,extra,art:art.length})

