(() => {
  const dialog=document.querySelector('[data-model-dialog]');
  if(!dialog?.showModal)return;
  const find=s=>dialog.querySelector(s);
  const template=find('[data-model-template]'),stage=find('[data-model-stage]'),host=find('[data-model-host]');
  const controls=find('[data-model-controls]'),poster=find('[data-model-poster]'),photo=find('[data-model-poster-image]');
  const status=find('[data-model-status]'),close=find('[data-model-close]'),opening=find('[data-model-opening]');
  const setting=find('[data-model-setting]'),note=find('[data-model-note]'),download=find('[data-model-download]'),spec=find('[data-model-spec]');
  const lightControl=find('[data-model-light]'),configPanel=find('[data-config]'),form=find('[data-config-form]'),fields=form.elements;
  const modes=[...dialog.querySelectorAll('[data-model-mode]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const help='Drag to rotate. Pinch or scroll to zoom.';
  let origin,product,mode,viewer,base,version=0,render=0,last='',objectUrl,openingState='',opened=false,library;
  let walk,timer,motionTimer,frameDistance=0, selectedCamera='front';
  const dimensions=document.createElement('output');
  dimensions.className='model-dimension';dimensions.setAttribute('aria-label','Preview dimensions');
  const meter=document.createElement('span');meter.className='model-dimension-rule';meter.setAttribute('aria-hidden','true');
  dimensions.append(meter,document.createTextNode(''));
  stage.after(dimensions);
  const progress=document.createElement('progress');
  progress.className='model-progress';progress.max=1;progress.hidden=true;
  progress.setAttribute('aria-label','Loading 3D preview');stage.append(progress);
  spec.textContent='View printable specification sheet';spec.parentElement.prepend(spec);
  fields.buildUp.closest('label').hidden=true;fields.buildUp.disabled=true;
  for(const value of ['Wired','IGU'])fields.glazing.add(new Option(value==='IGU'?'Insulating glass unit (IGU)':value,value));
  // Each preset swaps a real captured environment. Colour temperature, contrast and
  // the direction of the highlights come from the HDR, never from a CSS colour filter.
  const environments={
    overcast:{image:'/assets/light/overcast-web.hdr',exposure:.86,shadow:.42,softness:.95},
    morning:{image:'/assets/light/morning-web.hdr',exposure:.92,shadow:.74,softness:.54},
    window:{image:'/assets/light/window-web.hdr',exposure:.94,shadow:.86,softness:.7},
    evening:{image:'/assets/light/evening-web.hdr',exposure:.80,shadow:.36,softness:.88}
  };
  function light(){
    if(!viewer)return;
    const name=lightControl.value,env=environments[name]||environments.window;
    viewer.exposure=env.exposure;viewer.shadowIntensity=env.shadow;viewer.shadowSoftness=env.softness;
    viewer.setAttribute('environment-image',env.image);
    stage.dataset.light=name;
  }
  function camera(position){
    if(!viewer||!base)return;
    selectedCamera=position;
    const entrance=mode==='entrance';
    const view={
      front:[0,90,1],angle:[45,84,1.08],side:[85,90,1.04],detail:[8,88,.78]
    }[position];
    const y=entrance?1.42:(Number(fields.height.value)||base.height)/2000;
    viewer.cameraTarget=position==='detail'?('0m '+(y*.94)+'m .03m'):'0m '+y+'m 0m';
    const distance=entrance?({front:8.75,angle:10.8,side:13,detail:5.8})[position]:frameDistance*view[2];
    viewer.cameraOrbit=view[0]+'deg '+view[1]+'deg '+distance.toFixed(3)+'m';
    if(reduced.matches&&viewer.loaded)viewer.jumpCameraToGoal();
  }
  function labelDimensions(){
    dimensions.hidden=mode!=='door'||!base;
    if(!dimensions.hidden)dimensions.lastChild.data=(fields.width.value||base.width)+' × '+(fields.height.value||base.height)+' mm';
  }
  function cleanupVariant(){if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=null;}}
  function resetSwing(){
    clearTimeout(motionTimer);
    opening.disabled=false;openingState='';opened=false;opening.textContent='Open door';opening.removeAttribute('aria-disabled');
  }
  function applyDefaults(){
    for(const k of ['width','height'])if(!fields[k].value)fields[k].value=base[k];
    fields.hand.disabled=base.originalHand==='Double';
    fields.hand.options[0].textContent=base.originalHand+' (as shown)';
    fields.hand.options[0].value='Original';
    fields.glazing.disabled=!base.hasGlass;fields.hardware.disabled=!base.hasHardware;
    labelDimensions();
  }
  async function configure(){
    if(!base||!viewer||mode!=='door'||!form.checkValidity())return;
    const candidate=viewer,src=base;
    const config=Object.fromEntries(new FormData(form));
    const key=JSON.stringify([config.width,config.height,config.finish,config.glazing,config.hardware,config.hand]);
    if(key===last)return;
    const pass=++render;
    labelDimensions();
    const original=Number(config.width)===src.width&&Number(config.height)===src.height&&
      [config.finish,config.glazing,config.hardware,config.hand].every(s=>!s||s==='Original');
    try {
      const {variant}=await import('/assets/configure-model.js?v=46');
      const result=original?src.objectUrl:await variant(src,config);
      if(pass!==render||viewer!==candidate||!dialog.open){if(!original)URL.revokeObjectURL(result);return;}
      last=key;
      const previous=objectUrl;
      objectUrl=original?null:result;
      download.href=result;download.download=product.modelCode+'-configured.glb';
      if(candidate.src!==result) {
        resetSwing();opening.disabled=true;status.textContent='Applying your configuration…';candidate.src=result;
      }
      if(previous&&previous!==result)URL.revokeObjectURL(previous);
    }catch{if(pass===render)status.textContent='The configuration could not be displayed. Please try another selection.';}
  }
  const queueConfig=()=>{render++;clearTimeout(timer);timer=setTimeout(configure,90);};
  form.addEventListener('input',queueConfig);
  form.addEventListener('change',queueConfig);
  configPanel.addEventListener('toggle',()=>{
    if(!dialog.open||!configPanel.open)return;
    if(mode!=='door')show('door',true);else if(base){applyDefaults();configure();}
  });
  form.addEventListener('submit',e=>{
    e.preventDefault();if(!base||!form.reportValidity())return;
    const values=Object.fromEntries(new FormData(form));
    const parts=[(values.width||base.width)+' × '+(values.height||base.height)+' mm','Finish: '+values.finish,'Opening: '+(values.hand&&values.hand!=='Original'?values.hand:base.originalHand+' (as shown)')];
    if(values.glazing)parts.push('Glazing: '+values.glazing);
    if(values.hardware)parts.push('Pull finish: '+values.hardware);
    if(values.pull?.trim())parts.push('Requested pull: '+values.pull.trim());
    const saved=window.EntryDoorBrief.addConfiguration(product.modelSlug,parts.join(' · '));
    status.textContent=saved?'Configuration saved in this browser.':'Configuration added for this visit. Browser storage is unavailable.';
  });
  function finishMotion(){
    if(!viewer||!openingState)return;
    clearTimeout(motionTimer);
    viewer.pause();opened=openingState==='Open door'&&viewer.availableAnimations.includes('Close door');
    opening.textContent=opened?'Close door':'Open door';opening.removeAttribute('aria-disabled');
    status.textContent=(opened?'Door open. ':'Door closed. ')+help;openingState='';
  }
  opening.addEventListener('click',async()=>{
    if(openingState||!viewer?.loaded)return;
    const current=viewer,clip=opened?'Close door':'Open door';
    openingState=current.availableAnimations.includes(clip)?clip:'Open main leaf';
    const playing=openingState;
    opening.setAttribute('aria-disabled','true');status.textContent=opened?'Door closing…':'Door opening…';
    current.animationName=playing;await current.updateComplete;
    if(viewer!==current||openingState!==playing)return;
    const speed=opened?.79:.88;
    current.timeScale=speed;
    current.play({repetitions:1});current.currentTime=0;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){current.pause();current.currentTime=Math.max(0,current.duration-.001);finishMotion();return}
    if(current.duration>0)motionTimer=setTimeout(()=>{
      if(current!==viewer||openingState!==playing)return;
      current.pause();current.currentTime=current.duration;finishMotion();
    },current.duration*1000/speed+250);
  });
  async function show(next,keepPanel=false){
    walk?.dispose();walk=null;const nonce=++version;
    ++render;clearTimeout(timer);cleanupVariant();base=undefined;last='';
    if(!keepPanel)configPanel.open=false;
    mode=next;viewer=undefined;host.replaceChildren();resetSwing();opening.hidden=true;controls.hidden=true;
    for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.modelMode===next));
    stage.dataset.view=next;delete stage.dataset.setting;delete stage.dataset.glb;dimensions.hidden=true;
    const isImage=next==='reference';
    const src=next==='entrance'?product.modelEntrance+'?v=43':product.modelDoor;
    progress.hidden=isImage;progress.removeAttribute('value');
    poster.hidden=false;setting.hidden=true;note.hidden=false;download.hidden=isImage;
    download.href=src;download.download=product.modelCode+'-'+next+'.glb';
    spec.href='/products/'+product.modelSlug+'/#specifications';
    configPanel.hidden=next!=='door';
    if(isImage){
      const scene=Boolean(product.modelSettingPhoto);
      photo.src=scene?product.modelSettingPhoto:product.modelPhoto;
      photo.alt=scene?product.modelSettingAlt:product.modelPhotoAlt;
      poster.querySelector('figcaption').textContent=scene?'Architectural visualization':'Product reference image';
      note.textContent=scene?'This image shows the original design in an architectural setting.':'Use the image to compare the original finish, relief and hardware.';
      status.textContent='';return;
    }
    const preview=[...document.images].find(i=>i!==photo && i.getAttribute('src')===product.modelPhoto && i.currentSrc);
    photo.src=preview?.currentSrc||product.modelPhoto;photo.alt=product.modelPhotoAlt;
    poster.querySelector('figcaption').textContent='Loading 3D preview';
    stage.dataset.glb=src;
    note.textContent=next==='door'?'Preview dimensions and finishes are illustrative. Confirm final measurements and construction with the factory.':'Installation study. Site dimensions, hinge movement and rear details are illustrative.';
    if(next==='entrance'){
      stage.dataset.setting=product.modelSceneId;
      setting.textContent=product.modelSceneName;
      setting.hidden=false;
    }
    status.textContent=next==='entrance'?'Loading the installation study…':'Loading the studio model…';
    const el=template.content.firstElementChild.cloneNode(true);
    viewer=el;
    const active=()=>dialog.open&&version===nonce&&viewer===el;
    const fallback=()=>{if(active()){host.replaceChildren();progress.hidden=true;poster.hidden=false;poster.querySelector('figcaption').textContent='Product reference image';controls.hidden=true;dimensions.hidden=true;status.textContent='The 3D view could not load. You can still view the product image or download the model.';}};
    try{
      library??=import('/assets/model-viewer/model-viewer-4.4.0.min.js').then(()=>{customElements.get('model-viewer').meshoptDecoderLocation='/assets/model-viewer/meshopt_decoder.js';}).catch(error=>{library=null;throw error;});
      // Start the selected asset while the viewer is still downloading.
      const [asset]=await Promise.all([import('/assets/configure-model.js?v=46').then(({source})=>source(src)),library]);
      if(!active())return;
      base=asset;
      const restoreConfiguration=next==='door' && (configPanel.open || Boolean(fields.width.value));
      if(next==='door')applyDefaults();
      lightControl.value=next==='entrance' && product.modelSceneId==='night' ? 'evening' : 'window';
      light();
      el.setAttribute('alt',product.modelName+(next==='door'?' in the product studio':' in an illustrative installation'));
      el.setAttribute('tone-mapping','neutral');
      el.setAttribute('field-of-view','25deg');el.setAttribute('min-camera-orbit','auto auto .55m');el.setAttribute('max-camera-orbit','auto auto 25m');
      const ready=()=>{
        if(!active())return;
        progress.hidden=true;controls.hidden=false;poster.hidden=true;opening.disabled=false;
        opening.hidden=!el.availableAnimations.includes('Open door')&&!el.availableAnimations.includes('Open main leaf');
        status.textContent=help;fitCamera();
        if(next==='entrance')import('./walk46.js').then(({installWalk})=>{
          if(!active())return;
          walk?.dispose();el.dataset.pathX=asset.pathX||0;el.dataset.plan=JSON.stringify(asset.plan);
          walk=installWalk(el,opening,{
            locks:[opening,...controls.querySelectorAll('[data-model-camera]')],
            open:async()=>{clearTimeout(motionTimer);openingState='';el.pause();el.animationName='Open door';await el.updateComplete;return opened?1:0},
            progress:t=>{el.currentTime=t*Math.max(0,el.duration-.001);opened=t>=.999;opening.textContent='Close door';opening.removeAttribute('aria-disabled')},
            reset:()=>{el.fieldOfView='25deg';fitCamera();el.jumpCameraToGoal()}
          })
        });
      };
      el.addEventListener('progress',event=>{
        if(!active())return;
        const value=event.detail?.totalProgress;
        if(Number.isFinite(value)){progress.value=value;progress.hidden=value>=1;}
      });
      el.addEventListener('load',ready);el.addEventListener('finished',()=>{if(active())finishMotion();});el.addEventListener('error',fallback);
      selectedCamera='front';host.replaceChildren(el);fitCamera();
      el.src=asset.objectUrl;
      if(restoreConfiguration)configure();
    }catch{fallback();}
  }
  function fitCamera(){
    if(!base||!viewer||viewer.dataset.walking)return;
    const aspect=Math.max(.55,stage.clientWidth/Math.max(1,stage.clientHeight));
    const w=Number(fields.width.value)||base.width,h=Number(fields.height.value)||base.height;
    frameDistance=Math.max(h,w/aspect)/1000*2.68;
    camera(selectedCamera);
  }
  if(window.ResizeObserver)new ResizeObserver(()=>{if(dialog.open)fitCamera();}).observe(stage);
  function open(trigger,initialView='door'){
    origin=trigger;product=trigger.dataset;
    form.reset();for(const f of form.elements)f.disabled=false;
    fields.buildUp.disabled=true;fields.hand.options[0].textContent='Original';fields.hand.options[0].value='Original';
    find('[data-model-reference]').textContent='3D';
    find('[data-model-title]').textContent=product.modelName;
    dialog.showModal();dialog.scrollTop=0;close.focus({preventScroll:true});show(initialView);
  }
  for(const trigger of document.querySelectorAll('[data-model-launch]')){
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return;
      event.preventDefault();open(trigger);
    });
  }
  for(const button of modes)button.addEventListener('click',()=>{if(button.dataset.modelMode!==mode)show(button.dataset.modelMode);});
  for(const button of controls.querySelectorAll('[data-model-camera]'))button.addEventListener('click',()=>camera(button.dataset.modelCamera));
  lightControl.addEventListener('change',light);close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  dialog.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const items=[...dialog.querySelectorAll('button:not([disabled]),a[href],model-viewer,select:not([disabled]),input:not([disabled]),summary,[tabindex="0"]')]
      .filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&!el.closest('[hidden]')&&!el.closest('details:not([open]) form'));
    const first=items[0],end=items.at(-1),current=document.activeElement;
    if((event.shiftKey&&(current===first||!dialog.contains(current)))||(!event.shiftKey&&(current===end||!dialog.contains(current)))){
      event.preventDefault();(event.shiftKey?end:first)?.focus();
    }
  });
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    walk?.dispose();walk=null;++version;++render;clearTimeout(timer);clearTimeout(motionTimer);viewer=undefined;host.replaceChildren();cleanupVariant();configPanel.open=false;
    if(origin?.isConnected)origin.focus({preventScroll:true});
  });
  const fromHash=()=>{
    const link=document.querySelector('#view-in-3d[data-model-launch]');
    if (!link || dialog.open) return;
    if (location.hash==='#view-in-3d') open(link);
    if (location.hash==='#installed-3d') open(link,'entrance');
  };
  spec.addEventListener('click',event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (new URL(spec.href).pathname===location.pathname) dialog.close();
  });
  window.addEventListener('hashchange',fromHash);fromHash();
})();
