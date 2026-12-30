/* Assemble the installation view on demand. Keep product nodes, clips and original downloads intact. */
const align=n=>(n+3)&~3;
export async function estate(blob,url){
 const buf=await blob.arrayBuffer(),head=new DataView(buf),end=20+head.getUint32(12,true);
 const d=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,end-20)));
 const bin=new Uint8Array(buf,end+8,d.buffers[0].byteLength),chunks=[bin];
 let size=bin.length;
 const garage=url.includes('CKS-'),foyer=d.nodes.some(n=>n.name==='Foyer and lighting');
 const id=Number(url.match(/-(\d+)L?-entrance/i)[1]);
 const night=d.nodes.some(n=>n.name==='Warm upper entrance light');
 const room=garage?3:foyer?8:night?1:(id-1+(url.includes('OPD-')?2:0))%3;
 const base=new URL(url,location.href);
 for(const im of d.images)if(im.uri)im.uri=new URL(im.uri,base).href;
 function append(bytes,target){
   const o=align(size);chunks.push(new Uint8Array(o-size),bytes);size=o+bytes.byteLength;
   return d.bufferViews.push({buffer:0,byteOffset:o,byteLength:bytes.byteLength,target})-1;
 }
 const images=new Map();
 const decoder=import('./model-viewer/meshopt_decoder.js').then(()=>self.MeshoptDecoder.ready);
 const files=[4,5,6,7,9,10,11,12,13,14,15];
 await Promise.all([decoder,...files.map(async i=>{
   const res=await fetch('/assets/estate44/'+i+(i===15?'.png':'.jpg'),{signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error('Scene texture unavailable');
   images.set(i,new Uint8Array(await res.arrayBuffer()));
 })]);
 const textures=new Map();
 function texture(i){
   if(!textures.has(i)){
     const source=d.images.push({bufferView:append(images.get(i)),mimeType:i===15?'image/png':'image/jpeg'})-1;
     const sampler=d.samplers.push({wrapS:33648,wrapT:33648,magFilter:9729,minFilter:9987})-1;
     textures.set(i,d.textures.push({source,sampler})-1);
   }
   return {index:textures.get(i)};
 }
 function accessor(values,n,bounds=false){
   const arr=new Float32Array(values),a={bufferView:append(arr,34962),componentType:5126,type:'VEC'+n,count:arr.length/n};
   if(bounds){
    a.min=[0,1,2].map(k=>arr.reduce((a,x,j)=>j%3===k?Math.min(a,x):a,Infinity));
    a.max=[0,1,2].map(k=>arr.reduce((a,x,j)=>j%3===k?Math.max(a,x):a,-Infinity));
   }
   return d.accessors.push(a)-1;
 }
 function positions(p){
   const a=d.accessors[p.attributes.POSITION],v=d.bufferViews[a.bufferView],e=v.extensions?.EXT_meshopt_compression;
   if(a.componentType!==5126)throw Error('Unexpected position encoding');
   if(!e)return new Float32Array(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*3);
   const raw=new Uint8Array(v.byteLength);
   self.MeshoptDecoder.decodeGltfBuffer(raw,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
   return new Float32Array(raw.buffer,a.byteOffset||0,a.count*3);
 }
 function finish(p,i,xRepeat,yRepeat,ground,tint){
   const xyz=positions(p),uv=[];
   for(let j=0;j<xyz.length;j+=9){
     const [x,y,z,X,Y,Z,L,M,N]=xyz.subarray(j,j+9);
     const nx=Math.abs((Y-y)*(N-z)-(Z-z)*(M-y)),ny=Math.abs((Z-z)*(L-x)-(X-x)*(N-z)),nz=Math.abs((X-x)*(M-y)-(Y-y)*(L-x));
     const flat=ny>nx&&ny>nz,side=!flat&&nx>nz;
     for(let k=j;k<j+9;k+=3)uv.push(.5+xyz[k+(side?2:0)]/xRepeat,flat?xyz[k+2]/yRepeat:1-xyz[k+1]/yRepeat);
   }
   p.attributes.TEXCOORD_0=accessor(uv,2);
   const original=d.materials[p.material];
   p.material=d.materials.push({name:'Estate '+original.name,pbrMetallicRoughness:{
    baseColorTexture:texture(i),baseColorFactor:[...tint,1],roughnessFactor:i===7?.23:ground?.53:.81,metallicFactor:i===7?.25:0
   }})-1;
 }
 const facade=d.meshes.find(m=>/Architectural entrance and facade|Door frame and vehicle bay/.test(m.name));
 const ground=d.meshes.find(m=>m.name.startsWith('Individual pavers'));
 if(ground){
  // Leave the planting to the landscape behind the terrace.
  ground.primitives=ground.primitives.filter(p=>!/^(Plant leaf|Planter soil|Matte ceramic planter|Branches and trunks)/.test(d.materials[p.material].name));
 }
 for(const mesh of [facade,ground].filter(Boolean)){
  for(const p of mesh.primitives){
   const name=d.materials[p.material].name;
   const timber=room===2&&id%2===0;
   if(name==='Exterior surface with real tiled detail'||name==='Stone')finish(p,timber?5:4,garage?6.4:5.3,garage?4:3.25,false,night?[.48,.55,.69]:[.96,.98,1]);
   if(name==='Stone slabs with individual joints'||name==='Concrete')finish(p,6,garage?5.6:3.2,garage?5.6:3.2,true,[.95,.94,.92]);
   if(name==='Reflective architectural glazing'||name==='Tinted glazing')finish(p,7,4.6,3.1,false,[.7,.76,.81]);
   if(name==='Honed entrance trim')finish(p,4,3.8,3.25,false,[.78,.77,.74]);
   if(name==='Oiled timber'||name==='Oak')finish(p,5,2.1,3,false,[.89,.84,.78]);
  }
 }
  const hall=d.nodes.find(n=>n.name.startsWith('Full-depth interior'));
  if(hall)delete hall.mesh;
  const gallery=d.nodes.find(n=>n.name==='Gallery lighting');
  if(gallery&&!garage){
   const mesh=d.meshes[gallery.mesh];
   mesh.primitives=mesh.primitives.filter(p=>{
     const coords=positions(p),idx=[];
     for(let j=0;j<coords.length;j+=9)if(coords[j+2]>0)idx.push(j/3,j/3+1,j/3+2);
     if(!idx.length)return false;
     p.indices=d.accessors.push({bufferView:append(new Uint16Array(idx),34963),componentType:5123,count:idx.length,type:'SCALAR'})-1;
     return true;
   });
   if(!mesh.primitives.length)delete gallery.mesh;
  }
 
 const {build}=await import('./residence46.js');
 const plan=build({d,append,accessor,texture,room,garage,foyer,night,id,facade,ground,positions});
 const len=align(size);d.buffers[0].byteLength=len;
 const json=new TextEncoder().encode(JSON.stringify(d)),bytes=align(json.length);
 const header=new Uint8Array(28+bytes);header.fill(32);header.set(json,20);
 const view=new DataView(header.buffer);
 for(const [k,n] of [[0,0x46546c67],[4,2],[8,header.length+len],[12,bytes],[16,0x4e4f534a],[20+bytes,len],[24+bytes,0x004e4942]])view.setUint32(k,n,true);
 const result=new Blob([header,...chunks,new Uint8Array(len-size)],{type:'model/gltf-binary'});
 const tracks=d.animations.find(a=>a.name==='Open door').channels.filter(c=>c.target.path==='rotation');
 let shift=d.nodes.find(n=>n.name==='Fitted opening')?.translation[0]||0;
 if(!garage&&tracks.length===1){
  const pivot=d.nodes[tracks[0].target.node],leaf=d.nodes[pivot.children[0]];
  const bounds=d.meshes[leaf.mesh].primitives.map(p=>d.accessors[p.attributes.POSITION]);
  const left=Math.min(...bounds.map(a=>a.min[0])),right=Math.max(...bounds.map(a=>a.max[0]));
  const origin=pivot.translation[0]+(leaf.translation?.[0]||0);
  shift+=origin+(left+right)/2-Math.sign(pivot.translation[0])*(right-left)*.12;
 }
 result.plan={...plan,x:shift};result.pathX=shift;
 return result;
}
