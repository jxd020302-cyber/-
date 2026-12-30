import fs from 'node:fs';
import sharp from 'sharp';
import {Model} from './glb-core.mjs';
const dir='dist/client/assets/pivot/',K='KHR_materials_variants',names=['Frosted','Reeded','Amber','Smoke','Diamond'];
// Procedural pane height fields, local normals and transmitted light in pane space.
for(let k=0;k<5;k++){
 const w=192,h=384,c=Buffer.alloc(w*h*3),norm=Buffer.alloc(c.length);
 const rgb=[[222,228,218],[168,202,197],[237,177,100],[114,138,156],[205,221,213]][k];
 const tau=2*Math.PI,phase=(x,y)=>k===1?Math.cos(16*x*tau):k===2?Math.cos(9*x*tau)+.16*Math.sin(18*x*tau):k===3?.45*Math.cos(26*y*tau):k===4?Math.pow(Math.cos((2*x+4*y)*Math.PI),24)+Math.pow(Math.cos((2*x-4*y)*Math.PI),24):0;
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i/w,y=j/h,u=3*(i+j*w),grain=Math.sin(i*234+j*7831)*.018;
  const dx=(phase(x+.005,y)-phase(x-.005,y))*1.25,dy=(phase(x,y+.0025)-phase(x,y-.0025))*1.8;
  const a=1/Math.hypot(1,dx,dy);
  const l=.87+.09*Math.cos((x*.45+y)*tau)+.09*Math.sin((x-y)*tau)+grain+.105*phase(x,y)+.07*dx;
  for(let t=0;t<3;t++){c[u+t]=Math.min(255,rgb[t]*l);norm[u+t]=127.5*(1+a*[dx,dy,1][t])}
 }
 for(let [data,id] of [[c,'c'],[norm,'n']])await sharp(data,{raw:{width:w,height:h,channels:3}}).jpeg({quality:86,chromaSubsampling:'4:4:4'}).toFile(dir+'pane-'+k+id+'.jpg');
}
for(let n=9;n<=42;n++){
 const f=dir+'GD-'+String(n).padStart(2,'0')+'L-entrance.glb',m=new Model(fs.readFileSync(f)),d=m.doc;
 if(d.extensions?.[K])continue;
 const old=d.materials.findIndex(t=>t.name==='Privacy glass');
 if(old<0)throw Error(f);
 (d.extensions??={})[K]={variants:names.map(name=>({name}))};d.extensionsUsed.push(K);
 const tex=(k,id)=>({index:d.textures.push({source:d.images.push({uri:'pane-'+k+id+'.jpg',mimeType:'image/jpeg'})-1})-1});
 const variants=names.map((name,i)=>({variants:[i],material:d.materials.push({name:name+' glass',doubleSided:true,alphaMode:'BLEND',pbrMetallicRoughness:{baseColorFactor:[.92,1,1,[.94,.81,.83,.75,.86][i]],metallicFactor:[.04,.22,.24,.34,.17][i],roughnessFactor:[.52,.24,.27,.2,.22][i],baseColorTexture:tex(i,'c')},normalTexture:{...tex(i,'n'),scale:.65}})-1}));
 let cnt=0;
 for(let mesh of d.meshes)for(let p of mesh.primitives)if(p.material===old){
  const {min:[l,b],max:[r,t]}=d.accessors[p.attributes.POSITION],z=.002;
  const v=[l,b,z,r,b,z,r,t,z,l,b,z,r,t,z,l,t,z];
  p.attributes={POSITION:m.addAccessor(v,3,true),NORMAL:m.addAccessor(Array(6).fill([0,0,1]).flat(),3),TEXCOORD_0:m.addAccessor([0,1,1,1,1,0,0,1,1,0,0,0],2),TANGENT:m.addAccessor(Array(6).fill([1,0,0,-1]).flat(),4)};
  delete p.indices;p.material=variants[0].material;p.extensions={[K]:{mappings:variants}};cnt++
 }
 if(cnt!==(n>=39?2:1))throw Error(f);
 fs.writeFileSync(f,m.bytesForGlb());
}
