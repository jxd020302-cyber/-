const businessEmail = 'jxd020302@gmail.com';
const maxFile = 8 * 1024 * 1024;
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json = (value, status=200) => Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
async function submit(request, env) {
  const length = Number(request.headers.get('Content-Length'));
  if (!length || length > maxFile+65536) return json({error:'Use a drawing under 8 MB.'},413);
  if (!request.headers.get('Content-Type')?.startsWith('multipart/form-data')) return json({error:'Use the project inquiry form.'},415);
  const origin = request.headers.get('Origin');
  if (!origin || origin !== new URL(request.url).origin) return json({error:'Open the form on this site.'},403);
  let form;
  try { form=await request.formData(); } catch { return json({error:'Invalid inquiry form.'},400); }
  const get = key => typeof form.get(key)==='string' ? form.get(key).trim() : '';
  const company=get('company'), contact=get('contact'), email=get('email'), country=get('country'), port=get('port'), brief=get('brief');
  if (get('website') || !company || !country || !brief || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || [company,contact,email,country,port].some(v=>v.length>250) || brief.length>24000) return json({error:'Check your company, email, country and project details.'},400);
  const id=get('requestId');
  if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)) return json({error:'Refresh the form and try again.'},400);
  const file=form.get('drawing');
  let bytes,filename='';
  if(file && typeof file!=='string' && file.size) {
    if(file.size>maxFile) return json({error:'Use a drawing under 8 MB.'},413);
    filename=file.name.split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f]/g,'').slice(-160);
    bytes=await file.arrayBuffer();const header=new Uint8Array(bytes.slice(0,8));const sig=String.fromCharCode(...header);
    if (!((/\.pdf$/i.test(filename)&&sig.startsWith('%PDF-'))||(/\.dwg$/i.test(filename)&&/^AC10\d{2}/.test(sig))||(/\.jpe?g$/i.test(filename)&&header[0]===255&&header[1]===216&&header[2]===255))) return json({error:'Use a PDF, DWG or JPEG drawing.'},400);
  }
  const existing=await env.DB.prepare('SELECT id FROM inquiries WHERE id=?').bind(id).first();
  if(existing) return json({id});
  const key=bytes?'drawings/'+crypto.randomUUID():'';
  if(bytes) await env.BUCKET.put(key,bytes);
  try {
    const result=await env.DB.prepare('INSERT OR IGNORE INTO inquiries VALUES (?,?,?,?,?,?,?,?,?,?)')
      .bind(id,new Date().toISOString(),company,contact,email,country,port,brief,filename,key).run();
    if(!result.meta.changes && key) await env.BUCKET.delete(key);
  } catch(error){ if(key) await env.BUCKET.delete(key);throw error; }
  return json({id},201);
}
async function inbox(request,env,url){
  const user=request.headers.get('oai-authenticated-user-email');
  if(!user)return Response.redirect(url.origin+'/signin-with-chatgpt?return_to='+encodeURIComponent(url.pathname),302);
  if(user.toLowerCase()!==businessEmail)return new Response('Access denied',{status:403});
  const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
  if(url.pathname.startsWith('/trade-inbox/drawing/')){
    const row=await env.DB.prepare('SELECT filename,object_key FROM inquiries WHERE id=?').bind(url.pathname.split('/').pop()).first();
    const file=row?.object_key&&await env.BUCKET.get(row.object_key);
    if(!file)return new Response('Drawing unavailable',{status:404,headers});
    return new Response(file.body,{headers:{...headers,'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(row.filename)}});
  }
  const before=url.searchParams.get('before')||'9999';
  const rows=(await env.DB.prepare('SELECT * FROM inquiries WHERE created_at < ? ORDER BY created_at DESC LIMIT 51').bind(before).all()).results;
  const records=rows.slice(0,50);
  const html=records.map(r=>'<article><h2>'+escape(r.company)+'</h2><p>'+escape([r.created_at,r.contact,r.email,r.country,r.port].filter(Boolean).join(' · '))+'</p><pre>'+escape(r.brief)+'</pre>'+(r.object_key?'<a href="/trade-inbox/drawing/'+escape(r.id)+'">Download '+escape(r.filename)+'</a>':'')+'</article>').join('');
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Trade inquiries</title><style>body{max-width:52rem;margin:3rem auto;padding:0 1rem;font:1rem/1.6 system-ui;color:#202923}article{border-top:1px solid #bbb;padding:1rem 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}</style><h1>Trade inquiries</h1>'+ (html||'<p>No inquiries yet.</p>')+(rows.length>50?'<a href="?before='+encodeURIComponent(records.at(-1).created_at)+'">Older inquiries</a>':'')+'</html>',{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
}
export default {async fetch(request,env){
 const u=new URL(request.url);
 if(['/products','/products/','/products/index.html'].includes(u.pathname)){u.pathname='/series/';return Response.redirect(u.href,308)}
 if(u.pathname==='/api/inquiries'){
   if(request.method!=='POST')return json({error:'Use POST.'},405);
   try{return await submit(request,env);}catch{return json({error:'The inquiry could not be saved. Retry or use the email link.'},503);}
 }
 if(u.pathname==='/trade-inbox/'||u.pathname.startsWith('/trade-inbox/drawing/'))return inbox(request,env,u);
 return env.ASSETS.fetch(request);
}};
