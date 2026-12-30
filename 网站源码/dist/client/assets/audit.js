const menuButton=document.querySelector('.menu-toggle');
if(menuButton){
 document.documentElement.classList.add('js-menu');menuButton.hidden=false;
 const setMenu=open=>{menuButton.setAttribute('aria-expanded',String(open));menuButton.setAttribute('aria-label',open?'Close navigation':'Open navigation');};
 menuButton.addEventListener('click',()=>setMenu(menuButton.getAttribute('aria-expanded')!=='true'));
 document.querySelector('.main-nav').addEventListener('click',e=>{if(e.target.closest('a'))setMenu(false);});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&menuButton.getAttribute('aria-expanded')==='true'){setMenu(false);menuButton.focus();}});
}
document.querySelector('[data-print-spec]')?.addEventListener('click',()=>window.print());

const menus=[...document.querySelectorAll('.main-nav details')];
const desktop=matchMedia('(min-width:1001px) and (hover:hover)');
for(const menu of menus){
 const title=menu.querySelector('summary');
 let hovering=false,delay;
 function close(){clearTimeout(delay);hovering=false;menu.open=false}
 function exclusive(){for(const other of menus)if(other!==menu)other.open=false}
 menu.addEventListener('toggle',()=>{if(menu.open)exclusive();else hovering=false});
 if(menu.classList.contains('series-menu')){
  menu.addEventListener('pointerenter',e=>{
   clearTimeout(delay);
   if(e.pointerType==='mouse'&&desktop.matches&&!menu.open){exclusive();hovering=true;menu.open=true}
  });
  menu.addEventListener('pointerleave',()=>{if(hovering)delay=setTimeout(close,180)});
  title.addEventListener('click',e=>{if(hovering&&menu.open){e.preventDefault();hovering=false;clearTimeout(delay)}});
 }
 document.addEventListener('click',e=>{if(!menu.contains(e.target)||e.target.closest('a'))close()});
 menu.addEventListener('focusout',e=>{if(e.relatedTarget&&!menu.contains(e.relatedTarget))close()});
 menu.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&menu.open){close();title.focus();e.stopPropagation()}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();exclusive();menu.open=true;hovering=false;clearTimeout(delay);
   const links=[...menu.querySelectorAll('a')],i=links.indexOf(e.target);
   links[e.key==='ArrowDown'?(i+1)%links.length:i<=0?links.length-1:i-1].focus();
  }
 });
}
for(const dialog of document.querySelectorAll('[data-image-viewer],[data-qr-dialog]')){
  let trigger;
  document.addEventListener('click',e=>{const item=e.target.closest(dialog.matches('[data-image-viewer]')?'[data-gallery-open]':'[data-qr-open]');if(item)trigger=item;},true);
  dialog.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const buttons=[...dialog.querySelectorAll('button:not([disabled]),a[href],[tabindex="0"]')].filter(el=>el.getClientRects().length);
    const start=buttons[0],end=buttons.at(-1);
    if((e.shiftKey&&document.activeElement===start)||(!e.shiftKey&&document.activeElement===end)){e.preventDefault();(e.shiftKey?end:start).focus();}
  });
  dialog.addEventListener('close',()=>trigger?.focus({preventScroll:true}));
}
