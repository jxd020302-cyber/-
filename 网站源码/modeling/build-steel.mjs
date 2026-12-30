import {Model,slab} from './glb-core.mjs';
import {prepareSurface,sculptFace} from './sculpt.mjs';
import {deriveFinishMaps} from './door-finish.mjs';
import {addArchitecture} from './architecture-scenes.mjs';
import {addDoorMotion} from './door-motion.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import sharp from 'sharp';
import {join} from 'node:path';
const refs=JSON.parse(readFileSync('modeling/.build/proofs/steel.json','utf8')),out='dist/client/assets/pivot/',tmp='modeling/.build/r29/';
mkdirSync(tmp,{recursive:true});
for(let [i,p] of refs.entries()){
 const {code,hinge}=p;
 const input=sharp('modeling/.build/proofs/'+code+'.jpg');
 const {width:w,height:h}=await input.metadata(),L=Math.round(.051*w),T=Math.round(.025*h),width=w-2*L,height=h-T-Math.round(.013*h);
 const {data,info}=await input.extract({left:L,top:T,width,height}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const model=new Model(),atlas={data,width:info.width,height:info.height},ref={code,name:p.prefix==='WGED'?'wood-look panel':p.prefix==='DED'?'relief':'panel'};
 const maps=await prepareSurface(atlas,ref,deriveFinishMaps(atlas,ref));
 const face=model.photoMaterial(maps.color,maps);
 const avg=await sharp(maps.color).resize(1,1).raw().toBuffer();
 const dark=model.material('Frame',[44,41,38],.43),rear=model.material('Interior finish',[...avg].slice(0,3),.56),steel=model.material('Latch',[147,141,130],.29);
 const H=2.35,W=H*width/height,R=W/2,half=R+.064,frame=new Map(),leaves=[];
 const block=(g,l,b,r,t,z,Z,m)=>slab(g,[[l,b],[r,b],[r,t],[l,t]],Z,z,[m,m,m],false,.001);
 for(const a of [-R-.034,R+.034])block(frame,a-.03,0,a+.03,H+.005,-.08,.058,dark);
 block(frame,-half,H+.005,half,H+.065,-.08,.058,dark);
 block(frame,-half,-.016,half,0,-.092,.095,steel);model.mesh('Door frame',frame);
 for(const side of hinge==='d'?['l','r']:[hinge]){
  const l=hinge==='d'&&side==='r'?.002:-R,r=hinge==='d'&&side==='l'?-.002:R;
  const g=new Map();slab(g,[[l,0],[r,0],[r,H],[l,H]],.038,-.038,[null,rear,dark]);
  const edge=side==='l'?r:l;
  block(g,edge-.001,.91,edge+.001,1.16,-.018,.019,steel);
  const node=model.mesh(code+' '+side,g);
  sculptFace(model,node,{width:W,height:H,left:l/W+.5,right:r/W+.5,top:0,bottom:1,arch:0,rail:0,z:.038,face,sample:(u,v)=>maps.sample(u,v)*.45,code});
  leaves.push({node,left:l,right:r,hingeSide:side==='l'?'left':'right',angle:84});
 }
 model.doc.extras={reference:code,approximate:true};
 addDoorMotion(model,leaves);
 addArchitecture(model,{width:half*2,height:H+.065},{id:['villa','dubai','wabi','concrete','saudi','hotel','arrival'][i%7]});
 writeFileSync(tmp+code+'-entrance.glb',model.bytesForGlb());
 if(!(i%10))console.log(code)
}
