/* Phase 4: private, browser-side companionship. Check-ins and recovery are never persisted. */
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const KEY = 'rafayel-phase4-memory-v1';
  const defaults = () => ({ enabled: true, style: 'playful', routine: 'balanced', voice: 'normal', days: 0, lastDay: '', badges: 0 });
  const allowed = { style: ['playful', 'gentle', 'concise'], routine: ['balanced', 'study', 'work', 'rest'], voice: ['normal', 'slow'] };
  const badgeTypes = { task: 1, focus: 2, rest: 4 };
  const today = () => {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  };
  let storageOK = true;
  function read() {
    let raw;
    try { raw = localStorage.getItem(KEY); } catch { storageOK = false; return defaults(); }
    try {
      const v = JSON.parse(raw || 'null');
      if (v?.enabled === false) return { ...defaults(), enabled: false };
      const result = defaults();
      for (const field of Object.keys(allowed)) if (allowed[field].includes(v?.[field])) result[field] = v[field];
      if (Number.isSafeInteger(v?.days) && v.days >= 0) result.days = Math.min(v.days, 36500);
      if (typeof v?.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.lastDay)) result.lastDay = v.lastDay;
      if (Number.isSafeInteger(v?.badges) && v.badges >= 0 && v.badges <= 7) result.badges = v.badges;
      return result;
    } catch { return defaults(); }
  }
  let memory = read();
  let feeling = '', recovery = false, quote = 0;
  const panel = document.createElement('section');
  panel.innerHTML = `<h2>🐚 私人陪伴</h2>
    <p id="p4greeting"></p>
    <p><label for="p4feeling">今天感覺如何？</label>
    <select id="p4feeling" style="padding:8px;border:1px solid #b6c6e0;border-radius:10px;color:#173b60;background:#f5f9ff;max-width:100%">
      <option value="">不想回答／清除心情</option><option value="good">還不錯</option><option value="neutral">普普通通</option><option value="tired">有點累</option><option value="stressed">壓力有點大</option>
    </select></p>
    <p id="p4dialogue" aria-live="polite"></p>
    <div><button type="button" id="p4talk">說句話</button><button type="button" id="p4speak">🔊 朗讀此句</button></div>
    <p id="p4voiceStatus" role="status"></p>
    <h3>復原模式</h3>
    <label><input type="checkbox" id="p4recovery"> 今天想放慢步調</label>
    <p id="p4recoveryStatus" role="status"></p>
    <h3>海洋紀念冊 · 親密陪伴</h3>
    <p id="p4affinity"></p><p id="p4badges"></p>
    <details><summary>個人陪伴設定與記憶</summary>
      <p><label for="p4style">對話風格</label> <select id="p4style"><option value="playful">傲嬌碎嘴魚</option><option value="gentle">溫柔陪伴</option><option value="concise">簡短鼓勵</option></select></p>
      <p><label for="p4routine">偏好的日常陪伴</label> <select id="p4routine"><option value="balanced">工作與生活平衡</option><option value="study">讀書與學習</option><option value="work">工作與專注</option><option value="rest">休息與放鬆</option></select></p>
      <p><label for="p4voice">朗讀速度</label> <select id="p4voice"><option value="normal">自然</option><option value="slow">慢一點</option></select></p>
      <p><label><input type="checkbox" id="p4remember"> 記住非敏感的偏好與紀念冊</label></p>
      <button type="button" id="p4clearMemory">清除陪伴記憶</button>
      <p id="p4memoryStatus" role="status"></p>
    </details>
    <p><small>心情與復原模式僅暫存於本頁，重新整理或鎖定即清除。選擇性保存固定偏好與紀念冊數字；不保存心情、對話、任務內容、金鑰或個人日程。不會因沒登入或休息而扣分。</small></p>`;
  id('p3mood').closest('section').after(panel);
  function setText(name, value) {
    const el = id(name);
    if (el.textContent !== value) el.textContent = value;
  }
  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(memory.enabled ? memory : { enabled: false }));
      storageOK = true;
    } catch { storageOK = false; }
    memoryStatus();
  }
  function memoryStatus() {
    setText('p4memoryStatus', !storageOK ? '瀏覽器無法儲存記憶，目前只在此頁暫存。' :
      memory.enabled ? '非敏感偏好與紀念冊會保存在此瀏覽器，可隨時清除。' : '本機記憶已停用，這一頁的互動不會保存。');
  }
  function settings() {
    id('p4style').value = memory.style;
    id('p4routine').value = memory.routine;
    id('p4voice').value = memory.voice;
    id('p4remember').checked = memory.enabled;
    memoryStatus();
  }
  function timeGreeting() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return '早安，保鏢小姐。先吃點早餐，再慢慢開始今天。';
    if (hour >= 12 && hour < 18) return '午安，保鏢小姐。忙了半天，記得留點時間給自己。';
    if (hour >= 18 && hour < 23) return '晚上好。今天辛苦啦，海風也該放慢一點了。';
    return '夜深了，保鏢小姐。把明天的事留給明天吧。';
  }
  const responses = {
    good: ['哼哼，今天心情不錯嘛！把這份好心情留一點給自己。','聽到妳今天還不錯，我也很開心。照自己的節奏來。','很棒！享受今天就好。'],
    neutral: ['普普通通也很好啊，不是每天都要有大事發生。','平凡的一天也值得好好度過。','普通的一天也很好。'],
    tired: ['都累了還硬撐？先坐下喝口水，想休息就休息，真的不用逞強。','累了就先休息。就算今天只做一點，也已經足夠。','先休息，今天不用勉強。'],
    stressed: ['保鏢小姐，先把肩膀放鬆。事情一件一件來，真的不用現在全部解決。','壓力大的時候，先照顧自己。想找信任的人聊聊也可以。','先放慢步調，挑一件小事就好。'],
    recovery: ['今天不用當超人啦。想做的話只挑一件小事，不想做也可以休息。','先把自己照顧好，允許今天簡單一點。','休息優先，其他慢慢來。']
  };
  function respond() {
    const variant = memory.style === 'gentle' ? 1 : memory.style === 'concise' ? 2 : 0;
    if (recovery) return responses.recovery[variant];
    if (feeling && responses[feeling]) return responses[feeling][variant];
    if (memory.style === 'playful' && memory.days >= 7 && quote % 3 === 2) return '送妳一片想像中的藍色海浪。今天也記得為自己留一點空間。';
    if (memory.style === 'playful' && memory.days >= 3 && quote % 3 === 1) return '這是我們的海洋小日記。平凡的一天，照樣值得紀念。';
    if (memory.days >= 1 && quote % 3 === 0 && memory.style === 'playful') return '哼，來領一朵小浪花吧。今天不用證明什麼，照妳自己的步調就好。';
    const routine = {
      balanced: ['先選一件想做的事，再安排一點自己的時間。','慢慢來，工作和生活都值得被照顧。','依自己的步調就好。'],
      study: ['今天想讀書？先挑一小段，讀得懂比讀得多重要。','挑一個小主題慢慢學，記得安排休息。','先讀一小段，再休息。'],
      work: ['先挑一件最重要的事吧，剩下的慢慢來。','專心處理眼前一件事，就已經很棒了。','先做一件小事。'],
      rest: ['今天也可以什麼都不趕。泡杯茶、聽聽海風吧。','留一段沒有任務的時間，好好休息。','給自己一點休息時間。']
    };
    return routine[memory.routine][variant];
  }
  function render() {
    setText('p4greeting', timeGreeting());
    setText('p4dialogue', respond());
    setText('p4recoveryStatus', recovery ? '復原模式已開啟：不催促完成任務。保留原本的專注計時、Notion 同步與統計。若需要，請自行暫停計時。' :
      ['tired','stressed'].includes(feeling) ? '如果今天需要喘口氣，可以自行開啟復原模式。' : '想休息時，可以隨時開啟。');
    const level = memory.days >= 7 ? '星海收藏' : memory.days >= 3 ? '海風紀念' : memory.days >= 1 ? '小浪花' : '初見海洋';
    setText('p4affinity', level + ' · 累計陪伴紀念日 ' + memory.days + ' 天（不必連續；不會扣分）');
    const badges = Object.entries({ task:'完成一件小事',focus:'完成專注時段',rest:'給自己休息' })
      .filter(([key]) => memory.badges & badgeTypes[key]).map(([, label])=>'🐚 '+label);
    setText('p4badges', badges.length ? badges.join(' · ') : '紀念冊目前沒有收藏。休息和小小的進步都值得紀念。');
  }
  function mergeActivity() {
    if (!memory.enabled) return;
    const saved = read();
    if (!saved.enabled) { memory = saved; settings(); return; }
    memory.days = Math.max(memory.days, saved.days);
    if (saved.lastDay > memory.lastDay) memory.lastDay = saved.lastDay;
    memory.badges |= saved.badges;
  }
  function rememberVisit(type) {
    mergeActivity();
    const date = today();
    if (date > memory.lastDay) {
      memory.days = Math.min(36500, memory.days + 1);
      memory.lastDay = date;
    }
    if (badgeTypes[type]) memory.badges |= badgeTypes[type];
    if (memory.enabled) persist();
  }
  function setRecovery(value) {
    recovery = value === true;
    id('p4recovery').checked = recovery;
    window.dispatchEvent(new CustomEvent('rafayel:recovery', { detail: { enabled: recovery } }));
    render();
  }
  id('p4feeling').onchange = () => {
    const value = id('p4feeling').value;
    feeling = ['good','neutral','tired','stressed'].includes(value) ? value : '';
    render();
  };
  id('p4talk').onclick = () => { rememberVisit(); quote++; render(); };
  id('p4recovery').onchange = () => setRecovery(id('p4recovery').checked);
  id('p4speak').onclick = () => {
    const synth = window.speechSynthesis;
    const Utterance = window.SpeechSynthesisUtterance;
    if (!synth || !Utterance) { setText('p4voiceStatus','此瀏覽器不支援語音朗讀。文字陪伴仍可使用。'); return; }
    try {
      const voices = synth.getVoices().filter(v => v.localService === true);
      const voice = voices.find(v => /^zh[-_]tw$/i.test(v.lang)) || voices.find(v => /^zh[-_]hant(?:[-_].*)?$/i.test(v.lang)) || voices.find(v => /^zh[-_]hk$/i.test(v.lang));
      if (!voice) { setText('p4voiceStatus','目前沒有可用的本機繁體中文語音。請安裝系統語音後再試；不會改用網路語音。'); return; }
      const utterance = new Utterance(id('p4dialogue').textContent);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = memory.voice === 'slow' ? .82 : .95;
      utterance.onend = () => setText('p4voiceStatus','');
      utterance.onerror = () => setText('p4voiceStatus','語音目前無法播放，文字陪伴仍可使用。');
      synth.cancel();
      synth.speak(utterance);
      setText('p4voiceStatus','正在使用裝置本機語音朗讀。');
    } catch { setText('p4voiceStatus','語音目前無法播放，文字陪伴仍可使用。'); }
  };
  for (const [name, field] of [['p4style','style'],['p4routine','routine'],['p4voice','voice']]) {
    id(name).onchange = () => {
      const value = id(name).value;
      if (allowed[field].includes(value)) {
        memory[field] = value;
        if (memory.enabled) persist();
      }
      render();
    };
  }
  id('p4remember').onchange = () => {
    const enabled = id('p4remember').checked;
    if (!enabled) memory = { ...defaults(), enabled: false };
    else memory.enabled = true;
    persist(); settings(); render();
  };
  id('p4clearMemory').onclick = () => {
    const enabled = memory.enabled;
    memory = { ...defaults(), enabled };
    try {
      if (enabled) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ enabled: false }));
      storageOK = true;
    } catch { storageOK = false; }
    settings(); render();
    setText('p4memoryStatus',storageOK ? '已清除陪伴偏好與紀念冊。' : '此頁已清除，但瀏覽器未能清除本機記憶。');
  };
  window.addEventListener('rafayel:celebration', () => { rememberVisit('task'); render(); });
  window.addEventListener('rafayel:focus', event => {
    if (event.detail?.action !== 'finish') return;
    if (['work','study'].includes(event.detail.mode)) rememberVisit('focus');
    render();
  });
  window.addEventListener('rafayel:rested', () => { rememberVisit('rest'); render(); });
  window.addEventListener('rafayel:locked', () => {
    feeling = ''; id('p4feeling').value = '';
    if (recovery) setRecovery(false); else render();
    try { window.speechSynthesis?.cancel(); } catch {}
    setText('p4voiceStatus','');
  });
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== null) return;
    memory = read(); settings(); render();
  });
  setInterval(() => setText('p4greeting',timeGreeting()), 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setText('p4greeting',timeGreeting()); });
  settings(); render();
})();
