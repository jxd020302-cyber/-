import {Model,slab} from './glb-core.mjs';
import {prepareSurface,sculptFace} from './sculpt.mjs';
import {deriveFinishMaps} from './door-finish.mjs';
import {addArchitecture} from './architecture-scenes.mjs';
import {addDoorMotion} from './door-motion.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import sharp from 'sharp';
import {join} from 'node:path';
const refs=JSON.parse(readFileSync('modeling/.build/proofs/steel.json','utf8')),out='dist/client/assets/pivot/',tmp='modeling/.build/newsteel/';
mkdirSync(tmp,{recursive:true});
for(let [i,p] of refs.entries()){

 const {code}=p,n=Number(code.slice(4,6)),hinge=[1,6,8,9,14,15,24,26,27,28,29,30,32,33,44,45,46,47,50].includes(n)?'l':'r';
 const input=sharp(out+code+'.webp');
 const {width:w,height:h}=await input.metadata(),pixels=await input.clone().greyscale().raw().toBuffer();
 let l=w,t=h,r=0,b=0;
 for(let j=0;j<pixels.length;j++)if(pixels[j]<204){let x=j%w,y=Math.floor(j/w);l=Math.min(x,l);r=Math.max(x,r);t=Math.min(t,y);b=Math.max(b,y)}
 const L=l+Math.round((r-l)*.049),T=t+Math.round((b-t)*.027),width=r+l-2*L,height=b-T- Math.round(.012*(b-t));
 if(width/height<.37||width/height>.72)throw Error(code);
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
  
  const graphite=model.material('Satin lock casing',[42,42,44],.29);
  let u=({19:.334,20:.324,21:.365,22:.391,14:.656,15:.641})[n]??(side==='l'?.895:.098),v=([26,27,28,41,42,43].includes(n)?.504:n===29||n===30?.56:n===11||n===10?.51:.557);
  let x=(u-.5)*W,y=H*(1-v),hw=.038,hh=[23,24,25].includes(n)?.071:.137;
  // Register the lock to the strongest local contrast in its expected region.
  let best=-1;
  const lum=(X,Y)=>{let a=(Y*width+X)*4;return (data[a]+data[a+1]+data[a+2])/3};
  for(let X=Math.round((u-.055)*width);X<(u+.055)*width;X+=2)for(let Y=Math.round((v-.046)*height);Y<(v+.046)*height;Y+=3){
   let score=0;
   for(let j=-.92;j<=.93;j+=.16){let J=Y+Math.round(j*height*hh/H),dx=Math.round(width*hw/W);score+=Math.min(95,Math.abs(lum(X,J)-(lum(X-dx-4,J)+lum(X+dx+4,J))/2))}
   score-=500*Math.abs(X/width-u)+800*Math.abs(Y/height-v);
   if(score>best){best=score;x=(X/width-.5)*W;y=H*(1-Y/height)}
  }
  const relief=(a,b,c,d,z)=>slab(g,[[a,b],[c,b],[c,d],[a,d]].map(([X,Y])=>[X,Y,X/W+.5,1-Y/H]),z,.036,[face,graphite,graphite],true,.002);
  relief(x-hw,y-hh,x+hw,y+hh,.077);
  if([3,14,15].includes(n)){
   let cx=(({3:.232,14:.55,15:.54})[n]-.5)*W;
   for(let cy of [.42,1.93])block(g,cx-.016,cy-.02,cx+.016,cy+.02,.036,.103,steel);
   block(g,cx-.018,.25,cx+.018,2.095,.097,.128,steel)
  }
  const node=model.mesh(code+' '+side,g);
  sculptFace(model,node,{width:W,height:H,left:l/W+.5,right:r/W+.5,top:0,bottom:1,arch:0,rail:0,z:.038,face,sample:(u,v)=>maps.sample(u,v)*.18,code});
  leaves.push({node,left:l,right:r,hingeSide:side==='l'?'left':'right',angle:84});
 }
 model.doc.extras={reference:code,approximate:true};
 addDoorMotion(model,leaves);
 addArchitecture(model,{width:half*2,height:H+.065},{id:['villa','dubai','wabi','concrete','saudi','hotel','arrival'][i%7]});
 writeFileSync(tmp+code+'-entrance.glb',model.bytesForGlb());
 if(!(i%10))console.log(code)
}
