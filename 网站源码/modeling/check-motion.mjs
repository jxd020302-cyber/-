import fs from 'node:fs';
import {MeshoptDecoder as D} from 'meshoptimizer';
import {Model} from './glb-core.mjs';
import assert from 'node:assert/strict';
await D.ready;
const rows=[],counts={};
for(const folder of ['models/web','pivot'])for(const f of fs.readdirSync('dist/client/assets/'+folder).filter(x=>x.endsWith('.glb'))){
 const m=new Model(fs.readFileSync('dist/client/assets/'+folder+'/'+f)),d=m.doc;
 function read(i){
 const a=d.accessors[i],v=d.bufferViews[a.bufferView],e=v.extensions?.EXT_meshopt_compression;
 const src=e||v,b=m.chunks[0].subarray(src.byteOffset||0,(src.byteOffset||0)+src.byteLength);
 let raw=b;
 if(e){raw=new Uint8Array(v.byteLength);D.decodeGltfBuffer(raw,e.count,e.byteStride,b,e.mode,e.filter)}
 assert.equal(a.componentType,5126);
 const arr=new Float32Array(raw.buffer,raw.byteOffset+(a.byteOffset||0),a.count*({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
 assert(arr.every(Number.isFinite));return arr
 }
 const a=d.animations.find(x=>x.name==='Open door'),rot=[],garage=f.startsWith('CKS');
 for(const {target,sampler} of a.channels){
 const s=a.samplers[sampler],times=read(s.input),values=read(s.output),n=d.nodes[target.node];
 assert(times.every((t,i)=>!i||t>times[i-1]));
 if(target.path==='rotation'){
 const angles=Array.from(times,(_,i)=>2*Math.atan2(values[i*4+(garage?0:1)],values[i*4+3]));
 assert(Math.abs(angles.at(-1)-angles[0])>1,f);
 assert(angles.every((x,i)=>!i||(x-angles[i-1])*Math.sign(angles.at(-1)-angles[0])>=-.001),f);
 rot.push([n.translation?.[0],angles]);
 }else assert(garage&&values.at(-2)>values[1],f);
 }
 assert(rot.length>0,f);
 if(!garage&&rot.length===2)assert(rot[0][1].at(-1)*rot[1][1].at(-1)<0,f);
 if(d.extras?.stileRevision===42){
 for(const n of d.nodes.filter(n=>n.name.endsWith(' leaf'))){
 const ps=d.meshes[n.mesh].primitives.map(p=>d.accessors[p.attributes.POSITION]);
 const left=n.name.includes('left'),x=-n.translation[0],seam=(d.extras.seam-.5)*2*Math.abs(x);
 if(rot.length===2){
 const w=Math.abs(x-seam)-.006;
 const intrusion=Math.hypot(w,.082)-w;
 assert(intrusion<.012,f);
 assert(ps.every(a=>left?a.max[0]<seam:a.min[0]>seam),f)
 }
 }
 }
 const mode=garage?(rot.length===1?'整板上翻':'分段提升'):f.startsWith('OPD')?'偏轴':rot.length===2?'双扇':rot[0][0]<0?'左轴':'右轴';
 counts[mode]=(counts[mode]||0)+1;
 rows.push([f,mode,rot.map(x=>Math.round(x[1].at(-1)*180/Math.PI)).join('/'),d.extras?.stileRevision===42?'调整':'保留'])
}
assert.equal(rows.length,379);console.log(counts);
fs.writeFileSync('../开门核查42.csv','\ufeff文件,动画类型,末帧旋转角度,本次处理\n'+rows.map(r=>r.join(',')).join('\n'));
