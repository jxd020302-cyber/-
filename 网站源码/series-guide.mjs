const photos={
 OPD:['pivot-plan','An offset pivot viewed from above','Pivot Doors'],
 MMD:['modern','Flush entrance with a matching pull','Modern Architectural Doors'],
 DED:['pair','Unequal leaves in an ornate dark frame','Double Doors'],
 GD:['obsidian','Paired glazed panels with arched heads','Glass Doors'],
 WGED:['guanlan','Flowing wood grain beside a narrow sidelight','Wood grain inspiration']
};
const guides={
OPD:['Pivot location','Left of center','Right of center','Pivot offset from the edge','A pivot sits inside the leaf. The short end swings in the opposite direction, so check both sides for steps, walls and furniture.'],
MMD:['Surface detail','Flush panel','Vertical ribs','Wall depth and finish','Check the finished wall depth and the space for the pull before setting the frame position. Mark any panels that must align with the façade.'],
DED:['Leaf arrangement','Equal pair','Unequal pair','Active leaf and swing direction','Mark the leaf used for daily entry on the exterior elevation. A fixed side panel does not add to the clear opening.'],
GD:['Glazing preference','Clear','Privacy glass','Glass pattern or privacy needs','Indicate which glass panels are fixed and which move with the door. Confirm the glass specification and any local safety requirements before ordering.'],
WGED:['Grain direction','Vertical','Horizontal','Color or sample reference','Specify a wood finish or a particular material separately. A grain pattern alone does not identify the core or surface material.'],
CKS:['Opening system','One-piece tilt-up','Sectional overhead','Headroom, side space and depth','For a counterbalanced one-piece door, check the side boxes and outward swing. For a sectional door, measure overhead track space, clear depth and motor position.'],
GZL:['Installation','Exterior entrance','Interior access','Hardware or required test standard','Tell us the wall type, exposure and lock requirements. Request performance documents for the exact frame, leaf and hardware combination.']
};
const picture=(key,alt)=>'<img src="/assets/munaige/'+key+'.webp" alt="'+alt+'" loading="lazy" decoding="async">';
export const tradePaths=`<section class="container buyer-paths" aria-label="Trade services">
<a href="/series/"><small>01 / Dealers &amp; importers</small><strong>Plan a showroom collection →</strong><span>Compare doors, finishes and hardware by series.</span></a>
<a href="/project/"><small>02 / Builders &amp; installers</small><strong>Quote a building project →</strong><span>List quantities by model and attach your drawings.</span></a></section>`;
export const showcase=`<section class="guide-deck splide" aria-label="MUNAIGE door selections"><div class="splide__track"><div class="splide__list">${['OPD','MMD','DED','GD'].map((id,i)=>{const [file,alt,name]=photos[id];return '<a class="splide__slide" href="/series/'+id.toLowerCase()+'/">'+picture(file,alt)+'<div><small>0'+(i+1)+' / 04 &nbsp; · &nbsp; '+id+'</small><strong>'+name+' ↗</strong></div></a>'}).join('')}</div></div></section>`;
export function guide(s,art){
 const id=s.prefix,[label,a,b,field,copy]=guides[id],photo=photos[id];
 const motion=['OPD','DED','CKS'].includes(id);
 const choices=[a,b].map(v=>'<option value="'+v+'">'+v+'</option>').join('');
 const visual=photo?'<figure class="guide-photo">'+picture(...photo)+'<figcaption>MUNAIGE · '+(id==='WGED'?'Finish reference only':'Series reference')+'</figcaption></figure>':'<div class="family-drawing">'+art(s)+'<span>Series illustration</span></div>';
 const form=`<fieldset class="guide-fields"><legend>Quote details <small>Optional</small></legend>
 <label>Quantity<input type="number" min="1" step="1" inputmode="numeric" name="quantity" placeholder="Doors"></label>
 <label>City and country<input name="destination" maxlength="100" placeholder="Dubai, UAE"></label>
 <div><label>Width<input type="number" min="0.01" step="any" inputmode="decimal" name="width"></label><label>Height<input type="number" min="0.01" step="any" inputmode="decimal" name="height"></label><label>Unit<select name="unit"><option>mm</option><option>in</option></select></label></div>
 <label>${label}<select name="choice"><option value="">To discuss</option>${choices}</select></label>
 <label>${field}<input name="detail" maxlength="180"></label></fieldset>`;
 const info=`<section class="guide-notes"><div><p class="eyebrow">Planning / ${id}</p><h2>${label}</h2><p>${copy}</p><ul>${s.checklist.map(x=>'<li>'+x+'</li>').join('')}</ul><a href="/project/">Send a drawing or project schedule →</a></div>
 ${motion?`<div class="motion-study" data-motion-study="${id}"><p>${id==='CKS'?'Side view · exterior on left':'Plan view · exterior below'}</p><svg viewBox="0 0 360 182" aria-hidden="true"></svg><label>Opening <input type="range" min="0" max="100" value="42"><output>42%</output></label><button type="button">Open door</button><small>Illustrative movement only. Confirm clearances on a shop drawing.</small></div>`:id==='MMD'?picture('ribbed','Diagonal and vertical surface grooves'):'<div class="guide-detail"><h3>What to include</h3><p>A front elevation, an interior view and a close-up of your preferred finish help us review the opening.</p><a href="/company/factory/">See the workshop →</a></div>'}</section>`;
 const feature=id==='OPD'?'<section class="pivot-pair"><figure>'+picture('pivot-bronze','Pivot door in a stone entrance')+'<figcaption>Pivot leaf and fixed glazing</figcaption></figure><figure>'+picture('pull','Horizontal pull, cylinder and door edge')+'<figcaption>Pull, cylinder and locking edge</figcaption></figure></section>':'';
 return {visual,form,info:info+feature};
}

