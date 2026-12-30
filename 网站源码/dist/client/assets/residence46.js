// Metres, +Y up, entry centered on Z=0. Batch by material within each furniture group.
export function build({d,append,accessor,texture,room,garage,foyer,night,id,facade,ground,positions}){
 const PI=Math.PI,cos=Math.cos,sin=Math.sin,groups=new Map();
 const mat=(name,c,tex,rough=.7,metal=0,emission=null)=>{
  const p={baseColorFactor:[...c,1],roughnessFactor:rough,metallicFactor:metal};
  if(tex)p.baseColorTexture=texture(tex);
  const m={name,doubleSided:true,pbrMetallicRoughness:p};
  if(emission)m.emissiveFactor=emission;
  return d.materials.push(m)-1;
 };
 const plaster=mat('Limewash',[.68,.62,.53]),oak=mat('Smoked walnut',[.52,.35,.23],9,.48),
 bronze=mat('Aged bronze',[.37,.206,.079],0,.35,.69),dark=mat('Blackened steel',[.036,.032,.028],0,.38,.48),
 marble=mat('Veined stone',[.88,.82,.73],11,.38),floor=mat('Honed limestone',[.86,.81,.73],10,.52),
 rug=mat('Woven wool',[.51,.43,.34],10),fabric=mat('Boucle linen',room===1?[.51,.42,.32]:[.84,.76,.62],10),
 accent=mat('Accent linen',[[.19,.23,.14],[.38,.14,.06],[.11,.18,.16]][room%3],10),
 light=mat('Opal glass',[.93,.77,.53],0,.3,0,[1,.72,.39]),leaf=mat('Olive foliage',[.11,.17,.052]),
 sage=mat('Silver foliage',[.22,.27,.105]),clay=mat('Stoneware',[.16,.12,.084],10,.56);
 d.materials[marble].normalTexture={...texture(12),scale:.34};
 d.materials[floor].normalTexture={...texture(13),scale:.23};
 d.materials[plaster].normalTexture={...texture(14),scale:.32};
 const up=[0,1,0],sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u],unit=a=>{const r=Math.hypot(...a)||1;return a.map(x=>x/r)};
 function quad(m,a,b,c,e,normal,uv,shade=1){
  if(!groups.has(m))groups.set(m,{pos:[],nor:[],uv:[],rgb:[],idx:[]});
  const g=groups.get(m),i=g.pos.length/3,n=normal||unit(cross(sub(b,a),sub(e,a)));
  const wall=Math.abs(n[0])>.65,flat=Math.abs(n[1])>.65;
  for(const [j,p] of [a,b,c,e].entries()){
   g.pos.push(...p);g.nor.push(...(p.n||n));
   g.uv.push(...(uv?.[j]||[p[wall?2:0]/2.6,1-p[flat?2:1]/2.6]));
   const [x,y,z]=p;
   const edge=m===floor||m===plaster?Math.min(1,Math.min(Math.abs(x-4.09),Math.abs(x+4.09),Math.abs(z+8))/.65):1;
   const ao=(p.ao??1)*shade*(.74+.26*edge);g.rgb.push(ao,ao,ao,p.alpha??1)
  }
  g.idx.push(i,i+1,i+2,i,i+2,i+3);
 }
 function flush(name){
  const primitives=[];
  for(const [material,g] of groups){
   const data=Uint32Array.from(g.idx);
   const indices=d.accessors.push({bufferView:append(data,34963),componentType:5125,count:data.length,type:'SCALAR'})-1;
   const attributes={POSITION:accessor(g.pos,3,true),NORMAL:accessor(g.nor,3),COLOR_0:accessor(g.rgb,4)};
   if(d.materials[material].pbrMetallicRoughness.baseColorTexture||d.materials[material].normalTexture)attributes.TEXCOORD_0=accessor(g.uv,2);
   primitives.push({attributes,indices,material});
  }
  groups.clear();
  if(!primitives.length)return;
  const mesh=d.meshes.push({name,primitives})-1;
  d.scenes[d.scene||0].nodes.push(d.nodes.push({name,mesh})-1);
 }
 // Rounded edges for cushions and stone tops. Project the six face grids to a filleted cuboid.
 function box(m,x,y,z,w,h,l,r=0,angle=0){
  const center=[x,y,z],half=[w/2,h/2,l/2],rot=([a,b,c])=>[a*cos(angle)+c*sin(angle),b,c*cos(angle)-a*sin(angle)];
  for(let k=0;k<3;k++)for(const s of [-1,1]){
   const u=(k+1)%3,v=(k+2)%3,seq=t=>r?[-t,-t+r*.55,-t+r,t-r,t-r*.55,t]:[-t,t];
   const A=seq(half[u]),B=seq(half[v]);
   function point(a,b){
    let p=[0,0,0];p[k]=half[k]*s;p[u]=a;p[v]=b;
    const q=p.map((t,i)=>Math.sign(t)*Math.min(Math.abs(t),half[i]-r)),n=unit(sub(p,q));
    if(!r)n[k]=s;
    const vertex=rot(q.map((t,i)=>t+r*n[i])).map((t,i)=>t+center[i]);vertex.n=rot(n);
    vertex.ao=.72+.28*(p[1]/h+.5);return vertex;
   }
   for(let a=1;a<A.length;a++)for(let b=1;b<B.length;b++){
    const p=[point(A[a-1],B[b-1]),point(A[a],B[b-1]),point(A[a],B[b]),point(A[a-1],B[b])];
    if(s<0)p.reverse();const n=[0,0,0];n[k]=s;quad(m,...p,rot(n));
   }
  }
 }
 function rod(m,a,b,r,R=r,N=12){
  const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:up)),v=cross(axis,u);
  function pt(p,t,r){const n=u.map((x,i)=>x*cos(t)+v[i]*sin(t)),q=p.map((x,i)=>x+n[i]*r);q.n=n;return q}
  for(let i=0;i<N;i++){
   const t=i*2*PI/N,T=(i+1)*2*PI/N,p=pt(a,t,r),q=pt(a,T,r),s=pt(b,t,R),e=pt(b,T,R);
   quad(m,p,q,e,s);
   if(N>7){quad(m,b,[...s],[...e],b,axis);quad(m,a,[...q],[...p],a,axis.map(x=>-x))}
  }
 }
 const disk=(m,x,y,z,h,r,R=r,n=28)=>rod(m,[x,y,z],[x,y+h,z],r,R,n);
 const shadow=mat('Contact shadows',[.007,.004,.002]);d.materials[shadow].alphaMode='BLEND';
 function shade(x,z,w,l,y=.004){
  // Soft ambient contact falloff.
  for(let i=0;i<24;i++){
   const p=t=>[x+w*cos(t),y,z+l*sin(t)],a=p(i*PI/12),b=p((i+1)*PI/12);
   const g=[x,y,z];g.alpha=.83;a.alpha=b.alpha=0;quad(shadow,g,b,a,g,up)
  }
 }
 let seed=713+id;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 function plant(x,y,z,h){
  const H=h*.22,r=h*.108;
  disk(clay,x,y,z,H,r*.72,r);disk(dark,x,y+H,z,.012,r*.94);
  const base=[x,y+H,z];
  for(let i=0;i<12;i++){
   const t=i*2.4,a=h*(.07+rand()*.15),tip=[x+a*cos(t),y+h*(.62+.38*rand()),z+a*sin(t)];
   rod(oak,base,tip,h*.009,h*.002,5);
   for(let j=0;j<9;j++){
    const s=.47+j*.063,b=base.map((v,k)=>v+(tip[k]-v)*s),phi=t+2.4*j;
    const end=[b[0]+h*.107*cos(phi),b[1]+h*.054,b[2]+h*.107*sin(phi)];
    const mid=side=>[(b[0]+end[0])/2+side*h*.018*sin(phi),b[1]+h*.05,(b[2]+end[2])/2-side*h*.018*cos(phi)];
    quad(rand()>.5?leaf:sage,b,mid(1),end,mid(-1),up,undefined,.56+rand()*.44)
   }
  }
 }

 if(!garage){
  // The rear wall opens into a planted courtyard.
  box(floor,0,-.065,-4.18,8.6,.12,8.25);
  box(plaster,0,3.59,-4.1,8.6,.2,8.2);
  for(const s of [-1,1]){
   box(plaster,s*4.2,1.72,-4.1,.18,3.55,8.2);
   box(oak,s*4.08,.065,-4.15,.05,.13,8.1);
   box(light,s*3.97,3.47,-4.26,.06,.033,7.75);
   box(oak,s*3.7,1.73,-8.05,.97,3.52,.26);
   for(let i=0;i<12;i++)box(oak,s*(3.2+i*.08),1.73,-7.88,.038,3.5,.1);
  }
  for(let i=-2;i<=2;i++)box(dark,1.59*i,1.72,-8.06,.045,3.48,.1);
  box(dark,0,3.12,-8.06,6.4,.055,.11);box(dark,0,.036,-8.06,6.4,.07,.11);
  box(floor,0,-.1,-9.4,10,.16,2.5);
  for(let i=-3;i<=3;i++)box(oak,i*1.1,3.426,-5.72,.06,.135,4.55);
  flush('Residence');
  const side=room===2?-1:1;
  for(const sign of [-1,1]){
   const x=sign*2.45;
   box(floor,x,.16,-9.46,2.83,.38,1.13);
   for(let i=0;i<3;i++)plant(x+(i-1)*.92,.35,-9.44,.76+.49*rand());
  }
  flush('Garden behind the windows');
  box(rug,.15*side,.009,-5.68,4.86,.024,3.05);
  for(const t of [-1,1])box(oak,.15*side,.022,-5.68+t*1.46,4.78,.004,.014);
  const sx=1.81*side;
  shade(.14,-5.43,.88,.81,.026);shade(.14,-5.43,.55,.51,.027);
  for(const t of [-1,0,1])shade(sx,-5.63+t*.95,.8,1.15,.026);
  shade(-1.42*side,-6.42,.83,.79,.026);
  shade(2*side,-3.54,.48,.42,.002);
  shade(-.12,-5.57,.17,.16,.402);
  flush('Contact shading');
  box(dark,sx,.092,-5.63,.85,.14,2.99);
  box(fabric,sx,.205,-5.63,1.04,.22,3.21,.072);
  for(let i=-1;i<=1;i++){
   box(fabric,sx-.085*side,.391,-5.63+i*.964,.875,.212,.955,.084);
   box(fabric,sx+.37*side,.65,-5.63+i*.965,.26,.715,.96,.104);
  }
  for(const t of [-1,1]){
   box(fabric,sx,.442,-5.63+t*1.52,1.04,.51,.205,.074);
   box(t>0?accent:fabric,sx+.128*side,.71,-5.63+t*1.04,.234,.51,.53,.106,t*.19);
  }
  flush('Upholstered sofa and cushions');
  disk(oak,.14,.025,-5.43,.31,.41,.34,44);
  disk(marble,.14,.335,-5.43,.065,.713,.713,52);
  disk(bronze,.14,.328,-5.43,.009,.698,.698,52);
  box(accent,.33,.426,-5.22,.38,.048,.255,0,.16);
  box(plaster,.33,.459,-5.22,.364,.02,.23,0,.16);
  disk(clay,-.12,.4,-5.57,.15,.084,.147);
  disk(clay,-.12,.55,-5.57,.16,.147,.05);
  disk(clay,-.12,.71,-5.57,.072,.05);
  disk(dark,-.12,.782,-5.57,.002,.039);
  flush('Stone coffee table and ceramics');
  const ax=-1.42*side;
  box(oak,ax,.23,-6.42,.91,.18,.88,.053);
  box(accent,ax,.4,-6.39,.895,.207,.84,.082);
  box(accent,ax,.66,-6.795,.91,.68,.19,.09);
  for(const t of [-1,1]){
   for(const u of [-1,1])box(oak,ax+t*.43,.312,-6.42+u*.33,.043,.578,.046);
   box(oak,ax+t*.43,.6,-6.42,.076,.054,.85,.02)
  }
  flush('Oak lounge chair');
  for(const t of [-1,1]){
   const x=t*3.28;shade(x,-6.9,.52,.43);plant(x,0,-6.9,t===1?2.37:1.92);
   if(t===side){
    disk(bronze,t*2,.0,-3.54,.04,.26);disk(bronze,t*2,.04,-3.54,1.58,.016);
    disk(light,t*2,1.41,-3.54,.39,.318,.23);
   }else{
    box(oak,t*3.81,.81,-4.86,.55,.12,2.35);
    for(const z of [-5.87,-3.85])box(bronze,t*3.81,.4,z,.46,.8,.045);
    box(dark,t*4.075,1.85,-4.86,.04,1.45,1.88);
    box(marble,t*4.041,1.85,-4.86,.04,1.36,1.79);
    plant(t*3.72,.88,-5.48,.91);
   }
  }
  flush('Lighting and planted corners');
  for(let i=-1;i<=1;i++){
   const z=-5.56+i*.92;
   box(bronze,side*4.081,1.83,z,.052,1.38,.81);
   box(marble,side*4.047,1.83,z,.019,1.33,.76);
   box(oak,side*4.031,1.55+i*.116,z,.018,.53,.44);
  }
  flush('Triptych');
  for(let j=0;j<(room===1?3:2);j++){
   const y=2.41+j*.265,r=.77-j*.154,x=(j-.5)*.24;
   for(let k=0;k<40;k++){
    const pt=(i,h)=>[x+r*cos(i*PI/20),h,-5.45+r*sin(i*PI/20)];
    for(const [m,H] of [[bronze,y],[light,y-.024]])rod(m,pt(k,H),pt(k+1,H),.021,.021,6);
    if(k%10===0)rod(dark,pt(k,y),pt(k,3.49),.003,.003,4);
   }
  }
  flush('Suspended bronze rings');
 }else{
  // Cabinet fronts, pulls, workbench and wall-mounted tool rails.
  for(let i=-3;i<=3;i++){
   const x=i*.575;
   box(dark,x,.4,-5.075,.564,.747,.08);
   for(let j=0;j<3;j++)box(bronze,x,.23+j*.225,-5.025,.31,.018,.036);
   box(oak,x,1.39,-5.43,.568,.88,.089);
   box(bronze,x,1.03,-5.372,.26,.012,.03);
  }
  box(dark,0,.4,-5.3,4.09,.78,.41);
  box(dark,0,1.39,-5.6,4.1,.91,.22);
  box(marble,0,.883,-5.46,4.15,.045,.92);
  for(const s of [-1,1]){
   const x=s*2.88;
   box(dark,x,1.21,-4.79,1.24,2.43,1.07);
   for(let i=-1;i<=1;i++){
    box(oak,x+i*.398,1.24,-4.226,.386,2.34,.06);
    box(bronze,x+i*.398+.14,1.25,-4.176,.021,.56,.041)
   }
   for(let i=0;i<4;i++)box(light,x,3.417,-1.15-i*.98,1.42,.028,.052);
  }
  flush('Residence');
 }
 if(foyer){
  const [mm,mmH]=d.extras.previewSizeMM,r=mm/2000-.003,H=mmH/1000-.003;
  box(floor,0,-.068,2.12,10,.125,4.4);
  box(plaster,0,H+(4-H)/2,0,10,4-H,.18);
  for(const a of [-1,1]){
   box(plaster,a*(5+r)/2,1.26,0,5-r,2.52,.18);
   box(marble,a*(r+.07),H/2,.13,.14,H,.09);
   box(oak,a*(r+.58),1.92,.12,.82,3.84,.09);
   for(let i=0;i<12;i++)box(oak,a*(r+.19+i*.07),1.92,.19,.028,3.84,.05);
   box(light,a*(r+.16),1.92,.172,.014,3.84,.018);
   box(marble,a*3.52,.068,.12,2.94,.136,.09);
   plant(a*2.38,0,.75,1.94);
  }
  box(marble,0,H+.07,.13,r*2+.28,.14,.09);
  flush('Entry surround');
 }else{
  box(floor,0,-.47,1.22,18,.15,10);
  const shell=facade?.primitives.find(p=>d.materials[p.material].name==='Estate Exterior surface with real tiled detail');
  if(shell){
   const span=d.accessors[shell.attributes.POSITION].max[0];
   box(floor,0,-.207,-.63,span*2,.39,1.55);
   box(plaster,0,3.69,-4.15,8.65,.24,8.45);
   for(const s of [-1,1])box(oak,s*(span+4.28)/2,1.73,-.58,Math.max(.01,4.28-span),3.58,.31);
  }
  const outer=garage?4.99:Math.max(...facade.primitives.map(p=>d.accessors[p.attributes.POSITION].max[0]));
  for(const s of [-1,1]){
   const x=s*(outer+1.58);
   box(plaster,x,1.65,-1.78,3.64,4.12,1.6);
   box(oak,x,3.43,-.81,3.89,.22,.88);
   box(dark,x,1.55,-.933,2.96,3.28,.14);
   for(let j=-1;j<=1;j++){
    box(oak,x+j*1.38,1.62,-.804,.11,3.34,.24);
    box(light,x+j*1.38,3.25,-.77,.36,.02,.055);
   }
   for(let i=0;i<6;i++)box(oak,x+s*(.45+i*.148),1.58,-.77,.055,3.34,.24);
   box(floor,x,-.11,.0,3.01,.56,1.36);
   plant(x, .17,0,2.57);plant(x-s*1.01,.17,.18,1.42);
   box(floor,s*(outer-.48),-.19,-.24,1.74,.37,.76);
  }
  flush('Courtyard wings and garden');
 }
 // Terrain is a continuous set of irregular annular ridges, not a billboard.
 const turf=mat('Meadow',[.23,.29,.095],10),haze=mat('Far ridges',[.16,.23,.24],10,1,0,night?[.01,.013,.02]:[.13,.17,.2]);
 const pine=mat('Evergreen',[.043,.102,.047]),moss=mat('Laurel',[.17,.23,.066]),bark=mat('Bark',[.19,.125,.076],9);
 const baseY=garage?-.012:foyer?-.025:-.397;
 const paving=mat('Garden path',[.8,.78,.69],6,.75);
 box(paving,0,baseY-.063,7.35,15,.12,9.8);
 box(turf,0,baseY-.15,0,32,.25,32);
 if(!garage){
  box(floor,0,-.052,-11,12,.052,3.6);
  for(const sign of [-1,1]){
   box(plaster,sign*4.245,1.6,-4.83,.14,3.81,7.15);
   box(oak,sign*4.44,3.46,-4.15,.53,.19,8.8);
   for(let i=0;i<8;i++)box(oak,sign*4.356,1.49,-1.98-i*.86,.12,3.77,.12);
  }
 }
 for(const s of [-1,1]){
  box(plaster,s*10,.18,.1,.26,1.28,23);
  box(marble,s*10,.84,.1,.36,.07,23);
  box(plaster,s*6.61,.16,11.39,6.7,1.18,.25);
  box(oak,s*6.61,.79,11.39,6.78,.12,.32);
  for(let k=0;k<7;k++){
   box(dark,s*7.3,baseY+.24,2.1+k*1.45,.093,.48,.093);
   box(light,s*7.3,baseY+.51,2.1+k*1.45,.088,.069,.088)
  }
 }
 flush('Courtyard paths and perimeter');
 const rings=[ [14,-.62,0],[16,.2,.6],[19,.85,.85],[22,.45,.78],[25,3.2,2.55],[29,2.4,1.3],[35,6.4,3.6] ];
 let prev;
 for(const [r,y,amp] of rings){
  const ring=Array.from({length:320},(_,i)=>{
   const a=i*PI/160,R=r+.25*sin(17*a);
   return [R*cos(a),y+amp*(.53*sin(7*a)+.35*cos(12*a)+.26*sin(3*a)+.13*sin(24*a)+.071*cos(51*a)+.077*rand()),R*sin(a)]
  });
  if(prev)for(let i=0;i<320;i++){const j=(i+1)%320;quad(r>=25?haze:turf,prev[i],prev[j],ring[j],ring[i],unit([-.31*cos(i*PI/160),1,-.31*sin(i*PI/160)]),undefined,.86+.1*sin(i*.13))}
  prev=ring;
 }
 flush('Layered hills');
 // Reuse crown geometry. Each tree has its own world position, height and azimuth.
 function crown(x,y,z,w,h,m){
  const ring=(t,k)=>{
   const v=k*PI/5-PI/2,r=cos(v)*w*(.88+.18*sin(5*t+k));
   const p=[x+r*cos(t),y+h*sin(v),z+r*sin(t)];
   p.n=unit([cos(v)*cos(t),sin(v),cos(v)*sin(t)]);p.ao=.64+.34*sin(v);return p
  };
  for(let j=0;j<5;j++)for(let i=0;i<9;i++){
   const a=i*PI*2/9,b=a+PI*2/9;
   quad(m,ring(a,j),ring(a,j+1),ring(b,j+1),ring(b,j))
  }
 }
 const roots=d.scenes[d.scene||0].nodes;
 const canopy=mat('Canopy',[.86,.96,.81],15);
 Object.assign(d.materials[canopy],{alphaMode:'MASK',alphaCutoff:.4});
 for(let variant=0;variant<3;variant++){
  const tall=variant===1;
  rod(bark,[0,0,0],[.07,2.65,0],.096,.032,9);
  for(let j=0;j<9;j++){
   const t=2.4*j,r=tall?.18:.68+rand()*.58,x=r*cos(t),z=r*sin(t),y=tall?1.3+j*.38:2.25+rand()*1.27;
   rod(bark,[.035,1.2+j*.13,0],[x,y,z],.039,.01,5);
   const w=tall?.54-j*.034:.51+rand()*.48;
   for(let i=0;i<4;i++){
    const angle=i*PI/4+t,dx=1.28*w*cos(angle),dz=1.28*w*sin(angle),u=.28*sin(angle),v=-.28*cos(angle);
    quad(canopy,[x-dx,y-.44,z-dz],[x+dx,y-.44,z+dz],[x+dx+u,y+1.32,z+dz+v],[x-dx+u,y+1.32,z-dz+v],up,[[0,1],[1,1],[1,0],[0,0]],.68+.31*rand());
   }
  }
  flush('Garden tree');
  const prototype=roots.pop();
  function instance(x,y,z,s){
   const a=rand()*PI;
   roots.push(d.nodes.push({name:'Tree',mesh:d.nodes[prototype].mesh,translation:[x,y,z],scale:[s,s,s],rotation:[0,sin(a),0,cos(a)]})-1)
  }
  for(let j=0;j<19;j++){
   const a=(j+variant/3)*PI*2/19,r=14.7+rand()*2;
   if(Math.abs(sin(a))>.14||cos(a)>0)instance(r*sin(a),-.54,r*cos(a),.58+rand()*.83)
  }
  for(const s of [-1,1]){
   instance(s*(8.58+rand()*.64),baseY,2+variant*3.6,.84+rand()*.37);
   instance(s*(3.21+variant*2.12),-.18,-11.88,.92+rand()*.29);
   instance(s*8.65,baseY,-2.4-variant*3.6,.78+rand()*.45);
  }
 }
 for(const s of [-1,1]){
  for(let i=0;i<9;i++){
   const x=s*(7.95+rand()*.45),z=1.9+i*1.03;
   crown(x,baseY+.28,z,.51+rand()*.28,.42+rand()*.34,i%2?leaf:moss);
   shade(x,z,1.08,.88,baseY+.012);
  }

 }
 for(let i=0;i<184;i++){
  const a=i*PI/92,r=17+rand()*1.6,x=r*cos(a),z=r*sin(a),h=1.3+rand()*2.2,dx=1.67*sin(a),dz=-1.67*cos(a);
  quad(canopy,[x-dx,-.16,z-dz],[x+dx,-.16,z+dz],[x+dx,h,z+dz],[x-dx,h,z-dz],up,[[0,1],[1,1],[1,0],[0,0]],.48+.38*rand());
 }
 flush('Hedgerows');
 // Sky is a gradient, independent of the observer. All silhouettes in front are meshes.
 const sky=mat('Sky',[1,1,1]);d.materials[sky].extensions={KHR_materials_unlit:{}};
 d.extensionsUsed??=[];if(!d.extensionsUsed.includes('KHR_materials_unlit'))d.extensionsUsed.push('KHR_materials_unlit');
 for(let i=0;i<32;i++){
  const point=(k,y,r)=>[r*cos(k*PI/16),y,r*sin(k*PI/16)];
  const a=point(i,-4,40),b=point(i+1,-4,40),c=point(i+1,18,40),e=point(i,18,40);
  quad(sky,a,b,c,e);quad(sky,e,c,[0,31,0],[0,31,0],up);
 }
 const g=groups.get(sky);
 for(let i=0;i<g.pos.length/3;i++){
  const t=Math.max(0,Math.min(1,g.pos[i*3+1]/19));
  g.rgb.splice(i*4,3,...(night?[.018,.032,.083]:[.97-.71*t,.91-.39*t,.8+.1*t]))
 }
 flush('Atmosphere');
 return {garage,foyer,side:room===2?-1:1,width:garage?[3.15,3.65,4.65,3.35,4.25][Math.floor((id-1)%25/5)]:d.extras.previewSizeMM[0]/1000};

}
