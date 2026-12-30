import fs from 'node:fs';
const root=new URL('./dist/client/',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const list=Array.from(read('index.html').matchAll(/<a data-number="([^"]+)" href="([^"]+)"/g),([,code,url])=>{
 const page=read('.'+url+'index.html');
 const thumb=code.startsWith('ED-')?page.match(/<img data-active-image [^>]*?srcset="([^ "]+)/)?.[1]:'/assets/pivot/'+code+'-thumb.webp';
 if(!thumb||!fs.existsSync(new URL('.'+thumb,root))||!page.includes('<h1>'+code+'</h1>'))throw Error(code);
 return [code,url,thumb]
});
if(!list.length||new Set(list.map(r=>r[0])).size!==list.length)throw Error('Invalid model list');
fs.writeFileSync(new URL('assets/finder.json',root),JSON.stringify(list));
console.log(list.length);

const directory=list.map(row=>row[0].startsWith('ED-')?row:row[0]);
const script=new URL('assets/site.js',root);
const marker=/\/\*directory\*\/.*?\/\*endDirectory\*\//;
const source=read('assets/site.js');
if(!marker.test(source))throw Error('Missing directory marker');
const updated=source.replace(marker,()=> '/*directory*/'+JSON.stringify(directory)+'/*endDirectory*/');
fs.writeFileSync(script,updated);
const {createHash}=await import('node:crypto');
const version=createHash('sha256').update(updated).digest('hex').slice(0,12);
for(const file of fs.readdirSync(root,{recursive:true}).filter(p=>p.endsWith('.html'))){
 const before=read(file);
 const after=before.replace(/\/assets\/site\.js\?v=[a-f0-9]+/g,'/assets/site.js?v='+version);
 if(before!==after)fs.writeFileSync(new URL(file.replaceAll('\\','/'),root),after);
}
