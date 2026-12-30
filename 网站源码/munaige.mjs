const facility='Wuyi County, Jinhua, Zhejiang, China';
export const companyName='Jinhua Munaige Trading Co., Ltd.';
const photo=(key,alt)=>'<img loading="lazy" decoding="async" src="/assets/munaige/'+key+'.webp" alt="'+alt+'">';
const heading=(tag,name)=>'<p class="eyebrow">'+tag+'</p><h2>'+name+'</h2>';
const label='<div class="mn-facts"><div><strong>2013</strong>Founded</div><div><strong>50,000 m²</strong>Factory area</div></div>';
const links='<div class="mn-links"><a href="/company/factory/">Tour the factory →</a><a href="/company/designs/">Explore nine designs →</a></div>';
export const story='<section class="mn-story container"><a href="/company/about/">'+photo('factory','MUNAIGE factory in Wuyi County')+'</a><div>'+heading('MUNAIGE / Zhejiang, China','Where your door is made')+'<p>'+companyName+' designs and produces entry doors in Wuyi County. Our ranges include cast aluminum, pivot, glass and thermal break doors.</p>'+label+links+'<a href="/company/about/#events">Meet our team at trade shows →</a></div></section>';
const events=[['april','April 2024','Canton Fair','Our chairman welcomed international visitors to the booth.'],['october','October 2024','Canton Fair','The sales team met buyers at the autumn exhibition.'],['fair','October 2025','Canton Fair','The team returned for another round of meetings with overseas buyers.'],['week','November 2025','Design Week','Visitors explored door finishes and hardware at the MUNAIGE stand.']];
const doors=[
['guanlan','Guanlan','Curved wood grain sweeps across the leaf beside a glazed sidelight.'],
['lan-yun','Lan Yun','Warm illuminated lines trace the folds of a dark, faceted surface.'],
['wenlan','Wenlan','A square relief pattern continues from the pivoting leaf into the panel above.'],
['bailan','Bailan Xuan Arc','An arched fanlight spans two doors with divided glass panels.'],
['obsidian','Obsidian','Paired textured glass panels form a single arch above the central pulls.'],
['muya','Muya','Scrollwork runs across the narrow side panel and the wider glazed leaf.'],
['ink','Ink Realm','A slender brass-toned line divides a dark, recessed entrance.'],
['xuanjing','Xuanjing','A circular pull stands out against a pale flush surface and a dark side panel.'],
['yaojing','Yaojing','Vertical fluting contrasts with a smooth panel under a softly lit canopy.']];
export function profile(base,email){
 const ask=(title,body)=>'<a href="'+base+'?text='+encodeURIComponent(body)+'" target="_blank" rel="noopener noreferrer">'+title+' ↗</a>';
 const visit='<div class="mn-links">'+ask('Arrange a factory visit','Hi MUNAIGE, I would like to visit your factory in Wuyi County. My preferred dates are ___ and I am interested in ___.')+'<a href="mailto:'+email+'?subject=Factory%20visit%20in%20Wuyi">Email our team</a></div>';
 return {
 about:'<div class="mn-story">'+photo('factory','Exterior of the factory in Wuyi County')+'<div>'+heading('Company profile',companyName)+'<p>From our base in '+facility+', we develop, manufacture and supply entry doors for homes, showrooms and building projects. Our team works with buyers on drawings, finishes, hardware and delivery.</p>'+label+links+'</div></div>'+
 '<div id="events" class="mn-block">'+heading('International buyers','Trade fairs and design events')+'<p>Our overseas markets include the United States, Canada, Germany, the United Kingdom, Australia, the Philippines and Thailand.</p><div class="mn-grid mn-events">'+events.map(([k,d,t,c])=>'<figure>'+photo(k,'MUNAIGE team and visitors at '+t+', '+d)+'<figcaption><small>'+d+'</small><h3>'+t+'</h3><p>'+c+'</p></figcaption></figure>').join('')+'</div></div>'+visit,
 factory:'<div class="mn-story">'+photo('assembly','Production floor with frames and overhead lifting equipment')+'<div>'+heading(facility,'From drawing to production')+'<p>Our 50,000 m² factory uses integrated laser cutting and automated CNC grooving equipment. Send an elevation and opening dimensions so our team can review the frame, leaf arrangement, glazing and hardware with you.</p><p>Quality checks include salt spray and impact testing. Ask for the test report for your specific assembly and market.</p>'+visit+'</div></div><div class="mn-grid mn-process">'+[['line','Production line','Components move through dedicated work areas.'],['crates','Wooden crating','Confirm the crate size and handling requirements for your order.'],['truck','Dispatch','Share your destination and preferred port for a freight estimate.']].map(([k,t,c])=>'<figure>'+photo(k,t)+'<figcaption><h3>'+t+'</h3>'+c+'</figcaption></figure>').join('')+'</div>',
 designs:'<div class="mn-block"><p>These images come from the MUNAIGE design brochure. Select a name to ask about sizes, finishes, glazing and hardware for your project.</p><div class="mn-grid mn-designs">'+doors.map(([k,n,c])=>'<figure id="'+k+'">'+photo(k,n+' — '+c)+'<figcaption><h2>'+n+'</h2><p>'+c+'</p>'+ask('Ask about '+n,'Hi MUNAIGE, I would like a quote for '+n+' from your design brochure.\nQuantity: ___\nDelivery city and country: ___\nOpening size: ___')+'</figcaption></figure>').join('')+'</div></div>'
 };
}
