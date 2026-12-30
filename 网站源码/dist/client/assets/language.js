(()=>{
 const dict=window.doorLanguages,dialog=document.querySelector('#choose-language'),trigger=document.querySelector('.locale-open');
 if(!dict||!dialog||!trigger)return;
 const key='munaige-language',choices=['zh','ar','en'],root=document.documentElement;
 let lang='en',idx=2;
 const clean=s=>s.trim().replace(/\s+/g,' ');
 function translate(s){
  if(lang==='en')return s;
  const match=dict[s]?.[idx];if(match)return match;
  const z=lang==='zh',pick=(a,b)=>z?a:b;
  let m;
  if((m=s.match(/^Get a quote for ([A-Z0-9-]+)(.*)$/i)))return pick('询价 ','اطلب سعر ')+m[1]+m[2];
  if((m=s.match(/^MUNAIGE · 2024 Pivot Doors, page (\d+)/)))return pick('慕奈格 2024 偏轴门画册第 '+m[1]+' 页。点击图片查看大图。','كتالوج MUNAIGE للأبواب المحورية 2024، صفحة '+m[1]+'. اضغط على الصورة للتكبير.');
  if((m=s.match(/^(\d+) of (\d+) designs$/)))return pick('找到 '+m[1]+' 款，共 '+m[2]+' 款',m[1]+' من '+m[2]+' تصميماً');
  if((m=s.match(/^Showing (\d+) of (\d+) designs/)))return pick('已显示 '+m[1]+' 款，共 '+m[2]+' 款','عرض '+m[1]+' من '+m[2]+' تصميماً');
  if((m=s.match(/^Show (\d+) more designs/)))return pick('再看 '+m[1]+' 款','عرض '+m[1]+' أخرى');
  if((m=s.match(/^(\d+) designs?$/)))return m[1]+pick(' 款',' تصميم');
  if((m=s.match(/^(\d+) of (\d+)$/)))return m[1]+' / '+m[2];
  if((m=s.match(/^(Review|Compare) saved (.*)$/)))return (m[1]==='Compare'?pick('对比收藏','مقارنة المحفوظات'):pick('查看收藏','عرض المحفوظات'))+' '+m[2];
  if((m=s.match(/^(.+) (added\.|is already on your list\.)$/)))return m[1]+(m[2]==='added.'?pick(' 已加入项目',' تمت إضافته'):pick(' 已在项目中',' موجود بالفعل'));
  if((m=s.match(/^Ask about (.+) [→↗]$/)))return pick('咨询 ','استفسر عن ')+translate(m[1])+pick(' ↗',' ↖');
  if((m=s.match(/^(.*) (→|↗)$/)))return translate(m[1])+' '+(z?m[2]:m[2]==='→'?'←':'↖');
  if((m=s.match(/^(Quantity for|Remove|Inspect image of|Planning \/) (.+)$/)))return ({'Quantity for':pick('数量','الكمية'),Remove:pick('移除','إزالة'),'Inspect image of':pick('查看图片','عرض الصورة'),'Planning /':pick('设计参考 /','التخطيط /')})[m[1]]+' '+translate(m[2]);
  if((m=s.match(/^(\d+ × \d+) mm · illustrative/)))return m[1]+pick(' 毫米 · 示意尺寸，实际门洞请按图确认。',' مم · أبعاد توضيحية، أكد الفتحة على الرسم.');
  if((m=s.match(/^Door (open|closed)\. (.+)/)))return (m[1]==='open'?pick('门已打开。','الباب مفتوح. '):pick('门已关闭。','الباب مغلق. '))+translate(m[2]);
  if((m=s.match(/^(.*) Pivot Door$/)))return m[1]+pick(' 偏轴门',' باب محوري');
  if(s.startsWith('/ '))return '/ '+translate(s.slice(2));
  for(const sep of [' | ',' · ',' / ',' — '])if(s.includes(sep))return s.split(sep).map(translate).join(sep);
  return s;
 }
 const originals=new WeakMap(),attributes=new WeakMap();
 function paint(node){
  const source=node.nodeValue;if(!source?.trim())return;
  let record=originals.get(node);
  if(!record||record.view!==source)record={en:source};
  let result=lang==='en'?record.en:record.en.replace(/^(\s*)([\s\S]*?)(\s*)$/,(_,a,b,c)=>a+translate(clean(b))+c);
  if(lang==='ar'&&node.parentElement?.matches('#home-title > span'))result=clean(record.en)==='Factory-Direct'?'أبواب مداخل':'مباشرة من المصنع';
  record.view=result;originals.set(node,record);
  if(source!==result)node.nodeValue=result;
 }
 const attrs=['placeholder','title','aria-label'];
 function describe(el){
  const map=attributes.get(el)||{};
  for(const k of attrs){
   if(!el.hasAttribute(k))continue;
   const raw=el.getAttribute(k);
   const en=map[k]?.view===raw?map[k].en:raw;
   const view=translate(en);map[k]={en,view};if(raw!==view)el.setAttribute(k,view);
  }
  attributes.set(el,map);
 }
 const skip='script,style,textarea,svg,model-viewer,[translate=no],.locale-open,[data-language],#choose-language';
 function scan(node){
  if(node.nodeType===3){if(!node.parentElement?.closest(skip))paint(node);return}
  if(node.nodeType!==1||node.closest(skip))return;
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT,{acceptNode:n=>n.nodeType===1&&n.matches(skip)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  describe(node);while(walker.nextNode()){
   const n=walker.currentNode;if(n.nodeType===3)paint(n);else if(n.hasAttribute('aria-label')||n.hasAttribute('placeholder')||n.hasAttribute('title'))describe(n);
  }
 }
 const observer=new MutationObserver(changes=>{
  for(const c of changes){
   if(c.type==='childList'){for(const n of c.addedNodes)scan(n)}
   else scan(c.target);
  }
 });
 for(const o of document.querySelectorAll('option:not([value])'))o.value=o.textContent.trim();
 for(const f of document.querySelectorAll('.guide-fields [name]'))f.dataset.enLabel=f.labels[0].firstChild.textContent;
 for(const card of document.querySelectorAll('[data-catalog-grid] [data-product]')){
  const n=card.querySelector('.card-title')?.textContent.trim();
  card.dataset.localizedSearch=[...(dict[n]||[]),...(dict[card.dataset.category]||[])].join(' ').toLowerCase()
 }
 const specs=document.querySelector('.product-specs>div');
 if(specs){
  const ps=[...specs.querySelectorAll(':scope>p:not(.procurement-link)')];
  const original=document.createElement('div');original.lang='en';original.dir='ltr';original.translate=false;
  specs.querySelector('h2').after(original);original.append(...ps);
  const text=document.createElement('div');text.translate=false;original.before(text);
  const detail=document.querySelector('.product-specs dd:nth-of-type(1)')?.textContent;
  const code=detail?.split(' · ')[0],other=ps.find(p=>p.textContent.startsWith('Compare '))?.textContent.match(/with (ED-\d+)/)?.[1];
  const fact=document.querySelector('.product-specs dl>div:nth-child(2) dd')?.textContent;

  const render=()=>{
   original.hidden=lang!=='en';text.hidden=lang==='en';text.replaceChildren();
   if(lang==='en')return;
   const items=lang==='zh'?[
    code+'。请对照实物核对'+translate(fact)+'，尤其注意入口光线、门框比例与拉手位置。',
    (other?'同一视角对比 '+other+'。':'')+'转发给安装人员时请在立面图中保留型号，并附上标注细节的图片。',
    '3D 预览尺寸仅用于示意。请在展厅中输入实测尺寸和饰面，分别注明门框、结构洞口和通行净宽，并索取对应生产照片。'
   ]:[
    code+'. راجع '+translate(fact)+' في العينة الفعلية، مع مراعاة الإضاءة ونسب الإطار وموضع المقبض.',
    (other?'قارن مع '+other+' من الزاوية نفسها. ':'')+'احتفظ برقم الطراز على الواجهة عند إرسال الصور والتفاصيل إلى فني التركيب.',
    'أبعاد المجسم تقريبية. أدخل القياسات والتشطيبات في الاستوديو وحدد أبعاد الإطار والفتحة وعرض المرور كل على حدة. اطلب صورة من الإنتاج.'
   ];
   for(const s of items){const p=document.createElement('p');p.textContent=s;text.append(p)}
   const originalText=document.createElement('details'),summary=document.createElement('summary');summary.textContent=lang==='zh'?'展开英文技术原文':'عرض التفاصيل الفنية الأصلية بالإنجليزية';originalText.append(summary);const copy=original.cloneNode(true);copy.hidden=false;originalText.append(copy);text.append(originalText);
  };document.addEventListener('doorlanguage',render);
 }
 function switchTo(value){
  observer.disconnect();lang=choices.includes(value)?value:'en';idx=choices.indexOf(lang);
  root.lang=lang==='zh'?'zh-Hans':lang;root.dir=lang==='ar'?'rtl':'ltr';
  trigger.querySelector('span').textContent=['中文','عربي','EN'][idx];
  const label=['选择语言','اختر اللغة','Choose language'][idx];
  trigger.setAttribute('aria-label',label);trigger.title=label;dialog.querySelector('h2').textContent=label;
  dialog.querySelector('[data-dismiss]').setAttribute('aria-label',translate('Close'));
  for(const b of dialog.querySelectorAll('[data-language]'))b.setAttribute('aria-pressed',String(b.dataset.language===lang));
  scan(document.body);scan(document.querySelector('title'));
  document.dispatchEvent(new Event('doorlanguage'));
  if(lang!=='en')observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  window.dispatchEvent(new Event('resize'));
 }
 let chosen;try{chosen=localStorage.getItem(key)}catch{}
 const requested=new URLSearchParams(location.search).get('lang');
 if(choices.includes(requested)){chosen=requested;try{localStorage.setItem(key,chosen)}catch{}}
 trigger.hidden=false;trigger.onclick=()=>{dialog.showModal();dialog.querySelector('[aria-pressed=true]').focus()};
 dialog.addEventListener('click',e=>{
  const selected=e.target.closest('[data-language]')?.dataset.language;
  if(selected){try{localStorage.setItem(key,selected)}catch{}const url=new URL(location.href);
   if(url.searchParams.has('lang')){url.searchParams.set('lang',selected);history.replaceState(history.state,'',url)}
   switchTo(selected);dialog.close()}
  else if(e.target.closest('[data-dismiss]')||e.target===dialog)dialog.close()
 });
 dialog.addEventListener('close',()=>trigger.focus({preventScroll:true}));
 switchTo(chosen);
})();

