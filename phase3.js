/* Browser-only companion. No task content, IDs, credentials or dialogue are persisted here. */
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const STORAGE = 'rafayel-phase3-stats-v1';
  const REMINDER_SECONDS = 25 * 60;
  const day = (time = Date.now()) => {
    const d = new Date(time);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  };
  const midnight = time => {
    const d = new Date(time);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  };
  const safeNumber = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
  const empty = (date = day()) => ({ date, completed: 0, focus: 0, sessions: 0 });
  let storageAvailable = true;
  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE);
      let saved;
      try { saved = JSON.parse(raw || 'null'); } catch { return empty(); }
      if (saved?.date === day()) {
        // Retain the previous Phase 3 version's daily totals.
        return { date: day(), completed: Math.floor(safeNumber(saved.completed)), focus: safeNumber(saved.focus), sessions: Math.floor(safeNumber(saved.sessions)) };
      }
    } catch { storageAvailable = false; }
    return empty();
  }
  let stats = loadStats();
  let previous = null, current = null, syncState = 'unknown';
  let active = null, elapsed = 0, reminded = false, recovery = false;

  const panel = document.createElement('section');
  panel.innerHTML = '<h2>🐟 海洋陪伴日誌</h2><p id="p3mood" role="status"></p><p id="p3dialogue" aria-live="polite"></p><p id="p3summary"></p><button type="button" id="p3talk">聊聊今天</button><button type="button" id="p3rest">我休息好了</button><button type="button" id="p3clear">清除今日統計</button><p><small id="p3privacy">僅在此瀏覽器保存今日日期、任務完成次數、專注秒數與完成的專注時段。不保存 Notion 任務名稱、識別碼、對話或金鑰。統計以本頁觀察到的活動為準；背景播放中的專注計時也會計入。</small></p>';
  id('clock').closest('section').after(panel);

  function setText(name, value) {
    const output = id(name);
    if (output.textContent !== value) output.textContent = value;
  }
  function message(text) { setText('p3dialogue', text); }
  function persist() {
    try { localStorage.setItem(STORAGE, JSON.stringify(stats)); storageAvailable = true; }
    catch { storageAvailable = false; }
  }
  function rollover(now = Date.now()) {
    if (stats.date !== day(now)) {
      stats = empty(day(now));
      // An overnight snapshot comparison could attribute yesterday's changes to today.
      previous = null;
      persist();
      return true;
    }
    return false;
  }
  function mood() {
    if (recovery) return '陪妳慢慢來 🫧';
    if (reminded) return '關心妳 💜';
    if (active?.mode === 'rest') return '陪妳休息 🫧';
    if (active) return '專心陪伴 🌊';
    if (current?.total && current.completed === current.total) return '得意洋洋 ✨';
    if (current?.completed > 0 || stats.completed > 0 || stats.sessions > 0) return '替妳開心 ✨';
    return '悠閒陪伴 🐟';
  }
  function paint() {
    const moodText = mood();
    setText('p3mood', '傲嬌碎嘴魚的心情：' + moodText);
    const visual = ({ '陪妳慢慢來 🫧':'recovery', '關心妳 💜':'concern', '陪妳休息 🫧':'rest', '專心陪伴 🌊':'focus', '得意洋洋 ✨':'proud', '替妳開心 ✨':'happy', '悠閒陪伴 🐟':'idle' })[moodText] || 'idle';
    if (id('p3mood').dataset.visualMood !== visual) {
      id('p3mood').dataset.visualMood = visual;
      window.dispatchEvent(new CustomEvent('rafayel:visual-mood', { detail: { mood: visual, label: moodText } }));
    }
    const progress = current ? ' · Notion 進度 ' + current.completed + '/' + current.total
      : syncState === 'failed' ? ' · Notion 暫未更新' : '';
    setText('p3summary', '今日觀察到的任務完成次數：' + stats.completed + ' · 專注 ' +
      Math.floor(stats.focus / 60) + ' 分鐘 · 完成專注時段：' + stats.sessions + progress);
    if (!storageAvailable) setText('p3privacy', '瀏覽器目前無法保存統計，僅於此頁暫存。不保存 Notion 任務內容或金鑰。');
    else setText('p3privacy', '僅在此瀏覽器保存今日日期、任務完成次數、專注秒數與完成的專注時段。不保存 Notion 任務名稱、識別碼、對話或金鑰。統計以本頁觀察到的活動為準；背景執行的專注計時也會計入。');
  }
  function contextual() {
    if (recovery) return '保鏢小姐，今天先把自己照顧好。想休息就休息，任務不必急著完成。';
    if (reminded) return '保鏢小姐，先喝水、伸伸懶腰吧。海又不會跑掉。';
    if (syncState === 'failed') return 'Notion 暫時沒有更新成功。別急，等連線恢復再看進度吧。';
    if (!current) return '今天想做什麼？挑件小事慢慢來，我陪妳。';
    if (!current.total) return '清單空空的，正好留點時間給自己。';
    if (current.completed === current.total) return '全部完成啦？哼，不愧是我的保鏢小姐！今天可以安心歇歇了。';
    if (!current.completed) return '還有 ' + current.total + ' 項任務呢。先挑最重要的一件，別急著全做完。';
    return '已經完成 ' + current.completed + ' 項，還有 ' + (current.total - current.completed) + ' 項。照妳自己的步調來就好。';
  }
  function talk() { message(contextual()); }
  function celebrate(count) {
    stats.completed += count;
    persist();
    message(recovery ? '做了一點就很棒啦。不用再多做什麼，休息也值得肯定。' : reminded
      ? '又完成 ' + count + ' 項！做得很好，現在真的該休息一下啦。'
      : '哼哼，又完成 ' + count + ' 項任務！今天的努力值得一朵小浪花。');
    window.dispatchEvent(new Event('rafayel:celebration'));
  }

  // Compare only successive, authenticated snapshots in memory. Initial loads,
  // repeated refreshes, and newly appearing checked tasks are not completions.
  window.addEventListener('rafayel:tasks', event => {
    rollover();
    const tasks = event.detail?.tasks;
    if (!Array.isArray(tasks)) return;
    const next = new Map(tasks.filter(t => t && typeof t.id === 'string').map(t => [t.id, t.checked === true]));
    let added = 0;
    if (previous) for (const [key, checked] of next) {
      if (checked && previous.get(key) === false) added++;
    }
    const nextProgress = { total: next.size, completed: [...next.values()].filter(Boolean).length };
    const changed = !current || current.total !== nextProgress.total || current.completed !== nextProgress.completed;
    previous = next;
    current = nextProgress;
    syncState = 'connected';
    if (added) celebrate(added);
    else if (changed) talk();
    paint();
  });
  window.addEventListener('rafayel:sync-failed', () => {
    rollover();
    // A read/PATCH error does not prove the task list is current. Keep only the
    // in-memory baseline to observe confirmed changes after a successful retry.
    current = null;
    syncState = 'failed';
    talk();
    paint();
  });
  window.addEventListener('rafayel:locked', () => {
    rollover();
    previous = null;
    current = null;
    syncState = 'locked';
    message('陪伴已鎖定。想聊天的時候，我就在這裡。');
    paint();
  });
  window.addEventListener('rafayel:recovery', event => {
    recovery = event.detail?.enabled === true;
    if (syncState !== 'locked') talk();
    paint();
  });
  window.addEventListener('rafayel:local-completed', () => {
    rollover();
    celebrate(1);
    paint();
  });

  // The original countdown uses an absolute deadline. Measure elapsed wall time
  // within its active segment instead of counting setInterval callbacks.
  function advance(now = Date.now()) {
    rollover(now);
    if (!active || active.mode === 'rest') return;
    const until = Math.min(now, active.end);
    if (until <= active.last) return;
    const seconds = (until - active.last) / 1000;
    elapsed += seconds;
    // Attribute only today's portion of a session that crosses local midnight.
    stats.focus += Math.max(0, until - Math.max(active.last, midnight(now))) / 1000;
    active.last = until;
    persist();
    if (!reminded && elapsed >= REMINDER_SECONDS - 0.001) {
      reminded = true;
      message('保鏢小姐，已經專注 25 分鐘啦。喝水、伸懶腰，休息五分鐘吧。');
    }
  }
  function rested() {
    elapsed = 0;
    reminded = false;
    message('休息好了？那就照妳自己的步調來。');
    window.dispatchEvent(new Event('rafayel:rested'));
  }
  window.addEventListener('rafayel:focus', event => {
    const { action, mode, end, startedAt } = event.detail;
    const now = Date.now();
    advance(now);
    if (action === 'start') {
      active = { mode, end, last: startedAt };
    } else if (action === 'finish') {
      if (active?.mode === 'rest') rested();
      else if (active) {
        stats.sessions++;
        persist();
        if (!reminded) message('一個專注時段完成啦！記得給自己一點喘息的時間。');
      }
      active = null;
    } else if (action === 'stop' || action === 'mode') {
      active = null;
    }
    paint();
  });
  id('p3talk').onclick = () => { advance(); talk(); paint(); };
  id('p3rest').onclick = () => { advance(); rested(); paint(); };
  id('p3clear').onclick = () => {
    advance();
    stats = empty();
    persist();
    paint();
  };
  // Flush on navigation and catch up after timer throttling or page visibility changes.
  window.addEventListener('pagehide', () => { advance(); });
  document.addEventListener('visibilitychange', () => { advance(); paint(); });
  setInterval(() => { advance(); paint(); }, 1000);
  talk();
  paint();
})();
