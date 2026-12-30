export function installWalk(v,anchor,{open,progress,reset,locks,garage=false}){
 if(!v.isConnected||!v.model?.materials.some(m=>m.name==='Limewash'))return;
 const button=document.createElement('button');
 button.type='button';button.dataset.walk='outside';
 button.style.cssText='background:#252620;color:#fff5da;border:1px solid #9b845b;padding:.58rem 1rem;min-height:44px;cursor:pointer;font-weight:600;flex:1 0 auto';
 anchor.after(button);
 if(anchor.hasAttribute('data-swing')&&v.closest('[hidden]'))button.hidden=true;
 const free=button.cloneNode();delete free.dataset.walk;free.dataset.roam='';button.after(free);
 let stop=()=>{},hint;
 let state='outside',raf,token=0;
 const lang=()=>document.documentElement.lang.split('-')[0];
 function label(){
  const a=({zh:['走进室内','返回门外','进入车库','移动中…'],ar:['ادخل المنزل','العودة للخارج','ادخل المرآب','جارٍ الانتقال…']})[lang()]||['Walk inside','Return outside','Enter garage','Moving…'];
  button.textContent=a[state==='outside'?(garage?2:0):state==='inside'?1:3];
  button.dataset.walk=state;
  const words=({zh:['自由漫游','拖动转向 · 摇杆或 WASD 移动','退出漫游'],ar:['تجول حر','اسحب للنظر · تحرك بعصا التحكم أو WASD','خروج']})[lang()]||['Free roam','Drag to look · Joystick or WASD to move','Exit tour'];
  free.textContent=words[0];free.disabled=state!=='outside';
  if(state==='inside')button.textContent=words[2];
  if(hint)hint.textContent=words[1];
 }
 label();
 const obs=new MutationObserver(label);obs.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const attrs=['min-camera-orbit','max-camera-orbit','min-field-of-view','max-field-of-view','disable-pan','disable-zoom','camera-controls'];
 const defaults=attrs.map(k=>v.getAttribute(k));
 const controls=locks.filter(Boolean),enabled=controls.map(c=>!c.disabled);
 function restore(){
  stop();
  attrs.forEach((k,i)=>defaults[i]===null?v.removeAttribute(k):v.setAttribute(k,defaults[i]));
  controls.forEach((c,i)=>c.disabled=!enabled[i]);v.removeAttribute('data-walking');
  state='outside';button.disabled=false;label();reset();
 }
 const smooth=t=>t*t*(3-2*t),lerp=(x,y,t)=>x+(y-x)*t;
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 function tween(ms,fn,seq){
  return new Promise(resolve=>{
   let start=performance.now();
   function tick(now){
    if(seq!==token||!v.isConnected)return resolve(false);
    const t=reduced()?1:Math.min(1,Math.max(0,(now-start)/ms));
    fn(smooth(t));if(t<1)raf=requestAnimationFrame(tick);else resolve(true)
   }
   tick(start)
  })
 }
 function pose(x,y,z,theta,pitch,r,fov){
  const a=theta*Math.PI/180,p=pitch*Math.PI/180;
  v.cameraTarget=[x-r*Math.sin(a)*Math.sin(p),y-r*Math.cos(p),z-r*Math.cos(a)*Math.sin(p)].map(n=>n+'m').join(' ');
  v.cameraOrbit=theta+'deg '+pitch+'deg '+r+'m';v.fieldOfView=fov+'deg';v.jumpCameraToGoal()
 }
 function snap(){
  const {theta,phi,radius}=v.getCameraOrbit(),p=v.getCameraTarget();
  return [p.x+radius*Math.sin(theta)*Math.sin(phi),p.y+radius*Math.cos(phi),p.z+radius*Math.cos(theta)*Math.sin(phi),theta*180/Math.PI,phi*180/Math.PI,radius,v.getFieldOfView()]
 }

 function roam(x,z,pitch,wide){
  const plan=JSON.parse(v.dataset.plan),side=plan.side;
  let theta=0,dx=0,dz=0,turn,stick,frame,last=0;
  const keys=new Set(),events=new AbortController(),on=(el,key,fn)=>el.addEventListener(key,fn,{signal:events.signal});
  const layer=document.createElement('div'),pad=document.createElement('div'),nub=document.createElement('div');
  hint=document.createElement('div');
  layer.dataset.tour='';layer.tabIndex=0;
  layer.style.cssText='position:absolute;inset:0;z-index:5;touch-action:none;cursor:grab;user-select:none;outline-offset:-3px';
  pad.style.cssText='position:absolute;bottom:20px;left:18px;width:94px;height:94px;border:1px solid #fff9;background:#16191270;border-radius:50%;display:grid;place-items:center;cursor:move';
  nub.style.cssText='width:38px;height:38px;border-radius:50%;background:#f8eacbdf;box-shadow:0 3px 12px #0004;pointer-events:none';
  hint.style.cssText='position:absolute;top:12px;left:50%;transform:translateX(-50%);color:white;font:12px/1.4 system-ui;white-space:nowrap;background:#1c1c17b8;border-radius:22px;padding:7px 12px;pointer-events:none';
  pad.append(nub);layer.append(pad,hint);
  const host=v.parentElement;
  if(getComputedStyle(host).position==='static')host.style.position='relative';
  host.append(layer);layer.focus({preventScroll:true});
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  function draw(){
   const drop=garage||plan.foyer?0:.39*smooth(clamp((z-1.04)/1.54,0,1));
   pose(x,1.5-drop,z,theta,pitch,.32,wide);
  }
  function valid(X,Z){
   if(Z>10.85||Z<(garage?-3.82:-7.71))return false;
   if(Z>1.53)return Math.abs(X)<6.94;
   if(Z>(garage?-.68:-1.52))return Math.abs(X-plan.x)<(garage?plan.width/2-.19:.19);
   if(garage)return Math.abs(X)<3.08;
   const u=X*side;
   return Math.abs(X)<3.78&&!(u>1.08&&u<2.52&&Z<-3.78&&Z>-7.42)
    &&Math.hypot(X-.14,Z+5.43)>.93&&Math.hypot(u-2,Z+3.54)>.49
    &&!(Math.abs(u+1.42)<.7&&Math.abs(Z+6.42)<.7)
    &&!(u<-3.21&&Math.abs(Z+4.86)<1.57)&&Math.hypot(Math.abs(X)-3.28,Z+6.9)>.55;
  }
  function tick(now){
   frame=0;
   if(!v.isConnected)return stop();
   const dt=Math.min(.07,(now-last)/1000);last=now;
   const k=s=>Number(keys.has(s));
   let f=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')-dz,r=k('KeyD')-k('KeyA')+dx;
   theta+=(k('ArrowLeft')-k('ArrowRight'))*90*dt;
   theta=(theta+540)%360-180;
   const a=theta*Math.PI/180,s=Math.sin(a),c=Math.cos(a),step=dt*1.84/Math.max(1,Math.hypot(f,r));
   const X=x+(r*c-f*s)*step,Z=z-(f*c+r*s)*step;
   if(valid(X,z))x=X;
   if(valid(x,Z))z=Z;
   else if(!garage&&Math.abs(Z)<1.53&&Math.abs(x-plan.x)<.78&&Math.abs(Z)<Math.abs(z)){
    x+=clamp(plan.x-x,-step,step);
   }
   draw();
   if(keys.size||dx||dz)frame=requestAnimationFrame(tick);
  }
  function start(){if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}}
  function move(e){
   if(e.pointerId===stick){
    const b=pad.getBoundingClientRect(),u=e.clientX-b.left-b.width/2,w=e.clientY-b.top-b.height/2,l=Math.max(29,Math.hypot(u,w));
    dx=u/l;dz=w/l;nub.style.transform='translate('+dx*29+'px,'+dz*29+'px)';start()
   }else if(turn?.id===e.pointerId){
    theta-=.28*(e.clientX-turn.x);pitch=clamp(pitch-.23*(e.clientY-turn.y),36,137);
    turn.x=e.clientX;turn.y=e.clientY;start()
   }
  }
  on(layer,'pointerdown',e=>{
   if(e.button!==0)return;
   layer.setPointerCapture(e.pointerId);
   if(e.target===pad){stick=e.pointerId;move(e)}
   else turn={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  on(layer,'pointermove',move);
  on(layer,'lostpointercapture',e=>{
   if(e.pointerId===stick){stick=null;dx=dz=0;nub.style.transform=''}
   if(e.pointerId===turn?.id)turn=null
  });
  on(window,'blur',()=>{keys.clear();dx=dz=0;nub.style.transform=''});
  on(window,'keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();restore();return}
   if(e.altKey||e.metaKey||e.ctrlKey||e.target.matches?.('input,select,textarea,[contenteditable]'))return;
   if(/^(Key[WASD]|Arrow(Left|Right|Down|Up))$/.test(e.code)){keys.add(e.code);e.preventDefault();start()}
  });
  on(window,'keyup',e=>keys.delete(e.code));
  stop=()=>{cancelAnimationFrame(frame);events.abort();layer.remove();hint=null};
  draw();
 }
 async function go(manual){
  if(state==='inside')return restore();
  if(state!=='outside')return;
  const seq=++token;
  const from=snap();
  state='moving';label();button.disabled=true;
  v.dataset.walking='yes';controls.forEach(c=>c.disabled=true);
  v.removeAttribute('camera-controls');v.setAttribute('disable-pan','');v.setAttribute('disable-zoom','');
  v.minCameraOrbit='-180deg 20deg .15m';v.maxCameraOrbit='180deg 155deg 28m';
  v.minFieldOfView='12deg';v.maxFieldOfView='90deg';await v.updateComplete;
  {
   const initial=await open();
   if(seq!==token)return;
   if(initial<.999&&!await tween((1-initial)*(garage?2300:1450),t=>progress(lerp(initial,1,t)),seq))return;
   progress(1)
  }
  const x=Number(v.dataset.pathX)||0;
  const far=garage?-1.23:-2.46,wide=v.clientWidth<v.clientHeight?69:67;
  const gate=[x,1.51,1.48,0,86,.38,wide-8],inside=[0,1.5,far,0,83,.32,wide];

  if(!manual){
   const steps=[from,gate,inside];
   for(let j=0;j<2;j++){
    const a=steps[j],b=steps[j+1];
    if(!await tween(j===0?1650:1950,t=>{
     const p=a.map((n,i)=>lerp(n,b[i],t));
     if(j===1)p[0]=lerp(x,0,smooth(Math.max(0,Math.min(1,(-p[2]-1.53)/.93))));
     pose(...p)
    },seq))return;
   }
  }
  if(seq!==token)return;
  state='inside';roam(manual?x:0,manual?4.6:far,manual?90:83,wide);label();button.disabled=false;
 }
 for(const b of [button,free])b.onclick=()=>go(b===free).catch(err=>{console.warn(err);restore()});
 return {dispose(){token++;stop();free.remove();cancelAnimationFrame(raf);obs.disconnect();button.remove();controls.forEach((c,i)=>c.disabled=!enabled[i])}}
}
