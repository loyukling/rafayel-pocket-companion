// Dependency-free integration tests: run the actual site scripts with a small fake
// DOM, deterministic clock, session/local storage, and mocked Worker. No live data.
process.env.TZ = 'UTC';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g), m => {
  const src = m[1].match(/src="\.\/([^?"]+)(?:\?[^"]*)?"/);
  return src ? fs.readFileSync(path.join(__dirname, '..', src[1]), 'utf8') : m[2];
});
const STATS = 'rafayel-phase3-stats-v1';
const SESSION = 'rafayel-companion-session-v2';
const KEY = 'test-key';
const initial = () => [{ id: '1', name: 'secret title', checked: false }, { id: '2', name: 'another secret', checked: true }];
function setup(shared = {}) {
  const data = shared.data || { local: new Map(), session: new Map(), tasks: initial(), requests: [], now: Date.parse('2026-12-25T10:00:00Z'), status: 200 };
  const all = new Map(), intervals = new Map(), listeners = new Map();
  let serial = 0;
  const event = (type, detail) => ({ type, detail, preventDefault() {} });
  function events(target) {
    target.addEventListener = (type, handler) => {
      if (!listeners.has(target)) listeners.set(target, new Map());
      const map = listeners.get(target);
      if (!map.has(type)) map.set(type, []);
      map.get(type).push(handler);
    };
    target.dispatchEvent = e => { for (const handler of listeners.get(target)?.get(e.type) || []) handler(e); };
    return target;
  }
  class Element {
    constructor(tag = 'div', id = '') {
      this.tagName = tag; this.id = id; this.children = []; this.style = {};
      events(this); this.dataset = {}; this.attributes = {};
      const classes=new Set(); this.classList={add:x=>classes.add(x),remove:(...xs)=>xs.forEach(x=>classes.delete(x)),contains:x=>classes.has(x)};
      this.textContent = ''; this.value = ''; this.checked = false; this.disabled = false; this.hidden = false;
      if (id) all.set(id, this);
    }
    setAttribute(name,value) { this.attributes[name] = String(value); }
    getAttribute(name) { return this.attributes[name] ?? null; }
    click() { if (!this.disabled) this.onclick?.(); }
    append(...children) { for (const child of children) { child.parent = this; this.children.push(child); } }
    replaceChildren(...children) { this.children = []; this.append(...children); }
    closest(tag) { return this.tagName === tag ? this : this.parent?.closest(tag); }
    after(el) { this.parent.insertBefore(el, this.parent.children[this.parent.children.indexOf(this) + 1]); }
    insertBefore(el, before) { const i = this.children.indexOf(before); el.parent = this; this.children.splice(i < 0 ? this.children.length : i, 0, el); }
    querySelectorAll(tag) { return this.children.flatMap(child => (child.tagName === tag ? [child] : []).concat(child.querySelectorAll(tag))); }
    querySelector(tag) { return this.querySelectorAll(tag)[0] || null; }
    set innerHTML(markup) {
      this.replaceChildren();
      // The app's generated markup uses unique IDs; add required form parent.
      for (const m of markup.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"/g)) {
        const item = new Element(m[1], m[2]); this.append(item);
        if (item.id === 'unlock') item.append(new Element('button'));
      }
    }
  }
  const main = new Element('main');
  const sections = Array.from({ length: 4 }, () => new Element('section'));
  main.append(...sections);
  // The test harness preserves the actual script's expected DOM IDs and hierarchy.
  for (const m of html.split('<script>')[0].matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"/g)) {
    const el = new Element(m[1], m[2]);
    const section = ['clock','stats'].includes(el.id) ? 1 : ['taskform','task','tasks'].includes(el.id) ? 2 : ['notionLink','dotLink','linkSettings','linkForm','notionUrl','dotUrl','clearLinks','linkStatus'].includes(el.id) ? 3 : 0;
    sections[section].append(el);
  }
  const document = events({
    hidden: false, body:new Element('body'),
    getElementById: id => all.get(id) || null,
    createElement: tag => new Element(tag),
    querySelector: selector => selector === 'main' ? main : null,
    querySelectorAll: selector => selector === 'main section' ? main.querySelectorAll('section') : []
  });
  const storage = map => {
    const verify = k => {if(shared.blockLinkStorage&&map===data.local&&['rafayelNotionUrl','rafayelDotUrl'].includes(k))throw Error('isolated webview storage');};
    return {getItem:k=>{verify(k);return map.get(k)??null},setItem:(k,val)=>{verify(k);map.set(k,String(val));},removeItem:k=>{verify(k);map.delete(k);}};
  };
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [data.now])); }
    static now() { return data.now; }
  }
  const window = events({confirm:()=>true});
  if (shared.model) window.LanguageModel = shared.model;
  const motion=events({matches:shared.reduced===true});
  window.matchMedia=query=>query.includes('reduced-motion')?motion:events({matches:false});
  const audioAccess = [];
  for (const name of ['speechSynthesis', 'SpeechSynthesisUtterance', 'Audio']) {
    Object.defineProperty(window, name, { get() { audioAccess.push(name); throw Error('Unexpected audio access: ' + name); } });
  }
  const context = {
    window, document, localStorage: storage(data.local), sessionStorage: storage(data.session),
    Date: Clock, URL, URLSearchParams, crypto:require('node:crypto').webcrypto, location: { hash: shared.hash||'', pathname: '/', search: '' },
    history: { replaceState(...args) { data.historyReplacement=args[2]; } }, AbortController, Event: function(type) { return event(type); },
    CustomEvent: function(type, options) { return event(type, options.detail); },
    setInterval: (fn, ms) => { const n = ++serial; intervals.set(n, { fn, ms, due: data.now + ms }); return n; },
    clearInterval: n => intervals.delete(n),
    setTimeout: (fn, ms) => { const n=++serial; intervals.set(n,{fn,ms,due:data.now+ms,once:true}); return n; },
    clearTimeout: n=>intervals.delete(n),
    fetch: async (_url, opts) => {
      data.requests.push({ url:_url, authorization: opts.headers.Authorization, method: opts.method || 'GET', body:opts.body });
      assert.equal(opts.credentials, 'omit'); assert.equal(opts.cache, 'no-store');
      assert.equal(opts.headers.Authorization, 'Bearer ' + KEY);
      if (data.status !== 200) return { status: data.status, ok: false, json: async () => ({ success: false, error: 'test error' }) };
      if(_url.endsWith('/mood-log')){const date=new Date(data.now+8*3600000).toISOString().slice(0,10);data.moodRev??=0;data.moodAllowed??=false;let method=opts.method||'GET';const result=(extra={})=>({status:200,ok:true,json:async()=>({success:true,available:true,date,allowed:data.moodAllowed,revision:data.moodRev,mood:data.moodAllowed?data.moods?.find(m=>m.date===date)?.mood||null:null,...extra})});if(method==='GET'&&data.deferMoodRead)return {status:200,ok:true,json:()=>new Promise(resolve=>{data.resolveMoodRead=()=>resolve({success:true,available:true,date,allowed:true,revision:data.moodRev,mood:'stress'});})};if(method==='GET')return result();const x=JSON.parse(opts.body);assert.equal(x.revision,data.moodRev);data.moodRev++;if(method==='PATCH'){data.moodAllowed=x.allowed;return result({mood:null});}if(method==='DELETE'){data.moods=(data.moods||[]).filter(m=>m.date!==date);return result({mood:null,deletedToday:true});}assert.equal(data.moodAllowed,true);assert.equal(x.date,date);data.moods||=[];const idx=data.moods.findIndex(m=>m.date===date);if(idx>=0)data.moods[idx]={...x,date};else data.moods.push({...x,date});return result({created:idx<0,mood:x.mood,frequentStress:x.mood==='stress'&&data.frequentStress===true});}
      if (_url.endsWith('/personal-links')) {
        data.links ||= {notion:'https://app.notion.com/p/mock-shared',dot:'https://chatgpt.com/dots/mock-shared'};
        if(opts.method==='PATCH'){const x=JSON.parse(opts.body);data.links[x.field]=x.url}
        return {status:200,ok:true,json:async()=>({success:true,links:{...data.links}})};
      }
      if (_url.includes('/calendar-month?month=')) {
        const month=new URL(_url).searchParams.get('month');
        return {status:200,ok:true,json:async()=>({success:true,month,entries:[{name:'MOCK_PRIVATE_AGENDA',first:month+'-25',last:month+'-25',start:month+'-25',end:null,tags:['work'],icon:{kind:'emoji',value:'🩵'}},{name:'Working',first:month+'-25',last:month+'-25',start:month+'-25',end:null,tags:['working'],icon:null}]})};
      }
      if(_url.endsWith('/focus-calendar')) {const x=JSON.parse(opts.body);return {status:200,ok:true,json:async()=>({success:true,mode:x.mode,date:'2026-12-25',created:true,entry:{name:x.mode==='rest'?'Resting':x.mode==='study'?'Studying':'Working',first:'2026-12-25',last:'2026-12-25',start:'2026-12-25',end:null,tags:[x.mode==='rest'?'resting':x.mode==='study'?'studying':'working'],icon:null}})}}
      if (_url.includes('/memory')) {
        data.book ||= {days:0,lastDay:'',badges:0,epoch:0};
        if(opts.method==='PATCH') {
          const x=JSON.parse(opts.body);
          if(x.epoch!==data.book.epoch)return {status:409,ok:false,json:async()=>({success:false})};
          if(x.action==='reset')data.book={days:0,lastDay:'',badges:0,epoch:data.book.epoch+1};
          else {const day=new Date(data.now+8*3600000).toISOString().slice(0,10);data.book.days+=day>data.book.lastDay?1:0;data.book.lastDay=day;data.book.badges|=x.badge;}
        }
        return {status:200,ok:true,json:async()=>({success:true,scrapbook:{...data.book}})};
      }
      if (_url.includes('/journal')) {
        data.journal ||= new Map();
        if(opts.method==='PATCH'){const row=JSON.parse(opts.body);data.journal.set(row.date+'|'+row.key,row);return {status:200,ok:true,json:async()=>({success:true,entry:row})};}
        return {status:200,ok:true,json:async()=>({success:true,entries:[...data.journal.values()]})};
      }
      if(opts.method==='POST'){
        const x=JSON.parse(opts.body);
        let createdTask=data.tasks.find(t=>t.weekday===x.weekday&&t.name===x.name);
        const created=!createdTask;
        if(created){createdTask={id:'new-task-'+data.tasks.length,name:x.name,weekday:x.weekday,group:x.weekday,checked:false};data.tasks.push(createdTask);}
        const completed=data.tasks.filter(t=>t.checked).length;
        return {status:200,ok:true,json:async()=>({success:true,tasks:data.tasks,completed,total:data.tasks.length,pending:data.tasks.length-completed,progress:Math.round(100*completed/data.tasks.length),createdTask,created})};
      }
      if (opts.method === 'PATCH') {
        const update = JSON.parse(opts.body);
        data.tasks = data.tasks.map(t => t.id === update.id ? { ...t, checked: update.checked } : t);
      }
      const completed = data.tasks.filter(t => t.checked).length;
      return { status: 200, ok: true, json: async () => ({ success: true, tasks: data.tasks, completed, total: data.tasks.length, pending: data.tasks.length - completed, progress: Math.round(completed / data.tasks.length * 100) }) };
    },
  };
  vm.createContext(context);
  for (const source of scripts) vm.runInContext(source, context);
  const id = key => all.get(key);
  const flush = async () => { for (let n = 0; n < 50; n++) await Promise.resolve(); };
  const login = async () => { id('companionKey').value = KEY; id('unlock').onsubmit(event('submit')); await flush(); };
  const refresh = async () => { id('refreshNotion').onclick(); await flush(); };
  const advance = async ms => {
    data.now += ms;
    // Mimics one callback after browser throttling rather than replaying every tick.
    for (const [n, entry] of [...intervals]) {
      if (intervals.has(n) && entry.due <= data.now) { if(entry.once) intervals.delete(n); else entry.due = data.now + entry.ms; entry.fn(); }
    }
    await flush();
  };
  return { id, data, login, refresh, flush, advance, stats: () => JSON.parse(data.local.get(STATS) || '{}'), run: code => vm.runInContext(code, context), window, document, motion, audioAccess, reload: () => setup({ data, reduced:shared.reduced, model:shared.model }) };
}
test('authenticated initial progress, double refresh session persistence, no false celebration', async () => {
  let app = setup(); await app.login();
  assert.match(app.id('p3dialogue').textContent, /1 項|1 小步|清單正在變短/);
  assert.match(app.id('notionState').textContent, /已完成 1 \/ 2/);
  for (let n = 0; n < 2; n++) { app = app.reload(); await app.flush(); assert.equal(app.id('unlock').hidden, true); }
  assert.equal(app.data.session.get(SESSION), KEY);
  assert.equal(app.stats().completed || 0, 0);
  assert.equal(app.id('liveTasks').querySelectorAll('input').length, 2);
});
test('PATCH, external changes and deduplication', async () => {
  let app = setup(); await app.login();
  const task = app.id('liveTasks').querySelectorAll('input')[0];
  task.checked = true; task.onchange(); await app.flush();
  assert.match(app.id('p3dialogue').textContent, /又完成 1 項/);
  assert.equal(app.id('p3mood').dataset.visualMood,'proud');
  assert.equal(app.stats().completed, 1);
  assert.equal(app.data.requests.filter(r => r.method === 'PATCH' && r.url.endsWith('/tasks')).length, 1);
  await app.refresh(); app = app.reload(); await app.flush(); assert.equal(app.stats().completed, 1);
  app.data.tasks = [{ ...app.data.tasks[0] }, { ...app.data.tasks[1], checked: false }, { id: '3', name: 'new checked', checked: true }];
  await app.advance(15000); assert.equal(app.stats().completed, 1);
  assert.match(app.id('notionState').textContent, /已完成 2 \/ 3/);
  app.data.tasks[1].checked = true; await app.advance(15000); assert.equal(app.stats().completed, 2);
});
test('transient sync failure, successful retry, 401/403 and manual lock', async () => {
  const app = setup(); await app.login();
  app.data.status = 500; await app.refresh();
  assert.match(app.id('notionState').textContent, /同步失敗/);
  assert.equal(app.id('liveTasks').children.length, 0);
  assert.equal(app.data.session.get(SESSION), KEY);
  app.data.status = 200; await app.refresh();
  assert.match(app.id('notionState').textContent, /已完成 1 \/ 2/);
  for (const status of [401, 403]) {
    app.data.status = status; await app.refresh();
    assert.equal(app.data.session.has(SESSION), false);
    assert.equal(app.id('unlock').hidden, false);
    assert.doesNotMatch(app.id('notionState').textContent, /已完成/);
    app.data.status = 200; await app.login();
  }
  app.id('lockNotion').onclick();
  assert.equal(app.data.session.has(SESSION), false);
  assert.equal(app.id('liveTasks').children.length, 0);
  assert.match(app.id('p3dialogue').textContent, /已鎖定/);
});
test('focus timer: pause/resume, catch-up after throttling, reminder, rest excluded', async () => {
  const app = setup();
  app.run("mode('study');start()");
  assert.equal(app.id('p3mood').dataset.visualMood,'focus');
  await app.advance(600000); app.run('pause()');
  const before = app.stats().focus;
  assert.equal(before, 600);
  await app.advance(60000); assert.equal(app.stats().focus, before);
  app.run('start()'); await app.advance(900000);
  assert.equal(app.stats().focus, 1500);
  assert.equal(app.stats().sessions, 1);
  assert.equal(app.id('p3mood').dataset.visualMood,'concern');
  assert.match(app.id('p3dialogue').textContent, /25 分鐘/);
  app.run("mode('rest');start()"); await app.advance(300000);
  assert.equal(app.stats().focus, 1500); assert.equal(app.stats().sessions, 1);
  assert.ok(app.id('p3dialogue').textContent.length>0);assert.equal(readMemory(app).badges & 4,4);
});
test('local tasks, privacy, clear statistics, local-date rollover', async () => {
  const app = setup(); await app.login();
  const task = app.id('liveTasks').querySelectorAll('input')[0]; task.checked = true; task.onchange(); await app.flush();
  assert.equal(app.stats().completed, 1);
  assert.deepEqual(Object.keys(app.stats()).sort(), ['completed','date','focus','sessions']);
  assert(!JSON.stringify(app.stats()).includes('title'));
  assert(![...app.data.local.values()].join('').includes(KEY));
  assert.equal(app.id('p3clear'),undefined);
  app.id('p3rest').onclick(); assert.ok(app.id('p3dialogue').textContent.length>0);assert.equal(readMemory(app).badges & 4,4);
  await app.advance(86400000); assert.equal(app.stats().date, '2026-12-26');
  assert.equal(app.stats().completed, 0);
});
test('midnight accounting, daily migration and malformed storage tolerance', async () => {
  const app = setup();
  app.data.now = Date.parse('2026-12-25T23:55:00Z');
  app.run('start()'); await app.advance(600000);
  assert.equal(app.stats().focus, 300);
  assert.equal(app.stats().date, '2026-12-26');
  app.data.local.set(STATS, JSON.stringify({ date: '2026-12-26', completed: 4, focus: 99 }));
  const reloaded = app.reload(); assert.equal(reloaded.stats().completed,4);
  reloaded.data.local.set(STATS, 'broken json');
  const fallback = reloaded.reload(); await fallback.advance(86400000);assert.equal(fallback.stats().completed||0,0);
});
function eventStub() { return { preventDefault() {} }; }

const MEMORY = 'rafayel-phase4-memory-v1';
const readMemory = app => JSON.parse(app.data.local.get(MEMORY) || 'null');
function change(app, name, value) { app.id(name+'-'+(value||'none')).click(); }
function selected(app, name, value) { return app.id(name+'-'+(value||'none')).getAttribute('aria-pressed') === 'true'; }
const routineMode = app => app.id('p4routine').dataset.mode;
async function dotVisit(app) { app.id('p3rest').onclick(); }
test('Phase 4: automatic routine, fixed personality, memory opt-out and clear', async () => {
  let app = setup();
  assert.equal(routineMode(app),'balanced');
  assert.equal(app.id('p4routine-study'),undefined);
  assert.equal(app.id('p4style').textContent,'傲嬌碎嘴魚');
  app.run("mode('study')");
  assert.equal(routineMode(app),'study');
  assert.match(app.id('p4dialogue').textContent,/讀|學|知識|書/);
  assert.equal(readMemory(app),null);
  await dotVisit(app);
  assert.deepEqual(Object.keys(readMemory(app)).sort(),['badges','days','enabled','lastDay','style']);
  app = app.reload();
  assert.equal(routineMode(app),'balanced');
  assert.equal(readMemory(app).style,'playful');
  app.id('p4remember').checked = false; app.id('p4remember').onchange();
  assert.deepEqual(readMemory(app),{enabled:false});
  app.run("mode('work')");
  assert.equal(routineMode(app),'work');
  await dotVisit(app);
  assert.deepEqual(readMemory(app),{enabled:false});
  app = app.reload();
  assert.equal(app.id('p4remember').checked,false);
  assert.equal(routineMode(app),'balanced');
  app.id('p4remember').checked = true; app.id('p4remember').onchange();
  app.id('p4clearMemory').onclick(); assert.equal(readMemory(app),null);
});
test('Phase 4: retired routine and personality migrate without losing milestones', () => {
  let app=setup();
  app.data.local.set(MEMORY, JSON.stringify({enabled:true,style:'concise',routine:'work',days:7,lastDay:'2026-12-24',badges:3}));
  app=app.reload();
  assert.equal(app.id('p4style').textContent,'傲嬌碎嘴魚');
  assert.equal(routineMode(app),'balanced');
  assert.deepEqual(readMemory(app), {enabled:true,style:'playful',days:7,lastDay:'2026-12-24',badges:3});
});
test('Automatic companionship: focus, rest, task state, optional mood and lock', async () => {
  const app=setup(); await app.login();
  assert.equal(routineMode(app),'balanced');
  app.run("mode('work');start()"); assert.equal(routineMode(app),'work');
  app.run("mode('study');start()"); assert.equal(routineMode(app),'study');
  app.id('p4recovery').checked=true;app.id('p4recovery').onchange();assert.equal(routineMode(app),'rest');
  app.id('p4recovery').checked=false;app.id('p4recovery').onchange();assert.equal(routineMode(app),'study');
  await app.advance(25*60000); assert.equal(routineMode(app),'rest');
  app.id('p3rest').onclick(); assert.equal(routineMode(app),'balanced');
  app.data.tasks.forEach(t=>t.checked=true); await app.refresh();
  assert.equal(routineMode(app),'rest');
  app.id('lockNotion').onclick(); assert.equal(routineMode(app),'balanced');
  await app.advance(14*3600000); assert.equal(routineMode(app),'rest');
  assert(!Object.hasOwn(readMemory(app)||{},'routine'));
});
test('On-device AI: constrained coarse inputs, valid decision, stale result discarded and no repeated calls', async () => {
  const prompts=[], sessions=[];
  let resolvePrompt;
  const model={availability:async()=> 'available', create:async opts=>{
    const session={destroy(){},prompt:async (prompt,options)=>{prompts.push({prompt,options});return new Promise(resolve=>{resolvePrompt=resolve;});}};
    sessions.push({session,opts});return session;
  }};
  const app=setup({model}); await app.flush();
  assert.equal(prompts.length,1);
  assert.match(prompts[0].prompt,/Time period: morning. Task status: unknown/);
  assert(!prompts[0].prompt.includes(KEY));
  assert(!prompts[0].prompt.includes('secret title'));
  resolvePrompt('"rest"');await app.flush(); assert.equal(routineMode(app),'rest');
  assert.match(app.id('p4routineReason').textContent,/裝置 AI/);
  await app.advance(60000);assert.equal(prompts.length,1);
  await app.login();assert.equal(prompts.length,2);
  assert.match(prompts[1].prompt,/Task status: pending/);
  assert(!prompts[1].prompt.includes('secret'));
  app.run("mode('study');start()"); assert.equal(routineMode(app),'study');
  assert.equal(sessions[1].opts.signal.aborted,true);
  resolvePrompt('"work"');await app.flush();assert.equal(routineMode(app),'study');
  assert(!Object.hasOwn(readMemory(app)||{},'routine'));
});
test('On-device AI: unavailable, download opt-in and invalid-output fallback', async () => {
  let created=0, availability='downloadable', promptCalls=0;
  const model={availability:async()=>availability,create:async()=>{
    created++;availability='available';
    return {destroy(){},prompt:async()=>{promptCalls++;return '"malicious"';}};
  }};
  const app=setup({model});await app.flush();
  assert.equal(created,0); assert.equal(app.id('p4aiEnable').hidden,false);
  assert.equal(routineMode(app),'balanced');
  await app.id('p4aiEnable').onclick();await app.flush();
  assert.equal(promptCalls,1);assert.equal(routineMode(app),'balanced');
  assert.match(app.id('p4aiStatus').textContent,/無法判斷/);
  const unavailable=setup({model:{availability:async()=> 'unavailable',create:async()=>{throw Error('must not create');}}});await unavailable.flush();
  assert.equal(unavailable.id('p4aiEnable').hidden,true);
  assert.equal(routineMode(unavailable),'balanced');
});
test('Phase 4: time-aware dialogue updates at local hour boundaries', async () => {
  const app = setup();
  assert.match(app.id('p4greeting').textContent,/早安/);
  await app.advance(2*3600000);
  assert.match(app.id('p4greeting').textContent,/午安/);
  await app.advance(6*3600000);
  assert.match(app.id('p4greeting').textContent,/晚上好/);
  await app.advance(5*3600000);
  assert.match(app.id('p4greeting').textContent,/夜深/);
});
test('Phase 4: emotional check-ins and recovery are ephemeral and never alter Notion', async () => {
  let app = setup(); await app.login();
  assert.equal(readMemory(app),null);
  assert.equal(app.id('p4feeling-stressed'),undefined);
  const requests = app.data.requests.length;
  app.id('p4recovery').checked=true; app.id('p4recovery').onchange();
  assert.match(app.id('p4dialogue').textContent,/休息|放慢|喘口氣|簡單一點|照顧|留白/);
  assert.equal(app.id('p3mood').dataset.visualMood,'recovery');
  assert.equal(app.id('p3mood').dataset.visualMood,'recovery');
  assert.equal(app.data.requests.length,requests);
  assert.equal(readMemory(app),null);
  await app.refresh();
  assert.equal(app.id('liveTasks').querySelectorAll('input').length,2);
  assert.equal(app.data.requests.filter(r=>r.method==='PATCH' && r.url.endsWith('/tasks')).length,0);
  app = app.reload(); await app.flush();
  assert.equal(app.id('p4feeling-none'),undefined); assert.equal(app.id('p4recovery').checked,false);
  app.id('p4recovery').checked=true; app.id('p4recovery').onchange();
  app.id('lockNotion').onclick();
  assert.equal(app.id('p4feeling-none'),undefined); assert.equal(app.id('p4recovery').checked,false);
  assert.match(app.id('p3dialogue').textContent,/已鎖定/);
  assert.equal(readMemory(app),null);
});
test('Phase 4: non-streak affinity and milestone memory with daily deduplication', async () => {
  let app = setup();
  await dotVisit(app); await dotVisit(app);
  assert.equal(readMemory(app).days,1);
  assert.match(app.id('p4affinity').textContent,/尚未解鎖第一個親密牽絆/);
  app = app.reload(); await dotVisit(app);
  assert.equal(readMemory(app).days,1);
  await app.advance(2*86400000); await dotVisit(app); assert.equal(readMemory(app).days,2);
  assert.match(app.id('p4affinity').textContent,/初遇拾貝/);
  await app.advance(86400000); await dotVisit(app);
  assert.match(app.id('p4affinity').textContent,/初遇拾貝/);
  assert.doesNotMatch(app.id('p4affinity').textContent,/畫室遊戲|麵條奇遇|下一個牽絆/);
  await app.login();
  const task=app.id('liveTasks').querySelectorAll('input')[0]; task.checked=true; task.onchange(); await app.flush();
  assert.match(app.id('p4badges').textContent,/完成一件小事/);
  app.run("mode('study');start()"); await app.advance(25*60000);
  assert.match(app.id('p4badges').textContent,/完成專注時段/);
  app.id('p3rest').onclick(); await app.flush(); assert.match(app.id('p4badges').textContent,/給自己休息/);
  assert.equal(readMemory(app).badges,7);
  assert.equal(readMemory(app).days,3);
  assert(!JSON.stringify(readMemory(app)).includes('private'));
});
test('Text-only companion: legacy voice setting removed, all interaction paths stay silent', async () => {
  let app = setup();
  app.data.local.set(MEMORY, JSON.stringify({enabled:true,style:'gentle',routine:'study',voice:'slow',days:3,lastDay:'2026-12-24',badges:5}));
  app = app.reload();
  assert.deepEqual(readMemory(app), {enabled:true,style:'playful',days:3,lastDay:'2026-12-24',badges:5});
  for (const name of ['audio','p4speak','p4voice','p4voiceStatus']) assert.equal(app.id(name), undefined);
  assert.doesNotMatch(scripts.join('\n'), /speechSynthesis|SpeechSynthesisUtterance|new\s+Audio\s*\(/);
  app.id('p6portrait').onclick(); assert.match(app.id('line').textContent,/怎麼|保鏢小姐|海風|浪花|哼|嘿|顏料/);
  app.run("say('comfort');say('rest');mode('study');start()");
  await app.advance(25*60000);
  assert.match(app.id('line').textContent,/時間到/);
  assert.match(app.id('p4dialogue').textContent,/休息|放鬆|什麼都不趕|海風|喘口氣|懶腰|沒有時鐘|待辦|安靜地坐|肩膀|時間|喝點水/);
  await app.login();
  const task=app.id('liveTasks').querySelectorAll('input')[0];
  task.checked=true; task.onchange(); await app.flush();
  assert.match(app.id('line').textContent,/完成了一個任務/);
  app.id('lockNotion').onclick(); assert.equal(app.data.session.has(SESSION), false);
  assert.deepEqual(app.audioAccess, []);
  app.data.local.set(MEMORY, JSON.stringify({enabled:false,voice:'slow'}));
  app=app.reload(); assert.deepEqual(readMemory(app), {enabled:false});
});
test('Phase 4: malformed and untrusted preference values fall back safely', async () => {
  const app = setup();
  app.data.local.set(MEMORY,JSON.stringify({style:'<script>',routine:'confidential schedule',voice:'unexpected',days:-2,lastDay:'secret',badges:100,feeling:'tired'}));
  const fresh=app.reload();
  assert.equal(fresh.id('p4style').textContent,'傲嬌碎嘴魚');
  assert.equal(routineMode(fresh),'balanced');
  assert.equal(fresh.id('p4voice'), undefined);
  assert.equal(Object.hasOwn(readMemory(fresh),'voice'), false);
  assert.equal(fresh.id('p4feeling-none'),undefined);
  await dotVisit(fresh);
  assert.equal(readMemory(fresh).days,1);
  assert(!JSON.stringify(readMemory(fresh)).includes('feeling'));
});

const VISUAL='rafayel-phase6-visual-v1';
test('Phase 6: portrait tap, mood sync and time-of-day visuals', async () => {
  const app=setup();
  assert.equal(app.document.body.dataset.p6Period,'morning');
  assert.equal(app.id('p6portrait').dataset.mood,'idle');
  app.id('p6portrait').onclick();
  assert.match(app.id('line').textContent,/怎麼|保鏢小姐|海風|浪花|哼|嘿|顏料/);
  assert(app.id('p6portrait').classList.contains('p6-tapped'));
  app.run("mode('study');start()");
  assert.equal(app.id('p6portrait').dataset.mood,'focus');
  app.run('pause()');
  app.id('p4recovery').checked=true;app.id('p4recovery').onchange();
  assert.equal(app.id('p6portrait').dataset.mood,'recovery');
  await app.advance(2*3600000);
  assert.equal(app.document.body.dataset.p6Period,'day');
  await app.advance(6*3600000);
  assert.equal(app.document.body.dataset.p6Period,'evening');
  await app.advance(5*3600000);
  assert.equal(app.document.body.dataset.p6Period,'night');
});
test('Phase 6: automatic visual motion, no checkboxes, accessibility override and legacy cleanup',()=>{
  let app=setup({reduced:true});
  assert.equal(app.id('p6motion'),undefined);
  assert.equal(app.id('p6idle'),undefined);
  assert.equal(app.document.body.dataset.p6Motion,'off');
  app.id('p6portrait').onclick(); assert(!app.id('p6portrait').classList.contains('p6-tapped'));
  app.motion.matches=false;app.motion.dispatchEvent({type:'change'});
  assert.equal(app.document.body.dataset.p6Motion,'on');
  app.data.local.set(VISUAL,JSON.stringify({motion:false,idle:false}));
  app=app.reload();
  assert.equal(app.data.local.has(VISUAL),false);
  assert.equal(app.document.body.dataset.p6Motion,'off');
  app.motion.matches=false; app.motion.dispatchEvent({type:'change'});
  assert.equal(app.document.body.dataset.p6Motion,'on');
});
test('Phase 6: mini mode preserves countdown, existing session and real lock',async()=>{
  let app=setup(); await app.login();
  app.run("mode('work');start()");
  app.id('p6mini').onclick();
  assert.equal(app.document.body.dataset.p6Mini,'on');
  assert.equal(app.id('p6mini').getAttribute('aria-pressed'),'true');
  assert.equal(app.id('p6miniLock').hidden,false);
  assert.equal(app.id('p6miniLock').disabled,false);
  await app.advance(60000);
  assert.match(app.id('clock').textContent,/24:00/);
  assert.equal(app.data.session.get(SESSION),KEY);
  app.id('p6miniLock').click();
  assert.equal(app.data.session.get(SESSION),undefined);
  assert.equal(app.id('p6miniLock').disabled,true);
  app.id('p6mini').onclick();
  assert.equal(app.document.body.dataset.p6Mini,'off');
  assert.equal(app.id('p6miniLock').hidden,true);
  app=app.reload();
  assert.equal(app.document.body.dataset.p6Mini,'off');
});
test('Phase 6: automatic quiet follow-ups with no timer or hidden-page interruption',async()=>{
  const app=setup();app.id('line').textContent='greeting';
  await app.advance(9*60000);assert.equal(app.id('line').textContent,'greeting');
  await app.advance(60000);assert.notEqual(app.id('line').textContent,'greeting');
  assert(app.id('p6portrait').classList.contains('p6-speaking'));
  const first=app.id('line').textContent;
  await app.advance(14*60000);assert.equal(app.id('line').textContent,first);
  await app.advance(60000);assert.notEqual(app.id('line').textContent,first);
  app.document.dispatchEvent({type:'pointerdown'});
  app.run("mode('study');start()");const focusText=app.id('line').textContent;
  await app.advance(10*60000);assert.equal(app.id('line').textContent,focusText);
  app.run('pause()');
  app.document.hidden=true;app.document.dispatchEvent({type:'visibilitychange'});
  await app.advance(20*60000);assert.equal(app.id('line').textContent,focusText);
  app.document.hidden=false;app.document.dispatchEvent({type:'visibilitychange'});
  await app.advance(9*60000);assert.equal(app.id('line').textContent,focusText);
  await app.advance(60000);assert.notEqual(app.id('line').textContent,focusText);
});
test('Phase 6: varied context-aware portrait, comfort, rest, and study responses',()=>{
  const app=setup();
  app.id('p6poke').click();const first=app.id('line').textContent;
  assert(app.id('p6portrait').classList.contains('p6-speaking'));
  app.id('p6poke').click();const second=app.id('line').textContent;assert.notEqual(second,first);
  app.id('p6comfort').click();assert.match(app.id('line').textContent,/責任|休息|呼吸|聊聊|浪花/);
  app.id('p6rest').click();assert.match(app.id('line').textContent,/休息|待辦|肩膀|今晚/);
  app.run("mode('study');start()");app.id('p6poke').click();assert.match(app.id('line').textContent,/讀書|書本|難題|讀懂|讀完|書又/);
  assert.deepEqual(app.audioAccess,[]);
});
test('Phase 6: on-device AI selects an authored line and rejects slow/stale output',async()=>{
  let classifyDone=false,promptCalls=0,resolveDialogue;
  const prompts=[];
  const model={availability:async()=> 'available',create:async()=>({
    destroy(){},prompt:async (prompt,opts)=>{
      prompts.push(prompt);
      if(prompt.startsWith('Choose a supportive')){classifyDone=true;return '"balanced"';}
      promptCalls++;
      if(promptCalls===1)return '"2"';
      return new Promise(resolve=>{resolveDialogue=resolve;});
    }
  })};
  const app=setup({model});await app.flush();assert(classifyDone);
  app.id('p6poke').click();await app.flush();
  assert.match(app.id('line').textContent,/浪花碰了碰岸邊/);
  assert.match(prompts[1],/sea imagery/);
  assert(!prompts[1].includes(KEY));assert(!prompts[1].includes('secret'));
  app.id('p6poke').click();await app.flush();
  const prior=app.id('line').textContent;
  await app.advance(1200);assert.notEqual(app.id('line').textContent,prior);
  const fallback=app.id('line').textContent;
  resolveDialogue('"0"');await app.flush();assert.equal(app.id('line').textContent,fallback);
  app.id('p6poke').click();await app.flush();
  app.run("mode('study');start()");const focus=app.id('line').textContent;
  resolveDialogue('"0"');await app.flush();assert.equal(app.id('line').textContent,focus);
});
test('Phase 6: installation is user-triggered, fallback is honest',async()=>{
  const app=setup();
  await app.id('p6install').onclick();
  assert.match(app.id('p6installStatus').textContent,/加入主畫面/);
  let prompted=0,prevented=0;
  app.window.dispatchEvent({type:'beforeinstallprompt',preventDefault(){prevented++},prompt:async()=>{prompted++},userChoice:Promise.resolve({outcome:'accepted'})});
  assert.equal(prevented,1); assert.equal(prompted,0);
  await app.id('p6install').onclick();
  assert.equal(prompted,1);assert.match(app.id('p6installStatus').textContent,/安裝要求已接受/);
  app.window.dispatchEvent({type:'appinstalled'});
  assert.equal(app.id('p6install').hidden,true);
});

test('Dot opens only an authenticated safe URL without drafts',async()=>{
  const app=setup(),opened=[];app.window.open=(...args)=>opened.push(args);
  app.id('p4dotSend').onclick();assert.match(app.id('p4dotStatus').textContent,/請先解鎖/);
  app.id('dotLink').href='https://chatgpt.com/dots/locked';app.id('p4dotSend').onclick();assert.equal(opened.length,0);
  await app.login();await app.flush();
  for(const href of ['https://chatgpt.com.evil.example/dots/test','https://chatgpt.com:444/dots/test','https://user@chatgpt.com/dots/test','javascript:alert(1)']){app.id('dotLink').href=href;app.id('p4dotSend').onclick();}
  assert.equal(opened.length,0);app.id('dotLink').href='https://chatgpt.com/dots/test-dot?unnecessary=1#private';
  app.id('p4dotSend').onclick();assert.deepEqual(opened,[['https://chatgpt.com/dots/test-dot','_blank','noopener,noreferrer']]);
  app.id('lockNotion').onclick();assert.equal(app.id('dotLink').hidden,true);assert.equal(app.id('dotUrl').value,'');
});
test('shared book uses server epoch, deduplicates visits, clears separately and respects opt-out',async()=>{
  const app=setup();await app.login();assert.match(app.id('p4sharedStatus').textContent,/已同步/);
  app.id('p3rest').onclick();await app.flush();assert.equal(app.data.book.days,1);
  app.id('p3rest').onclick();await app.flush();assert.equal(app.data.book.days,1);
  const second=app.reload();await second.flush();assert.match(second.id('p4affinity').textContent,/尚未解鎖第一個親密牽絆/);
  assert.match(second.id('p4milestone').textContent,/每一天的陪伴都值得收藏/);
  second.id('p4clearShared').onclick();await second.flush();assert.equal(second.data.book.days,0);assert.equal(second.data.book.epoch,1);
  second.id('p4remember').checked=false;second.id('p4remember').onchange();
  const before=second.data.requests.filter(r=>r.url.endsWith('/memory')).length;
  second.id('p3rest').onclick();await second.advance(30000);assert.equal(second.data.requests.filter(r=>r.url.endsWith('/memory')).length,before);
  assert.equal(second.data.book.days,0);
});

test('Phase 4 privacy notice is nested inside collapsed personal settings', () => {
  const source = fs.readFileSync(path.join(__dirname,'../phase4.js'),'utf8');
  const details = source.match(/<details><summary>個人陪伴設定與記憶<\/summary>[\s\S]*?<\/details>/)?.[0];
  assert(details);
  assert.match(details, /id="p4privacyNotice"[\s\S]*復原模式僅暫存於本頁/);
  assert.equal((source.match(/復原模式僅暫存於本頁/g)||[]).length, 1);
});



test('separate focus and rest counters, calendar navigation and journal opt-out',async()=>{
  const app=setup();await app.login();
  app.run("mode('study');start()");await app.advance(25*60000);
  app.run("mode('rest');start()");await app.advance(5*60000);
  assert.match(app.id('stats').textContent,/專注時段：1 · 休息時段：1/);
  assert.equal(app.id('focus-rest').getAttribute('aria-pressed'),'true');
  app.id('p3prev').onclick();assert.match(app.id('p3yearSummary').textContent,/11 月/);
  assert.equal(app.id('p3annual').hidden,false);
  app.id('p3today').onclick();assert.match(app.id('p3yearSummary').textContent,/12 月/);
  app.id('p3journalSync').checked=false;app.id('p3journalSync').onchange();
  const before=app.data.requests.filter(r=>r.url.includes('/journal')).length;
  await app.advance(150000);assert.equal(app.data.requests.filter(r=>r.url.includes('/journal')).length,before);
  assert.match(app.id('p3journalStatus').textContent,/停用/);
});

test('daily focus and rest counters reset at midnight, keep timer and journal', async()=>{
  const app=setup();app.data.now=Date.parse('2026-12-25T22:50:00Z');
  app.run("mode('work');start()");await app.advance(25*60000);
  app.run("mode('rest');start()");await app.advance(5*60000);
  assert.match(app.id('stats').textContent,/專注時段：1 · 休息時段：1/);
  const day1=JSON.parse(app.data.local.get('rafayel-phase3-journal-v1'))['2026-12-25'];
  assert.equal(day1.work,1500);assert.equal(day1.rest,300);
  const reloaded=app.reload();assert.match(reloaded.id('stats').textContent,/專注時段：1 · 休息時段：1/);
  reloaded.data.now=Date.parse('2026-12-25T23:55:00Z');
  reloaded.run("mode('study');start()");await reloaded.advance(10*60000);
  assert.match(reloaded.id('stats').textContent,/專注時段：0 · 休息時段：0/);
  assert.equal(reloaded.id('clock').textContent,'15:00');
  await reloaded.advance(15*60000);
  assert.match(reloaded.id('stats').textContent,/專注時段：1 · 休息時段：0/);
  const daily=JSON.parse(reloaded.data.local.get('rafayel-phase3-journal-v1'));
  assert.equal(daily['2026-12-25'].work,1500);assert.equal(daily['2026-12-25'].rest,300);
  assert.equal(daily['2026-12-25'].study,300);assert.equal(daily['2026-12-26'].study,1200);
  await reloaded.advance(24*3600000);
  assert.match(reloaded.id('stats').textContent,/專注時段：0 · 休息時段：0/);
  assert.match(reloaded.reload().id('stats').textContent,/專注時段：0 · 休息時段：0/);
});
test('undated legacy counters do not become today’s totals',()=>{
  const app=setup();app.data.local.removeItem?.('rafayel-focus-counts-v1');app.data.local.delete('rafayel-focus-counts-v1');
  app.data.local.set('focusCount','19');app.data.local.set('restCount','8');
  app.data.local.set(STATS,JSON.stringify({date:'2026-12-24',sessions:19}));
  assert.match(app.reload().id('stats').textContent,/專注時段：0 · 休息時段：0/);
});

test('Private links are never stored locally and edits require authenticated explicit save',async()=>{
  let app=setup();app.data.local.set('rafayelNotionUrl','https://app.notion.com/legacy');app.data.local.set('rafayelDotUrl','https://chatgpt.com/dots/legacy');
  app=app.reload();assert.equal(app.data.local.has('rafayelNotionUrl'),false);assert.equal(app.data.local.has('rafayelDotUrl'),false);
  assert.equal(app.id('linkSettings').hidden,true);assert.equal(app.id('dotLink').hidden,true);
  await app.login();await app.flush();assert.equal(app.id('linkSettings').hidden,false);
  const old=app.data.links.notion;app.id('notionUrl').value='https://evil.invalid/notion';app.id('linkForm').onsubmit({preventDefault(){}});await app.flush();assert.equal(app.data.links.notion,old);
  const n='https://app.notion.com/p/new';app.id('notionUrl').value=n;app.id('linkForm').onsubmit({preventDefault(){}});await app.flush();assert.equal(app.data.links.notion,n);
  assert.equal(app.data.local.has('rafayelNotionUrl'),false);app.id('lockNotion').onclick();assert.equal(app.id('notionUrl').value,'');assert.equal(app.id('notionLink').href,'https://app.notion.com/');assert.equal(app.id('linkSettings').hidden,true);
});

test('Private calendar and shared links load only after the same key; lock purges agenda and prevents new reads', async()=>{
  let app=setup();
  assert.equal(app.id('p3todayAgenda').hidden,true);
  assert.equal(app.data.requests.filter(r=>r.url.includes('/calendar-month')).length,0);
  await app.login();await app.flush();
  assert.equal(app.id('p3todayAgenda').hidden,true);
  function collect(node, cls){return [...(node.className===cls?[node]:[]),...node.children.flatMap(child=>collect(child,cls))]}
  const grid=app.id('p3calendar');const cards=collect(grid,'p3notionText').map(x=>x.textContent);
  assert.ok(cards.includes('MOCK_PRIVATE_AGENDA'));assert.ok(cards.includes('工作'));
  assert.equal(collect(grid,'p3calEntries').length,0);
  assert.equal(app.id('notionUrl').value,'https://app.notion.com/p/mock-shared');
  assert.equal(app.id('dotUrl').value,'https://chatgpt.com/dots/mock-shared');
  assert.equal(app.id('linkSettings').open,false);
  assert.equal([...app.data.local.values()].some(v=>v.includes('MOCK_PRIVATE_AGENDA')),false);
  app.id('dotUrl').value='https://chatgpt.com/dots/new-shared';
  app.id('linkForm').onsubmit({preventDefault(){}});
  await app.flush();assert.equal(app.data.links.dot,'https://chatgpt.com/dots/new-shared');
  app.id('p3prev').onclick();await app.flush();
  assert.equal(app.id('p3yearDetails').dataset.privateCalendar,'on');
  assert.equal(collect(app.id('p3calendar'),'p3calEntries').length,0);
  app.id('p3next').onclick();await app.flush();
  assert.equal(app.id('p3yearDetails').dataset.privateCalendar,'on');
  assert.ok(collect(app.id('p3calendar'),'p3notionText').some(el=>el.textContent==='MOCK_PRIVATE_AGENDA'));
  app.id('lockNotion').onclick();await app.flush();
  assert.equal(app.id('p3todayAgenda').hidden,true);
  assert.equal(app.id('p3todayAgendaRows').children.length,0);
  const prior=app.data.requests.length;await app.advance(180000);assert.equal(app.data.requests.length,prior);
});


test('Explicit companion buttons: locked mood, authenticated today context, month navigation and lock privacy', async()=>{
  const app=setup();
  app.id('p3talk').onclick();
  assert.equal(app.id('p3talkChoices').hidden,false);
  app.id('p3talkTired').onclick();
  assert.equal(app.id('p3talkChoices').hidden,true);
  assert.match(app.id('p3dialogue').textContent,/累了|力氣/);
  assert.equal(app.data.requests.length,0);
  await app.login();await app.flush();
  const requests=app.data.requests.filter(x=>x.url.includes('calendar-month')).length;
  app.id('p3talk').onclick();
  assert.match(app.id('p3dialogue').textContent,/MOCK_PRIVATE_AGENDA/);
  assert.match(app.id('p3dialogue').textContent,/完成 1／2 項/);
  assert.equal(app.data.requests.filter(x=>x.url.includes('calendar-month')).length,requests);
  app.id('p3next').onclick();await app.flush();
  app.id('p3talk').onclick();assert.match(app.id('p3dialogue').textContent,/MOCK_PRIVATE_AGENDA/);
  app.id('p4recovery').checked=true;app.id('p4recovery').onchange();
  app.id('p3rest').onclick();await app.flush();
  assert.equal(app.id('p4recovery').checked,false);
  assert.match(app.id('p3dialogue').textContent,/完成 1／2 項/);
  assert.match(app.id('p3dialogue').textContent,/MOCK_PRIVATE_AGENDA/);
  assert.equal([...app.data.local.values()].some(x=>x.includes('MOCK_PRIVATE_AGENDA')),false);
  app.id('lockNotion').onclick();await app.flush();
  assert.doesNotMatch(app.id('p3dialogue').textContent,/MOCK_PRIVATE_AGENDA/);
  app.id('p3rest').onclick();assert.doesNotMatch(app.id('p3dialogue').textContent,/MOCK_PRIVATE_AGENDA|1／2/);
  app.id('p3talk').onclick();assert.equal(app.id('p3talkChoices').hidden,false);
});

test('Weekday task grouping, explicit add, confirmed result, same-day dedup and lock privacy',async()=>{
 const app=setup();app.data.tasks=[{id:'a',name:'Monday sample',checked:true,weekday:'星期一',group:'星期一'},{id:'b',name:'Friday sample',checked:false,weekday:'星期五',group:'星期五'}];
 assert.equal(app.id('weekAdd').hidden,true);
 await app.login();await app.flush();
 const headings=app.id('liveTasks').querySelectorAll('h4').map(x=>x.textContent);
 assert.equal(headings.length,7);assert.match(headings[0],/星期一/);assert.match(headings[6],/星期日/);
 assert.equal(app.id('weekAdd').hidden,false);
 app.id('p3talk').onclick();assert.match(app.id('p3dialogue').textContent,/完成 0／1 項/);
 app.id('weekDay').value='星期五';app.id('weekTaskName').value='Mock new task';
 app.id('weekAddForm').onsubmit({preventDefault(){}});await app.flush();
 assert.equal(app.data.tasks.filter(t=>t.weekday==='星期五'&&t.name==='Mock new task').length,1);
 assert.match(app.id('weekAddStatus').textContent,/已新增至 星期五/);
 app.id('weekTaskName').value='Mock new task';app.id('weekAddForm').onsubmit({preventDefault(){}});await app.flush();
 assert.equal(app.data.tasks.filter(t=>t.name==='Mock new task').length,1);
 assert.match(app.id('weekAddStatus').textContent,/未重複建立/);
 app.id('weekTaskName').value='Unsaved draft';app.id('lockNotion').onclick();await app.flush();
 assert.equal(app.id('weekTaskName').value,'');assert.equal(app.id('weekAdd').hidden,true);
 assert.equal(app.id('liveTasks').children.length,0);
 assert.equal([...app.data.local.values()].some(x=>x.includes('Mock new task')||x.includes('Unsaved draft')),false);
});

test('Legacy URL fragments are discarded even with blocked webview storage; only unlock loads links',async()=>{
 const notion='https://app.notion.com/p/mock-private-notion',dot='https://chatgpt.com/dots/mock-private',hash='#'+new URLSearchParams({notion,dot}).toString();
 const app=setup({blockLinkStorage:true,hash});
 assert.equal(app.id('notionUrl').value,'');assert.equal(app.id('dotUrl').value,'');assert.equal(app.id('notionLink').hidden,true);assert.equal(app.id('dotLink').hidden,true);
 assert.equal(app.data.historyReplacement,'/');assert.equal(app.data.requests.length,0);await app.login();await app.flush();
 assert.equal(app.id('notionUrl').value,'https://app.notion.com/p/mock-shared');assert.equal(app.id('dotUrl').value,'https://chatgpt.com/dots/mock-shared');
 app.id('lockNotion').onclick();await app.flush();assert.equal(app.id('notionUrl').value,'');assert.equal(app.id('dotUrl').value,'');
});

test('Random daily and rest reflections select ordinary today activities only, without immediate repeats or persistence',async()=>{
 const app=setup();await app.login();await app.flush();
 const d='2026-12-25',entry=(name,tags,first=d)=>({name,tags,first,last:first,start:first,end:null,icon:null});
 const entries=[entry('Ordinary GitHub project',['GitHub']),entry('Ordinary Ballet class',['Exercise']),entry('Working',['working']),entry('Studying',['studying']),entry('Resting',['resting']),entry('Other day event',['work'],'2026-12-26')];
 app.window.dispatchEvent({type:'rafayel:calendar-month',detail:{month:'2026-12',entries}});
 const choose=()=>{app.id('p3talk').onclick();let a=app.id('p3dialogue').textContent.split('\n');assert.equal(a.length,3);assert.match(a[0],/Ordinary (GitHub project|Ballet class)/);assert.doesNotMatch(a[0],/Working|Studying|Resting|Other day event/);return a[0].includes('GitHub')?'GitHub':'Ballet'};
 const first=choose(),second=choose();assert.notEqual(first,second);
 app.id('p3rest').onclick();let rest=app.id('p3dialogue').textContent.split('\n');assert.equal(rest.length,3);assert.match(rest[1],/Ordinary (GitHub project|Ballet class)/);assert.equal(rest[1].includes('GitHub')?'GitHub':'Ballet',first);
 app.window.dispatchEvent({type:'rafayel:calendar-month',detail:{month:'2026-12',entries:entries.slice(2,5)}});
 app.id('p3talk').onclick();const empty1=app.id('p3dialogue').textContent.split('\n')[0];assert.doesNotMatch(empty1,/Working|Studying|Resting|Ordinary/);
 app.id('p3rest').onclick();const empty2=app.id('p3dialogue').textContent.split('\n')[1];assert.doesNotMatch(empty2,/Working|Studying|Resting|Ordinary/);assert.notEqual(empty1.replace('保鏢小姐，',''),empty2);
 app.id('lockNotion').onclick();await app.flush();assert.doesNotMatch(app.id('p3dialogue').textContent,/Ordinary/);
 assert.equal([...app.data.local.values()].some(x=>x.includes('Ordinary GitHub project')||x.includes('Ordinary Ballet class')),false);
});

test('Private companion greeting and response vary by local time and on same-tab reload, not every poll',async()=>{
 let app=setup();let greet=app.id('p4greeting').textContent,reply=app.id('p4dialogue').textContent;
 assert.match(greet,/早安/);
 await app.advance(60000);assert.equal(app.id('p4greeting').textContent,greet);assert.equal(app.id('p4dialogue').textContent,reply);
 app=app.reload();assert.notEqual(app.id('p4greeting').textContent,greet);assert.notEqual(app.id('p4dialogue').textContent,reply);
 greet=app.id('p4greeting').textContent;reply=app.id('p4dialogue').textContent;
 await app.advance(2*3600000);assert.match(app.id('p4greeting').textContent,/午安/);assert.notEqual(app.id('p4dialogue').textContent,reply);
 assert.match(app.id('p4dialogue').textContent,/半天|中午|午後|下午|午餐|正午|肩膀|下一步|舒服|休息/);
 const picks=[...app.data.session.entries()].filter(([k])=>k.startsWith('rafayel-p4-'));
 assert.equal(picks.length,2);assert.ok(picks.every(([,v])=>/^\d$/.test(v)));
 assert.equal([...app.data.local.values()].some(v=>v.includes(greet)||v.includes(reply)),false);
});

 test('Private mood selection adapts locally, and clears on lock and reload', async()=>{let app=setup();await app.login();app.id('p4moodChoice').value='tired';app.id('p4moodChoice').onchange();assert.equal(routineMode(app),'rest');assert.match(app.id('p4dialogue').textContent,/休息|放慢|喘口氣|簡單一點|照顧|留白/);app.id('lockNotion').onclick();assert.equal(app.id('p4moodChoice').value,'');app.id('p4moodChoice').value='stress';app.id('p4moodChoice').onchange();assert.equal(app.reload().id('p4moodChoice').value,'');});

 test('Scrapbook milestones show only the currently earned entry and retain the real day count',()=>{const app=setup();const key='rafayel-phase4-memory-v1';const original=JSON.stringify({enabled:true,style:'playful',days:12,lastDay:'2026-12-25',badges:0});app.data.local.set(key,original);const open=app.reload();assert.match(open.id('p4affinity').textContent,/畫室遊戲/);assert.match(open.id('p4milestone').textContent,/留一小段玩耍的時間/);assert.doesNotMatch(open.id('p4affinity').textContent,/下一個|麵條奇遇|第 16 天/);const stored=JSON.parse(open.data.local.get(key));assert.equal(stored.days,12);assert(!Object.hasOwn(stored,'milestone'));open.id('p4clearMemory').onclick();assert.match(open.id('p4affinity').textContent,/尚未解鎖第一個親密牽絆/);assert.match(open.id('p4milestone').textContent,/每一天的陪伴都值得收藏/);});

 test('Explicit private mood logging requires verified unlock and a deliberate click',async()=>{let app=setup();app.id('p4moodChoice').value='stress';app.id('p4moodChoice').onchange();assert.equal(app.id('p4moodSave').disabled,true);assert(!app.data.moods);await app.login();app.id("p4moodConsent").checked=true;await app.id("p4moodConsent").onchange();app.id('p4moodChoice').value='skip';app.id('p4moodChoice').onchange();assert(!app.data.moods);await app.id('p4moodSave').onclick();assert.equal(app.data.moods.length,1);assert.equal(app.data.moods[0].mood,'skip');assert.equal(app.id('p4moodSave').disabled,true);app.id('p4moodChoice').value='';app.id('p4moodChoice').onchange();assert.equal(app.data.moods.length,1);app.id('lockNotion').onclick();assert.equal(app.id('p4moodChoice').value,'');assert.equal(app.id('p4moodSave').disabled,true);});

 test('Stress guidance appears only for confirmed repeated-stress patterns',async()=>{let app=setup();await app.login();app.id("p4moodConsent").checked=true;await app.id("p4moodConsent").onchange();app.id('p4moodChoice').value='stress';app.id('p4moodChoice').onchange();assert.equal(app.id('p4moodAdvice').hidden,true);assert.equal(app.id('p4moodAdvice').textContent,'');app.data.frequentStress=true;await app.id('p4moodSave').onclick();assert.match(app.id('p4moodAdvice').textContent,/反覆記下壓力/);app.id('lockNotion').onclick();assert.equal(app.id('p4moodAdvice').hidden,true);});

 test('Daily mood saves replace same-day entry and restore saved selection only after unlock',async()=>{const app=setup();await app.login();app.id("p4moodConsent").checked=true;await app.id("p4moodConsent").onchange();app.id('p4moodChoice').value='normal';app.id('p4moodChoice').onchange();await app.id('p4moodSave').onclick();app.id('p4moodChoice').value='good';app.id('p4moodChoice').onchange();await app.id('p4moodSave').onclick();assert.equal(app.data.moods.length,1);assert.equal(app.data.moods[0].mood,'good');const next=app.reload();await next.flush();assert.equal(next.id('p4moodChoice').value,'good');next.id('lockNotion').onclick();assert.equal(next.id('p4moodChoice').value,'');await next.advance(24*3600000);await next.login();next.id('p4moodChoice').value='tired';next.id('p4moodChoice').onchange();await next.id('p4moodSave').onclick();assert.equal(app.data.moods.length,2);});

 test('Mood consent revocation and selective deletion preserve companion controls',async()=>{const app=setup();await app.login();assert.equal(app.id('p4moodConsent').checked,false);app.id('p4moodChoice').value='stress';app.id('p4moodChoice').onchange();assert.equal(app.id('p4moodSave').disabled,true);assert(!app.data.moods);app.id('p4moodConsent').checked=true;await app.id('p4moodConsent').onchange();app.id('p4moodChoice').value='stress';app.id('p4moodChoice').onchange();await app.id('p4moodSave').onclick();assert.equal(app.data.moods.length,1);app.id('p4moodConsent').checked=false;await app.id('p4moodConsent').onchange();assert.equal(app.id('p4moodChoice').value,'');assert.equal(app.data.moods.length,1);const next=app.reload();await next.flush();assert.equal(next.id('p4moodChoice').value,'');await next.id('p4moodDelete').onclick();assert.equal(next.data.moods.length,0);assert.equal(next.id('p4moodSave').disabled,true);assert.ok(next.id('p4greeting').textContent);assert.ok(next.id('p4dialogue').textContent);});


async function savedStressSample(){const app=setup();await app.login();app.id('p4moodConsent').checked=true;await app.id('p4moodConsent').onchange();app.id('p4moodChoice').value='stress';app.id('p4moodChoice').onchange();app.data.frequentStress=true;await app.id('p4moodSave').onclick();assert.equal(app.id('p4moodAdvice').hidden,false);return app;}
function assertStoredMoodUnavailable(app){assert.equal(app.id('p4moodChoice').value,'');assert.equal(app.id('p4moodAdvice').hidden,true);assert.equal(app.id('p4moodConsent').checked,false);assert.equal(app.id('p4moodSave').disabled,true);assert.ok(app.id('p4dialogue').textContent);}
test('Timed-out mood response clears restored context and ignores late data',async()=>{const app=await savedStressSample();app.data.deferMoodRead=true;await app.advance(15001);assert.equal(typeof app.data.resolveMoodRead,'function');await app.advance(12001);assertStoredMoodUnavailable(app);app.data.resolveMoodRead();await app.flush();assertStoredMoodUnavailable(app);});
test('Task sync failure clears stored mood and stress advice',async()=>{const app=await savedStressSample();app.data.status=503;await app.refresh();await app.flush();assertStoredMoodUnavailable(app);});
test('Local manual mood still works without a confirmed Notion connection',async()=>{const app=setup();await app.login();app.id('p4moodChoice').value='tired';app.id('p4moodChoice').onchange();app.data.status=503;await app.refresh();await app.flush();assert.equal(app.id('p4moodChoice').value,'tired');assert.equal(app.id('p4moodConsent').checked,false);assert.equal(app.id('p4moodSave').disabled,true);assert.ok(app.id('p4dialogue').textContent);});
