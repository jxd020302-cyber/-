import fs from 'node:fs';
import sharp from 'sharp';
const root=new URL('../',import.meta.url),base=new URL('dist/client/',root);
const products=JSON.parse(fs.readFileSync(new URL('site.json',root))).products;
const guides=JSON.parse(fs.readFileSync(new URL('catalog-views.json',import.meta.url)));
const target=new URL('assets/detail-crops/',base);fs.mkdirSync(target,{recursive:true});
for(const p of products){
 const guide=guides[p.code]; const photos=p.images;
 const workshop=photos.find(i=>i.source==='workshop'&&!/close|detail/i.test(i.alt));
 if(!workshop)continue;
 const q=guide?.image===photos.indexOf(workshop)&&!guide.reference?guide.quad:null;
 const xs=q?.map(v=>v[0])??[.3,.7],ys=q?.map(v=>v[1])??[.2,.8];
 const limits=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 const [l,t,r,b]=limits;
 const src=sharp(fs.readFileSync(new URL(workshop.src.slice(1),base)));
 const {width,height}=await src.metadata();
 const midX=(l+r)/2,midY=t+(b-t)*.54;
 const h=Math.round(Math.min(height*(b-t)*.64,width*(r-l)*.82*4/3)),w=Math.round(h*.75);
 await src.extract({left:Math.max(0,Math.min(width-w,Math.round(width*midX-w/2))),top:Math.max(0,Math.min(height-h,Math.round(height*midY-h/2))),width:w,height:h}).webp({quality:90}).toFile(new URL(p.code+'.webp',target).pathname.replace(/^\/([A-Z]:)/,'$1').split('/').map(decodeURIComponent).join('/'));
}
