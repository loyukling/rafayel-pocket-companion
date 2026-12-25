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
      await page.route(endpoint, async route => {
        const request = route.request();
        const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,content-type', 'Access-Control-Allow-Methods': 'GET,PATCH,OPTIONS' };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
        requests++;
        assert.equal(request.headers().authorization, 'Bearer ' + fakeKey);
        if (status !== 200) return route.fulfill({ status, headers, json: { success: false, error: 'mock error' } });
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
  await has('#p3dialogue', '已經完成 1 項');
  await has('#p3summary', 'Notion 進度 1/2');
  await reload(); await reload(); await refresh();
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), fakeKey);
  assert.equal(await page.locator('#unlock').isHidden(), true);
  assert.equal(await page.locator('#liveTasks input').count(), 2);
  assert.equal((await stats())?.completed || 0, 0);
  await has('#p3dialogue', '已經完成 1 項');
});
test('confirmed PATCH and automatic refresh celebrate only observed transitions', async ({ page, has, stats, login, reload, refresh, setTasks, patches }) => {
  await login();
  await page.locator('#liveTasks input').first().check();
  await has('#p3dialogue', '又完成 1 項');
  await has('#p3mood', '得意洋洋');
  assert.equal(patches(), 1);
  assert.equal((await stats()).completed, 1);
  await refresh(); await reload();
  assert.equal((await stats()).completed, 1);
  setTasks([{ id: 'a', name: 'PRIVATE_TASK_A', checked: true }, { id: 'b', name: 'PRIVATE_TASK_B', checked: false }, { id: 'c', name: 'new checked', checked: true }]);
  await page.clock.fastForward(15000);
  await has('#p3summary', 'Notion 進度 2/3');
  assert.equal((await stats()).completed, 1);
  setTasks([{ id: 'a', name: 'PRIVATE_TASK_A', checked: true }, { id: 'b', name: 'PRIVATE_TASK_B', checked: true }, { id: 'c', name: 'new checked', checked: true }]);
  await page.clock.fastForward(15000);
  await has('#p3summary', 'Notion 進度 3/3');
  assert.equal((await stats()).completed, 2);
});
test('failed sync is marked stale, 401/403 and manual lock clear session and Notion context', async ({ page, has, login, refresh, setStatus }) => {
  await login();
  setStatus(500); await refresh();
  await has('#p3summary', 'Notion 暫未更新');
  assert.equal(await page.locator('#liveTasks input').count(), 0);
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), fakeKey);
  setStatus(200); await refresh(); await has('#p3summary', 'Notion 進度 1/2');
  setStatus(401); await refresh(); await has('#notionState', '驗證失敗');
  assert.equal(await page.evaluate(k => sessionStorage.getItem(k), key), null);
  assert.equal(await page.locator('#unlock').isVisible(), true);
  assert(!((await page.locator('#p3summary').textContent()).includes('Notion 進度')));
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
  await has('#p3mood', '專心陪伴');
  await page.clock.fastForward(10 * 60 * 1000);
  await page.getByRole('button', { name: '暫停', exact: true }).click();
  const before = (await stats()).focus;
  await page.clock.fastForward(60000);
  assert.equal((await stats()).focus, before);
  await page.getByRole('button', { name: '開始', exact: true }).click();
  await page.clock.fastForward(15 * 60 * 1000 + 1000);
  await has('#p3mood', '關心妳');
  await has('#p3dialogue', '25 分鐘');
  await has('#p3summary', '完成專注時段：1');
  assert((await stats()).focus >= 1500 && (await stats()).focus < 1502);
  await page.getByRole('button', { name: '休息模式' }).click();
  await page.getByRole('button', { name: '開始', exact: true }).click();
  const focused = (await stats()).focus;
  await page.clock.fastForward(5 * 60 * 1000 + 1000);
  assert.equal((await stats()).focus, focused);
  assert.equal((await stats()).sessions, 1);
  await has('#p3dialogue', '休息好了');
  await has('#p3mood', '替妳開心');
});
test('local task completion, privacy, clear and midnight rollover', async ({ page, has, stats, login }) => {
  await login();
  await page.locator('#task').fill('PRIVATE_LOCAL_TASK');
  await page.locator('#taskform button').click();
  await page.locator('#tasks input').check();
  await has('#p3dialogue', '又完成 1 項');
  const saved = await stats();
  assert.deepEqual(Object.keys(saved).sort(), ['completed','date','focus','sessions']);
  assert.equal(saved.completed, 1);
  assert(!JSON.stringify(saved).includes('PRIVATE'));
  const local = await page.evaluate(() => JSON.stringify(localStorage));
  assert(!local.includes(fakeKey));
  assert(!local.includes('PRIVATE_TASK_A'));
  await page.locator('#p3clear').click();
  assert.equal((await stats()).completed, 0);
  await page.locator('#tasks input').uncheck();
  await page.locator('#tasks input').check();
  assert.equal((await stats()).completed, 1);
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await has('#p3summary', '完成次數：0');
  assert.equal((await stats()).date, '2026-12-26');
  await page.locator('#p3rest').click();
  await has('#p3dialogue', '休息好了');
});
test('Phase 4 browser: private check-in, recovery, preference persistence and memory controls', async ({ page, has, login, reload }) => {
  await login();
  await page.locator('#p4feeling-tired').click();
  assert.equal(await page.locator('#p4feeling-tired').getAttribute('aria-pressed'),'true');
  await has('#p4dialogue', '不用逞強');
  assert.equal(await page.locator('#p4recovery').isChecked(), false);
  await page.locator('#p4recovery').check();
  await has('#p3mood', '陪妳慢慢來');
  await has('#p4recoveryStatus', '復原模式已開啟');
  assert.equal(await page.evaluate(() => localStorage.getItem('rafayel-phase4-memory-v1')), null);
  assert.equal(await page.locator('#p4privacyNotice').isVisible(),false);
  await page.getByText('個人陪伴設定與記憶', { exact: true }).click();
  assert.equal(await page.locator('#p4privacyNotice').isVisible(),true);
  assert.equal(await page.locator('#p4style').innerText(),'傲嬌碎嘴魚');
  assert.equal(await page.locator('select').count(),0);
  assert.equal(await page.locator('#p4routine-study').count(),0);
  assert.equal(await page.locator('#p4routine').getAttribute('data-mode'),'rest');
  assert.equal(await page.locator('#p4talk').count(),0);
  assert.equal(await page.locator('#p4dotDraft').count(),1);
  await page.locator('#p3rest').click();
  await has('#p4affinity', '1 天');
  await reload();
  assert.equal(await page.locator('#p4feeling-none').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#p4recovery').isChecked(), false);
  assert.equal(await page.locator('#p4style').innerText(),'傲嬌碎嘴魚');
  assert.equal(await page.locator('#p4routine-study').count(),0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('rafayel-phase4-memory-v1')));
  assert.deepEqual(Object.keys(stored).sort(), ['badges','days','enabled','lastDay','style']);
  await page.getByText('個人陪伴設定與記憶', { exact: true }).click();
  await page.locator('#p4remember').uncheck();
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('rafayel-phase4-memory-v1'))), { enabled:false });
});
test('Phase 6 browser mini mode, interactive portrait, accessible preferences and lock', async ({ page, has, login }) => {
  await login();
  await page.locator('#p6portrait').click();
  assert.notEqual(await page.locator('#line').innerText(),'早安，保鏢小姐。今天的任務都幫妳準備好了!');
  await page.locator('#p6mini').click();
  assert.equal(await page.locator('#p6mini').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#liveTasks').isVisible(),false);
  assert.equal(await page.locator('#clock').isVisible(),true);
  await page.locator('#p6miniLock').click();
  assert.equal(await page.evaluate(k=>sessionStorage.getItem(k),key),null);
  await page.locator('#p6mini').click();
  assert.equal(await page.locator('#unlock').isVisible(),true);
  assert.equal(await page.locator('#p6motion').count(),0);
  assert.equal(await page.locator('#p6idle').count(),0);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('body').getAttribute('data-p6-motion'),'off');
  await page.emulateMedia({reducedMotion:'no-preference'});
  assert.equal(await page.locator('body').getAttribute('data-p6-motion'),'on');
  await page.reload();
  assert.equal(await page.locator('body').getAttribute('data-p6-motion'),'on');
});
main().catch(error => { console.error(error); process.exitCode = 1; });
