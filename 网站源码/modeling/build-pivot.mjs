import {Model,slab} from './glb-core.mjs';
import {prepareSurface,sculptFace} from './sculpt.mjs';
import {deriveFinishMaps} from './door-finish.mjs';
import {addArchitecture} from './architecture-scenes.mjs';
import {addDoorMotion} from './door-motion.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import sharp from 'sharp';
const data=JSON.parse(readFileSync(new URL('pivot.json',import.meta.url)));
const src=new URL('.build/opd/',import.meta.url),out=new URL('.build/pivots/',import.meta.url);
mkdirSync(out,{recursive:true});
for(const [index,r] of data.entries()){
 const num=index+1;
 if(process.argv[2]&&num<+process.argv[2]||process.argv[3]&&num>+process.argv[3])continue;
 const model=new Model(),{code,name,hardware:k,points:[u,v,end]}=r;
 const path=new URL(code+'.jpg',src);
 const {data:bytes,info}=await sharp(readFileSync(path)).ensureAlpha().raw().toBuffer({resolveWithObject:true});
 const atlas={data:bytes,width:info.width,height:info.height};
 // Sample adjacent finish for the upper/lower print zones of the catalogue.
 const bands={1:[0,.24],2:[0,.11],3:[0,.18],4:[0,.16],6:[0,.11],7:[0,.14],8:[.79,1],9:[.7,1],10:[.84,1],11:[.92,1],13:[.88,1],14:[0,.12],15:[.81,1],16:[0,.09],17:[.86,1],18:[0,.08],20:[0,.08],21:[0,.16],22:[0,.11],23:[0,.24],24:[.88,1],25:[.85,1],26:[0,.21],27:[0,.18],29:[0,.18],31:[.8,1],32:[0,.19],33:[.88,1],34:[0,.16],35:[0,.2],36:[0,.13],37:[.8,1],38:[0,.13],39:[0,.17],40:[0,.15],41:[.77,1],42:[0,.14],43:[.82,1],44:[0,.07],45:[.81,1],46:[0,.13],47:[.78,1],48:[.73,1],49:[0,.19],50:[0,.17]};
 Object.assign(bands,{1:[0,.22],2:[0,.095],6:[0,.105],8:[.78,1],22:[0,.09],27:[0,.16],29:[0,.20],35:[0,.18],39:[0,.14],40:[0,.165],42:[0,.14],50:[0,.13]});
 const band=bands[num],stride=info.width*4;
 if(band)for(let y=0;y<info.height;y++){
 const t=y/info.height;if(t<band[0]||t>=band[1])continue;
 const sy=Math.floor((band[0]===0?2*band[1]-t:2*band[0]-t)*info.height);
 
 if([1,2,11,40,49].includes(num)){
   const a=Math.floor(info.width*(num===1?.34:0)),b=Math.floor(info.width*(num===40?.8:1));
   const sy2=Math.floor((band[0]===0?band[1]+.038*(1-t/band[1]):band[0]-.02)*info.height);
   bytes.copy(bytes,y*stride+a*4,sy2*stride+a*4,sy2*stride+b*4);
 }else bytes.copy(bytes,y*stride,sy*stride,(sy+1)*stride);
 }
 if(num===40)for(let y=0;y<Math.floor(info.height*.166);y++){
   const sy=Math.floor(info.height*.14);bytes.copy(bytes,y*stride+Math.floor(info.width*.76)*4,sy*stride+Math.floor(info.width*.76)*4,(sy+1)*stride)
 }
 if([32,42].includes(num)){
   for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){
    const i=y*stride+4*x,v=y/info.height;
    const level=num===32? (v>.52&&v<.66?145:84): (v>.52&&v<.68?163:29);
    const tint=level+(bytes[i]+bytes[i+1]+bytes[i+2]-300)*.022;
    bytes[i]=tint+3;bytes[i+1]=tint;bytes[i+2]=tint-4
   }
 }
 const maps=await prepareSurface(atlas,r,deriveFinishMaps(atlas,r));
 const face=model.photoMaterial(maps.color,maps);
 const mat=(label,rgb,rough=.45,metal=.2)=>{let i=model.material(label,rgb,rough);model.doc.materials[i].pbrMetallicRoughness.metallicFactor=metal;return i};
 const black=mat('Anodized aluminum',[32,33,33],.37,.56),gasket=mat('Inset seal',[15,14,13],.84,0),brass=mat('Brushed bronze',[194,149,89],.32,.77),steel=mat('Satin nickel',[187,182,163],.29,.78);
 const base=await sharp(maps.color).resize(1,1).raw().toBuffer(),rear=mat('Interior panel',[...base].slice(0,3),.54,.1);
 const metal=[2,13,15,21,35,50].includes(num)?brass:[1,4,11,14,24,30,40,43,48].includes(num)?black:steel;
 const H=2.35,W=H*r.aspect,L=-W/2,R=W/2,sgn=u<.5?1:-1;
 const axis=sgn*(W*.5-Math.min(.24,W*.18)),gap=.009;
 const fixed=new Map(),door=new Map();
 const box=(g,x,y,X,Y,z,Z,m,b=.001)=>slab(g,[[x,y],[X,y],[X,Y],[x,Y]],Z,z,[m,m,m],false,b);
 const disk=(x,y,rad,z,Z,m)=>slab(door,Array.from({length:72},(_,j)=>[x+Math.cos(j*Math.PI/36)*rad,y+Math.sin(j*Math.PI/36)*rad]),Z,z,[m,m,m],false,.001);
 const glass=mat('Fixed sidelight',[122,151,160],.17,.26);model.doc.materials[glass].alphaMode='BLEND';model.doc.materials[glass].pbrMetallicRoughness.baseColorFactor[3]=.39;
 const side=[4,8,14,17,20,25,28,40,41,42,46].includes(num)?.31:0;
 const half=R+gap+.06+side;
 for(const sign of [-1,1]){
 const a=sign*(R+gap+.03);
 box(fixed,a-.03,-.006,a+.03,H+.009,-.078,.075,black,.003);
 box(fixed,a-.025,0,a+.025,H,.075,.078,gasket);
 if(side){
 const x=sign*(half-side/2);
 box(fixed,x-side/2,0,x+side/2,H+.009,-.009,.009,glass);
 box(fixed,sign*(half-.02)-.02,0,sign*(half-.02)+.02,H+.009,-.073,.073,black);
 }
 }
 box(fixed,-half,H+.009,half,H+.071,-.078,.075,black,.003);
 box(fixed,-half,-.021,half,-.002,-.085,.085,steel);
 for(const y of [0,H])box(fixed,axis-.022,y-.001,axis+.022,y+.005,-.021,.021,steel);
 model.mesh('Door frame and stationary pivot bearings',fixed);
 slab(door,[[L,0],[R,0],[R,H],[L,H]],.038,-.038,[null,rear,black],false,.0015);
 for(const sign of [-1,1]){
 const x=sign*(R-.008);box(door,x-.007,0,x+.007,H,.038,.041,black);
 }
 const x=(u-.5)*W,y=(1-v)*H;
 if(num===2){
 const h=.44*H;
 slab(door,Array.from({length:60},(_,i)=>{const t=i*Math.PI/30;return [x+Math.cos(t)*.084+-Math.sin(t)*.059,h+Math.sin(t)*.142]}),.076,.035,[steel,steel,steel],false,.003);
 }else if(k==='v'||k==='h'){
 const X=k==='v'?x:(end-.5)*W,Y=k==='v'?(1-end)*H:y;
 for(const [a,b] of [[x,y],[X,Y]])box(door,a-.014,b-.017,a+.014,b+.017,.034,.106,metal,.003);
 box(door,x-.016,Y-.024,X+.016,y+.024,.099,.129,metal,.005);
 }else if(k==='d'){
 const radius=W*(num===2?.098:.102);
 disk(x,y,radius,.036,.08,black);disk(x,y,radius*.93,.08,.095,metal);
 if([15,18].includes(num))disk(x,y,radius*.69,.095,.097,black);
 }else if(k==='p')box(door,x-.13,y-.23,x+.13,y+.23,.037,.087,brass,.005);
 else {box(door,x-.023,y-.085,x+.023,y+.085,.035,.054,black,.004);disk(x,y,.013,.054,.058,steel)}
 const lockX=sgn<0?R:L;
 box(door,lockX-.001,.85,lockX+.001,1.29,-.014,.014,steel,0);
 for(let i=0;i<5;i++)box(door,lockX-.002,.89+i*.075,lockX+.002,.912+i*.075,-.009,.009,black,0);
 box(door,x-.014,.94,x+.014,1.19,-.091,-.036,metal,.004);
 if(num===48)for(let i=0;i<10;i++)for(let j=0;j<16;j++){
 let X=L+W*(.118+i*.09),Y=.11+j*.143;box(door,X-.034,Y-.041,X+.034,Y+.041,.036,.058,rear,.003);box(door,X-.027,Y-.031,X+.027,Y+.031,.058,.061,black);
 }
 if(num===42)for(let j=1;j<=6;j++)box(door,L,.33*j,R,.33*j+.008,.037,.042,steel);
 const node=model.mesh(code+' '+name,door);
 sculptFace(model,node,{width:W,height:H,left:0,right:1,top:0,bottom:1,arch:0,rail:0,z:.038,face,sample:(u,v)=>maps.sample(u,v)*.32,code});
 model.doc.extras={reference:code,approximate:true,sourcePage:r.page,pivot:axis,leafWidth:W,clearance:gap};
 addDoorMotion(model,[{node,left:axis,right:axis,hingeSide:sgn===1?'right':'left',hingeZ:0,angle:86}]);
 model.doc.nodes[node].translation[1]+=.004;
 const scene=['villa','dubai','wabi','concrete','california','hotel','arrival','saudi'][index%8];
 addArchitecture(model,{width:2*half,height:H+.071},{id:scene});
 writeFileSync(new URL(code+'-entrance.glb',out),model.bytesForGlb());
 if(num%5===0)console.log(code,scene);
}

