/* Phase 4: private, browser-side companionship. Check-ins and recovery are never persisted. */
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const KEY = 'rafayel-phase4-memory-v1';
  const defaults = () => ({ enabled: true, style: 'playful', days: 0, lastDay: '', badges: 0 });
  const feelings = [['none','不想回答／清除心情'],['good','還不錯'],['neutral','普普通通'],['tired','有點累'],['stressed','壓力有點大']];
  const routines = { balanced:'工作與生活平衡', study:'讀書與學習', work:'工作與專注', rest:'休息與放鬆' };
  const choiceButtons = (prefix, options) => options.map(([value, label]) =>
    `<button type="button" id="${prefix}-${value}" aria-pressed="false">${label}</button>`).join('');
  function choiceState(prefix, options, selected) {
    for (const [value] of options) id(prefix + '-' + value).setAttribute('aria-pressed', String(value === selected));
  }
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
      const result = defaults();
      if (v?.enabled === false) result.enabled = false;
      else {
        if (Number.isSafeInteger(v?.days) && v.days >= 0) result.days = Math.min(v.days, 36500);
        if (typeof v?.lastDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.lastDay)) result.lastDay = v.lastDay;
        if (Number.isSafeInteger(v?.badges) && v.badges >= 0 && v.badges <= 7) result.badges = v.badges;
      }
      // Retire manual routine and voice preferences; preserve the fixed style and scrapbook.
      if (v && (Object.prototype.hasOwnProperty.call(v, 'voice') || Object.prototype.hasOwnProperty.call(v, 'routine') || (v.enabled !== false && v.style !== 'playful'))) {
        try { localStorage.setItem(KEY, JSON.stringify(result.enabled ? result : { enabled: false })); }
        catch { storageOK = false; }
      }
      return result;
    } catch { return defaults(); }
  }
  let memory = read();
  let feeling = '', recovery = false, quote = 0;
  let focusIntent = '', afterFocus = false, taskState = 'unknown', adaptiveMode = 'balanced';
  const panel = document.createElement('section');
  panel.innerHTML = `<h2>🐚 私人陪伴</h2>
    <p id="p4greeting"></p>
    <p id="p4feelingLabel">今天感覺如何？</p>
    <div id="p4feeling" class="p4choices" role="group" aria-labelledby="p4feelingLabel">${choiceButtons('p4feeling', feelings)}</div>
    <p id="p4dialogue" aria-live="polite"></p>
    <div><button type="button" id="p4talk">聽他說句話</button></div>
    <div id="p4dotChat">
      <label for="p4dotDraft">說句話</label>
      <textarea id="p4dotDraft" rows="3" maxlength="4000" autocomplete="off" spellcheck="false" placeholder="保鏢小姐，今天想跟我說什麼？"></textarea>
      <button type="button" id="p4dotSend">複製並開啟傲嬌碎嘴魚 ↗</button>
      <p id="p4dotStatus" role="status"></p>
      <small>複製文字及記憶請求，到 Dot 對話貼上並送出。Dot 可保留適合的非敏感資訊；此頁不會自動送出或保存草稿。請勿輸入金鑰或機密。</small>
    </div>
    <h3>復原模式</h3>
    <label><input type="checkbox" id="p4recovery"> 今天想放慢步調</label>
    <p id="p4recoveryStatus" role="status"></p>
    <h3>海洋紀念冊 · 親密陪伴</h3>
    <p id="p4affinity"></p><p id="p4badges"></p>
    <details><summary>個人陪伴設定與記憶</summary>
      <p>對話風格：<strong id="p4style">傲嬌碎嘴魚</strong></p>
      <p>自動日常陪伴：<strong id="p4routine"></strong></p>
      <p id="p4routineReason" role="status"></p>
      <p><small id="p4aiStatus" role="status"></small></p>
      <button type="button" id="p4aiEnable" hidden>啟用裝置 AI（可能需要下載模型）</button>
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
    setText('p4style', '傲嬌碎嘴魚');
    id('p4remember').checked = memory.enabled;
    memoryStatus();
  }
  // Local context is authoritative for explicit activity and rest. The model may only
  // classify ambiguous idle situations, with no task titles, IDs, keys, or feelings.
  function contextMode() {
    const hour = new Date().getHours();
    const mood = id('p3mood').dataset.visualMood;
    if (recovery || ['tired','stressed'].includes(feeling)) return {mode:'rest', reason:'依妳的休息需求調整'};
    if (afterFocus || ['concern','rest'].includes(mood) || focusIntent === 'rest') return {mode:'rest', reason:'現在適合喘口氣'};
    if (focusIntent === 'study') return {mode:'study', reason:'依讀書模式調整'};
    if (focusIntent === 'work') return {mode:'work', reason:'依工作模式調整'};
    if (taskState === 'complete') return {mode:'rest', reason:'目前 Notion 任務皆已完成'};
    if (hour >= 23 || hour < 6) return {mode:'rest', reason:'夜深了，先留點時間給自己'};
    const period = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
    return {mode:'balanced', reason:'依目前時段與任務狀態自動調整', key:period+'|'+taskState, period, tasks:taskState};
  }
  const model = window.LanguageModel;
  const modelOptions = {
    expectedInputs:[{type:'text',languages:['en']}],
    expectedOutputs:[{type:'text',languages:['en']}]
  };
  let availability = model?.availability && model?.create ? 'checking' : 'unavailable';
  let request = null, requestKey = '', attempted = false, suggestion = '', modelFailed = false;
  let download = null, progress = '', dialogueBusy = null;
  function cancelRequest() {
    if (request) { request.abort(); request = null; }
  }
  function paintModelStatus() {
    const button = id('p4aiEnable');
    button.hidden = !download && availability !== 'downloadable' && availability !== 'downloading';
    setText('p4aiEnable', download ? '取消啟用裝置 AI' : '啟用裝置 AI（可能需要下載模型）');
    const text = download ? '裝置 AI 準備中' + progress + '；仍可自動陪伴。' :
      availability === 'available' ? (modelFailed ? '裝置 AI 暫時無法判斷，已使用本機規則。' : '裝置 AI 可用：情境不明確時在本機判斷，並選擇合適的文字回應。') :
      availability === 'checking' ? '正在確認裝置 AI；先使用本機規則。' :
      ['downloadable','downloading'].includes(availability) ? '本機規則已啟用；如需裝置 AI，可選擇下載模型。' :
      '此裝置不支援或尚未提供裝置 AI；使用本機規則自動陪伴。';
    setText('p4aiStatus', text);
  }
  async function checkModel() {
    if (!model?.availability || !model?.create) return;
    try {
      const status = await model.availability(modelOptions);
      availability = ['available','downloadable','downloading'].includes(status) ? status : 'unavailable';
    } catch { availability = 'unavailable'; }
    render();
  }
  async function classify(context) {
    const key = context.key;
    const controller = new AbortController();
    request = controller;
    let session;
    try {
      // The only inputs are enumerated time period and coarse task status.
      // The response is restricted and validated; the model has no tools or network access.
      const candidates = context.tasks === 'pending' ? ['balanced','work','rest'] : ['balanced','rest'];
      session = await model.create({...modelOptions, signal:controller.signal});
      if (controller.signal.aborted) return;
      const result = await session.prompt(
        'Choose a supportive companion mode from '+candidates.join(', ')+'. Time period: '+context.period+
        '. Task status: '+context.tasks+'. There is no active focus timer. Do not infer emotions. Prefer balanced unless rest or focus support clearly fits; never pressure the user. Output a JSON string.',
        {responseConstraint:{type:'string',enum:candidates},signal:controller.signal});
      if (controller.signal.aborted || request !== controller || requestKey !== key) return;
      const value = JSON.parse(result);
      if (!candidates.includes(value)) throw Error('Unexpected mode');
      suggestion = value;
      modelFailed = false;
      render();
    } catch {
      if (!controller.signal.aborted && request === controller) { modelFailed = true; render(); }
    } finally {
      try { session?.destroy(); } catch {}
      if (request === controller) request = null;
    }
  }
  function updateRoutine() {
    const context = contextMode();
    const key = context.key || '';
    if (key !== requestKey) {
      cancelRequest();
      requestKey = key; attempted = false; suggestion = ''; modelFailed = false;
    }
    adaptiveMode = key && suggestion ? suggestion : context.mode;
    setText('p4routine', routines[adaptiveMode]);
    id('p4routine').dataset.mode = adaptiveMode;
    setText('p4routineReason', key && suggestion ? '依裝置 AI 判斷（僅限本機情境）' : context.reason);
    paintModelStatus();
    if (key && !document.hidden && availability === 'available' && !attempted && !dialogueBusy) {
      attempted = true;
      void classify(context);
    }
  }
  id('p4aiEnable').onclick = async () => {
    if (download) { download.abort(); return; }
    if (!['downloadable','downloading'].includes(availability) || !model?.create) return;
    // Only a user click can initiate a potentially large model download.
    const controller = new AbortController();
    download = controller; progress = ''; paintModelStatus();
    let session;
    try {
      session = await model.create({...modelOptions,signal:controller.signal,monitor(m) {
        m.addEventListener('downloadprogress', event => {
          if (download !== controller || controller.signal.aborted) return;
          if (Number.isFinite(event.loaded)) progress = ' ' + Math.round(Math.max(0,Math.min(1,event.loaded))*100) + '%';
          paintModelStatus();
        });
      }});
      if (!controller.signal.aborted) { availability = 'available'; attempted = false; }
    } catch {} finally {
      try { session?.destroy(); } catch {}
      if (download === controller) { download = null; progress = ''; }
      render();
      void checkModel();
    }
  };
  // Original Traditional Chinese messages in a fixed, privacy-conscious personality.
  // The English tags let the optional on-device model select a response without
  // requiring Chinese-generation support or exposing any private user input.
  const visualLines = {
    tap: [
      ['playful greeting','怎麼，又戳我啦？好吧，給妳一點海風當獎勵。'],
      ['gentle presence','保鏢小姐，忙妳的就好。想聊兩句再來找我。'],
      ['sea imagery','剛剛好像有一朵浪花在招手。分妳一半好心情。'],
      ['light teasing','哼，今天也記得給自己留點時間，可別連休息都排成任務。'],
      ['warm check-in','嘿，停一下看看窗外吧。世界不只剩下待辦清單。']
    ],
    idle: [
      ['quiet hydration','保鏢小姐，記得喝點水。不急，照自己的步調就好。'],
      ['sea imagery','今天的海風很舒服。先把肩膀放鬆一下吧。'],
      ['warm companionship','這裡安安靜靜的，正好適合留點時間給自己。'],
      ['playful encouragement','哼，忙碌也有休息時間的名額，記得替自己留一個。'],
      ['brief encouragement','不用每一刻都很有效率。平凡的一刻也值得好好過。'],
      ['light teasing','保鏢小姐，眼睛離開螢幕一下吧。海風又不會跑掉。']
    ],
    study: [
      ['gentle learning','保鏢小姐，先讀懂眼前一小段，其他的慢慢來。'],
      ['playful study','哼，書本不會跑掉的。想清楚再往下讀，才是妳的本事。'],
      ['quiet encouragement','遇到難題就停一下，換個角度想。一步一步也算進步。'],
      ['restful learning','讀書讀累了就眨眨眼。今天學到一點新東西就很棒啦。']
    ],
    work: [
      ['single task','先處理眼前那一件就好，別讓整張清單擠進腦袋。'],
      ['playful work','保鏢小姐，工作歸工作，喝水可不准忘記。'],
      ['gentle presence','照妳自己的節奏做，不需要把每件事都一次做到完美。'],
      ['warm encouragement','有一點進展也值得肯定。做完一小步，再想下一步。']
    ],
    rest: [
      ['soothing sea','把那些待辦清單先放一邊吧。想像一下海浪慢慢退去。'],
      ['playful rest','哼，休息也算正經事。今天不用再給自己加任務。'],
      ['quiet rest','伸伸肩膀，喝口水。什麼都不用急著決定。'],
      ['gentle evening','今晚的海風應該很涼。先留點時間，好好照顧自己。'],
      ['warm freedom','想安靜就安靜一下吧，休息不用找藉口。']
    ],
    comfort: [
      ['warm comfort','保鏢小姐，累了就先靠在椅背上，慢慢呼吸。不必強撐。'],
      ['gentle reassurance','今天做不到的事，可以留給明天。妳不需要證明自己才值得休息。'],
      ['playful comfort','哼，又把責任全攬到自己身上了？先放鬆肩膀，好嗎？'],
      ['calm companionship','我可以陪妳說兩句。也可以先去找信任的人聊聊，不用自己扛。'],
      ['sea imagery','把煩心事想成一朵浪花，先讓它飄過去。今天照顧好自己就好。']
    ],
    celebrate: [
      ['warm progress','又往前走了一小步，值得給自己一朵浪花。'],
      ['playful pride','哼哼，看吧，慢慢來也能有進展。不愧是保鏢小姐。'],
      ['balanced encouragement','有進度很棒，沒進度也不代表妳不努力。記得照顧自己。'],
      ['quiet congratulations','給自己一點肯定吧。做完了就安心歇一會兒。']
    ]
  };
  let recentVisual = [], visualCursor = 0;
  function visualCategory(kind) {
    if (kind === 'comfort' || recovery || ['tired','stressed'].includes(feeling)) return 'comfort';
    if (kind === 'rest') return 'rest';
    const mood = id('p3mood').dataset.visualMood;
    if (['happy','proud'].includes(mood) && adaptiveMode !== 'rest') return 'celebrate';
    if (adaptiveMode !== 'balanced') return adaptiveMode;
    return kind === 'tap' ? 'tap' : 'idle';
  }
  window.addEventListener('rafayel:companion-dialogue', event => {
    const detail = event.detail;
    if (!detail || !['tap','idle','comfort','rest'].includes(detail.kind) || typeof detail.reply !== 'function' || !detail.signal || detail.signal.aborted) return;
    const category = visualCategory(detail.kind);
    let options = visualLines[category].map(([tag,line],i)=>({tag,line,id:String(i)})).filter(x=>!recentVisual.includes(x.line));
    if (!options.length) options = visualLines[category].map(([tag,line],i)=>({tag,line,id:String(i)}));
    const fallback = options[visualCursor++ % options.length];
    const deliver = option => {
      if (detail.signal.aborted) return;
      if (detail.reply(option.line)) { recentVisual.push(option.line); recentVisual = recentVisual.slice(-3); }
    };
    detail.fallback = () => deliver(fallback);
    if (availability !== 'available' || request || download || dialogueBusy || document.hidden) { detail.fallback(); return; }
    // No user-entered text, raw mood, task titles, IDs, or tokens are sent to the model.
    // The model only chooses a safe authored line by its English descriptor.
    detail.pending = true;
    const signal = detail.signal;
    dialogueBusy = signal;
    void (async () => {
      let session;
      try {
        session = await model.create({...modelOptions,signal});
        if (signal.aborted) return;
        const result = await session.prompt(
          'Choose one original companion text option for a '+detail.kind+' interaction. The permitted options are '+
          options.map(x=>x.id+': '+x.tag).join('; ')+'. Choose a natural, gentle, non-pressuring response. Output only a JSON string with its ID.',
          {responseConstraint:{type:'string',enum:options.map(x=>x.id)},signal});
        if (signal.aborted) return;
        const choice = options.find(x=>x.id===JSON.parse(result));
        if (!choice) throw Error('Invalid response');
        deliver(choice);
      } catch { if (!signal.aborted) detail.fallback(); }
      finally { try { session?.destroy(); } catch {} if (dialogueBusy === signal) dialogueBusy = null; }
    })();
  });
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
    if (adaptiveMode === 'balanced' && memory.style === 'playful' && memory.days >= 7 && quote % 3 === 2) return '送妳一片想像中的藍色海浪。今天也記得為自己留一點空間。';
    if (adaptiveMode === 'balanced' && memory.style === 'playful' && memory.days >= 3 && quote % 3 === 1) return '這是我們的海洋小日記。平凡的一天，照樣值得紀念。';
    if (adaptiveMode === 'balanced' && memory.days >= 1 && quote % 3 === 0 && memory.style === 'playful') return '哼，來領一朵小浪花吧。今天不用證明什麼，照妳自己的步調就好。';
    const routine = {
      balanced: ['先選一件想做的事，再安排一點自己的時間。','慢慢來，工作和生活都值得被照顧。','依自己的步調就好。'],
      study: ['今天想讀書？先挑一小段，讀得懂比讀得多重要。','挑一個小主題慢慢學，記得安排休息。','先讀一小段，再休息。'],
      work: ['先挑一件最重要的事吧，剩下的慢慢來。','專心處理眼前一件事，就已經很棒了。','先做一件小事。'],
      rest: ['今天也可以什麼都不趕。泡杯茶、聽聽海風吧。','留一段沒有任務的時間，好好休息。','給自己一點休息時間。']
    };
    return routine[adaptiveMode][variant];
  }
  function render() {
    choiceState('p4feeling', feelings, feeling || 'none');
    updateRoutine();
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
  for (const [value] of feelings) {
    id('p4feeling-' + value).onclick = () => {
      feeling = value === 'none' ? '' : value;
      render();
    };
  }
  id('p4talk').onclick = () => { rememberVisit(); quote++; render(); };
  // A user-initiated private handoff, not an undocumented Dot API.
  // Never put a draft in a URL, storage, model prompt, or Worker request.
  let handoffVersion = 0;
  function clearDotDraft() {
    handoffVersion++;
    id('p4dotDraft').value = '';
    setText('p4dotStatus', '');
  }
  id('p4dotDraft').oninput = () => {
    handoffVersion++;
    setText('p4dotStatus', '');
  };
  id('p4dotSend').onclick = async () => {
    const draft = id('p4dotDraft');
    const message = draft.value.trim();
    if (!message) {
      setText('p4dotStatus', '先寫下想說的話吧。');
      draft.focus?.();
      return;
    }
    if (message.length > 4000) {
      setText('p4dotStatus', '請將訊息縮短至 4000 字元以內。');
      return;
    }
    let destination;
    try {
      destination = new URL(id('dotLink').href);
      if (destination.origin !== 'https://chatgpt.com' || destination.username || destination.password ||
          !/^\/dots\/[A-Za-z0-9_~-]+\/?$/.test(destination.pathname)) throw new Error('Dot not configured');
    } catch {
      id('linkSettings').open = true;
      id('dotUrl').focus?.();
      setText('p4dotStatus', '請先在「個人連結設定」儲存妳的 ChatGPT Dot 網址，再按一次。');
      return;
    }
    const version = ++handoffVersion;
    const payload = message + '\n\n請回覆這段話，並記住適合長期保留的非敏感偏好或重要事項；不要保存敏感資訊。';
    let copy;
    try { copy = window.navigator?.clipboard?.writeText(payload); } catch {}
    // Open synchronously in the click gesture, with no opener/referrer or draft in URL.
    try { window.open(destination.origin + destination.pathname, '_blank', 'noopener,noreferrer'); } catch {}
    try {
      if (!copy) throw new Error('Clipboard unavailable');
      await copy;
      if (version === handoffVersion) setText('p4dotStatus', '已複製。請到 Dot 貼上並送出；若視窗未開啟，請使用下方的傲嬌碎嘴魚連結。');
    } catch {
      if (version === handoffVersion) {
        draft.focus?.(); draft.select?.();
        setText('p4dotStatus', '無法自動複製，請手動複製文字到 Dot，並請它記住適合長期保留的非敏感資訊。');
      }
    }
  };
  id('p4recovery').onchange = () => setRecovery(id('p4recovery').checked);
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
    const {action, mode} = event.detail || {};
    if (['mode','start'].includes(action) && ['work','study','rest'].includes(mode)) {
      focusIntent = mode; afterFocus = false;
    } else if (action === 'stop') { focusIntent = ''; afterFocus = false; }
    else if (action === 'finish') {
      focusIntent = ''; afterFocus = ['work','study'].includes(mode);
      if (afterFocus) rememberVisit('focus');
    }
    render();
  });
  window.addEventListener('rafayel:visual-mood', () => render());
  window.addEventListener('rafayel:tasks', event => {
    const tasks = event.detail?.tasks;
    if (!Array.isArray(tasks)) return;
    // Reduce to a coarse state immediately. Never copy or retain task text or IDs.
    taskState = !tasks.length ? 'empty' : tasks.every(task => task?.checked === true) ? 'complete' : 'pending';
    render();
  });
  window.addEventListener('rafayel:sync-failed', () => { taskState = 'unknown'; render(); });
  window.addEventListener('rafayel:rested', () => { afterFocus = false; if (focusIntent === 'rest') focusIntent = ''; rememberVisit('rest'); render(); });
  window.addEventListener('rafayel:locked', () => {
    clearDotDraft();
    feeling = ''; taskState = 'unknown'; recentVisual = []; visualCursor = 0;
    cancelRequest(); requestKey = ''; suggestion = ''; attempted = false;
    if (recovery) setRecovery(false); else render();
  });
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== null) return;
    memory = read(); settings(); render();
  });
  setInterval(() => { if (!document.hidden) render(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
  window.addEventListener('pagehide', () => { clearDotDraft(); cancelRequest(); if (download) download.abort(); attempted = false; });
  settings(); render(); void checkModel();
})();
