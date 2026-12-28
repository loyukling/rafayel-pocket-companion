// Browser regression tests with a mocked Notion Worker; no real key or API calls.
// Run: node tests/phase3.test.cjs (optional CHROMIUM_PATH override)
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const store = 'rafayel-phase3-stats-v1';
const key = 'rafayel-companion-session-v2';
const endpoint = 'https://rafayel-notion-api.krystaloyukling.workers.dev/tasks';
const fakeKey = 'mock-companion-key';
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

async function main() {
  const server = http.createServer((req, res) => {
    const requested = new URL(req.url, 'http://localhost').pathname;
    const file = path.join(root, requested === '/' ? 'index.html' : requested.slice(1));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) {
      res.writeHead(404); res.end(); return;
    }
    res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.webmanifest') ? 'application/manifest+json' : file.endsWith('.png') ? 'image/png' : file.endsWith('.webp') ? 'image/webp' : 'text/html; charset=utf-8');
    res.end(fs.readFileSync(file));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
    for (const [name, fn] of tests) {
      const context = await browser.newContext({ timezoneId: 'Asia/Singapore', serviceWorkers: 'block' });
      const page = await context.newPage();
      // Uncaught page exceptions are always a test failure.
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      let tasks = [{ id: 'a', name: 'PRIVATE_TASK_A', checked: false }, { id: 'b', name: 'PRIVATE_TASK_B', checked: true }];
      let status = 200, patches = 0, requests = 0;
      let book={days:0,lastDay:'',badges:0,epoch:0};const journal=new Map();let savedMood=null,moodAllowed=false,moodRev=0;
      await page.route(endpoint.replace('/tasks','/**'), async route => {
        const request = route.request();
        const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS' };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        requests++;
        assert.equal(request.headers().authorization, 'Bearer ' + fakeKey);
        if (status !== 200) return route.fulfill({ status, headers, json: { success: false, error: 'mock error' } });
        if(request.url().endsWith('/mood-log')){const date='2026-12-25',result=(extra={})=>route.fulfill({headers,json:{success:true,available:true,date,allowed:moodAllowed,revision:moodRev,mood:moodAllowed?savedMood:null,...extra}});if(request.method()==='GET')return result();const x=request.postDataJSON();assert.equal(x.revision,moodRev);moodRev++;if(request.method()==='PATCH'){moodAllowed=x.allowed;return result({mood:null});}if(request.method()==='DELETE'){savedMood=null;return result({mood:null,deletedToday:true});}assert.equal(moodAllowed,true);const created=savedMood===null;savedMood=x.mood;return result({created,mood:savedMood,frequentStress:x.mood==='stress'});}
        if(request.url().endsWith('/personal-links')){
          return route.fulfill({headers,json:{success:true,links:{notion:'https://app.notion.com/p/mock-shared',dot:'https://chatgpt.com/dots/mock-shared'}}});
        }
        if(request.url().includes('/calendar-month?month=')){
          const params=new URL(request.url()).searchParams,month=params.get('month');
          const entries=[{name:'MOCK_PRIVATE_AGENDA',first:month+'-25',last:month+'-25',start:month+'-25',end:null,tags:['work'],icon:{kind:'emoji',value:'🩵'}},{name:'Working',first:month+'-25',last:month+'-25',start:month+'-25',end:null,tags:['working'],icon:null}];
          const months=params.get('window')==='13'?[{month,entries},{month:'2027-01',entries:[{name:'New Year (mock)',first:'2027-01-01',last:'2027-01-01',start:'2027-01-01',end:null,tags:['Holiday'],icon:null}]},{month:'2027-02',entries:[{name:'CNY (mock)',first:'2027-02-06',last:'2027-02-06',start:'2027-02-06',end:null,tags:['Holiday'],icon:null}]}]:undefined;
          return route.fulfill({headers,json:{success:true,month,entries,months}});
        }
        if(request.url().endsWith('/focus-calendar')){const x=request.postDataJSON();assert(['work','study','rest'].includes(x.mode));const names={rest:'Resting',study:'Studying',work:'Working'},name=names[x.mode];return route.fulfill({headers,json:{success:true,mode:x.mode,date:'2026-12-25',created:true,entry:{name,first:'2026-12-25',last:'2026-12-25',start:'2026-12-25',end:null,tags:[name.toLowerCase()],icon:{kind:'emoji',value:'🩵'}}}})}
        if(request.url().includes('/memory')){
          if(request.method()==='PATCH'){const x=request.postDataJSON();if(x.epoch!==book.epoch)return route.fulfill({status:409,headers,json:{success:false}});if(x.action==='reset')book={days:0,lastDay:'',badges:0,epoch:book.epoch+1};else{book.days=1;book.lastDay='2026-12-25';book.badges|=x.badge;}}
          return route.fulfill({headers,json:{success:true,scrapbook:book}});
        }
        if(request.url().includes('/journal')){
          if(request.method()==='PATCH'){const row=request.postDataJSON();journal.set(row.date+'|'+row.key,row);return route.fulfill({headers,json:{success:true,entry:row}});}
          return route.fulfill({headers,json:{success:true,entries:[...journal.values()]}});
        }
        if(request.method()==='POST'){
          const x=request.postDataJSON();let createdTask=tasks.find(t=>t.weekday===x.weekday&&t.name===x.name);const created=!createdTask;
          if(created){createdTask={id:'new-task-'+tasks.length,name:x.name,weekday:x.weekday,group:x.weekday,checked:false};tasks.push(createdTask)}
          const completed=tasks.filter(t=>t.checked).length;return route.fulfill({headers,json:{success:true,tasks,completed,total:tasks.length,pending:tasks.length-completed,progress:Math.round(100*completed/tasks.length),created,createdTask}});
        }
        if (request.method() === 'PATCH') {
          patches++;
          const { id, checked } = request.postDataJSON();
          tasks = tasks.map(t => t.id === id ? { ...t, checked } : t);
        }
        const completed = tasks.filter(t => t.checked).length;
        return route.fulfill({ headers, json: { success: true, tasks, total: tasks.length, completed, pending: tasks.length - completed, progress: Math.round(completed / (tasks.length || 1) * 100) } });
      });
      const has = async (selector, fragment) =>
        page.waitForFunction(({ selector, fragment }) => document.querySelector(selector)?.textContent.includes(fragment), { selector, fragment });
      const stats = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), store);
      const login = async () => {
        await page.locator('#companionKey').fill(fakeKey);
        await page.locator('#unlock button').click();
        await has('#notionState', '本分頁已記住金鑰');
      };
      const reload = async () => {
        await page.reload();
        await has('#notionState', '本分頁已記住金鑰');
      };
      const refresh = async () => {
        await page.locator('#refreshNotion').click();
        await page.waitForFunction(() => !['同步中…', '正在更新 Notion…'].includes(document.querySelector('#notionState').textContent));
      };
      try {
        await page.clock.install({ time: new Date('2026-12-25T02:00:00Z') });
        await page.goto(url);
        await fn({ page, has, stats, login, reload, refresh, setTasks: value => { tasks = value; }, setStatus: value => { status = value; }, patches: () => patches, requests: () => requests });
        assert.deepEqual(errors, []);
        console.log('PASS', name);
      } finally { await context.close(); }
    }
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}
test('context dialogue, initial snapshot and repeated refresh preserve session', async ({ page, has, stats, login, reload, refresh }) => {
  assert.equal(await page.locator('#portrait').getAttribute('src'), './rafayel-portrait.webp');
  await login();
  assert.match(await page.locator('#p3dialogue').textContent(),/1 項|1 小步|清單正在變短/);
  await has('#notionState', '已完成 1 / 2');
  await reload(); await reload(); await refresh();
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), fakeKey);
  assert.equal(await page.locator('#unlock').isHidden(), true);
  assert.equal(await page.locator('#liveTasks input').count(), 2);
  assert.equal((await stats())?.completed || 0, 0);
  assert.match(await page.locator('#p3dialogue').textContent(),/1 項|1 小步|清單正在變短/);
});
test('confirmed PATCH and automatic refresh celebrate only observed transitions', async ({ page, has, stats, login, reload, refresh, setTasks, patches }) => {
  await login();
  await page.locator('#liveTasks input').first().click();
  await has('#p3dialogue', '又完成 1 項');
  await page.waitForFunction(()=>document.getElementById('p3mood').dataset.visualMood==='proud');
  assert.equal(patches(), 1);
  assert.equal((await stats()).completed, 1);
  await refresh(); await reload();
  assert.equal((await stats()).completed, 1);
  setTasks([{ id: 'a', name: 'PRIVATE_TASK_A', checked: true }, { id: 'b', name: 'PRIVATE_TASK_B', checked: false }, { id: 'c', name: 'new checked', checked: true }]);
  await page.clock.fastForward(15000);
  await has('#notionState', '已完成 2 / 3');
  assert.equal((await stats()).completed, 1);
  setTasks([{ id: 'a', name: 'PRIVATE_TASK_A', checked: true }, { id: 'b', name: 'PRIVATE_TASK_B', checked: true }, { id: 'c', name: 'new checked', checked: true }]);
  await page.clock.fastForward(15000);
  await has('#notionState', '已完成 3 / 3');
  assert.equal((await stats()).completed, 2);
});
test('failed sync is marked stale, 401/403 and manual lock clear session and Notion context', async ({ page, has, login, refresh, setStatus }) => {
  await login();
  await has('#p3calendar','MOCK_PRIVATE_AGENDA');
  setStatus(500); await refresh();
  await has('#notionState', '同步失敗');
  assert.equal(await page.locator('#p3yearDetails').getAttribute('data-private-calendar'),'on');
  assert.equal(await page.locator('#liveTasks input').count(), 0);
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), fakeKey);
  setStatus(200); await refresh(); await has('#notionState', '已完成 1 / 2');
  setStatus(401); await refresh(); await has('#notionState', '驗證失敗');
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), null);
  assert.equal(await page.locator('#unlock').isVisible(), true);
  assert(!((await page.locator('#notionState').textContent()).includes('已完成')));
  setStatus(200); await login();
  setStatus(403); await refresh(); await has('#notionState', '驗證失敗');
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), null);
  setStatus(200); await login(); await page.locator('#lockNotion').click();
  await has('#p3dialogue', '已鎖定');
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), null);
  assert.equal(await page.locator('#liveTasks input').count(), 0);
});
test('25-minute focus reminder and daily summaries; rest timer not counted', async ({ page, has, stats }) => {
  await page.getByRole('button', { name: '讀書模式' }).click();
  await page.getByRole('button', { name: '開始', exact: true }).click();
  await page.waitForFunction(()=>document.getElementById('p3mood').dataset.visualMood==='focus');
  await page.clock.fastForward(10 * 60 * 1000);
  await page.getByRole('button', { name: '暫停', exact: true }).click();
  const before = (await stats()).focus;
  await page.clock.fastForward(60000);
  assert.equal((await stats()).focus, before);
  await page.getByRole('button', { name: '開始', exact: true }).click();
  await page.clock.fastForward(15 * 60 * 1000 + 1000);
  await page.waitForFunction(()=>document.getElementById('p3mood').dataset.visualMood==='concern');
  await has('#p3dialogue', '25 分鐘');
  await has('#stats', '已完成專注時段：1');
  assert((await stats()).focus >= 1500 && (await stats()).focus < 1502);
  await page.getByRole('button', { name: '休息模式' }).click();
  await page.getByRole('button', { name: '開始', exact: true }).click();
  const focused = (await stats()).focus;
  await page.clock.fastForward(5 * 60 * 1000 + 1000);
  assert.equal((await stats()).focus, focused);
  assert.equal((await stats()).sessions, 1);
  await has('#stats', '休息時段：1');

});
test('Notion task privacy and midnight rollover', async ({page,has,stats,login})=>{
  await login();await page.locator('#liveTasks input').first().click();await has('#notionState','已完成 2 / 2');
  assert.equal((await stats()).completed,1);
  const local=await page.evaluate(()=>JSON.stringify(localStorage));
  assert(!local.includes(fakeKey));assert(!local.includes('PRIVATE_TASK_A'));
  await page.clock.fastForward(24*60*60*1000);
  assert.equal((await stats()).date,'2026-12-26');assert.equal((await stats()).completed,0);
});
test('Phase 4 browser: private check-in, recovery, preference persistence and memory controls', async ({ page, has, login, reload }) => {
  await login();
  assert.equal(await page.locator('#p4feeling-tired').count(),0);
  assert.equal(await page.locator('#p4recovery').isChecked(), false);
  await page.locator('#p4recovery').check();
  await page.waitForFunction(()=>document.getElementById('p3mood').dataset.visualMood==='recovery');
  await has('#p4recoveryStatus', '復原模式已開啟');
  assert.equal(await page.evaluate(() => localStorage.getItem('rafayel-phase4-memory-v1')), null);
  assert.equal(await page.locator('#p4privacyNotice').isVisible(),false);
  await page.getByText('個人陪伴設定與記憶', { exact: true }).click();
  assert.equal(await page.locator('#p4privacyNotice').isVisible(),true);
  assert.equal(await page.locator('#p4style').textContent(),'傲嬌碎嘴魚');
  assert.equal(await page.locator('select:not(#weekDay):not(#p4moodChoice)').count(),0);
  assert.equal(await page.locator('#weekAdd').isVisible(),true);
  assert.equal(await page.locator('#p4routine-study').count(),0);
  assert.equal(await page.locator('#p4routine').getAttribute('data-mode'),'rest');
  assert.equal(await page.locator('#p4talk').count(),0);
  assert.equal(await page.locator('#p4dotDraft').count(),0);
  await page.locator('#p3rest').click();
  await has('#p4affinity', '尚未解鎖第一個親密牽絆');
  await has('#p4sharedStatus', '本機紀念冊另保留 1 天');
  await has('#p4sharedStatus','已同步');
  await reload();
  assert.equal(await page.locator('#p4feeling-none').count(),0);
  assert.equal(await page.locator('#p4recovery').isChecked(), false);
  assert.equal(await page.locator('#p4style').textContent(),'傲嬌碎嘴魚');
  assert.equal(await page.locator('#p4routine-study').count(),0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('rafayel-phase4-memory-v1')));
  assert.deepEqual(Object.keys(stored).sort(), ['badges','days','enabled','lastDay','style']);
  await page.getByText('個人陪伴設定與記憶', { exact: true }).click();
  await page.locator('#p4remember').uncheck();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('rafayel-phase4-memory-v1'))), { enabled:false });
});
test('Phase 6 browser mini mode, interactive portrait, accessible preferences and lock', async ({ page, has, login }) => {
  await login();
  const prior = await page.locator('#line').textContent();
  await page.locator('#p6portrait').evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}));
  const portrait = await page.locator('#p6portrait').boundingBox();
  assert(portrait);
  // Click the center of the animated portrait like a user; its 8px motion is continuous.
  await page.mouse.click(portrait.x+portrait.width/2, portrait.y+portrait.height/2);
  await page.waitForFunction(text => document.querySelector('#line').textContent !== text, prior);
  await page.locator('#p6mini').click();
  assert.equal(await page.locator('#p6mini').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#liveTasks').isVisible(),false);
  assert.equal(await page.locator('#clock').isVisible(),true);
  assert.equal(await page.locator('#p6miniLock').isVisible(),false);
  await page.locator('#p6mini').click();
  await page.locator('#lockNotion').click();
  assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),key),null);
  assert.equal(await page.locator('#unlock').isVisible(),true);
  assert.equal(await page.locator('#p6motion').count(),0);
  assert.equal(await page.locator('#p6idle').count(),0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForFunction(() => document.body.dataset.p6Motion === 'off');
  assert.equal(await page.locator('#p6portrait').evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.waitForFunction(() => document.body.dataset.p6Motion === 'on');
  await page.reload();
  assert.equal(await page.locator('body').getAttribute('data-p6-motion'),'on');
});
test('calendar navigation and mobile date details, iPad and desktop layout',async({page,has})=>{
  for(const [width,height] of [[320,740],[390,844],[768,1024],[1440,900]]){
    await page.setViewportSize({width,height});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow at '+width);
    await page.locator('#p3calendar button').first().click();
    await has('#p3dayDetail','1 日');
    await page.locator('#p3prev').click();
    await has('#p3yearSummary','11 月');
    await page.locator('#p3today').click();
    await has('#p3yearSummary','12 月');
  }
  await page.locator('#p3annualDetails summary').click();
  assert(await page.locator('#p3annual').isVisible());
});
test('annual pie keeps a 4.3% rest label inside the circle at all viewport sizes',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('rafayel-phase3-journal-v1',JSON.stringify({'2026-12-25':{visited:true,work:476,study:481,rest:43}})));
  await page.reload();
  await page.locator('#p3annualDetails summary').click();
  const labels=page.locator('#p3annualPie .p3pieLabel');
  assert.equal(await labels.count(),3);
  assert.equal(await page.locator('#p3annualPie .p3pieTiny').textContent(),'休息4.3%');
  for(const [width,height] of [[320,740],[390,844],[768,1024],[1440,900]]){
    await page.setViewportSize({width,height});
    const inside=await labels.evaluateAll(nodes=>nodes.every(label=>{
      const p=label.parentElement.getBoundingClientRect(),r=label.getBoundingClientRect();
      const radius=Math.min(p.width,p.height)/2, cx=p.left+p.width/2,cy=p.top+p.height/2;
      return [r.left,r.right].every(x=>[r.top,r.bottom].every(y=>Math.hypot(x-cx,y-cy)<=radius+1));
    }));
    assert(inside,'pie labels must be inside the circle at '+width+'px');
  }
});
test('Portrait double click opens the selected Spotify app URI; no visible music icon',async({page})=>{
  assert.equal(await page.locator('#musicToggle').count(),0);
  await page.evaluate(()=>window.addEventListener('rafayel:spotify-open',e=>{window.__spotifyOpened=e.detail.uri}));
  await page.emulateMedia({reducedMotion:'reduce'});
  const portrait=page.locator('#p6portrait');
  await portrait.click({force:true});assert.equal(await page.evaluate(()=>window.__spotifyOpened||null),null);
  await page.clock.fastForward(600);
  await portrait.dblclick({force:true});assert.equal(await page.evaluate(()=>window.__spotifyOpened),'spotify:playlist:6KaW5YgXF9Pro6G2PbABbM');
  assert.equal(await page.locator('iframe[src*="spotify"], audio').count(),0);
});
test('Private links stay hidden until authentication; compact viewport remains full',async({page,login,has})=>{
  await page.setViewportSize({width:768,height:450});assert.equal(await page.locator('body').getAttribute('data-p6-mini'),'off');
  assert.equal(await page.locator('#linkSettings').isVisible(),false);assert.equal(await page.locator('#dotLink').isVisible(),false);
  await login();await has('#linkStatus','已載入私人');assert.equal(await page.locator('#linkSettings').isVisible(),true);
  assert.equal(await page.locator('#notionUrl').inputValue(),'https://app.notion.com/p/mock-shared');
  assert.equal(await page.evaluate(()=>localStorage.getItem('rafayelNotionUrl')),null);
  await page.locator('#lockNotion').click();assert.equal(await page.locator('#notionUrl').inputValue(),'');assert.equal(await page.locator('#dotLink').isVisible(),false);
  await page.setViewportSize({width:390,height:400});assert.equal(await page.locator('body').getAttribute('data-p6-mini'),'off');await page.locator('#p6mini').click();assert.equal(await page.locator('body').getAttribute('data-p6-mini'),'on');await page.locator('#p6mini').click();assert.equal(await page.locator('body').getAttribute('data-p6-mini'),'off');
});
test('Initial unlock reveals calendar and tasks together after delayed month response',async({page,has})=>{
  let respond;await page.route(/\/calendar-month\?month=2026-12(?:&window=13)?$/,route=>{if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type','Access-Control-Allow-Methods':'GET,OPTIONS'}});respond=route;});
  await page.locator('#companionKey').fill(fakeKey);await page.locator('#unlock button').click();
  await page.waitForFunction(()=>document.querySelector('#notionState').textContent.includes('同步中'));
  for(let i=0;i<30&&!respond;i++)await new Promise(r=>setTimeout(r,30));
  assert.ok(respond);assert.equal(await page.locator('#liveTasks label').count(),0);
  assert.equal(await page.locator('#p3yearDetails').getAttribute('data-private-calendar'),null);
  await respond.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{success:true,month:'2026-12',entries:[{name:'PRIVATE_BARRIER',first:'2026-12-25',last:'2026-12-25',start:'2026-12-25',end:null,tags:['work'],icon:null}]}});
  await has('#p3calendar','PRIVATE_BARRIER');assert.equal(await page.locator('#liveTasks label').count(),2);
  assert.equal(await page.locator('#p3yearDetails').getAttribute('data-private-calendar'),'on');
});
test('Shared links and today calendar require the same key; lock removes private schedule',async({page,has,login})=>{
  assert.equal(await page.locator('#p3todayAgenda').isVisible(),false);
  await login();await has('#p3calendar','MOCK_PRIVATE_AGENDA');
  assert.equal(await page.locator('#p3todayAgenda').isVisible(),false);
  assert.equal(await page.locator('#p3calendar .p3calEntries').count(),0);
  assert.equal(await page.locator('#notionUrl').inputValue(),'https://app.notion.com/p/mock-shared');
  assert.equal(await page.locator('#dotUrl').inputValue(),'https://chatgpt.com/dots/mock-shared');
  assert.equal(await page.locator('#linkSettings').evaluate(e=>e.open),false);
  for(const [width,height] of [[375,812],[1032,1376],[1376,1032],[1440,900]]){
    await page.setViewportSize({width,height});
    assert.equal(await page.locator('body').getAttribute('data-p6-mini'),'off');
    assert.equal(await page.locator('.p3notionChip').count(),2);
    assert.equal(await page.locator('#p3calendar .p3calEntries').count(),0);
    assert.equal(await page.locator('#p3dayDetail').isVisible(),false);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    assert(await page.locator('.p3notionText').evaluateAll(els=>els.every(e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1)));
  }
  // Live-task refresh and its 15 second timer must not request or repaint the calendar.
  let calendarReads=0;page.on('request',r=>{if(r.url().includes('/calendar-month?'))calendarReads++});
  await page.locator('#refreshNotion').click();
  await has('#notionState','本分頁已記住金鑰');
  await page.clock.fastForward(180000);
  await has('#notionState','本分頁已記住金鑰');
  assert.equal(calendarReads,0);
  assert.equal(await page.locator('.p3notionChip').count(),2);
  assert.equal(await page.locator('#p3yearDetails').getAttribute('data-private-calendar'),'on');
  // The next year's holiday cards are already loaded from the initial snapshot.
  const initialReads=calendarReads;
  await page.locator('#p3next').click();await has('#p3calendar','New Year (mock)');
  await page.locator('#p3next').click();await has('#p3calendar','CNY (mock)');
  await page.locator('#p3today').click();await has('#p3calendar','MOCK_PRIVATE_AGENDA');
  assert.equal(calendarReads,initialReads);
  // A newly visited month is loaded once, returning to a viewed month makes no new request.
  await page.locator('#p3prev').click();
  await has('#p3calendar','MOCK_PRIVATE_AGENDA');
  const readBeforeReturn=calendarReads;
  await page.locator('#p3next').click();
  await has('#p3calendar','MOCK_PRIVATE_AGENDA');
  assert.equal(await page.locator('#p3yearDetails').getAttribute('data-private-calendar'),'on');
  assert.equal(await page.locator('#p3calendar .p3calEntries').count(),0);
  assert.equal(await page.locator('#unlock').isVisible(),false);
  assert.equal(calendarReads,readBeforeReturn);
  await page.locator('#lockNotion').click();
  assert.equal(await page.locator('#p3todayAgenda').isVisible(),false);
  assert.equal(await page.locator('.p3notionChip').count(),0);
  assert.equal(await page.locator('#p3todayAgendaRows li').count(),0);
  assert.equal(await page.evaluate(()=>Object.values(localStorage).some(v=>v.includes('MOCK_PRIVATE_AGENDA'))),false);
});
test('Unlock gates focus start write, deduplicates repeated starts and keeps calendar snapshot fixed',async({page,has,login})=>{
  let writes=[];page.on('request',r=>{if(r.url().endsWith('/focus-calendar')&&r.method()==='POST')writes.push(r.postDataJSON())});
  const start=page.getByRole('button',{name:'開始',exact:true});
  const reset=page.getByRole('button',{name:'重設',exact:true});
  await page.locator('#focus-rest').click();await start.click();await reset.click();assert.equal(writes.length,0);
  await login();await has('#p3calendar','MOCK_PRIVATE_AGENDA');await start.click();await has('#focusCalendarStatus','已加入許願池：休息');
  assert.deepEqual(writes,[{mode:'rest'}]);
  await reset.click();await start.click();await page.clock.fastForward(1000);assert.equal(writes.length,1);
  assert.equal(await page.locator('#p3calendar .p3notionChip').count(),3);await has('#p3calendar','休息');
  await page.locator('#lockNotion').click();await reset.click();await start.click();assert.equal(writes.length,1);
});
test('Private companion and Notion panels stay equal with expanded content on all layouts',async({page,has,login,refresh,setTasks})=>{
  const pair=page.locator('#p4NotionPair>section');assert.equal(await pair.count(),2);
  async function equal(){const a=await pair.nth(0).boundingBox(),b=await pair.nth(1).boundingBox();assert(a&&b);assert(Math.abs(a.width-b.width)<1);assert(Math.abs(a.height-b.height)<1);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
  for(const [width,height] of [[1440,900],[1032,1376],[375,812]]){await page.setViewportSize({width,height});await equal();}
  await login();await has('#p3calendar','MOCK_PRIVATE_AGENDA');
  setTasks(Array.from({length:16},(_,i)=>({id:'task-'+i,name:'Sample task '+i,checked:false})));
  await refresh();await has('#liveTasks','Sample task 15');
  for(const [width,height] of [[1440,900],[1032,1376],[375,812]]){await page.setViewportSize({width,height});await equal();}
  await pair.nth(0).locator('details').evaluate(el=>el.open=true);await equal();
  await page.locator('#lockNotion').click();await equal();
  await page.locator('#p6mini').click();assert.equal(await page.locator('#p4NotionPair').isVisible(),false);
});

test('Companion buttons use local check-in or authenticated today agenda, no private residue', async ({page,has,login,requests})=>{
  await page.locator('#p3talk').click();
  assert.equal(await page.locator('#p3talkChoices').isVisible(),true);
  await page.locator('#p3talkTired').click();
  assert.match(await page.locator('#p3dialogue').textContent(),/累了|力氣/);
  assert.equal(requests(),0);
  await login();
  await page.locator('#p3talk').click();
  await has('#p3dialogue','MOCK_PRIVATE_AGENDA');
  await has('#p3dialogue','完成 1／2 項');
  assert.equal((await page.locator('#p3dialogue').textContent()).split('\n').length,3);
  assert.equal(await page.locator('#p3dialogue').evaluate(e=>getComputedStyle(e).whiteSpace),'pre-line');
  await page.locator('#p3next').click();
  await page.locator('#p3talk').click();
  await has('#p3dialogue','MOCK_PRIVATE_AGENDA');
  await page.locator('#p4recovery').check();
  await page.locator('#p3rest').click();
  assert.equal(await page.locator('#p4recovery').isChecked(),false);
  await has('#p3dialogue','完成 1／2 項');
  assert.equal((await page.locator('#p3dialogue').textContent()).split('\n').length,3);
  await page.locator('#lockNotion').click();
  assert.doesNotMatch(await page.locator('#p3dialogue').textContent(),/MOCK_PRIVATE_AGENDA/);
  await page.locator('#p3rest').click();
  assert.doesNotMatch(await page.locator('#p3dialogue').textContent(),/MOCK_PRIVATE_AGENDA|1／2/);
});

test('Weekday task groups and explicit authenticated addition', async({page,has,login,setTasks})=>{
 setTasks([{id:'a',name:'Monday sample',checked:true,weekday:'星期一',group:'星期一'},{id:'b',name:'Friday sample',checked:false,weekday:'星期五',group:'星期五'}]);
 assert.equal(await page.locator('#weekAdd').isVisible(),false);
 await login();
 assert.equal(await page.locator('#liveTasks h4').count(),7);
 await page.locator('#weekAdd summary').click();
 await page.locator('#weekDay').selectOption({label:'星期五'});
 await page.locator('#weekTaskName').fill('Mock new task');
 await page.locator('#weekAddSubmit').click();
 await has('#weekAddStatus','已新增至 星期五');
 await has('#liveTasks','Mock new task');
 await page.locator('#weekTaskName').fill('Mock new task');
 await page.locator('#weekAddSubmit').click();
 await has('#weekAddStatus','未重複建立');
 assert.equal(await page.getByText('Mock new task',{exact:false}).count(),1);
 await page.locator('#weekTaskName').fill('Unsaved draft');
 await page.locator('#lockNotion').click();
 assert.equal(await page.locator('#weekAdd').isVisible(),false);
 assert.equal(await page.locator('#weekTaskName').inputValue(),'');
 assert.equal(await page.locator('#liveTasks input').count(),0);
});

test('Legacy private fragments discarded and never shown before unlock even in an isolated webview',async({page,requests,login,has})=>{
 await page.addInitScript(()=>{for(const method of ['getItem','setItem','removeItem']){const original=Storage.prototype[method];Storage.prototype[method]=function(key,...args){if(['rafayelNotionUrl','rafayelDotUrl'].includes(key))throw Error('mock isolated storage');return original.call(this,key,...args);};}});
 const hash=new URLSearchParams({notion:'https://app.notion.com/p/mock-private-notion',dot:'https://chatgpt.com/dots/mock-private'}).toString();
 await page.goto(page.url()+'#'+hash);await page.reload();
 assert.equal(await page.locator('#notionUrl').inputValue(),'');assert.equal(await page.locator('#dotUrl').inputValue(),'');assert.equal(await page.locator('#linkSettings').isVisible(),false);assert.equal(requests(),0);assert(!page.url().includes('#notion='));
 await login();await has('#linkStatus','已載入私人');assert.equal(await page.locator('#dotUrl').inputValue(),'https://chatgpt.com/dots/mock-shared');await page.locator('#lockNotion').click();assert.equal(await page.locator('#dotUrl').inputValue(),'');
});

test('Task subsections stay with their own checkbox and day, never create duplicates', async({page,login,setTasks,has,refresh})=>{
 setTasks([{id:'g',name:'Weekly objective',checked:false,group:'本週目標',details:[{text:'Weekly detail A',depth:0},{text:'Weekly detail B',depth:1}]},{id:'a',name:'Monday objective',checked:false,weekday:'星期一',group:'星期一',details:[{text:'Monday detail',depth:0,bold:true},{text:'<img src=x onerror=alert(1)>',depth:0}]},{id:'b',name:'Tuesday objective',checked:true,weekday:'星期二',group:'星期二'}]);
 await login();await has('#liveTasks','Monday detail');
 const goal=page.locator('#liveTasks > .weeklyGoal'),mon=page.locator('#liveTasks .weeklyTaskGroup').filter({has:page.getByRole('heading',{name:/星期一/})});
 assert.equal(await goal.locator('li').count(),2);
 assert.equal(await mon.locator('li').count(),2);
 assert.equal(await mon.getByText('Monday detail',{exact:true}).count(),1);
 assert.equal(await goal.getByText('Monday detail',{exact:true}).count(),0);
 assert.equal(await page.locator('#liveTasks input[type=checkbox]').count(),3);
 assert.equal(await mon.locator('li img').count(),0);
 await refresh();await has('#liveTasks','Monday detail');
 assert.equal(await mon.getByText('Monday detail',{exact:true}).count(),1);
 await page.locator('#lockNotion').click();assert.equal(await page.locator('#liveTasks li').count(),0);
});

test('Notion weekday cards match desktop columns and stack on narrow screens',async({page,login,setTasks})=>{
 await page.setViewportSize({width:1440,height:900});
 setTasks([{id:'g',name:'Weekly goal',checked:true,weekday:null,group:'本週目標'},{id:'a',name:'Monday task',checked:false,weekday:'星期一',group:'星期一'},{id:'b',name:'Sunday task',checked:false,weekday:'星期日',group:'星期日'}]);
 await login();
 assert.equal(await page.evaluate(()=>{const add=document.getElementById('weekAdd'),tasks=document.getElementById('liveTasks'),footer=document.getElementById('notionSyncFooter');return !!(add.compareDocumentPosition(tasks)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(tasks.compareDocumentPosition(footer)&Node.DOCUMENT_POSITION_FOLLOWING)&&footer.contains(document.getElementById('notionProgress'))}),true);
 const columns=page.locator('#liveTasks .weeklyTaskColumn');
 assert.equal(await columns.count(),2);
 assert.match(await page.locator('#liveTasks > .weeklyGoal').textContent(),/今個禮拜目標/);
 assert.doesNotMatch(await columns.nth(0).textContent(),/今個禮拜目標/);
 assert.match(await columns.nth(0).textContent(),/星期三/);
 assert.match(await columns.nth(1).textContent(),/星期四/);
 assert.match(await columns.nth(1).textContent(),/星期日/);
 assert.equal(await page.locator('#liveTasks .weeklyTaskGroup').count(),8);
 const styles=await page.locator('#liveTasks label span').evaluateAll(nodes=>nodes.map(e=>({weight:getComputedStyle(e).fontWeight,line:getComputedStyle(e).textDecorationLine})));
 assert.equal(styles.length,3);assert.ok(styles.every(s=>Number(s.weight)>=700));assert.equal(styles[0].line,'line-through');
 let a=await columns.nth(0).boundingBox(),b=await columns.nth(1).boundingBox();
 const goal=await page.locator('#liveTasks > .weeklyGoal').boundingBox();
 assert.ok(goal.y+goal.height<=a.y+2 && goal.width>=a.width+b.width && Math.abs(a.y-b.y)<2 && b.x>a.x+a.width-2 && Math.abs(a.width-b.width)<3);
 await page.setViewportSize({width:375,height:812});
 a=await columns.nth(0).boundingBox();b=await columns.nth(1).boundingBox();
 assert.ok(Math.abs(a.x-b.x)<2 && b.y>a.y+a.height-2);
 assert.equal(await page.locator('#liveTasks input').count(),3);
 assert.equal(await page.locator('#liveTasks .weeklyTaskGroup').count(),8);
 assert.equal(await page.locator('#liveTasks').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
});

test('Random activity replies and top lock-first control order',async({page,has,login})=>{
 await login();
 assert.equal(await page.evaluate(()=>!!(document.querySelector('#lockNotion').compareDocumentPosition(document.querySelector('#refreshNotion'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
 await page.evaluate(()=>{
  const date='2026-12-25',make=(name,tags)=>({name,tags,first:date,last:date,start:date,end:null,icon:null});
  window.dispatchEvent(new CustomEvent('rafayel:calendar-month',{detail:{month:'2026-12',entries:[make('Ordinary GitHub project',['GitHub']),make('Ordinary Ballet class',['Exercise']),make('Working',['working']),make('Resting',['resting']),make('Studying',['studying'])]}}));
 });
 await page.locator('#p3talk').click();
 let first=(await page.locator('#p3dialogue').textContent()).split('\n');assert.equal(first.length,3);assert.match(first[0],/Ordinary (GitHub project|Ballet class)/);
 await page.locator('#p3talk').click();
 let next=(await page.locator('#p3dialogue').textContent()).split('\n');assert.match(next[0],/Ordinary (GitHub project|Ballet class)/);assert.notEqual(first[0].includes('GitHub'),next[0].includes('GitHub'));
 await page.locator('#p3rest').click();
 const rest=(await page.locator('#p3dialogue').textContent()).split('\n');assert.equal(rest.length,3);assert.equal(rest[1].includes('GitHub'),first[0].includes('GitHub'));assert.doesNotMatch(rest[1],/Working|Resting|Studying/);
 await page.locator('#lockNotion').click();assert.doesNotMatch(await page.locator('#p3dialogue').textContent(),/Ordinary/);
});

test('Private companion time-specific original lines are stable within a period and vary on reload',async({page})=>{
 const g=()=>page.locator('#p4greeting').textContent(),d=()=>page.locator('#p4dialogue').textContent();
 const first=await g(),firstReply=await d();assert.match(first,/早安/);
 await page.clock.fastForward(60000);assert.equal(await g(),first);assert.equal(await d(),firstReply);
 await page.reload();assert.notEqual(await g(),first);assert.notEqual(await d(),firstReply);
 const second=await d();await page.clock.fastForward(2*3600000);
 assert.match(await g(),/午安/);assert.notEqual(await d(),second);
 const values=await page.evaluate(()=>Object.entries(sessionStorage).filter(([key])=>key.startsWith('rafayel-p4-')));
 assert.equal(values.length,2);assert.ok(values.every(([,v])=>/^\d$/.test(v)));
});
test('Private mood save and repeated-stress support are explicit and locked',async({page,has,login})=>{
 await page.locator('summary').filter({hasText:'個人陪伴設定與記憶'}).click();
 await page.locator('#p4moodChoice').selectOption('stress');
 assert.equal(await page.locator('#p4moodAdvice').isVisible(),false);
 assert.equal(await page.locator('#p4moodSave').isEnabled(),false);
 await login();await has('#p4moodSaveStatus','尚未授權');await page.locator('#p4moodConsent').check();await has('#p4moodSaveStatus','已授權');
 await page.locator('#p4moodChoice').selectOption('stress');await page.locator('#p4moodSave').click();
 await has('#p4moodSaveStatus','已儲存');
 await has('#p4moodAdvice','反覆記下壓力');
 await page.locator('#lockNotion').click();assert.equal(await page.locator('#p4moodChoice').evaluate(e=>e.value),'');assert.equal(await page.locator('#p4moodAdvice').isVisible(),false);
});
test('Daily mood restores after unlock and replaces saved choice',async({page,has,login})=>{
 await login();await page.locator('summary').filter({hasText:'個人陪伴設定與記憶'}).click();await has('#p4moodSaveStatus','尚未授權');await page.locator('#p4moodConsent').check();await has('#p4moodSaveStatus','已授權');
 await page.locator('#p4moodChoice').selectOption('good');await page.locator('#p4moodSave').click();await has('#p4moodSaveStatus','已儲存');
 await page.locator('#p4moodChoice').selectOption('normal');await page.locator('#p4moodSave').click();await has('#p4moodSaveStatus','僅保留最新一筆');
 await page.reload();await has('#p4moodSaveStatus','今天已記錄');assert.equal(await page.locator('#p4moodChoice').evaluate(e=>e.value),'normal');
 await page.locator('#lockNotion').click();assert.equal(await page.locator('#p4moodChoice').evaluate(e=>e.value),'');
});
test('Content Security Policy blocks injected inline scripts and retains normal controls',async({page})=>{
  await page.evaluate(()=>{const script=document.createElement('script');script.textContent='window.__companionUnsafeProbe=1';document.body.append(script);});
  assert.equal(await page.evaluate(()=>window.__companionUnsafeProbe),undefined);
  assert.equal(await page.locator('meta[http-equiv="Content-Security-Policy"]').count(),1);
  await page.getByRole('button',{name:'讀書模式'}).click();assert.equal(await page.locator('#focus-study').getAttribute('aria-pressed'),'true');
});
main().catch(error => { console.error(error); process.exitCode = 1; });
