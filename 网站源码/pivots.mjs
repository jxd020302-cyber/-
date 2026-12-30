import {existsSync,readFileSync} from 'node:fs';
const original=JSON.parse(readFileSync(new URL('./modeling/pivot.json',import.meta.url)));
const collection=[...JSON.parse(readFileSync(new URL('./modeling/collection.json',import.meta.url))),...JSON.parse(readFileSync(new URL('./modeling/expanded.json',import.meta.url)))];
const all=[...original,...collection];
const path=r=>'/series/'+(r.prefix||'OPD').toLowerCase()+'/'+r.code.toLowerCase()+'/';
const src=r=>'/assets/pivot/'+r.code;
const title=r=>r.code;
const illustrated=r=>r.custom||r.prefix==='GZL';
const image=r=>({src:src(r)+'.webp',alt:title(r)});
export const pivotItems=all.map(r=>({...r,name:r.code,slug:r.code.toLowerCase(),url:path(r),thumb:src(r)+"-thumb.webp"}));
export const pivotPaths=all.map(path);
const resources='<link rel="stylesheet" href="/assets/pivot.css"><script defer src="/assets/pivot.js"></script>';

const glassOptions=['Frosted','Reeded','Amber','Smoke','Diamond'];
const glassKind=r=>r.hinge==='d'?'Double doors':!r.custom?'Decorative glass':r.pattern===2?'Full glass':'Divided glass';
const scenePane=r=>glassOptions[(Number(r.code.slice(3,5))*3+Number(r.code[3]))%5];
const picker=r=>r.prefix==='GD'&&r.custom?`<section class="pane-picker" data-default-pane="${scenePane(r)}">
 <strong>Preview glass in 3D</strong>
 <div>${glassOptions.map((name,k)=>`<button type="button" data-pane="${name}" aria-pressed="false"><img alt="" width="54" height="40" src="/assets/pivot/pane-${k}c.jpg"><span>${name}</span></button>`).join('')}</div>
 <small>Concept finishes only. Ask us to confirm availability and a glass sample.</small></section>`:'';
function glassCollection(entries,cards){
 const seen=[1,7,4,5,20,31,40,2,6,8,3];
 const order=[...seen,...Array.from({length:10},(_,i)=>[9+i,19+i,29+i,39+i]).flat().filter(n=>n<=42&&!seen.includes(n))];
 const types=['All designs','Decorative glass','Divided glass','Full glass','Double doors'];
 return `${resources}<section class="op-library glass-library">
 <div class="glass-feature">${[1,7,4].map((n,i)=>{let r=entries[n-1];return `<a href="${path(r)}"><img src="${src(r)}-thumb.webp" srcset="${src(r)}-thumb.webp 456w, ${src(r)}.webp 1080w" sizes="(max-width:760px) 30vw, 29vw" alt="" width="720" height="960"><span><bdi>${r.code}</bdi><strong>${['Arched glazing','Decorative pair','Round window'][i]}</strong></span></a>`}).join('')}</div>
 <div class="glass-tools"><div>${types.map((v,i)=>`<button type="button" data-glass-type="${i?v:''}" aria-pressed="${!i}">${v}</button>`).join('')}</div><label><span class="visually-hidden">Find a design</span><input type="search" data-op-search placeholder="GD-01L"></label></div>
 <div class="glass-display"><button type="button" data-scene-mode="scene" aria-pressed="true">Architectural visualization</button><button type="button" data-scene-mode="original" aria-pressed="false">Product image</button></div>
 <p class="glass-info"><span>Product images include AI-generated illustrations. Confirm finishes and dimensions before ordering.</span> <bdi role="status" data-op-count>42 designs</bdi></p>
 <div class="op-grid">${order.map(n=>cards[n-1]).join('')}</div></section>`;
}
export function pivotPages(s,g,layout,write,siteName,wa,email){
 const pivot=s.prefix==='OPD',entries=pivot?original:collection.filter(r=>r.prefix===s.prefix);
 if(!entries.length)return '';
 const cards=entries.map((r,i)=>{
 if(s.models[i].code!==r.code)throw Error('OPD sequence');
 for(const file of [image(r).src,src(r)+'-entrance.glb'])if(!existsSync('dist/client'+file))throw Error(file);
 return `<a class="op-card${r.system?' garage-card':illustrated(r)?' portrait-card':''}" href="${path(r)}" data-mechanism="${r.system||''}" data-op="${title(r)}"${r.prefix==='GD'?` data-kind="${glassKind(r)}"`: ''}><img loading="lazy" decoding="async" width="342" height="456" ${r.prefix==='GD'&&r.custom?`data-original="${src(r)}-thumb.webp" data-scene="${src(r)}-scene.jpg" src="${src(r)}-scene.jpg"`:`src="${src(r)}-thumb.webp"`} alt="${image(r).alt}"><small>${r.prefix==="GD"&&r.custom?"<span>5 glass previews</span>":r.system?'<span>'+r.system+'</span>':illustrated(r)?'<span>View in 3D</span>':'3D ↗ '}${r.custom?'<span>Custom reference</span>':''}</small><strong>${r.code}</strong></a>`
 });
 for(const [i,r] of entries.entries()){
 const prev=entries[(i+entries.length-1)%entries.length],next=entries[(i+1)%entries.length];
 const subject='Door inquiry · '+title(r);
 const msg='Hi, I’d like a quote for '+r.code+'.';
 const contact=encodeURIComponent(msg+'\nQuantity: ___\nDelivery city and country: ___\nOpening size, if available: ___');
 const body=`${resources}<article class="container op-page" data-family="${s.prefix}" data-pivot="${r.code}" data-system="${r.system||''}" data-distance="${r.width?Math.max(11,r.width*3.36):7.4}" data-orbit="${r.width?-4:pivot?(r.points[0]<.5?-14:14):(r.hinge==='r'?12:-12)}">
 <nav class="op-line"><a href="/series/${s.prefix.toLowerCase()}/">${pivot?"← All 50 pivot doors":s.name}</a><div><a href="${path(prev)}" aria-label="Previous design">←</a> ${i+1} / ${entries.length} <a href="${path(next)}" aria-label="Next design">→</a></div></nav>
 <div class="op-layout">
 <header><p class="eyebrow">${s.name}</p><h1>${r.code}</h1>${r.system?'<p>'+r.system+'</p>':''}${r.custom?'<p>Custom reference. Confirm feasibility and finishes with our team.</p>':''}<a href="#quote"  class="op-jump">Get a quote for ${r.code} ↓</a></header>
 <div class="op-media">
 <div class="op-controls"><button data-photo-view aria-pressed="true">${illustrated(r)?"Product image":pivot?"Photo":"Design"}</button><button data-3d aria-pressed="false">View in 3D</button><button data-swing>Open door</button></div>
 <div class="op-stage"><a href="${image(r).src}" target="_blank" rel="noopener"><img fetchpriority="high" src="${image(r).src}" alt="${image(r).alt}"></a><div data-scene-host hidden></div><span role="status"></span></div>
 <div class="op-slider" hidden><label>Opening <input type="range" min="0" max="100" value="0"><output>0%</output></label><button data-reset>Reset view</button></div>${picker(r)}
 <p class="op-hint">${illustrated(r)?'AI-generated product illustration. Confirm panel spacing, finish and dimensions before ordering.':pivot?'MUNAIGE · 2024 Pivot Doors, page '+r.page+'. Select the image for a closer look.':'Architectural visualization'}</p>${r.prefix==='GZL'?'<a class="op-jump" href="'+src(r)+'.jpg" target="_blank" rel="noopener">View catalog finish</a>':''}
 </div>
 <section id="quote">${g.form}<div class="family-cta"><a class="button button-primary" href="${wa}?text=${contact}" data-series-chat target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a><a class="button button-secondary" href="mailto:${email}?subject=${encodeURIComponent(subject)}&amp;body=${contact}" data-series-mail>Inquire by email</a></div>
 <div class="op-save"><button class="button button-secondary" type="button" value="${r.code.toLowerCase()}" data-save-design aria-pressed="false" hidden>Save to project</button> <a class="op-jump" href="/project/">View project →</a><button type="button" class="op-jump" data-remove-saved hidden>Remove</button></div><small data-save-status role="status"></small><p class="op-hint">${pivot?'The photo is the design reference. The 3D study estimates the proportions, pivot, hardware and reverse face. Confirm dimensions and handing on a shop drawing.':'Illustrative 3D model. Confirm dimensions, hardware, glazing and swing direction on a shop drawing.'}</p>
 <a class="op-jump" href="/project/">Send a drawing or project schedule →</a></section>
 </div></article>`;
 write(path(r).slice(1)+'index.html',layout({path:path(r),title:r.code+' | '+s.name+' | '+siteName,description:'Explore '+r.code+' by MUNAIGE. Preview the door in 3D and request a project quote.',image:image(r),content:body}));
 }
 if(s.prefix==='GD')return glassCollection(entries,cards);
 if(!pivot)return `${resources}<section class="op-library"><div class="op-line"><h2>${s.prefix==="CKS"?"Garage door designs":entries.some(illustrated)?"Door designs":"3D designs"}</h2>${s.prefix==='CKS'?'<label>Opening system <select data-mech><option value="">All systems</option><option value="One-piece tilt-up">One-piece tilt-up</option><option value="Sectional overhead">Sectional overhead</option></select></label>':''}<label>Find a design <input type="search" data-op-search placeholder="${entries[0].code}"></label></div><p>${s.prefix==='CKS'?'AI-generated product illustration. Confirm panel spacing, finish and dimensions before ordering.':entries.some(illustrated)?'Product images include AI-generated illustrations. Confirm finishes and dimensions before ordering.':'Architectural visualization'}</p><p role="status" data-op-count></p><div class="op-grid">${cards.join('')}</div></section>`;
 return `${resources}<section class="op-library" id="pivot-catalog"><p class="eyebrow">MUNAIGE / Pivot collection</p><div class="op-line"><h2>50 pivot doors</h2><label>Find a design <input type="search" data-op-search placeholder="OPD-01L"></label></div><p>Choose a design to open the door in 3D or request a quote.</p><p role="status" data-op-count></p><div class="op-grid">${cards.join('')}</div></section>`;
}

