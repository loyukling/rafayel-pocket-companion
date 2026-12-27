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
  const storage = map => ({ getItem: k => map.get(k) ?? null, setItem: (k, val) => map.set(k, String(val)), removeItem: k => map.delete(k) });
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [data.now])); }
    static now() { return data.now; }
  }
  const window = events({});
  if (shared.model) window.LanguageModel = shared.model;
  const motion=events({matches:shared.reduced===true});
  window.matchMedia=query=>query.includes('reduced-motion')?motion:{matches:false};
  const audioAccess = [];
  for (const name of ['speechSynthesis', 'SpeechSynthesisUtterance', 'Audio']) {
    Object.defineProperty(window, name, { get() { audioAccess.push(name); throw Error('Unexpected audio access: ' + name); } });
  }
  const context = {
    window, document, localStorage: storage(data.local), sessionStorage: storage(data.session),
    Date: Clock, URL, URLSearchParams, location: { hash: '', pathname: '/', search: '' },
    history: { replaceState() {} }, AbortController, Event: function(type) { return event(type); },
    CustomEvent: function(type, options) { return event(type, options.detail); },
    setInterval: (fn, ms) => { const n = ++serial; intervals.set(n, { fn, ms, due: data.now + ms }); return n; },
    clearInterval: n => intervals.delete(n),
    setTimeout: (fn, ms) => { const n=++serial; intervals.set(n,{fn,ms,due:data.now+ms,once:true}); return n; },
    clearTimeout: n=>intervals.delete(n),
    fetch: async (_url, opts) => {
      data.requests.push({ authorization: opts.headers.Authorization, method: opts.method || 'GET' });
      assert.equal(opts.credentials, 'omit'); assert.equal(opts.cache, 'no-store');
      assert.equal(opts.headers.Authorization, 'Bearer ' + KEY);
      if (data.status !== 200) return { status: data.status, ok: false, json: async () => ({ success: false, error: 'test error' }) };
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
  const flush = async () => { for (let n = 0; n < 10; n++) await Promise.resolve(); };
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
  assert.match(app.id('p3dialogue').textContent, /已經完成 1 項/);
  assert.match(app.id('p3summary').textContent, /Notion 進度 1\/2/);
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
  assert.match(app.id('p3mood').textContent, /得意洋洋/);
  assert.equal(app.stats().completed, 1);
  assert.equal(app.data.requests.filter(r => r.method === 'PATCH').length, 1);
  await app.refresh(); app = app.reload(); await app.flush(); assert.equal(app.stats().completed, 1);
  app.data.tasks = [{ ...app.data.tasks[0] }, { ...app.data.tasks[1], checked: false }, { id: '3', name: 'new checked', checked: true }];
  await app.advance(15000); assert.equal(app.stats().completed, 1);
  assert.match(app.id('p3summary').textContent, /Notion 進度 2\/3/);
  app.data.tasks[1].checked = true; await app.advance(15000); assert.equal(app.stats().completed, 2);
});
test('transient sync failure, successful retry, 401/403 and manual lock', async () => {
  const app = setup(); await app.login();
  app.data.status = 500; await app.refresh();
  assert.match(app.id('p3summary').textContent, /Notion 暫未更新/);
  assert.equal(app.id('liveTasks').children.length, 0);
  assert.equal(app.data.session.get(SESSION), KEY);
  app.data.status = 200; await app.refresh();
  assert.match(app.id('p3summary').textContent, /Notion 進度 1\/2/);
  for (const status of [401, 403]) {
    app.data.status = status; await app.refresh();
    assert.equal(app.data.session.has(SESSION), false);
    assert.equal(app.id('unlock').hidden, false);
    assert.doesNotMatch(app.id('p3summary').textContent, /Notion 進度/);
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
  assert.match(app.id('p3mood').textContent, /專心陪伴/);
  await app.advance(600000); app.run('pause()');
  const before = app.stats().focus;
  assert.equal(before, 600);
  await app.advance(60000); assert.equal(app.stats().focus, before);
  app.run('start()'); await app.advance(900000);
  assert.equal(app.stats().focus, 1500);
  assert.equal(app.stats().sessions, 1);
  assert.match(app.id('p3mood').textContent, /關心妳/);
  assert.match(app.id('p3dialogue').textContent, /25 分鐘/);
  app.run("mode('rest');start()"); await app.advance(300000);
  assert.equal(app.stats().focus, 1500); assert.equal(app.stats().sessions, 1);
  assert.match(app.id('p3dialogue').textContent, /休息好了/);
});
test('local tasks, privacy, clear statistics, local-date rollover', async () => {
  const app = setup(); await app.login();
  app.id('task').value = 'local title'; app.id('taskform').onsubmit(eventStub());
  const task = app.id('tasks').querySelectorAll('input')[0]; task.checked = true; task.onchange();
  assert.equal(app.stats().completed, 1);
  assert.deepEqual(Object.keys(app.stats()).sort(), ['completed','date','focus','sessions']);
  assert(!JSON.stringify(app.stats()).includes('title'));
  assert(![...app.data.local.values()].join('').includes(KEY));
  app.id('p3clear').onclick(); assert.equal(app.stats().completed, 0);
  app.id('p3rest').onclick(); assert.match(app.id('p3dialogue').textContent, /休息好了/);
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
  const reloaded = app.reload(); assert.match(reloaded.id('p3summary').textContent, /完成次數：4/);
  reloaded.data.local.set(STATS, 'broken json');
  const fallback = reloaded.reload(); assert.match(fallback.id('p3summary').textContent, /完成次數：0/);
});
function eventStub() { return { preventDefault() {} }; }

const MEMORY = 'rafayel-phase4-memory-v1';
const readMemory = app => JSON.parse(app.data.local.get(MEMORY) || 'null');
function change(app, name, value) { app.id(name+'-'+(value||'none')).click(); }
function selected(app, name, value) { return app.id(name+'-'+(value||'none')).getAttribute('aria-pressed') === 'true'; }
const routineMode = app => app.id('p4routine').dataset.mode;
async function dotVisit(app) {
  app.window.navigator = {clipboard:{writeText:async()=>{}}};
  app.window.open = ()=>{};
  app.id('dotLink').href = 'https://chatgpt.com/dots/test';
  app.id('p4dotDraft').value = 'sample';
  await app.id('p4dotSend').onclick();
}
test('Phase 4: automatic routine, fixed personality, memory opt-out and clear', async () => {
  let app = setup();
  assert.equal(routineMode(app),'balanced');
  assert.equal(app.id('p4routine-study'),undefined);
  assert.equal(app.id('p4style').textContent,'傲嬌碎嘴魚');
  app.run("mode('study')");
  assert.equal(routineMode(app),'study');
  assert.match(app.id('p4dialogue').textContent,/先挑一小段/);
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
  change(app,'p4feeling','tired'); assert.equal(routineMode(app),'rest');
  change(app,'p4feeling',''); assert.equal(routineMode(app),'study');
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
  change(app,'p4feeling','stressed');
  assert(selected(app,'p4feeling','stressed'));
  assert(!selected(app,'p4feeling',''));
  change(app,'p4feeling',''); assert(selected(app,'p4feeling',''));
  change(app,'p4feeling','stressed');
  assert.match(app.id('p4dialogue').textContent,/不用現在全部解決/);
  assert.match(app.id('p4recoveryStatus').textContent,/自行開啟/);
  assert.equal(app.id('p4recovery').checked,false);
  const requests = app.data.requests.length;
  app.id('p4recovery').checked=true; app.id('p4recovery').onchange();
  assert.match(app.id('p4dialogue').textContent,/不想做也可以休息/);
  assert.match(app.id('p3mood').textContent,/陪妳慢慢來/);
  assert.match(app.id('p3dialogue').textContent,/任務不必急著完成/);
  assert.equal(app.data.requests.length,requests);
  assert.equal(readMemory(app),null);
  await app.refresh();
  assert.equal(app.id('liveTasks').querySelectorAll('input').length,2);
  assert.equal(app.data.requests.filter(r=>r.method==='PATCH').length,0);
  app = app.reload(); await app.flush();
  assert(selected(app,'p4feeling','')); assert.equal(app.id('p4recovery').checked,false);
  change(app,'p4feeling','tired');
  app.id('p4recovery').checked=true; app.id('p4recovery').onchange();
  app.id('lockNotion').onclick();
  assert(selected(app,'p4feeling','')); assert.equal(app.id('p4recovery').checked,false);
  assert.match(app.id('p3dialogue').textContent,/已鎖定/);
  assert.equal(readMemory(app),null);
});
test('Phase 4: non-streak affinity and milestone memory with daily deduplication', async () => {
  let app = setup();
  await dotVisit(app); await dotVisit(app);
  assert.equal(readMemory(app).days,1);
  assert.match(app.id('p4affinity').textContent,/小浪花/);
  app = app.reload(); await dotVisit(app);
  assert.equal(readMemory(app).days,1);
  await app.advance(2*86400000); await dotVisit(app); assert.equal(readMemory(app).days,2);
  await app.advance(86400000); await dotVisit(app);
  assert.match(app.id('p4affinity').textContent,/海風紀念/);
  app.id('task').value='private local task'; app.id('taskform').onsubmit(eventStub());
  const task=app.id('tasks').querySelectorAll('input')[0]; task.checked=true; task.onchange();
  assert.match(app.id('p4badges').textContent,/完成一件小事/);
  app.run("mode('study');start()"); await app.advance(25*60000);
  assert.match(app.id('p4badges').textContent,/完成專注時段/);
  app.id('p3rest').onclick(); assert.match(app.id('p4badges').textContent,/給自己休息/);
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
  app.id('p6portrait').onclick(); assert.match(app.id('line').textContent,/怎麼|保鏢小姐|海風|浪花|哼|嘿/);
  app.run("say('comfort');say('rest');mode('study');start()");
  await app.advance(25*60000);
  assert.match(app.id('line').textContent,/時間到/);
  assert.match(app.id('p4dialogue').textContent,/什麼都不趕/);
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
  assert(selected(fresh,'p4feeling',''));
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
  assert.match(app.id('line').textContent,/怎麼|保鏢小姐|海風|浪花|哼|嘿/);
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
  app.run("mode('study');start()");app.id('p6poke').click();assert.match(app.id('line').textContent,/讀書|書本|難題|讀懂/);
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
  assert.match(app.id('line').textContent,/浪花在招手/);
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

test('private Dot composer copies only on explicit click, opens clean configured destination and never persists draft', async () => {
  const app = setup();
  const copied = [], opened = [];
  app.window.navigator = { clipboard: { writeText: async value => copied.push(value) } };
  app.window.open = (...args) => opened.push(args);
  const draft = app.id('p4dotDraft'), send = app.id('p4dotSend');
  assert(draft && send);
  assert.equal(app.id('p4talk'), undefined);
  draft.value = 'Test private draft <example>';
  await app.flush();
  assert.equal(copied.length, 0);
  await send.onclick();
  assert.match(app.id('p4dotStatus').textContent, /請先在/);
  assert.equal(opened.length, 0);
  assert.equal(copied.length, 0);
  app.id('dotLink').href = 'https://chatgpt.com/dots/test-dot?unnecessary=1#private';
  const requests = app.data.requests.length;
  await send.onclick();
  assert.equal(copied.length, 1);
  assert.match(copied[0], /^Test private draft <example>/);
  assert.match(copied[0], /記住適合長期保留的非敏感偏好/);
  assert.deepEqual(opened, [['https://chatgpt.com/dots/test-dot','_blank','noopener,noreferrer']]);
  assert.match(app.id('p4dotStatus').textContent, /已複製.*貼上並送出/);
  assert.equal(readMemory(app).days,1);
  assert.equal(app.data.requests.length, requests);
  assert(!JSON.stringify([...app.data.local,...app.data.session]).includes('Test private draft'));
  draft.value = 'New unsent private text';
  app.window.dispatchEvent({type:'rafayel:locked'});
  assert.equal(draft.value, '');
  assert.equal(app.id('p4dotStatus').textContent, '');
});

test('Dot composer handles empty draft, unsafe destinations and clipboard failure without false delivery claim', async () => {
  const app = setup(), opened = [];
  app.window.open = (...args) => opened.push(args);
  const draft = app.id('p4dotDraft'), send = app.id('p4dotSend');
  draft.value = '  ';
  await send.onclick();
  assert.match(app.id('p4dotStatus').textContent, /先寫下/);
  draft.value = 'sample';
  for(const href of ['https://chatgpt.com.evil.example/dots/test','https://chatgpt.com:444/dots/test','https://user@chatgpt.com/dots/test','https://chatgpt.com/','javascript:alert(1)']){
    app.id('dotLink').href = href;
    await send.onclick();
    assert.equal(opened.length,0);
  }
  app.id('dotLink').href = 'https://chatgpt.com/dots/test';
  app.window.navigator = {clipboard:{writeText:async()=>{throw Error('blocked')}}};
  await send.onclick();
  assert.match(app.id('p4dotStatus').textContent,/無法自動複製/);
  assert.equal(draft.value,'sample');
  assert.equal(opened.length,1);
  app.window.dispatchEvent({type:'pagehide'});
  assert.equal(draft.value,'');
});


test('Phase 4 privacy notice is nested inside collapsed personal settings', () => {
  const source = fs.readFileSync(path.join(__dirname,'../phase4.js'),'utf8');
  const details = source.match(/<details><summary>個人陪伴設定與記憶<\/summary>[\s\S]*?<\/details>/)?.[0];
  assert(details);
  assert.match(details, /id="p4privacyNotice"[\s\S]*心情與復原模式僅暫存於本頁/);
  assert.equal((source.match(/心情與復原模式僅暫存於本頁/g)||[]).length, 1);
});
