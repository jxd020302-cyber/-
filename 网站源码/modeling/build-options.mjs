import {Model} from './glb-core.mjs';
import {geometry,finish,lights,addArchitecture} from './architecture-scenes.mjs';
import {addDoorMotion} from './door-motion.mjs';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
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

function study(prefix,number,k,variant,source){
 const m=new Model(),g=geometry(m),b=g.box,glass=prefix==='GD',double=glass&&variant===3;
 const code=prefix+'-'+String(number).padStart(2,'0')+'L';
 const {rim,skin,recess,trim,wood,pane}=materials(m,glass?[0,2,8,4][variant]:[3,1,7,9][variant],!glass);
 const H=2.35,W=double?1.58:glass?1.07:1.16,R=W/2;
 const metal=finish(m,'Latch',[164,143,99],{metal:.71,roughness:.26});
 const tint=finish(m,'Privacy glass',[[98,126,134],[139,151,141],[70,89,110],[119,105,85]][variant],{metal:.25,roughness:.15});
 const gl=m.doc.materials[tint.index];gl.alphaMode='BLEND';gl.pbrMetallicRoughness.baseColorFactor[3]=[.48,.79,.63,.54][variant];
 for(let sign of [-1,1])b(sign*(R+.033)-.03,0,-.077,sign*(R+.033)+.03,H+.004,.072,rim);
 b(-R-.063,H+.004,-.077,R+.063,H+.068,.072,rim);
 b(-R-.063,-.019,-.084,R+.063,0,.078,trim);
 g.mesh('Door frame');
 const leaves=[];
 for(let side of double?[-1,1]:[variant===1?1:-1]){
 const x=double&&side===1?.004:-R,X=double&&side===-1?-.004:R,w=X-x,c=(x+X)/2;
 let handle=side===1?x+.096:X-.096;
 function field(l,y,r,t,mat){b(l,y,-.037,r,t,.037,mat)}
 function line(l,y,r,t,mat,z=.044){b(l,y,.037,r,t,z,mat)}
 if(glass){
 const [cols,rows,bottom,pad,top]=[[2,3,.72,.16,.2],[1,1,.12,.15,.12],[3,5,.23,.165,.14],[2,2,1.15,.18,.18],[1,5,.35,.24,.21],[2,5,.1,.13,.12],[3,3,.54,.16,.16],[1,3,.15,.33,.15],[4,2,.95,.16,.2],[2,4,.4,.18,.24]][k];
 const L=x+pad*w,U=X-pad*w,B=bottom,T=H-top;
 field(x,0,L,H,skin);field(U,0,X,H,skin);field(L,0,U,B,skin);field(L,T,U,H,skin);
 b(L,B,-.008,U,T,.008,tint);
 const grid=variant===1?metal:rim;
 for(let i=0;i<=cols;i++){let z=L+i*(U-L)/cols;b(z-.013,B-.014,-.027,z+.013,T+.014,.042,grid)}
 for(let i=0;i<=rows;i++){let z=B+i*(T-B)/rows;b(L,z-.014,-.027,U,z+.014,.043,grid)}
 if(B>.45){for(let q of [B-.08,.09])line(L,q,U,q+.018,trim);for(let v of [L,U-.018])line(v,.09,v+.018,B-.08,trim)}
 handle=side===1?x+pad*w*.52:X-pad*w*.52;
 }else{
 field(x,0,X,H,skin);
 const strips=[1,2,4,7,11,3,9,5][k];
 if(variant===0||variant===2){
 for(let v=0;v<strips;v++){let u=x+w*(v+1)/(strips+1);line(u-.005,0,u+.005,H,variant===0?trim:recess)}
 if(variant===2)line(x,.89,X,1.06,rim,.054);
 }else{
 for(let v=0;v<strips;v++){let u=H*(v+1)/(strips+1);line(x,u-.006,X,u+.006,variant===1?trim:recess)}
 if(variant===3)line(x+.13,0,x+.31,H,wood,.051);
 }
 }
 const low=variant===1?.93:.75,high=variant===1?1.27:1.66;
 for(const h of [low,high])b(handle-.015,h-.02,.03,handle+.015,h+.02,.114,metal);
 b(handle-.017,low-.035,.098,handle+.017,high+.035,.135,variant===0?rim:metal);
 b(handle-.024,.58,.037,handle+.024,.69,.055,rim);
 g.mesh(code+' panel '+side);
 leaves.push({node:m.doc.nodes.length-1,left:x,right:X,hingeSide:side===1?'right':'left',angle:83})
 }
 m.doc.extras={reference:code,approximate:true};addDoorMotion(m,leaves);
 addArchitecture(m,{width:W+.126,height:H+.068},{id:['villa','wabi','hotel','dubai','concrete','arrival'][(number+variant)%6]});
 writeFileSync(tmp+code+'-entrance.glb',m.bytesForGlb());
 records.push({prefix,code,source,custom:true,variant:variant+1,pattern:k+1,hinge:double?'d':variant===1?'r':'l'})
}
const sources=JSON.parse(readFileSync('modeling/inspiration.json','utf8'));
for(let [key,first,count,n] of [['GD',9,34,10],['WGED',16,26,8]])for(let i=0;i<count;i++)study(key,first+i,i%n,Math.floor(i/n),sources[key][i%n]);
writeFileSync(tmp+'studies.json',JSON.stringify(records))

