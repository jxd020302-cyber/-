export function installWalk(v,anchor,{open,progress,reset,locks,garage=false}){
 if(!v.isConnected||!v.model?.materials.some(m=>m.name==='Limewash'))return;
 const button=document.createElement('button');
 button.type='button';button.dataset.walk='outside';
 button.style.cssText='background:#252620;color:#fff5da;border:1px solid #9b845b;padding:.58rem 1rem;min-height:44px;cursor:pointer;font-weight:600;flex:1 0 auto';
 anchor.after(button);
 if(anchor.hasAttribute('data-swing')&&v.closest('[hidden]'))button.hidden=true;
 let state='outside',raf,token=0;
 const lang=()=>document.documentElement.lang.split('-')[0];
 function label(){
  const a=({zh:['走进室内','返回门外','进入车库','移动中…'],ar:['ادخل المنزل','العودة للخارج','ادخل المرآب','جارٍ الانتقال…']})[lang()]||['Walk inside','Return outside','Enter garage','Moving…'];
  button.textContent=a[state==='outside'?(garage?2:0):state==='inside'?1:3];
  button.dataset.walk=state;
 }
 label();
 const obs=new MutationObserver(label);obs.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const attrs=['min-camera-orbit','max-camera-orbit','min-field-of-view','max-field-of-view','disable-pan','disable-zoom','camera-controls'];
 const defaults=attrs.map(k=>v.getAttribute(k));
 const controls=locks.filter(Boolean),enabled=controls.map(c=>!c.disabled);
 function restore(){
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
 let outside;
 async function go(){
  const entering=state==='outside',seq=++token;
  if(entering)outside=snap();
  const from=snap();
  state='moving';label();button.disabled=true;
  v.dataset.walking='yes';controls.forEach(c=>c.disabled=true);
  v.removeAttribute('camera-controls');v.setAttribute('disable-pan','');v.setAttribute('disable-zoom','');
  v.minCameraOrbit='-180deg 20deg .15m';v.maxCameraOrbit='180deg 155deg 28m';
  v.minFieldOfView='12deg';v.maxFieldOfView='90deg';await v.updateComplete;
  if(entering){
   const initial=await open();
   if(seq!==token)return;
   if(initial<.999&&!await tween((1-initial)*(garage?2300:1450),t=>progress(lerp(initial,1,t)),seq))return;
   progress(1)
  }
  const x=Number(v.dataset.pathX)||0;
  const far=garage?-1.23:-2.46,wide=v.clientWidth<v.clientHeight?69:67;
  const gate=[x,1.51,1.48,0,86,.38,wide-8],inside=[0,1.47,far,0,83,.32,wide];
  const steps=entering?[from,gate,inside]:[from,gate,outside];
  for(let j=0;j<2;j++){
   const a=steps[j],b=steps[j+1];
   if(!await tween(j===0?1650:1950,t=>{
    const p=a.map((n,i)=>lerp(n,b[i],t));
    if((entering&&j===1)||(!entering&&j===0)){
     const back=Math.max(0,Math.min(1,(-p[2]-1.5)/.96));
     p[0]=lerp(x,entering?0:a[0],smooth(back));
    }
    pose(...p)
   },seq))return;
  }
  if(!entering){restore();return}
  state='inside';label();button.disabled=false;
  v.minCameraOrbit='-84deg 51deg .32m';v.maxCameraOrbit='84deg 121deg .32m';
  v.setAttribute('camera-controls','');v.jumpCameraToGoal();
 }
 button.onclick=()=>go().catch(err=>{console.warn(err);restore()});
 return {dispose(){token++;cancelAnimationFrame(raf);obs.disconnect();button.remove();controls.forEach((c,i)=>c.disabled=!enabled[i])}}
}
