// Privacy and freshness regression tests for the actual service-worker script.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../sw.js'),'utf8');
const BASE='https://loyukling.github.io/rafayel-pocket-companion/';
function setup() {
  const handlers={}, files=new Map(), deleted=[], installed=[], calls=[];
  let offline=false, cacheBroken=false;
  const cache={addAll:async reqs=>{for(const req of reqs){installed.push(req);files.set(req.url,new Response('cached:'+req.url));}},put:async(url,response)=>files.set(url,response),match:async url=>files.get(url)};
  const caches={open:async()=>{if(cacheBroken)throw Error('blocked');return cache;},keys:async()=>['other-project','rafayel-pocket-companion-shell-v5','rafayel-pocket-companion-shell-v6-1','rafayel-pocket-companion-shell-v6-2','rafayel-pocket-companion-shell-v6-3','rafayel-pocket-companion-shell-v6-4','rafayel-pocket-companion-shell-v6-5','rafayel-pocket-companion-shell-v6-6','rafayel-pocket-companion-shell-v6-7'],delete:async key=>deleted.push(key)};
  const self={registration:{scope:BASE},addEventListener:(type,cb)=>handlers[type]=cb,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
  vm.runInNewContext(source,{self,caches,URL,Request,fetch:async(req,options)=>{
    calls.push({url:req.url,options});if(offline)throw Error('offline');return new Response('fresh:'+req.url);
  }});
  const lifecycle=type=>{let promise;handlers[type]({waitUntil:p=>promise=p});return promise;};
  const dispatch=(url,init={})=>{let promise;handlers.fetch({request:new Request(url,init),respondWith:p=>promise=p});return promise;};
  return {lifecycle,dispatch,installed,files,deleted,calls,offline:()=>{offline=true},blockCache:()=>{cacheBroken=true}};
}
test('PWA install caches approved public shell only and deletes own obsolete cache',async()=>{
 const app=setup();await app.lifecycle('install');await app.lifecycle('activate');
 assert.equal(app.installed.length,10);
 assert(app.installed.every(req=>req.url.startsWith(BASE)&&req.credentials==='omit'));
 assert(app.installed.some(req=>req.url.endsWith('/icons/companion-512.png')));
 assert.deepEqual(app.deleted,['rafayel-pocket-companion-shell-v5','rafayel-pocket-companion-shell-v6-1','rafayel-pocket-companion-shell-v6-2','rafayel-pocket-companion-shell-v6-3','rafayel-pocket-companion-shell-v6-4','rafayel-pocket-companion-shell-v6-5','rafayel-pocket-companion-shell-v6-6','rafayel-pocket-companion-shell-v6-7']);
});
test('PWA bypasses Notion Worker, key-bearing requests, mutations, other repos and arbitrary query data',()=>{
 const app=setup();
 for(const [url,init] of [
  ['https://rafayel-notion-api.krystaloyukling.workers.dev/tasks',{}],
  [BASE+'index.html',{headers:{Authorization:'Bearer fake-key'}}],
  [BASE+'index.html',{method:'POST'}],
  [BASE+'index.html?notion=private',{}],
  ['https://loyukling.github.io/newspaper-command-center/',{}],
  [BASE+'private-data.json',{}]
 ]) assert.equal(app.dispatch(url,init),undefined);
 assert.equal(app.calls.length,0);
});
test('PWA network first with public canonical cache fallback and no credentials or referrer',async()=>{
 const app=setup();await app.lifecycle('install');
 const current=await app.dispatch(BASE+'?v=abcd123');assert.match(await current.text(),/^fresh:/);
 assert.equal(app.calls[0].options.credentials,'omit');assert.equal(app.calls[0].options.referrerPolicy,'no-referrer');
 assert.equal(app.files.has(BASE+'?v=abcd123'),false);
 app.offline();
 const cached=await app.dispatch(BASE);
 assert.match(await cached.text(),/^fresh:/);
});
test('PWA keeps serving current online files if Cache Storage is unavailable',async()=>{
 const app=setup();app.blockCache();
 const response=await app.dispatch(BASE+'phase6.js');
 assert.match(await response.text(),/^fresh:/);
});
