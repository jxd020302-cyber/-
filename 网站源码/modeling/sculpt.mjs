import sharp from 'sharp';
import { glazed } from './door-finish.mjs';

// Restrict displacement to local contrast. Broad illumination is removed from the height field.
export async function prepareSurface(atlas,product,maps){
 const image=()=>sharp(atlas.data,{raw:{width:atlas.width,height:atlas.height,channels:4}}).removeAlpha();
 const low=await image().resize(64,96,{fit:'fill'}).blur(4).greyscale().raw().toBuffer();
 const lum=(i)=>.213*atlas.data[i]+.715*atlas.data[i+1]+.072*atlas.data[i+2];
 const mean=low.reduce((a,b)=>a+b,0)/low.length;
 const w=128,h=192,heights=new Float32Array(w*h);
 const lit=(u,v)=>low[Math.min(63,Math.floor(u*64))+64*Math.min(95,Math.floor(v*96))];
 // Real carved and moulded leaves sit around 10-18 mm of relief; a flat slab
 // with a printed pattern sits at two or three. The old 4.2 mm ceiling made every
 // door read as a decal even before the texture was examined up close.
 const amplitude=/relief|swirl|ridge|carved|contour|stud|faceted|panel|sculpt|arched|ornamental/i.test(product.name)? .0125 : .0045;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/(w-1),v=y/(h-1),i=4*(Math.round(u*(atlas.width-1))+Math.round(v*(atlas.height-1))*atlas.width);
  heights[y*w+x]=amplitude*Math.tanh((lum(i)-lit(u,v))/31);
 }
 const bytes=Buffer.from(atlas.data);
 // Remove large-scale illumination that does not belong to the product: tree
 // shadow, a camera flash, the sky gradient. The correction is normalised around
 // the photograph's own mean, so wiping out a diagonal shadow does not also lift
 // or sink the whole leaf.
 const gains=new Float32Array(atlas.width*atlas.height);
 let gainSum=0;
 for(let y=0;y<atlas.height;y++)for(let x=0;x<atlas.width;x++){
  const i=y*atlas.width+x;
  gains[i]=(mean+24)/(lit(x/atlas.width,y/atlas.height)+24);
  gainSum+=gains[i];
 }
 const gainMean=gainSum/gains.length||1;
 for(let y=0;y<atlas.height;y++)for(let x=0;x<atlas.width;x++){
  const i=(y*atlas.width+x)*4;
  const relative=Math.pow(gains[y*atlas.width+x]/gainMean,.9);
  const factor=Math.max(.82,Math.min(1.22,1+(relative-1)*.85));
  for(let c=0;c<3;c++)bytes[i+c]=Math.min(252,Math.round(atlas.data[i+c]*factor));
 }
 const [color,normal,packed,occlusion]=await Promise.all([
  sharp(bytes,{raw:{width:atlas.width,height:atlas.height,channels:4}}).jpeg({quality:93,chromaSubsampling:'4:4:4'}).toBuffer(),
  // Encode at the atlas aspect ratio. No resize, no fit:'fill': stretching these
  // maps into a square tilts the tangent frame and produces the false highlight.
  sharp(maps.normal.data,{raw:{width:maps.normal.width,height:maps.normal.height,channels:4}}).jpeg({quality:92,chromaSubsampling:'4:4:4'}).toBuffer(),
  sharp(maps.packed.data,{raw:{width:maps.packed.width,height:maps.packed.height,channels:4}}).jpeg({quality:88,chromaSubsampling:'4:4:4'}).toBuffer(),
  sharp(maps.occlusion.data,{raw:{width:maps.occlusion.width,height:maps.occlusion.height,channels:4}}).jpeg({quality:84}).toBuffer()]);
 const sample=(u,v)=>{const x=Math.max(0,Math.min(w-1,u*(w-1))),y=Math.max(0,Math.min(h-1,v*(h-1))),i=Math.floor(y)*w+Math.floor(x),j=Math.min(w-1,Math.floor(x)+1)-Math.floor(x),k=y<h-1?w:0,fx=x%1,fy=y%1;return (heights[i]*(1-fx)+heights[i+j]*fx)*(1-fy)+(heights[i+k]*(1-fx)+heights[i+k+j]*fx)*fy;};
 return {color,normal,packed,occlusion,sample};
}

export function sculptFace(model,node,params) {
 const {width,height,left,right,top,bottom,arch,rail,z,face,glass,sample,code}=params;
 const mesh=model.doc.meshes[model.doc.nodes[node].mesh];
 const rows=150,cols=Math.max(8,Math.round(110*(right-left)));
 const pos=[],norm=[],uv=[],tan=[],solid=[],pane=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const u=left+(right-left)*i/cols;
  const roof=Math.max(top,arch*(1-Math.sqrt(Math.max(0,1-(2*u-1)**2)))+rail);
  const v=roof+(bottom-roof)*j/rows;
  // Glass sits behind the relief grid: it must stay perfectly flat, or the
  // displaced surface bends the mullions into waves.
  const flat=glazed(code,u,v);
  const d=flat?0:sample(u,v);
  const du=flat?0:(sample(u+.001,v)-sample(u-.001,v))/(.002*width);
  const dv=flat?0:(sample(u,v+.001)-sample(u,v-.001))/(.002*height);
  const n=Math.hypot(du,dv,1);
  pos.push((u-.5)*width,(1-v)*height,z+d);norm.push(-du/n,dv/n,1/n);uv.push(u,v);const t=Math.hypot(1,du);tan.push(1/t,0,du/t,-1);
 }
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1;
  const list=glazed(code,(uv[a*2]+uv[d*2])/2,(uv[a*2+1]+uv[d*2+1])/2)?pane:solid;list.push(a,c,b,b,c,d);
 }
 const attrs={POSITION:model.addAccessor(pos,3,true),NORMAL:model.addAccessor(norm,3),TEXCOORD_0:model.addAccessor(uv,2),TANGENT:model.addAccessor(tan,4)};
 for(const [indices,mat] of [[solid,face],[pane,glass]])if(indices.length){
  const data=Uint16Array.from(indices),view=model.addBuffer(Buffer.from(data.buffer),34963);
  const index=model.doc.accessors.push({bufferView:view,componentType:5123,count:data.length,type:'SCALAR'})-1;
  mesh.primitives.push({attributes:attrs,indices:index,material:mat});
 }
}
