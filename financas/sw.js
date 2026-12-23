/* Financeiro — Service Worker v106
   Abre SEMPRE da cópia guardada no aparelho (na hora, com ou sem internet) e, por trás, pergunta ao site se mudou.
   A pergunta é só o cabeçalho (ETag, ~1 KB); o app inteiro só é baixado quando existe versão nova.
   Quem troca a tela para a versão nova é a página (checaVersao), quando não há janela aberta. */
const CACHE='finH-shell-v106';
const RAIZ=new URL('./',self.registration.scope).pathname,INDEX=new URL('./index.html',self.registration.scope).href,INFO=new URL('./__versao',self.registration.scope).href;
const OUTROS=['./manifest.json','./icone-180.png','./icone-192.png','./icone-512.png'];
const semW=e=>String(e||'').replace(/^W\//,'');
/* guarda o app novo só se veio inteiro e com número de versão */
async function guarda(r){if(!r||!r.ok)return 0;const etag=semW(r.headers.get('etag')),b=await r.text(),m=b.match(/APP_VER=(\d+)/);if(!m||!/<\/html>\s*$/i.test(b))return 0;
 const c=await caches.open(CACHE);await c.put(INDEX,new Response(b,{headers:{'content-type':'text/html; charset=utf-8'}}));await c.put(INFO,new Response(JSON.stringify({v:+m[1],etag})));return +m[1]}
async function info(){const c=await caches.open(CACHE),r=await c.match(INFO);try{return r?await r.json():null}catch(e){return null}}
async function temCopia(){const c=await caches.open(CACHE);return !!(await c.match(INDEX))}
let emCurso=null;
function confere(){return emCurso||(emCurso=(async()=>{const i=await info();
  if(i&&i.etag&&await temCopia()){const h=await fetch(INDEX,{method:'HEAD',cache:'no-store'});if(h.ok&&semW(h.headers.get('etag'))===i.etag)return i.v}
  const r=await fetch(INDEX+'?upd='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('http '+r.status);const v=await guarda(r);return v||(i&&i.v)||0})().finally(()=>{emCurso=null}))}
self.addEventListener('install',e=>e.waitUntil((async()=>{try{await guarda(await fetch(INDEX,{cache:'no-store'}))}catch(x){}try{const c=await caches.open(CACHE);await c.addAll(OUTROS)}catch(x){}await self.skipWaiting()})()));
/* só apaga a cópia da versão antiga depois que a nova está guardada */
self.addEventListener('activate',e=>e.waitUntil((async()=>{if(await temCopia())for(const k of await caches.keys())if(k.indexOf('finH-')===0&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('message',e=>{if(!e.data||e.data.t!=='confere'||!e.ports[0])return;const p=e.ports[0];e.waitUntil(confere().then(v=>p.postMessage({v}),()=>p.postMessage({erro:1})))});
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const u=new URL(req.url);if(u.origin!==self.location.origin||!u.pathname.startsWith(RAIZ))return;
 if(req.mode==='navigate'&&(u.pathname===RAIZ||u.pathname===RAIZ+'index.html')){e.respondWith((async()=>{const c=await caches.open(CACHE),h=await c.match(INDEX);if(h){e.waitUntil(confere().catch(()=>0));return h}
   try{const r=await fetch(req,{cache:'no-store'});try{if(r.ok)await guarda(r.clone())}catch(x){}return r}catch(x){const v=await caches.match(req,{ignoreSearch:true});if(v)return v;throw x}})());return}
 if(u.pathname.indexOf('/',RAIZ.length)>=0)return; /* namorada/ e novo/ têm vida própria */
 if(/\.(png|json)$/.test(u.pathname))e.respondWith(fetch(req).catch(()=>caches.match(req).then(m=>{if(m)return m;throw new Error('sem cópia')})))});
