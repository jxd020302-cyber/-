(()=>{
  const lookup=document.querySelector('[data-lookup]');
  lookup?.addEventListener('submit',e=>{
    const value=lookup.elements.model.value.trim();
    const match=/^(?:ed[ -]*)?(\d{1,2})$/i.exec(value);
    const code=match&&'ED-'+match[1].padStart(2,'0');
    const target=code&&document.querySelector('#model-links').content.querySelector('[data-number="'+code+'"]');
    if(target){e.preventDefault();location.assign(target.href)}
  });
  const bar=document.querySelector('.selection-bar');
  if(!bar||!window.EntryDoorBrief)return;
  const review=bar.querySelector('button'),dialog=document.querySelector('.design-review');
  const pair=dialog.querySelector('.pair');
  const cards=new Map([...document.querySelectorAll('[data-catalog-grid] [data-product]')].map(card=>[card.querySelector('.pick-door').value,card]));
  const other=document.querySelector('#comparison-references');
  for(const card of other?.content.querySelectorAll('[data-ref-slug]')||[])cards.set(card.dataset.refSlug,card);
  let saved=[];
  function refresh(){
    saved=window.EntryDoorBrief.read().designs.map(slug=>cards.get(slug)).filter(Boolean);
    bar.hidden=!saved.length;
    review.textContent=(saved.length>1?'Compare':'Review')+' saved ('+saved.length+')';
    if(dialog.open){if(!saved.length)dialog.close();else display()}
  }
  function display(){
    pair.replaceChildren();
    pair.classList.toggle('one',saved.length===1);
    const selectors=[];
    function paint(panel,card){
      const d=card.dataset,link=card.querySelector('.card-title a').cloneNode(true);
      const figure=card.querySelector('.card-image img').cloneNode(true);
      figure.loading='eager';figure.dataset.ref=d.code;
      const source=document.createElement('small');
      source.textContent=card.classList.contains('real-photo')?'Workshop photo':d.source;
      const facts=document.createElement('dl');
      for(const [k,v] of [['Style',d.category],['3D size · W × H',d.dimensions+' mm'],['Workshop photos',d.workshop==='true'?'In gallery':'Ask for photos'],['Design details',d.description]]){
        const dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=k;dd.textContent=v;facts.append(dt,dd);
      }
      const view=link.cloneNode(false);view.textContent='View '+d.code+' →';
      panel.replaceChildren(figure,source,link,facts,view);
    }
    for(let i=0;i<Math.min(2,saved.length);i++){
      const col=document.createElement('div'),select=document.createElement('select'),panel=document.createElement('div');
      select.setAttribute('aria-label','Door '+(i+1));
      saved.forEach((card,n)=>select.add(new Option(card.dataset.code,n)));
      select.value=String(i);select.disabled=saved.length===1;
      selectors.push(select);col.append(select,panel);pair.append(col);paint(panel,saved[i]);
      select.addEventListener('change',()=>{
        const other=selectors[1-i];
        if(other&&other.value===select.value){
          other.value=String(saved.findIndex(c=>c.dataset.code===panel.querySelector('img').dataset.ref));
          if(other.selectedIndex<0)other.selectedIndex=select.selectedIndex===0?1:0;
          paint(other.nextElementSibling,saved[other.selectedIndex]);
        }
        paint(panel,saved[select.selectedIndex]);
      })
    }
  }
  review.addEventListener('click',()=>{display();dialog.showModal();dialog.scrollTop=0});
  window.addEventListener('entry-door-brief-change',refresh);refresh();
})();
