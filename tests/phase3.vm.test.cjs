// Dependency-free integration tests: run the actual site scripts with a small fake
// DOM, deterministic clock, session/local storage, and mocked Worker. No live data.
process.env.TZ = 'UTC';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const phase3 = fs.readFileSync(path.join(__dirname, '../phase3.js'), 'utf8');
const scripts = Array.from(html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g), m => m[1].includes('src=') ? phase3 : m[2]);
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
      this.textContent = ''; this.value = ''; this.checked = false; this.disabled = false; this.hidden = false;
      if (id) all.set(id, this);
    }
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
    hidden: false,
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
  const context = {
    window, document, localStorage: storage(data.local), sessionStorage: storage(data.session),
    Date: Clock, URL, URLSearchParams, location: { hash: '', pathname: '/', search: '' },
    history: { replaceState() {} }, AbortController, Event: function(type) { return event(type); },
    CustomEvent: function(type, options) { return event(type, options.detail); },
    setInterval: (fn, ms) => { const n = ++serial; intervals.set(n, { fn, ms, due: data.now + ms }); return n; },
    clearInterval: n => intervals.delete(n),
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
      if (intervals.has(n) && entry.due <= data.now) { entry.due = data.now + entry.ms; entry.fn(); }
    }
    await flush();
  };
  return { id, data, login, refresh, flush, advance, stats: () => JSON.parse(data.local.get(STATS) || '{}'), run: code => vm.runInContext(code, context), reload: () => setup({ data }) };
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
