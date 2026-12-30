(()=>{
 const search=document.querySelector('[data-op-search]');
 if(search){
  const m=new URLSearchParams(location.search).get('model')?.trim().toUpperCase().match(/^OPD[- ]?(0?[1-9]|[1-4]\d|50)L?$/);
  if(m){location.replace('/series/opd/opd-'+m[1].padStart(2,'0')+'l/');return}
  const mech=document.querySelector('[data-mech]');
  const types=document.querySelectorAll('[data-glass-type]');
  const modes=document.querySelectorAll('[data-scene-mode]');
  for(const button of modes)button.onclick=()=>{
   for(const t of modes)t.setAttribute('aria-pressed',String(t===button));
   for(const im of document.querySelectorAll('.glass-library img[data-scene]')){
     im.dataset.products ||= im.srcset;
     if(button.dataset.sceneMode==='scene')im.removeAttribute('srcset');
     else im.srcset=im.dataset.products;
     im.src=im.dataset[button.dataset.sceneMode];
    }
  };
  let kind='';
  for(const btn of types)btn.onclick=()=>{
   kind=btn.dataset.glassType;
   for(const b of types)b.setAttribute('aria-pressed',String(b===btn));
   search.oninput()
  };
  if(mech)mech.onchange=()=>search.oninput();
  search.oninput=()=>{
   const raw=search.value.toLowerCase().replace(/[^a-z0-9]/g,'');
   const match=raw.match(/^([a-z]*)([1-9])l?$/);
   const q=match ? match[1]+'0'+match[2] : raw;
   let n=0;
   for(const a of document.querySelectorAll('[data-op]')){
    a.hidden=!!(kind&&kind!==a.dataset.kind)||!!(mech?.value&&a.dataset.mechanism!==mech.value)||!a.dataset.op.toLowerCase().replace(/[^a-z0-9]/g,'').includes(q);
    if(!a.hidden)n++;
   }
   document.querySelector('[data-op-count]').textContent=n?n+' of '+document.querySelectorAll('[data-op]').length+' designs':'No designs match your search.';
  };return
 }
 const root=document.querySelector('[data-pivot]');if(!root)return;
 const $=q=>root.querySelector(q),photo=$('[data-photo-view]'),three=$('[data-3d]'),swing=$('[data-swing]'),host=$('[data-scene-host]'),status=$('[role=status]'),slider=$('.op-slider'),range=$('input[type=range]'),caption=$('.op-hint'),original=caption.textContent;
 const zoom=(Number(root.dataset.distance)||7.4)*(root.dataset.pivot.startsWith("CKS")?1:1.065);let walk,viewer,ready=false,busy=false,frame,opening=0,queued=false;

 const link=$('.op-stage a'),picture=link.querySelector('img');
 link.style.cursor='zoom-in';
 link.addEventListener('click',e=>{
  if(e.metaKey||e.ctrlKey||e.shiftKey||!window.HTMLDialogElement)return;
  e.preventDefault();
  const lang=document.documentElement.lang.split('-')[0];
  const words=({zh:['放大细节','适应屏幕','关闭','原图'],ar:['تكبير','ملاءمة','إغلاق','الأصل']})[lang]||['Zoom in','Fit image','Close','Original'];
  const dialog=document.createElement('dialog');
  dialog.style.cssText='margin:auto;background:#171814;color:white;width:100vw;height:100dvh;max-width:none;max-height:none;padding:0;border:none;overflow:hidden';
  dialog.setAttribute('aria-label',picture.alt);
  dialog.innerHTML='<div style="display:flex;align-items:center;justify-content:center;gap:14px;height:60px;font:14px system-ui"><bdi></bdi><button autofocus></button><a target="_blank" rel="noopener" style="color:#e9cf99"></a><button></button></div><div dir="ltr" style="height:calc(100% - 60px);overflow:auto;overscroll-behavior:contain"></div>';
  const view=dialog.lastChild,img=(picture.closest('.photo-fit')||picture).cloneNode(true),[zoom,close]=dialog.querySelectorAll('button'),source=dialog.querySelector('a');
  for(const b of [zoom,close])b.style.cssText='padding:0 8px;height:44px;color:white;background:none;border:1px solid #827660;cursor:pointer;font:inherit';
  source.href=link.href;source.textContent=words[3];dialog.querySelector('bdi').textContent=picture.alt;
  close.textContent=words[2];close.onclick=()=>dialog.close();
  dialog.className='photo-dialog';
  const raw=img.querySelector('img')||img;
  const ratio=()=>Number(img.style.getPropertyValue('--ratio'))||raw.naturalWidth/raw.naturalHeight||.75;
  view.append(img);document.body.append(dialog);dialog.showModal();
  dialog.onclose=()=>dialog.remove();
  let large=false;
  function resize(x=.5,y=.5){
   zoom.textContent=words[large?1:0];
   const w=Math.max(view.clientWidth,raw.naturalWidth*(raw===img?1:100/parseFloat(img.style.getPropertyValue('--scale'))),view.clientHeight*1.65*ratio());
   Object.assign(img.style,{display:raw===img?'block':'grid',maxWidth:'none',maxHeight:'none',margin:'auto',objectFit:'contain',width:large?w+'px':'100%',height:large?w/ratio()+'px':'100%',cursor:large?'zoom-out':'zoom-in'});
   view.scrollTo(img.clientWidth*x-view.clientWidth/2,img.clientHeight*y-view.clientHeight/2);
  }
  zoom.onclick=()=>{large=!large;resize()};
  img.onclick=e=>{
   const r=img.getBoundingClientRect(),s=Math.min(r.width/ratio(),r.height);
   large=!large;resize(.5+(e.clientX-r.left-r.width/2)/(ratio()*s),.5+(e.clientY-r.top-r.height/2)/(s));
  };
  resize();
 });
 const panes=[...root.querySelectorAll('[data-pane]')];
 let pane=$('.pane-picker')?.dataset.defaultPane||'Frosted';
 root.addEventListener('restore-glass',()=>{
  if(panes.some(button=>button.dataset.pane===root.dataset.paneChoice)){
   pane=root.dataset.paneChoice;
   applyPane();
  }
 });
 function applyPane(){
  if(!panes.length)return;
  for(const b of panes)b.setAttribute('aria-pressed',String(!host.hidden&&pane===b.dataset.pane));
  if(ready&&viewer.variantName!==pane)viewer.variantName=pane
 }
 for(const b of panes)b.onclick=()=>{pane=b.dataset.pane;root.dataset.paneChoice=pane;root.dispatchEvent(new Event("change"));load(false);if(innerWidth<761)root.querySelector(".op-controls").scrollIntoView({block:"start"})};
 function show(on){
  host.hidden=!on;for(const b of root.querySelectorAll('[data-walk],[data-roam]'))b.hidden=!on;applyPane();$('.op-stage a').hidden=on;slider.hidden=!on||!ready;
  photo.setAttribute('aria-pressed',!on);three.setAttribute('aria-pressed',on);
  caption.textContent=on?'Drag to orbit. Pinch or scroll to zoom. Use the slider to inspect the opening.':original;
 }
 function position(t){
  opening=t;viewer.currentTime=t*Math.max(0,viewer.duration-.001);
  range.value=t===1?100:t===0?0:Math.max(1,Math.min(99,Math.round(100*t)));$('output').value=range.value+'%';
  swing.textContent=t>.5?'Close door':'Open door';
 }
 function play(){
  cancelAnimationFrame(frame);
  const start=performance.now(),from=opening,to=from>.5?0:1;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return position(to);
  const span=Math.max(.22,Math.abs(to-from));
  const duration=(root.dataset.pivot.startsWith('CKS')?3100:root.dataset.pivot.startsWith('OPD')?2250:1840)*span*(to?1:1.1);
  function tick(now){
   const t=Math.min(1,Math.max(0,(now-start)/duration));
   const progress=t+.18*t*(1-t);
   position(from+(to-from)*progress);
   if(t<1)frame=requestAnimationFrame(tick);
  }
  frame=requestAnimationFrame(tick);
 }
 function reset(){viewer.cameraOrbit=root.dataset.orbit+'deg 85deg '+zoom+'m';viewer.cameraTarget='0m 1.2m 0m';viewer.fieldOfView='25deg';viewer.jumpCameraToGoal()}
 function fail(){walk?.dispose();
  cancelAnimationFrame(frame);host.replaceChildren();ready=false;busy=false;queued=false;show(false);status.textContent='3D unavailable. Tap View in 3D to retry.';
 }
 async function load(move){
  show(true);if(ready){if(move)play();return}
  queued=queued||move;if(busy)return;
  busy=true;status.textContent='Loading 3D…';
  try{
   await import('/assets/model-viewer/model-viewer-4.4.0.min.js');
   customElements.get('model-viewer').meshoptDecoderLocation='/assets/model-viewer/meshopt_decoder.js';
   viewer=document.createElement('model-viewer');
   for(const [key,v] of Object.entries({'camera-controls':'','touch-action':'pan-y','interaction-prompt':'none','loading':'eager','animation-name':'Open door','animation-crossfade-duration':'0','camera-target':'0m 1.2m 0m','camera-orbit':root.dataset.orbit+'deg 85deg '+zoom+'m','min-camera-orbit':'-51deg 63deg 2.5m','max-camera-orbit':'51deg 97deg 24m','field-of-view':'25deg','environment-image':'/assets/light/morning-web.hdr','tone-mapping':'neutral','exposure':'.94','shadow-intensity':'.7','alt':root.dataset.pivot+' in a house entrance'}))viewer.setAttribute(key,v);
   viewer.addEventListener('error',fail,{once:true});
   viewer.addEventListener('load',async()=>{
    viewer.animationName='Open door';await viewer.updateComplete;viewer.pause();reset();position(0);
    ready=true;applyPane();
    const current=viewer;
    import('./walk46.js').then(({installWalk})=>{
      if(current!==viewer)return;
      walk=installWalk(viewer,swing,{garage:root.dataset.pivot.startsWith('CKS'),open:()=>{cancelAnimationFrame(frame);return opening},progress:position,reset,locks:[range,swing,photo,three,$('[data-reset]'),...panes]});
    });busy=false;status.textContent='';slider.hidden=host.hidden;if(queued&&!host.hidden)play();queued=false;
   },{once:true});
   host.replaceChildren(viewer);
   const url='/assets/pivot/'+root.dataset.pivot+'-entrance.glb?v=43';
   try{
    const [mod,response]=await Promise.all([import('/assets/estate46.js'),fetch(url)]);
    if(!response.ok)throw Error('Installation unavailable');
    const result=await mod.estate(await response.blob(),url);viewer.dataset.pathX=result.pathX;viewer.dataset.plan=JSON.stringify(result.plan);
    const src=URL.createObjectURL(result);
    const release=()=>URL.revokeObjectURL(src);
    viewer.addEventListener('load',release,{once:true});viewer.addEventListener('error',release,{once:true});
    viewer.src=src;
   }catch(error){console.warn('Original installation loaded',error);viewer.src=url}
  }catch{fail()}
 }
 three.onclick=()=>load(false);swing.onclick=()=>load(true);
 photo.onclick=()=>{cancelAnimationFrame(frame);show(false);status.textContent='';queued=false};
 $('[data-reset]').onclick=reset;
 range.oninput=()=>{cancelAnimationFrame(frame);position(+range.value/100)};
})();


