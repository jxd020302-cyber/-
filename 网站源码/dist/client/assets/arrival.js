(() => {
  const hero=document.querySelector('.entry-salon');
  if(!hero||!window.Splide)return;
  const root=hero.querySelector('.salon-exhibit');
  const controls=hero.querySelector('.salon-controls');
  const picks=Array.from(controls.querySelectorAll('[data-pick]'));
  const panels=Array.from(hero.querySelectorAll('.salon-caption'));
  const toggle=controls.querySelector('.salon-motion-control');
  const live=hero.querySelector('.salon-info');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const savedData=navigator.connection?.saveData;
  const motion=()=>!reduced.matches&&!savedData;
  let manual=!motion(),inView=true,overLinks=false;
  let focusHeld=false;
  const deck=new Splide(root,{
    type:'fade',rewind:true,speed:1150,rewindSpeed:1150,arrows:false,
    pagination:false,drag:true,autoplay:'pause',interval:9500,live:false,
    pauseOnHover:false,pauseOnFocus:false,resetProgress:false,waitForTransition:false,
    reducedMotion:{speed:0,rewindSpeed:0,autoplay:'pause'}
  });
  const update=()=>{
    const hold=manual||focusHeld||overLinks||!inView||document.hidden||!!document.querySelector('dialog[open]');
    const player=deck.Components.Autoplay;
    if(hold)player.pause();else player.play();
    hero.classList.toggle('held',hold);
    hero.classList.toggle('stopped',manual);
    const label=manual?'Play slideshow':'Pause slideshow';
    toggle.setAttribute('aria-label',label);toggle.title=label;
    live.setAttribute('aria-live',manual?'polite':'off');
  };
  const images=Array.from(root.querySelectorAll('.splide__slide img'));
  function loadScene(index) {
    const picture = images[index]?.closest('picture');
    if (!picture || !images[index].dataset.src) return;
    for (const source of picture.querySelectorAll('[data-srcset]')) {
      source.srcset = source.dataset.srcset;
      source.removeAttribute('data-srcset');
    }
    const image = images[index];
    if (image.dataset.src) {
      image.src = image.dataset.src;
      image.removeAttribute('data-src');
    }
  }
  const choose=(index,previous)=>{
    loadScene(index);
    const outgoing=images[previous];
    if(outgoing&&motion())outgoing.style.setProperty('--exit-pose',getComputedStyle(outgoing).transform);
    for(const [i,panel] of panels.entries()){
      panel.hidden=i!==index;
      picks[i].setAttribute('aria-pressed',String(i===index));
    }
    hero.dataset.showing=panels[index].dataset.for;
    root.style.setProperty('--origin',index===1?'74% 60%':'76% 53%');
    controls.style.setProperty('--elapsed','0');
  };
  deck.on('move',choose);
  let preparedIndex=-1;
  deck.on('autoplay:playing',value=>{
    controls.style.setProperty('--elapsed',value.toFixed(3));
    if(value > .5 && preparedIndex!==deck.index && !manual && inView && !document.hidden) {
      preparedIndex=deck.index;
      loadScene((deck.index+1)%images.length);
    }
  });
  for(const [index,pick] of picks.entries()){
    pick.addEventListener('pointerenter',()=>loadScene(index),{once:true});
    pick.addEventListener('focus',()=>loadScene(index),{once:true});
  }
  deck.on('drag',()=>{manual=true;update()});
  deck.mount();
  choose(0);
  controls.hidden=false;
  toggle.addEventListener('click',()=>{manual=!manual;update()});
  const select=i=>{manual=true;update();deck.go(i)};
  for(const [i,pick] of picks.entries()){
    pick.addEventListener('click',()=>select(i));
    pick.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();
      const next=(i+(event.key==='ArrowRight'?1:-1)+picks.length)%picks.length;
      picks[next].focus();select(next);
    });
  }
  live.addEventListener('focusin',()=>{focusHeld=true;update()});
  live.addEventListener('focusout',e=>{focusHeld=live.contains(e.relatedTarget);update()});
  live.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){overLinks=true;update()}});
  live.addEventListener('pointerleave',()=>{overLinks=false;update()});
  document.addEventListener('visibilitychange',update);
  const dialogs=new MutationObserver(update);
  for(const el of document.querySelectorAll('dialog'))dialogs.observe(el,{attributes:true,attributeFilter:['open']});
  if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;update()
  }).observe(hero);
  reduced.addEventListener('change',()=>{manual=true;update()});
  update();
})();
