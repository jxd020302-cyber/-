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
 const files=foyer?[room,4,6]:garage?[room,4,5,6,7]:[room,4,5,6,7,8];
 await Promise.all([decoder,...files.map(async i=>{
   const res=await fetch('/assets/estate44/'+i+'.jpg',{signal:AbortSignal.timeout(10000)});
   if(!res.ok)throw Error('Scene texture unavailable');
   images.set(i,new Uint8Array(await res.arrayBuffer()));
 })]);
 const textures=new Map();
 function texture(i){
   if(!textures.has(i)){
     const source=d.images.push({bufferView:append(images.get(i)),mimeType:'image/jpeg'})-1;
     const sampler=d.samplers.push({wrapS:33648,wrapT:33648,magFilter:9729,minFilter:9987})-1;
     textures.set(i,d.textures.push({source,sampler})-1);
   }
   return {index:textures.get(i)};
 }
 function accessor(values,n,bounds=false){
   const arr=new Float32Array(values),a={bufferView:append(arr,34962),componentType:5126,type:'VEC'+n,count:arr.length/n};
   if(bounds){
    a.min=[0,1,2].map(k=>Math.min(...arr.filter((_,j)=>j%3===k)));
    a.max=[0,1,2].map(k=>Math.max(...arr.filter((_,j)=>j%3===k)));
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
 if(foyer){
  const lobby=d.meshes.find(m=>m.name.startsWith('Full-depth'));
  lobby.primitives=lobby.primitives.filter(p=>d.materials[p.material].name!=='Warm gray upholstery');
  for(const p of lobby.primitives){
   const name=d.materials[p.material].name;
   if(name==='Foyer walls')finish(p,4,6.4,4.6,false,[.96,.96,.96]);
   if(name==='Stone slabs with individual joints')finish(p,6,3.2,3.2,true,[.94,.94,.94]);
  }
  delete d.nodes.find(n=>n.name==="Gallery lighting").mesh;}else{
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
 }
 // Perspective-matched room shell. UVs meet at the wall returns and floor.
 const tex=texture(room),lit=foyer?1.25:[.78,.72,.76,.65][room];
 const material=d.materials.push({name:'Daylit interior',doubleSided:true,
   pbrMetallicRoughness:{baseColorFactor:[.06,.06,.06,1],baseColorTexture:tex,metallicFactor:0,roughnessFactor:1},
   emissiveTexture:tex,emissiveFactor:[lit,lit,lit]})-1;
 const xyz=[],uv=[],norm=[];
 function quad(a,b,c,e){
  for(const [x,y,z,u,v] of [a,b,c,a,c,e]){xyz.push(x,y,z);uv.push(u,v);norm.push(0,0,1)}
 }
 const depth=garage?4.88:foyer?2.06:3.65,near=garage?.1:.065;
 const w=garage?3.47:foyer?1.65:2.15,h=garage?3.39:3.36;
 const lo=garage?.002:foyer?.008:-.006;
 const u=foyer?.24:garage?.055:.06,v=.06,f=garage?.81:.84;
 const A=[-w,lo,-depth,u,f],B=[w,lo,-depth,1-u,f],C=[w,h,-depth,1-u,v],F=[-w,h,-depth,u,v];
 const a=[-w,lo,-near,0,1],b=[w,lo,-near,1,1],c=[w,h,-near,1,0],e=[-w,h,-near,0,0];
 quad(A,B,C,F);quad(a,b,B,A);quad(F,C,c,e);quad(a,A,F,e);quad(B,b,c,C);
 const mesh=d.meshes.push({name:'Residence',primitives:[{attributes:{POSITION:accessor(xyz,3,true),NORMAL:accessor(norm,3),TEXCOORD_0:accessor(uv,2)},material}]})-1;
 d.scenes[d.scene||0].nodes.push(d.nodes.push({name:'Residence',mesh})-1);
 // Extend the scene past the side returns so oblique camera angles see a garden.
 if(!garage&&!foyer){
  const garden=texture(8);
  xyz.length=uv.length=norm.length=0;
  quad([-8,-.39,7,0,3],[8,-.39,7,5,3],[8,-.39,-4.2,5,0],[-8,-.39,-4.2,0,0]);
  const wall=facade?.primitives.find(p=>d.materials[p.material].name==='Estate Exterior surface with real tiled detail');
  if(wall&&ground){
   const span=d.accessors[wall.attributes.POSITION].max[0],floor=ground.primitives.find(p=>d.materials[p.material].name==='Estate Stone slabs with individual joints');
   if(floor&&d.accessors[floor.attributes.POSITION].min[1]<-.35){
    quad([-span,-.43,.15,0,.12],[span,-.43,.15,2,.12],[span,0,.15,2,0],[-span,0,.15,0,0]);
    for(const sign of [-1,1]){
     const x=sign*span;
     quad([x,-.43,-1.39,0,.12],[x,-.43,.15,.5,.12],[x,0,.15,.5,0],[x,0,-1.39,0,0]);
    }
   }
  }
  const paving=d.materials.push({name:'Approach',doubleSided:true,pbrMetallicRoughness:{baseColorTexture:texture(6),baseColorFactor:[.56,.57,.6,1],metallicFactor:0,roughnessFactor:.8}})-1;
  const pad=d.meshes.push({name:'Approach',primitives:[{attributes:{POSITION:accessor(xyz,3,true),NORMAL:accessor(norm,3),TEXCOORD_0:accessor(uv,2)},material:paving}]})-1;
  d.scenes[d.scene||0].nodes.push(d.nodes.push({name:'Approach',mesh:pad})-1);
  const gardenMat=d.materials.push({name:'Olive courtyard',doubleSided:true,emissiveTexture:garden,emissiveFactor:night?[.06,.08,.12]:[.56,.56,.56],pbrMetallicRoughness:{baseColorFactor:[0,0,0,1],metallicFactor:0}})-1;
  xyz.length=uv.length=norm.length=0;
  for(const s of [-1,1]){
   const x=s*8.4;
   const l=s<0?.38:0,r=s<0?1:.74;quad([0,-1.5,-4.2,l,1],[x,-1.5,-4.2,r,1],[x,5,-4.2,r,0],[0,5,-4.2,l,0]);
  }
  const walls=d.meshes.push({name:'Courtyard',primitives:[{attributes:{POSITION:accessor(xyz,3,true),NORMAL:accessor(norm,3),TEXCOORD_0:accessor(uv,2)},material:gardenMat}]})-1;
  d.scenes[d.scene||0].nodes.push(d.nodes.push({name:'Courtyard',mesh:walls})-1);
 }
 const len=align(size);d.buffers[0].byteLength=len;
 const json=new TextEncoder().encode(JSON.stringify(d)),bytes=align(json.length);
 const header=new Uint8Array(28+bytes);header.fill(32);header.set(json,20);
 const view=new DataView(header.buffer);
 for(const [k,n] of [[0,0x46546c67],[4,2],[8,header.length+len],[12,bytes],[16,0x4e4f534a],[20+bytes,len],[24+bytes,0x004e4942]])view.setUint32(k,n,true);
 return new Blob([header,...chunks,new Uint8Array(len-size)],{type:'model/gltf-binary'});
}
