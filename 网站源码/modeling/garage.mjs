import {Model} from './glb-core.mjs';
import {geometry,finish,lights,addArchitecture} from './architecture-scenes.mjs';
import {addDoorMotion} from './door-motion.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
const tmp='modeling/.build/r29/';mkdirSync(tmp,{recursive:true});
const records=[];
const palette=[[50,54,56],[179,109,64],[229,218,195],[116,85,60],[85,96,91],[153,156,154],[71,56,54],[213,170,111],[52,68,82],[142,99,61]];
function materials(m,i,wood){
 const make=(n,c,o={})=>finish(m,n,c,o);
 return {skin:make('Panel',palette[i%10],wood?{texture:'wood',tile:1.5,roughness:.48}:{metal:.32,roughness:.4}),
 rim:make('Powder coated perimeter',[40,43,44],{metal:.41,roughness:.38}),
 recess:make('Joint',[22,23,23]),trim:make('Brushed trim',i%3===0?[174,141,89]:[93,93,87],{metal:.64,roughness:.32}),
 pane:make('Tinted glazing',[76,106,121],{metal:.64,roughness:.13}),
 wood:make('Oak',i%2?[205,165,123]:[160,108,71],{texture:'wood',tile:1.43,roughness:.47}),
 wall:make('Stone',[[226,216,195],[177,175,167],[238,225,209]][i%3],{texture:'stone',tile:1.7}),
 floor:make('Concrete',[174,174,170],{texture:'plaster',tile:1.3}),
 lamp:make('Sconce',[254,231,193],{glow:[1,.77,.43]})}
}
function clip(model,nodes,H,sectional){
 const d=model.doc,N=65,channels=[],samplers=[],times=Float32Array.from({length:N},(_,i)=>i/40);
 const input=d.accessors.push({componentType:5126,type:'SCALAR',count:N,bufferView:model.addBuffer(Buffer.from(times.buffer)),min:[0],max:[times.at(-1)]})-1;
 const add=(node,path,arr,n)=>{
 const output=model.addAccessor(arr,n);delete d.bufferViews[d.accessors[output].bufferView].target;
 channels.push({target:{node,path},sampler:samplers.push({input,output,interpolation:'LINEAR'})-1});
 };
 const R=.39,L=H-.27,curve=R*Math.PI/2;
 const track=s=>s<=L?[s,0]:s>=L+curve?[L+R,-R-(s-L-curve)]:[L+R*Math.sin((s-L)/R),R*(Math.cos((s-L)/R)-1)];
 for(let [j,node] of nodes.entries()){
 const tr=[],rot=[],h=H/nodes.length;
 for(let i=0;i<N;i++){
 let u=Math.max(0,Math.min(1,(i/(N-1)-.056)/.888));let t=u*u*(3-2*u),a=t*Math.PI/2,y,z;
 if(sectional){
 // Panels follow a curved return track, with fixed hinge-to-hinge length.
 let s=t*(L+curve+.12),b=track(s),c;
 for(let k=0;k<=j;k++){b=track(s);let lo=s,hi=s+h*1.4;for(let n=0;n<20;n++){let mid=(lo+hi)/2,[Y,Z]=track(mid);if(Math.hypot(Y-b[0],Z-b[1])<h)lo=mid;else hi=mid}s=hi;c=track(s)}
 y=(b[0]+c[0])/2;z=(b[1]+c[1])/2;a=Math.atan2(b[1]-c[1],c[0]-b[0]);
 }else{y=H/2+(H/2-.065)*(1-Math.cos(a));z=-.62*Math.sin(a)}
 tr.push(0,y,z-.16);rot.push(-Math.sin(a/2),0,0,Math.cos(a/2))
 }
 d.nodes[node].translation=tr.slice(0,3);add(node,'translation',tr,3);add(node,'rotation',rot,4)
 }
 d.animations=[{name:'Open door',channels,samplers}]
}
function garage(i){
 const code='CKS-'+String(i+1).padStart(2,'0')+'L',sectional=i>=25,k=i%25,kind=k%5,variant=Math.floor(k/5);
 const m=new Model(),g=geometry(m),b=g.box,H=2.4,W=[3.15,3.65,4.65,3.35,4.25][variant],r=W/2;
 const {skin,rim,recess,trim,pane,wood,wall,floor,lamp}=materials(m,(i*7+Math.floor(i/10)+1)%10,[1,3,7,9].includes(i%10));
 const side=r+2.5;
 b(-side-.5,-.11,-6,side+.5,-.004,13,floor);
 b(-side,3.47,-1.1,side,7,-.6,wall);
 for(let q=-3;q<=3;q++){
 const x=q*1.15;
 b(x-.57,3.53,-.60,x+.57,6.28,-.53,rim);
 b(x-.535,3.57,-.53,x+.536,6.21,-.51,pane);
 if((i+q+30)%4===0)for(let n=0;n<14;n++)b(x-.54+n*.08,3.6,-.51,x-.5+n*.08,6.18,-.42,wood);
 }
 b(-side,3.48,-.61,side,3.57,.49,trim);
 b(-side,3.55,.39,side,3.58,.48,rim);
 b(-side,4.07,.39,side,4.11,.48,rim);
 for(let j=-6;j<=6;j++)b(j*.66-.015,3.55,.40,j*.66+.015,4.08,.44,rim);
 
 b(-side,0,-6,side,3.6,-5.9,wall);b(-side,3.45,-6,side,3.6,.18,wall);
 b(-side,H+.06,-.04,side,3.46,.17,wall);
 b(-side,3.32,-.1,side,3.47,.55,rim);b(-side,3.28,.45,side,3.32,.49,lamp);
 for(let x of [-1,1]){
 const X=x*r,l=Math.min(X,x*side),u=Math.max(X,x*side);
 b(l,0,-.05,u,H+.06,.17,wall);b(x*side-.08,0,-6,x*side+.08,3.5,.15,wall);
 let a=X+x*.45;b(a-.055,1.33,.17,a+.055,1.93,.25,rim);b(a-.034,1.4,.25,a+.034,1.86,.26,lamp);
 if(i%3!==0)for(let n=0;n<15;n++){const v=X+x*(.84+n*.085);b(v-.031,0,.173,v+.031,3.29,.24,wood)}
 b(X-.047,0,-.25,X+.047,H+.06,.034,rim);
 b(X-.037,H+.13,-3.1,X+.037,H+.17,-.48,trim);
 for(let p=1;p<=4;p++)b(x*p*1.03-.003,-.004,.17,x*p*1.03+.003,0,12,recess);
 }
 for(let z=1;z<=11;z++)b(-side,-.004,z,side,0,z+.006,recess);
 b(-r,H,-.03,r,H+.06,.032,rim);
 b(-1.45,3.38,-3.5,1.45,3.45,-3.41,lamp);
 b(-r,0,-5.8,r,.79,-5.12,rim);b(-r,.79,-5.85,r,.87,-5.09,wood);
 for(let j=0;j<6;j++)b(-r+j*W/6,.92,-5.85,-r+(j+1)*W/6-.018,1.84,-5.49,skin);
 g.mesh('Door frame and vehicle bay');
 const n=sectional?5:1,nodes=[],h=H/n;
 for(let j=0;j<n;j++){
 const l=-r+.055,u=r-.055,t=h/2-.007,f=-t;
 b(l,f,-.036,u,t,.028,skin);
 const z=.029;
 if(kind===0||kind===2){
 let count=[36,12,7,48,20][variant];
 for(let c=1;c<count;c++){let x=l+(u-l)*c/count;b(x-.006,f,z,x+.006,t,z+.009,kind===0?recess:trim)}
 }
 if(kind===1||kind===4){
 let bands=sectional?variant%3+1:5+variant*2;
 for(let c=1;c<bands;c++){let y=f+(t-f)*c/bands;b(l,y-.006,z,u,y+.006,z+.004,recess)}
 }
 if(kind===3){
 const cols=variant+2,rows=sectional?1:4;
 for(let a=0;a<cols;a++)for(let d=0;d<rows;d++){let x=l+(u-l)*a/cols,y=f+(t-f)*d/rows,dx=(u-l)/cols,dy=(t-f)/rows;b(x+.045,y+.037,z,x+dx-.045,y+dy-.037,.044,trim);b(x+.059,y+.051,.044,x+dx-.059,y+dy-.051,.052,skin)}
 }
 if(kind===2||kind===4){
 const rows=sectional?[0]:[0,1,2,3,4];
 for(let a of rows){
 const row=sectional?j:a,y=sectional?0:(a-2)*.48;
 if((kind===2&&row!==3&&!(variant===4&&row===4))||(kind===4&&row===0))continue;
 let cols=kind===2?variant+2:variant===4?4:1;
 let length=kind===2||variant===4?W-.38:[.66,.86,1.2,.52][variant];
 let start=kind===2||variant===4?-length/2:variant%2?l+.19:u-.19-length;
 for(let q=0;q<cols;q++){let x=start+q*length/cols,dx=length/cols-.04;
 b(x,y-.132,.039,x+dx,y+.132,.061,rim);b(x+.022,y-.11,.061,x+dx-.022,y+.11,.063,pane)}
 }}
 g.mesh(code+' panel '+(j+1));nodes.push(m.doc.nodes.length-1)
 }
 clip(m,nodes,H,sectional);lights(m,{},H,r);
 const system=sectional?'Sectional overhead':'One-piece tilt-up';
 m.doc.extras={reference:code,approximate:true,system,panels:n};
 writeFileSync(tmp+code+'-entrance.glb',m.bytesForGlb());
 records.push({code,prefix:'CKS',system,hinge:'up',source:sectional?'斐曼车库门.pdf':kind===2?'Silvelox Basculap':'巴赫整板无轨进口车库门.pdf',page:sectional?[7,5,4,8,3][kind]:[26,19,10,25,16][kind],variant:variant+1,pattern:['vertical','horizontal','clerestory','cassette','vision'][kind],width:W,custom:true})
}
for(let i=0;i<50;i++)garage(i);
writeFileSync(tmp+'garage.json',JSON.stringify(records))

