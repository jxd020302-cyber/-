import fs from 'node:fs';
import {createHash} from 'node:crypto';
const dir='dist/client/assets/pivot/',map=new Map(),items=[];
for(let f of fs.readdirSync(dir).filter(f=>f.endsWith('.glb'))){
 let b=fs.readFileSync(dir+f),e=20+b.readUInt32LE(12),d=JSON.parse(b.toString('utf8',20,e)),bin=b.subarray(e+8),list=[];
 for(let im of d.images||[]){
 if(im.uri)continue;
 let v=d.bufferViews[im.bufferView],data=bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),key=createHash('sha256').update(data).digest('hex').slice(0,24)+(im.mimeType==='image/jpeg'?'.jpg':'.webp');
 map.set(key,(map.get(key)||0)+1);list.push({key,data,im,v})}
 items.push({f,d,bin,list,b})
}
let save=0;
for(let {f,d,bin,list,b} of items){
 let rem=new Set();
 for(let {key,data,im,v} of list)if(map.get(key)>1&&data.length>1500){
 if(!fs.existsSync(dir+key)){fs.writeFileSync(dir+key,data);save-=data.length}
 rem.add(im.bufferView);delete im.bufferView;im.uri=key;
 }
 if(!rem.size)continue;
 let views=[],idx=[],chunks=[],len=0;
 for(let [i,v] of d.bufferViews.entries()){
 if(rem.has(i))continue;
 idx[i]=views.length;views.push(v);
 let a=v.buffer===0?v:v.extensions?.EXT_meshopt_compression;
 if(!a||a.buffer!==0)throw Error(f);
 chunks.push(bin.subarray(a.byteOffset,a.byteOffset+a.byteLength),Buffer.alloc((-a.byteLength)&3));a.byteOffset=len;len+=(a.byteLength+3)&~3
 }
 for(let a of [...d.accessors,...d.images])if(a.bufferView!=null){if(idx[a.bufferView]==null)throw Error(f);a.bufferView=idx[a.bufferView]}
 d.bufferViews=views;d.buffers[0].byteLength=len;
 let j=Buffer.from(JSON.stringify(d)),jp=Buffer.alloc((-j.length)&3,32),h=Buffer.from(b.subarray(0,20)),bh=Buffer.alloc(8);
 h.writeUInt32LE(j.length+jp.length,12);bh.writeUInt32LE(len);bh.write('BIN',4);
 let out=Buffer.concat([h,j,jp,bh,...chunks]);out.writeUInt32LE(out.length,8);save+=b.length-out.length;fs.writeFileSync(dir+f,out)
}
console.log('Saved',save/1048576,'MiB');
