import {pivotPages,pivotPaths,pivotItems} from './pivots.mjs';
import {guide,showcase,tradePaths} from './series-guide.mjs';
export function seriesPages({groups,menuImage,modelLinks,inGroup,seriesGallery,escapeHtml:e,whatsappBase,email,write,layout,hero,siteName}){
 const pathOf=s=>'/series/'+s.prefix.toLowerCase()+'/';
 const prefixes=groups.map(g=>g.prefix);
 if(prefixes.join()!=='OPD,MMD,DED,GD,WGED,CKS,GZL')throw Error('Unexpected series.');
 for(const s of groups){
   if(s.models.length!==50||s.models.some((m,i)=>m.code!==s.prefix+'-'+String(i+1).padStart(2,'0')+'L'||m.status!==(pivotItems.some(p=>p.code===m.code)?'preview':'draft')))throw Error('Review model sequence and publishing status for '+s.prefix);
 }
 const art=s=>`<svg aria-hidden="true" viewBox="0 0 100 100" fill="none"><path d="${e(s.icon)}" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
 const count=s=>s.models.filter(m=>m.status==="preview").length+inGroup(s).length;
 const cards=groups.map(s=>`<a href="${pathOf(s)}"><span>${s.prefix}</span><img class="family-cover" loading="lazy" decoding="async" src="${menuImage(s)}" width="228" height="304" alt=""><b>${e(s.name)}</b>${count(s)?`<small>${count(s)} designs</small>`:""}</a>`).join('');
 const grid=cards;
 const strip=`${tradePaths}<section class="container families" aria-label="Door series"><div class="family-title"><h2>Door series</h2><a href="/series/">Explore all series →</a></div><div class="family-grid">${grid}</div></section>`;
 function seriesImage(path){
   const group=groups.find(item=>pathOf(item)===path);
   return group?{src:menuImage(group).replace('-thumb.webp','.webp'),alt:group.name}:hero;
 }
 const page=(path,title,description,body)=>write(path.slice(1)+'index.html',layout({path,title:title+' | '+siteName,description,image:seriesImage(path),content:body,modelViewer:body.includes("data-catalog-grid")}));
 const crumb=s=>`<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a> / ${s?'<a href="/series/">Door series</a> / '+e(s.name):'Door series'}</nav>`;
 page('/series/','Door Series','Explore seven door series and prepare a wholesale or project inquiry.',`<article class="container family-page">${crumb()}<div class="family-banner"><p class="eyebrow">Architectural collections</p><h1>Seven door series</h1><p>Compare opening styles and finishes. Browse by series below or enter a model number to prepare a quote.</p><form class="series-search"><label for="series-number">Have a series model number?</label><div><input id="series-number" required type="search" maxlength="20" placeholder="ED-03 / OPD-01L"><button>Find door →</button></div></form>${modelLinks}</div><div class="family-grid family-index">${cards}<a class="brief-tile" href="/project/"><span>Project brief</span><b>Quote saved designs ↗</b></a></div>${showcase}</article>`);
 for(const s of groups){
   const g=guide(s,art), doors=seriesGallery(s), lead=['CKS','GZL'].includes(s.prefix), heading=doors||lead?"h2":"h1";
   const selection=pivotPages(s,g,layout,write,siteName,whatsappBase,email);
   const subject='Inquiry — '+s.name+' ('+s.prefix+')';
   const msg='Hi, I’m interested in '+s.name+' ('+s.prefix+'). Please share available designs and specifications.\nQuantity: ___\nDelivery city and country: ___\nOpening size, if available: ___';
   page(pathOf(s),s.name+' · '+s.prefix,s.intro,`<article class="container family-page">${crumb(s)}${lead?'<h1>'+e(s.name)+'</h1><a class="op-jump" href="#configure">Request a Project Quote</a>':''}${doors?doors.replace('<!--collection-->',selection):selection}
   <div id="configure" class="family-detail" data-family="${s.prefix}">${g.visual}
   <div class="family-copy"><p class="eyebrow">${s.prefix} &nbsp; / &nbsp; Door series</p><${heading}>${e(s.name)}</${heading}>
   <p>${e(s.intro)}</p>${g.form}<p class="guide-note">References illustrate the series. Ask us to confirm a specific model and its options.</p>
   <div class="family-cta"><a class="button button-primary" href="${whatsappBase}?text=${encodeURIComponent(msg)}" data-series-chat target="_blank" rel="noopener noreferrer">Ask on WhatsApp</a><a class="button button-secondary" href="mailto:${e(email)}?subject=${encodeURIComponent(subject)}&amp;body=${encodeURIComponent(msg)}" data-series-mail>Inquire by email</a></div>
   <a class="family-back" href="/series/">Explore all series →</a></div></div>
   ${g.info}<div class="family-more"><h2>All door series</h2><div class="family-grid">${grid.replace('href="'+pathOf(s)+'"','aria-current="page" href="'+pathOf(s)+'"')}</div></div></article>`);
 }
 return {strip,paths:['/series/',...pivotPaths,...groups.map(pathOf)]};
}

