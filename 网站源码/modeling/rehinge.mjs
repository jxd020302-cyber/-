import fs from 'node:fs';
import {Model,slab} from './glb-core.mjs';
import {addDoorMotion} from './door-motion.mjs';
import {sculptFace} from './sculpt.mjs';
import {MeshoptDecoder as D,MeshoptEncoder as E} from 'meshoptimizer';
await Promise.all([D.ready,E.ready]);
// Rectified front view: meeting stile fraction, fittings [cx,cy,w,h,round] in %.
// Null seam denotes a single leaf. Unknown handing is retained on other models.
const plans={
 MMD:{
  1:[.5,[50,57,19,30,1]],2:[.5,[54,57,4,8]],3:[.5,[50,55,19,18,1]],
  4:[.292,[38,51,5,17]],5:[.28,[28,55,24,12,1]],7:[.5,[50,48,12,9,1]],
  8:[.5,[50,62,10,7,1]],11:[.5,[50,57,18,13,1]],12:[.5,[50,68,35,16,1]],
  21:[null,[50,59,67,4],'right'],23:[.346,[49,52,3,72]],24:[.5,[53,65,3,7]],
  25:[.5,[50,60,15,10,1]],26:[.697,[64,48,6,16]],27:[.5,[55,54,5,9]],28:[.728,[65,53,6,14]]
 },
 GD:{6:[null,[91,55,6,13],'left']},
 WGED:{4:[.711,[65,50,7,15]],5:[.423,[42.3,51,17,18,1]]},
 GZL:{19:[.265,[32,54,6,11]],20:[.265,[32,54,6,11]],21:[.32,[38,54,6,11]],22:[.473,[34,52,6,11]]}
};
const ext='EXT_meshopt_compression';
for(const [series,items] of Object.entries(plans))for(const [n,[ratio,fit,side]] of Object.entries(items)){
 const code=series+'-'+n.padStart(2,'0')+'L',file='dist/client/assets/pivot/'+code+'-entrance.glb';
 const model=new Model(fs.readFileSync(file)),d=model.doc;
 if(d.extras.stileRevision===42)continue;
 const old=d.nodes[1],face=d.meshes[old.mesh].primitives.at(-1);
 const acc=d.accessors[face.attributes.POSITION],v=d.bufferViews[acc.bufferView],e=v.extensions[ext];
 if(acc.count!==111*151||d.animations[0].channels.length!==1||d.nodes[2].children[0]!==1)throw Error(code);
 const data=new Uint8Array(v.byteLength);
 D.decodeGltfBuffer(data,e.count,e.byteStride,model.chunks[0].subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
 const grid=new Float32Array(data.buffer);
 if(Math.abs(grid[0]-acc.min[0])>.001||Math.abs(grid[1]-2.35)>.001)throw Error('grid '+code);
 function sample(u,v){
  const x=Math.max(0,Math.min(110,u*110)),y=Math.max(0,Math.min(150,v*150)),i=Math.min(109,Math.floor(x)),j=Math.min(149,Math.floor(y));
  function row(k){const p=(k*111+i)*3+2;return grid[p]+(grid[p+3]-grid[p])*(x-i)}
  return row(j)+(row(j+1)-row(j))*(y-j)-.038;
 }
 const R=Math.abs(old.translation[0]),W=2*R,H=2.35,S=(ratio-.5)*W;
 d.scenes[0].nodes=d.scenes[0].nodes.filter(i=>i!==2);
 d.animations=[];
 const leaves=[],start=d.bufferViews.length;
 const metal=model.material('Recessed metal trim',[95,84,70],.32);d.materials[metal].pbrMetallicRoughness.metallicFactor=.7;
 for(let [l,r,hingeSide] of ratio?[[-R,S-.006,'left'],[S+.006,R,'right']]:[[-R,R,side]]){
  const g=new Map(),edge=hingeSide==='left'?r:l;
  slab(g,[[l,0],[r,0],[r,H],[l,H]],.038,-.038,[null,2,1]);
  slab(g,[[edge-.0005,.93],[edge+.0005,.93],[edge+.0005,1.16],[edge-.0005,1.16]],.015,-.016,[3,3,3]);
  const [u,v,w,h,round]=fit;
  let pts=round?Array.from({length:48},(_,i)=>[u+w/2*Math.cos(i*Math.PI/24),v-h/2*Math.sin(i*Math.PI/24)]):[[u-w/2,v+h/2],[u+w/2,v+h/2],[u+w/2,v-h/2],[u-w/2,v-h/2]];
  // Clip hardware to the moving leaf, keeping UVs on the original photograph.
  pts=pts.map(([x,y])=>[(x/100-.5)*W,H*(1-y/100)]);
  for(const [bound,sign] of [[l+.0055,1],[r-.0055,-1]]){
   pts=pts.flatMap(([x,y],i,a)=>{
    const [X,Y]=a[(i+1)%a.length],inside=sign*(x-bound)>=0;
    const out=inside?[[x,y]]:[];
    if(inside!==(sign*(X-bound)>=0))out.push([bound,y+(Y-y)*(bound-x)/(X-x)]);
    return out;
   });
  }
  if(pts.length>=3)slab(g,pts.map(([x,y])=>[x,y,x/W+.5,1-y/H]),.066,.035,[0,metal,metal],true,.001);
  const node=model.mesh(code+' '+hingeSide+' leaf',g);
  sculptFace(model,node,{width:W,height:H,left:l/W+.5,right:r/W+.5,top:0,bottom:1,arch:0,rail:0,z:.038,face:0,sample,code});
  leaves.push({node,left:l,right:r,hingeSide,hingeZ:-.038,angle:84});
 }
 addDoorMotion(model,leaves);
 d.extras.stileRevision=42;d.extras.seam=ratio;
 // Keep original architecture and images byte-for-byte, drop obsolete leaf data.
 const bin=Buffer.concat(model.chunks),out=new Model();out.doc=d;
 const memo=new Map();
 function compact(key){
  const list=d[key];d[key]=[];
  return i=>{const k=key+i;if(!memo.has(k))memo.set(k,d[key].push(list[i])-1);return memo.get(k)};
 }
 const node=compact('nodes'),mesh=compact('meshes'),access=compact('accessors');
 d.scenes[0].nodes=d.scenes[0].nodes.map(node);
 for(const a of d.nodes){if(a.children)a.children=a.children.map(node);if(a.mesh!=null)a.mesh=mesh(a.mesh)}
 for(const m of d.meshes)for(const p of m.primitives){for(const k in p.attributes)p.attributes[k]=access(p.attributes[k]);if(p.indices!=null)p.indices=access(p.indices)}
 for(const a of d.animations){for(const c of a.channels)c.target.node=node(c.target.node);for(const s of a.samplers){s.input=access(s.input);s.output=access(s.output)}}
 const views=d.bufferViews;d.bufferViews=[];d.buffers[1].byteLength=0;
 function mapView(i,count){
  if(memo.has(i))return memo.get(i);
  const v=views[i],old=v.extensions?.[ext],s=old||v;
  let b=bin.subarray(s.byteOffset||0,(s.byteOffset||0)+s.byteLength),enc=old;
  if(i>=start&&v.target&&count>100){
   let stride=b.length/count,mode=v.target===34963?'TRIANGLES':'ATTRIBUTES';
   let filter='NONE';
   if(mode==='ATTRIBUTES'){
    const a=d.accessors.find(x=>x.bufferView===i);
    const floats=new Float32Array(b.buffer,b.byteOffset,b.length/4);
    if(stride===16||stride===12&&!a.min){
     const vectors=stride===16?floats:new Float32Array(count*4);
     if(stride===12)for(let k=0;k<count;k++)vectors.set(floats.subarray(k*3,k*3+3),k*4);
     stride=stride===16?4:8;
     b=Buffer.from(E.encodeFilterOct(vectors,count,stride,stride===8?11:8));
     a.componentType=stride===8?5122:5120;a.normalized=true;v.byteStride=stride;v.byteLength=b.length;
     filter='OCTAHEDRAL';
    }else{
     b=Buffer.from(E.encodeFilterExp(floats,count,stride,stride===8?14:17,'SharedComponent'));
     filter='EXPONENTIAL';
     if(a.min){
      const q=new Float32Array(b.length/4),encoded=E.encodeGltfBuffer(b,count,stride,mode,0);
      D.decodeGltfBuffer(new Uint8Array(q.buffer),count,stride,encoded,mode,filter);
      for(let j=0;j<3;j++){const values=q.filter((_,k)=>k%3===j);a.min[j]=Math.min(...values);a.max[j]=Math.max(...values)}
     }
    }
   }
   b=Buffer.from(E.encodeGltfBuffer(b,count,stride,mode,0));enc={buffer:0,byteLength:b.length,byteStride:stride,count,mode,filter};
  }
  let j=out.addBuffer(b,v.target),dest=d.bufferViews[j];
  if(enc){
   enc.byteOffset=dest.byteOffset;Object.assign(dest,{buffer:1,byteOffset:d.buffers[1].byteLength,byteLength:v.byteLength,extensions:{[ext]:enc}});
   d.buffers[1].byteLength+=Math.ceil(v.byteLength/4)*4;
  }
  if(v.byteStride)dest.byteStride=v.byteStride;
  memo.set(i,j);return j;
 }
 for(const a of d.accessors)a.bufferView=mapView(a.bufferView,a.count);
 for(const im of d.images)if(im.bufferView!=null)im.bufferView=mapView(im.bufferView);
 const bytes=out.bytesForGlb();console.log(code,bytes.length);fs.writeFileSync(file,bytes);
}

