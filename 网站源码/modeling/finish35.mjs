import {Model,slab} from './glb-core.mjs';
import fs from 'node:fs';
const base='modeling/.build/base35/',dst='dist/client/assets/';
const hand={
 MMD:[ [50,57,19,30,1],[54,57,4,8],[50,55,19,18,1],[38,51,5,17],[30,57,20,12,1],null,[50,48,12,9,1],[50,62,10,7,1],[79,59,4,57],[37,62,6,15],[50,57,18,13,1],[50,68,35,16,1],[9,58,8,24],[15,62,7,13],[63,63,54,21,1],[89,55,13,10,1],[16,56,5,32],[91,53,6,20],[76,47,14,9,1],null,[50,61,67,4],[20,60,14,11,1],[49,52,3,72],[53,65,3,7],[50,60,15,10,1],[64,48,6,16],[55,54,5,9],[65,53,6,14]],
 WGED:[[13,51,6,41],[14,55,20,4],[17,56,18,14,1],[65,50,7,15],[10,53,7,16],null,null,[13,52,8,7,1],[12,56,5,24],[89,60,7,16],[8,60,7,14],[9,56,6,12],[36,61,6,13],[10,46,7,8],[84,54,4,48]],
 GD:[[7,54,4,28],[36,56,5,45],[88,56,6,5,1],[85,65,5,21],[9,55,5,16],null,null,[42,55,3,32]],
 DED:[[50,58,20,13,1],[50,57,10,12],[50,58,15,14,1],[50,53,21,15,1],[50,51,41,26,1],[50,55,17,12,1],[50,57,19,14,1],[50,56,19,13,1],[50,55,43,5],[40,61,14,9,1],[43,57,11,8,1],[38,57,4,42],[50,49,27,22,1],[44,54,4,27],[45,60,4,13],[50,57,21,15,1],[29,63,12,8,1],[50,53,27,21,1]]
};
let total=0,hardware=0;
for(let dir of ['models/web/','pivot/'])for(let f of fs.readdirSync(base+dir).filter(x=>x.endsWith('.glb'))){
 let model=new Model(fs.readFileSync(base+dir+f)),d=model.doc,[kind,num]=f.toUpperCase().split('-'),n=parseInt(num),roots=d.scenes[0].nodes;
 for(let m of d.materials){
  let p=m.pbrMetallicRoughness;if(!p)continue;
  if(m.name==='Exterior relief finish'){
    if(m.normalTexture)m.normalTexture.scale=kind==='GZL'?.065:.16;
    if(m.occlusionTexture)m.occlusionTexture.strength=.32;
    p.metallicFactor=kind==='WGED'?.06:kind==='GZL'?.28:.36;p.roughnessFactor=.96;p.baseColorFactor=[.93,.97,1,1]
  }
  if(m.name==='Privacy glass'){Object.assign(p,{baseColorFactor:[.69,.71,.72,.974],roughnessFactor:.42,metallicFactor:.08});m.doubleSided=true}
  if(m.name==='Tinted glazing'){p.roughnessFactor=.22;p.metallicFactor=.43}
  if(m.name==='Panel'){p.roughnessFactor=kind==='WGED'?.48:.38;p.metallicFactor=kind==='WGED'?.03:.21}
  if(/^(Latch|Brushed trim|Anodized aluminum|Pull hardware|Brushed bronze|Satin nickel|Satin lock casing|Powder coated perimeter)/i.test(m.name)){p.metallicFactor=.64;p.roughnessFactor=.29}
 }
 let h=hand[kind]?.[n-1];
 if(h){
  let R=Math.abs(d.nodes[1].translation[0]),W=2*R,H=2.35;
  for(let idx of (kind==='DED'||kind==='GD'&&n===8?[1,2]:[1])){
   if(d.nodes[idx]?.mesh==null)continue;
   let [u,v,w,t,round]=h;if(idx===2)u=100-u;
   let lo=kind==='DED'||kind==='GD'&&n===8?idx===1?0:.505:0,hi=lo===0&&(kind==='DED'||kind==='GD'&&n===8)?.495:1;
   let pts=round?Array.from({length:24},(_,i)=>[u+w*.5*Math.cos(i*Math.PI/12),v-t*.5*Math.sin(i*Math.PI/12)]):[[u-w/2,v+t/2],[u+w/2,v+t/2],[u+w/2,v-t/2],[u-w/2,v-t/2]];
   if(round&&u===50&&kind==='DED')pts=pts.filter(([x])=>idx===1?x<=50.01:x>=49.99);
   let g=new Map(),m=model.material('Satin edge of raised fitting',[79,69,56],.32);d.materials[m].pbrMetallicRoughness.metallicFactor=.66;
   slab(g,pts.map(([a,b])=>{let x=Math.max(lo,Math.min(hi,a/100));return [(x-.5)*W,H*(1-b/100),x,b/100]}),t>24?.094:.073,.036,[0,m,m],true,.0014);
   const j=model.mesh('Leaf-mounted fitting',g);if(j==null)throw Error(f);roots.pop();(d.nodes[idx].children??=[]).push(j);hardware++
  }
 }
 if(kind==='WGED'&&[1,2,3,10,12,15].includes(n)){
  let sign=[10,15].includes(n)?1:-1,side=n===12?.46:n===1?.34:.27,R=Math.abs(d.nodes[1].translation[0])+.064;
  // Keep the leaf rigid and widen only the architecture.
  let g=new Map(),m=model.material('Sidelight safety glass',[125,151,162],.21);Object.assign(d.materials[m],{alphaMode:'BLEND',doubleSided:true});d.materials[m].pbrMetallicRoughness.baseColorFactor[3]=.69;
  let a=sign*R,b=a+sign*side,l=Math.min(a,b),r=Math.max(a,b);
  const rect=(x,y,X,Y,k=1)=>slab(g,[[x,y],[X,y],[X,Y],[x,Y]],k===m?.005:.058,k===m?-.004:-.08,[k,k,k],false,.001);
  rect(l,.047,r,2.36,m);rect(l,0,r,.047);rect(l,2.36,r,2.415);rect(sign>0?r-.05:l,.047,sign>0?r:l+.05,2.36);
  let j=model.mesh('Fixed sidelight',g),scale=2*R/(2*R+side),children=[0,2,j];
  if(!d.nodes[2].children)throw Error(f);
  d.scenes[0].nodes=roots.filter(k=>!children.includes(k));d.scenes[0].nodes.push(d.nodes.push({name:'Fitted opening',children,translation:[-sign*side*.5,0,0]})-1)
  let other=d.scenes[0].nodes.filter(k=>k!==d.nodes.length-1);
  d.scenes[0].nodes=[d.nodes.length-1,d.nodes.push({name:'Widened architectural bay',scale:[1/scale,1,1],children:other})-1]
 }
 if(kind==='ED'&&n===13)for(let m of d.materials)if(/^(fan|bronze|frameRim)/.test(m.name))Object.assign(m.pbrMetallicRoughness,{metallicFactor:m.name.startsWith('fan')?.63:.42,roughnessFactor:.35});
 fs.writeFileSync(dst+dir+f,model.bytesForGlb());total++;
}
console.log({total,hardware});
