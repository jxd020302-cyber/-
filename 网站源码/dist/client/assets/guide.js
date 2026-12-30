addEventListener('DOMContentLoaded',()=>{
 const deck=document.querySelector('.guide-deck');
 if(deck&&window.Splide){
  new Splide(deck,{perPage:3,perMove:1,gap:14,rewind:true,pagination:false,breakpoints:{920:{perPage:2},580:{perPage:1,padding:{right:'12%'}}}}).mount();
 }
 const panel=document.querySelector('[data-family]');
 if(!panel)return;
 const fields=panel.querySelector('fieldset').elements;
 const mode=fields.choice;if(panel.dataset.system)mode.value=panel.dataset.system;
 const wa=panel.querySelector('[data-series-chat]'),mail=panel.querySelector('[data-series-mail]');
 const initial=new URL(wa.href).searchParams.get('text').split('\n')[0];
 const subject=new URL(mail.href).searchParams.get('subject');
 const recipient=mail.href.split('?')[0];
 const brief=window.EntryDoorBrief;
 const slug=panel.dataset.pivot?.toLowerCase();
 function restore(){
  if(!brief)return;
  const project=brief.read();
  const spec=project.specifications?.[slug]||{};
  for(const key of ['destination','unit','width','height']){
   fields[key].value=spec[key]??project.fields[key]??(key==='unit'?'mm':'');
  }
  if(!slug)return;
  fields.quantity.value=brief.quantity(project,slug);
  fields.choice.value=spec.choice||panel.dataset.system||'';
  fields.detail.value=spec.detail||'';
  panel.dataset.paneChoice=spec.glass||'';
  if(spec.glass)panel.dispatchEvent(new Event('restore-glass'));
 }
 restore();
 panel.addEventListener('input',event=>{
  const savedStatus=panel.querySelector('[data-save-status]');
  if(savedStatus)savedStatus.textContent='';
  if(event.target.name==='destination')panel.dataset.destinationEdited='true';
  if(['width','height','unit'].includes(event.target.name))panel.dataset.sizeEdited='true';
 });
 panel.addEventListener('change',event=>{
  if(!event.target.closest('.guide-fields')&&event.target!==panel)return;
  const status=panel.querySelector('[data-save-status]');
  if(status)status.textContent='';
 });
 window.addEventListener('pageshow',e=>{if(e.persisted){restore();update()}});
 function update(){
  const value=k=>fields[k].value.trim();
  const width=value('width'),height=value('height'),unit=value('unit');
  let size='';
  if(brief)size=brief.opening({width,height,unit});
  else if(width&&height)size=width+' × '+height+' '+unit;
  else if(width)size='Width '+width+' '+unit;
  else if(height)size='Height '+height+' '+unit;
  const lines=[initial,'Quantity: '+(value('quantity')||'___'),'Delivery city and country: '+(value('destination')||'___'),'Opening size, if available: '+(size||'___')];
  for(const k of ['choice','detail'])if(value(k))lines.push((fields[k].dataset.enLabel||fields[k].labels[0].firstChild.textContent)+': '+value(k));
  if(panel.dataset.paneChoice)lines.push('Glass preview (please confirm): '+panel.dataset.paneChoice);
  const code=panel.querySelector('.eyebrow').textContent.split('/')[0].trim();
  lines.push(location.origin+location.pathname+(!panel.dataset.pivot&&code.includes('-')?'?model='+code:''));
  const text=encodeURIComponent(lines.join('\n'));
  wa.href=wa.href.split('?')[0]+'?text='+text;
  document.querySelectorAll("a.nav-whatsapp,a.footer-whatsapp").forEach(a=>a.href=wa.href);
  mail.href=recipient+'?subject='+encodeURIComponent(subject)+'&body='+text;
 }
 panel.addEventListener('input',update);panel.addEventListener('change',update);
 for(const a of [wa,mail,...document.querySelectorAll("a.nav-whatsapp,a.footer-whatsapp")])a.addEventListener('click',e=>{
  for(const f of fields)if(f.willValidate&&!f.reportValidity()){e.preventDefault();return}
  update();
 });
 update();
 const view=document.querySelector('[data-motion-study]');
 if(!view)return;
 const range=view.querySelector('input'),svg=view.querySelector('svg'),button=view.querySelector('button'),output=view.querySelector('output');
 let frame;
 function draw(){
  const t=Number(range.value)/100,c=Math.cos(t*Math.PI/2),s=Math.sin(t*Math.PI/2);
  let parts='';
  function line(x,y,X,Y,color='#edca8b',w=6){parts+='<line x1="'+x+'" y1="'+y+'" x2="'+X+'" y2="'+Y+'" stroke="'+color+'" stroke-width="'+w+'"/>'}
  function point(x,y){parts+='<circle cx="'+x+'" cy="'+y+'" r="4" fill="#fff"/>'}
  const second=mode.selectedIndex===2;
  if(view.dataset.motionStudy==='CKS'){
    line(12,165,349,165,'#abb7ae',2);line(84,12,349,12,'#abb7ae',3);
    if(second){
      const xy=d=>d<125?[95,163-d]:d<156.416?[115-20*Math.cos((d-125)/20),38-20*Math.sin((d-125)/20)]:[115+d-156.416,18];
      for(let i=0;i<6;i++)line(...xy(t*157+i*24),...xy(t*157+i*24+22));
    }else{
      const x=95+24*s,y=20+71*c+4*s;
      line(x-71*s,y+71*c,x+71*s,y-71*c);point(x,y)
    }
    view.querySelector('p').textContent=(second?'Sectional':'Tilt-up')+' · side view, exterior on left';
  }else{
    const pair=view.dataset.motionStudy==='DED',left=pair?58:112,right=360-left;
    line(6,131,left,131,'#abb7ae',14);line(right,131,354,131,'#abb7ae',14);
    line(left,131,right,131,'#83948b',1);
    if(pair){
      const l=second?155:122,r=244-l;
      line(left,131,left+l*c,131-l*s);line(right,131,right-r*c,131-r*s);point(left,131);point(right,131);
      svg.setAttribute('viewBox','0 -35 360 202')
    }else{
      const x=second?right-27:left+27,dir=second?-1:1;
      line(x-dir*27*c,131+27*s,x+dir*109*c,131-109*s);point(x,131);
    }
  }
  svg.innerHTML=parts;output.value=range.value+'%';button.textContent=t>=.99?'Close door':'Open door';
 }
 function stop(){cancelAnimationFrame(frame)}
 mode.addEventListener('change',draw);range.addEventListener('input',()=>{stop();draw()});
 button.onclick=()=>{
  stop();const from=+range.value,to=from>=99?0:100,start=performance.now();
  function tick(now){let t=Math.min(1,Math.max(0,now-start)/1100);range.value=from+(to-from)*t*t*(3-2*t);draw();if(t<1)frame=requestAnimationFrame(tick)}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){range.value=to;draw()}else frame=requestAnimationFrame(tick);
 };draw();
});

