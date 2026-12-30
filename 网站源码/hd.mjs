import {readFileSync} from 'node:fs';
const widths=new Map();
function width(path){
 if(!widths.has(path)){
  const b=readFileSync(new URL('./dist/client'+path,import.meta.url));
  const w=b.toString('ascii',12,16)==='VP8 '?b.readUInt16LE(26)&16383:0;
  if(!w)throw Error(path);
  widths.set(path,w);
 }
 return widths.get(path)
}
// Normalized visible rectangles measured on both WebP sizes. Keep sources intact.
const portraitMat=new Set('GD-02L GD-05L MMD-04L MMD-14L MMD-18L MMD-21L MMD-27L MMD-28L WGED-06L WGED-10L WGED-12L WGED-13L WGED-14L'.split(' '));
function frame(img){
 const code=img.match(/alt="([A-Z]+-\d+L)"/)?.[1];
 if(!portraitMat.has(code)&&code!=='MMD-06L')return img;
 const rect=code==='MMD-06L'?'--ratio:.5488;--scale:136.64%;--cx:50%;':'--ratio:.5625;--scale:133.34%;--cx:50%;';
 return '<span class="photo-fit" style="'+rect+'"><i>'+img+'</i></span>';
}
export function hd(html){
 return html.replace(/<img\b[^>]*>/g,img=>{
  const card=img.includes('width="342"'),cover=img.includes('class="family-cover"');
  const thumb=img.match(/(?:src|data-original)="(\/assets\/pivot\/[A-Z]+-\d+L-thumb.webp)"/)?.[1];
  if(thumb&&(card||cover)&&!img.includes('srcset=')){
   const full=thumb.replace('-thumb',''),garage=thumb.includes('/CKS-');
   const size=cover?'(max-width:760px) 46vw, 22vw':(garage?'(max-width:480px) 92vw, ':'')+'(max-width:760px) 46vw, (max-width:960px) 32vw, min(24vw, 380px)';
   if(img.includes('data-scene='))img=img.replace(/ src="[^"]+"/,' src="'+thumb+'"');
   const responsive=img.replace(' src="',' sizes="'+size+'" srcset="'+thumb+' '+width(thumb)+'w, '+full+' '+width(full)+'w" src="');
   return card?frame(responsive):responsive;
  }
  if(img.includes('fetchpriority="high"')&&img.includes("/assets/pivot/"))return frame(img);
  const src=img.match(/ src="(\/assets\/doors\/[^"]+\.jpg)"/)?.[1],w=Number(img.match(/ width="(\d+)"/)?.[1]);
  if(src&&w&&img.includes(' srcset=')&&!img.includes('sizes="50px"')){
   img=img.replace(/ srcset="([^"]+)"/,(_,set)=>{
    const max=Math.max(...Array.from(set.matchAll(/ (\d+)w/g),m=>+m[1]));
    return ' srcset="'+set+(max<w?', '+src+' '+w+'w':'')+'"'
   })
  }
  return img
 }).replace('data-scene-mode="scene" aria-pressed="true"','data-scene-mode="scene" aria-pressed="false"').replace('data-scene-mode="original" aria-pressed="false"','data-scene-mode="original" aria-pressed="true"')
}
