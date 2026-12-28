/* Phase 4: private, browser-side companionship. Check-ins and recovery are never persisted. */
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const KEY = 'rafayel-phase4-memory-v1';
  const defaults = () => ({ enabled: true, style: 'playful', days: 0, lastDay: '', badges: 0 });
  const routines = { balanced:'工作與生活平衡', study:'讀書與學習', work:'工作與專注', rest:'休息與放鬆' };
  const badgeTypes = { task: 1, focus: 2, rest: 4 };
  // Cumulative-day milestones are derived from real scrapbook counts. Original messages; no game state or rewards copied.
  const milestoneDays=[{"day":2,"title":"初遇拾貝","line":"早起可以看日出，睡飽也值得慶祝。今天選哪個，由妳決定。"},{"day":9,"title":"畫室遊戲","line":"哼，今天要不要給自己留一小段玩耍的時間？"},{"day":16,"title":"麵條奇遇","line":"煮飯這件事也有藝術，一不小心就多了一餐。記得好好吃飯啦。"},{"day":23,"title":"咖啡小憩","line":"咖啡顏色倒是好看，不過晚上別用它跟睡意較勁。"},{"day":30,"title":"收藏時光","line":"給那些不值錢卻捨不得丟的小東西留一個角落。"},{"day":37,"title":"野花速寫","line":"不起眼的角落也會開花，今天不妨多看兩眼。"},{"day":44,"title":"靜夜小曲","line":"今晚讓腦袋安靜一會兒，不必把每首旋律都想完。"},{"day":51,"title":"潮汐散步","line":"帶著一點空閒沿岸走走，海風吹亂頭髮也沒關係。"},{"day":58,"title":"玻璃窗光","line":"今天的光落在窗邊剛剛好，留住這一刻吧。"},{"day":65,"title":"水母泡泡","line":"泡泡裡有個小世界，妳也可以有自己的小宇宙。"},{"day":72,"title":"貝殼微光","line":"拾到的小貝殼不必完美，喜歡就可以收藏。"},{"day":79,"title":"冰箱疑案","line":"哼，記得看看冰箱裡還有什麼好吃的，別讓晚餐失蹤啦。"},{"day":86,"title":"一點珊瑚紅","line":"今天想把哪個小瞬間添進畫冊？"},{"day":93,"title":"雙重浪花","line":"兩朵浪花也可以並排待著，不必分誰比較漂亮。"},{"day":100,"title":"名字玩笑","line":"給妳喜歡的小東西取個有趣的名字吧，保鏢小姐。"},{"day":107,"title":"晴日畫稿","line":"一張隨手畫的小紙片，也有好好收藏的理由。"},{"day":114,"title":"海岸茶點","line":"今天的紀念就用一杯喜歡的飲料吧。"},{"day":121,"title":"突發靈感","line":"想法偶爾會像魚一樣突然竄出來，先記個關鍵字就好。"},{"day":128,"title":"不趕的午後","line":"哼，今天給自己一段沒有時刻表的時間。"},{"day":135,"title":"畫室空檔","line":"就算行程滿滿，畫室也該有一小塊留白。"},{"day":142,"title":"花朵展覽","line":"有些花恰好開在妳抬頭的時候。"},{"day":149,"title":"舊物展櫃","line":"抽屜裡也許藏著以前的微笑，慢慢翻，不急。"},{"day":156,"title":"花店轉角","line":"花束挑不出來就挑當下最喜歡的那一朵。"},{"day":163,"title":"午睡劇院","line":"如果電影看到睡著，哼，也算選對了放鬆方式。"},{"day":170,"title":"夜間散步","line":"散步不一定為了去哪裡，吹風本身就是目的。"},{"day":177,"title":"小魚便箋","line":"把今日最有趣的事情留一行就好。"},{"day":184,"title":"畫材清單","line":"先看看手邊已有的東西，也許不用再買顏料。"},{"day":191,"title":"調色小事故","line":"不小心弄髒手也沒關係，創作本來就不是無塵室。"},{"day":198,"title":"潮濕的藍","line":"今天下雨的話，就聽一會兒窗上的雨聲。"},{"day":205,"title":"漂流信件","line":"有時想說的話不用馬上說完，讓它慢慢浮上來。"},{"day":212,"title":"細節收藏","line":"仔細看，普通的一天裡也有不少值得畫的角落。"},{"day":219,"title":"揉麵時刻","line":"揉麵跟畫畫都急不得，手忙腳亂也能慢慢找到節奏。"},{"day":226,"title":"夏日蚊子","line":"哼，夏天出門記得照顧好自己，別讓蚊子舉辦宴會。"},{"day":233,"title":"顏料試色","line":"換一點顏色，今天的心情也許有新的樣子。"},{"day":240,"title":"延誤奇想","line":"需要等待的時間，就讓思緒去沒有去過的海岸旅行。"},{"day":247,"title":"預言玩笑","line":"故事還是留點驚喜吧，誰先猜到結局也沒關係。"},{"day":254,"title":"窗邊小畫","line":"把一個簡單的畫面記住，已經是一種收藏。"},{"day":261,"title":"山間小車","line":"偶爾走一條平常不會走的路，看看路上的風景。"},{"day":268,"title":"水果調色盤","line":"把喜歡的水果排在一起，嘖，顏色比畫材店還豐富。"},{"day":275,"title":"小螺晚餐","line":"小海螺也要吃飯，保鏢小姐可不能把午餐忘掉。"},{"day":282,"title":"等候時光","line":"排隊的時間拿來發呆，也是一種合理安排。"},{"day":289,"title":"餘白小頁","line":"今天的畫不用趕完，妳想停就停。"},{"day":296,"title":"海邊腳印","line":"沙灘上的腳印會消失，但那趟散步依然算數。"},{"day":303,"title":"靈感來訪","line":"靈感選擇什麼時候來，並不代表妳就得熬夜把它抓住。"},{"day":309,"title":"浴缸休息","line":"泡個舒服的澡吧，手機可以先放遠一點。"},{"day":316,"title":"舊日拾光","line":"翻到以前的畫，就像重新逛一次熟悉的街。"},{"day":323,"title":"潮聲信號","line":"今天的潮聲有點特別，給自己留一小段安靜。"},{"day":330,"title":"畫作與下午","line":"哼，先把眼前自己真正在意的事情做好就好。"},{"day":337,"title":"柔藍展廳","line":"今天想選一個舒服的顏色，把房間或者心情妝點一下。"},{"day":344,"title":"時間留白","line":"一天不能多出幾個小時，那就少安排一點事情嘛。"},{"day":351,"title":"海色書籤","line":"這一頁值得放一張書籤，下次再翻到會想起今天。"},{"day":358,"title":"舊相簿","line":"找一張熟悉的照片看一眼，讓喜歡的回憶有個位置。"},{"day":365,"title":"雨後色彩","line":"雨停了就看看地上的光，世界有時會自己調色。"},{"day":372,"title":"晚霞寄語","line":"晚霞不必天天相同，妳的日子也可以有自己的變化。"},{"day":379,"title":"漂流木小屋","line":"收集一點有用的小東西，不必讓收藏變得很累。"},{"day":386,"title":"慢行畫冊","line":"走得慢一點仍然是在走，今天的步伐就照妳的節奏。"},{"day":393,"title":"湛藍耳語","line":"休息時不想說話也行，留點空間聽自己的心情。"},{"day":400,"title":"畫室午後","line":"今天若有閒，畫個圓也很好玩。"},{"day":407,"title":"海風展事","line":"還有事情要做？先吃飽再決定，畫室又不會搬走。"},{"day":414,"title":"日光小禮","line":"把自己喜歡的小事寫在紙上，當作今日的小禮物。"},{"day":421,"title":"新鞋笑話","line":"新鞋穿出門之前記得收好舊鞋，哼，別學糊塗魚啦。"},{"day":428,"title":"色彩視角","line":"每個人看到的顏色未必相同，妳喜歡的就值得留下。"},{"day":435,"title":"章魚點心","line":"買到形狀可愛的點心就好好享用，不必替它想太多故事。"},{"day":442,"title":"金魚隊列","line":"今天看些有趣的小動物吧，哪怕只有幾分鐘。"},{"day":449,"title":"窗前影子","line":"同一個窗戶不同時段有不同的光，今天也值得仔細看。"},{"day":456,"title":"橙香休息","line":"泡澡後吃一點水果，清清爽爽地放過今天的疲憊。"},{"day":463,"title":"夜航星點","line":"把一點小煩惱先停在岸上，今晚不用帶著它遠航。"},{"day":470,"title":"老店奇想","line":"喜歡的餐廳不必有傳奇歷史，好吃就夠了嘛。"},{"day":477,"title":"海底回信","line":"有些事情需要等答案，保鏢小姐可以先照顧自己。"},{"day":484,"title":"風裡的畫","line":"給當下的心情選一種顏色，不必解釋給別人聽。"},{"day":491,"title":"小魚勛章","line":"做得好就肯定自己，做不到也不用拿走已收藏的日子。"},{"day":498,"title":"雲影拾光","line":"不擅長畫雲也沒關係，看看雲就很舒服。"},{"day":505,"title":"潮間午後","line":"趁著空閒去喝杯茶吧，讓時間也休息一會兒。"},{"day":512,"title":"睡帽失蹤","line":"睡前整理一下舒適的小角落，別讓枕頭成為失物招領處。"},{"day":519,"title":"移動水族館","line":"出門遇到雨也許能看到不一樣的街景，記得帶傘。"},{"day":526,"title":"海藍手札","line":"給這個日子留一句自己的話，短短的也很好。"},{"day":533,"title":"飲料小事故","line":"飲料打翻了就擦乾淨，別跟一點小意外生氣太久。"},{"day":540,"title":"白浪折頁","line":"畫冊翻得越厚，越值得慢慢看，不需要急著翻新頁。"},{"day":547,"title":"畫室晚飯","line":"哼，到了吃飯時間，就先把待辦按個暫停吧。"},{"day":554,"title":"琉璃海色","line":"今天的好看不一定要被拍下來，自己記得就好。"},{"day":561,"title":"遠岸旅途","line":"想去沒去過的地方時，可以先找找有趣的路線。"},{"day":568,"title":"半日閒","line":"難得的空檔不用安排成任務，妳有權利安靜待著。"},{"day":575,"title":"採風歸來","line":"回到熟悉的地方，先喝口水，再把今日的新鮮事收好。"},{"day":582,"title":"潮間碎光","line":"就算今天只做一件喜歡的事，也算一個完整的日子。"},{"day":589,"title":"螃蟹生日","line":"替一件小小的喜事挑個有趣的紀念吧，哼。"},{"day":596,"title":"海洋小頁 86","line":"在第 675 天這一頁，把喜歡的生活色彩留一筆。"},{"day":603,"title":"海洋小頁 87","line":"在第 687 天這一頁，把喜歡的生活色彩留一筆。"},{"day":610,"title":"長海畫冊","line":"這些日子沒有白過。想翻畫冊時隨時翻，想休息就去休息。"}];
  // After the 88 handcrafted game-inspired milestones, continue indefinitely with
  // deterministic, locally generated scrapbook entries. No network or personal data.
  const generatedMilestoneParts = {
    scenes:['海邊','畫室','星夜','窗邊','花園','潮間帶','小廚房','收藏櫃','午後','月光','海底','雨天'],
    details:['拾光','微光','泡泡','速寫','茶點','漂流信','顏料','小旅行','浪花','便箋','晚霞','小曲'],
    lines:[
      '把今天遇見的{scene}{detail}收進畫冊吧，不必完美，喜歡就值得留下。',
      '哼，{scene}還有新的{detail}等妳發現。慢慢來，我又沒有催妳。',
      '如果今天替{scene}添上一筆{detail}，會想用什麼顏色呢？',
      '留一點時間給{scene}的{detail}吧。小小的片刻也能成為紀念。',
      '保鏢小姐，{scene}的{detail}不會自己跑掉，但好心情值得好好收藏。',
      '今天不必完成什麼大事，和{scene}的{detail}打聲招呼也很好。'
    ]
  };
  function generatedMilestone(sequence) {
    const {scenes,details,lines}=generatedMilestoneParts;
    const scene=scenes[(sequence*5+2)%scenes.length];
    const detail=details[(sequence*7+3)%details.length];
    const line=lines[sequence%lines.length].replaceAll('{scene}',scene).replaceAll('{detail}',detail);
    return {day:milestoneDays[milestoneDays.length-1].day+7*(sequence+1),
      title:'海洋新章 '+String(sequence+1).padStart(2,'0')+' · '+scene+detail,line};
  }
  function milestoneForDay(days) {
    const handcrafted=milestoneDays.filter(m=>days>=m.day);
    const lastHandcrafted=milestoneDays[milestoneDays.length-1];
    if(days<=lastHandcrafted.day)return handcrafted[handcrafted.length-1]||null;
    const sequence=Math.floor((days-lastHandcrafted.day)/7)-1;
    return sequence<0?lastHandcrafted:generatedMilestone(sequence);
  }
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
  // Notion is the authoritative shared book. Retain the legacy local book separately,
  // never upload historical counts or overwrite a remote book with a local total.
  const MEMORY_URL = 'https://rafayel-notion-api.krystaloyukling.workers.dev/memory';
  let sharedBook = null, sharedReady = false, sharedBusy = false, sharedGeneration = 0;
  let sharedAbort = null, pendingBadge = 0, pendingVisit = false, lastSharedRead = -Infinity;
  let sharedStatus = '尚未連線 · 本機紀念冊';
  function stopShared(status) {
    sharedGeneration++; sharedAbort?.abort(); sharedAbort = null;
    sharedReady = false; sharedBusy = false; sharedBook = null; pendingBadge = 0;
    pendingVisit = false; lastSharedRead = -Infinity; sharedStatus = status;
  }
  function validShared(b) {
    return b && Number.isSafeInteger(b.days) && b.days >= 0 && b.days <= 36500 &&
      Number.isSafeInteger(b.badges) && b.badges >= 0 && b.badges <= 7 &&
      Number.isSafeInteger(b.epoch) && b.epoch >= 0 && b.epoch < Number.MAX_SAFE_INTEGER &&
      typeof b.lastDay === 'string' && (b.days === 0 ? b.lastDay === '' && b.badges === 0 : /^\d{4}-\d{2}-\d{2}$/.test(b.lastDay));
  }
  async function syncShared(reset = false) {
    if (!memory.enabled || !sharedReady || sharedBusy) return;
    let key; try { key = sessionStorage.getItem('rafayel-companion-session-v2'); } catch { return; }
    if (!key) return;
    if (!reset && !pendingVisit && Date.now()-lastSharedRead < 30000) return;
    sharedBusy = true; const generation = sharedGeneration;
    const controller = new AbortController(); sharedAbort = controller;
    const timeout = setTimeout(() => controller.abort(), 12000);
    const headers = {Authorization:'Bearer '+key,'Content-Type':'application/json'};
    const options = {headers,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal};
    const stillCurrent = () => generation === sharedGeneration && memory.enabled && !controller.signal.aborted;
    async function request(body) {
      const response = await fetch(MEMORY_URL, body ? {...options,method:'PATCH',body:JSON.stringify(body)} : options);
      if(response.status===409) throw Error('memory_changed');
      if (!response.ok) throw Error('unavailable');
      const data = await response.json();
      if (!data.success || !validShared(data.scrapbook)) throw Error('invalid');
      return data.scrapbook;
    }
    try {
      // Always read before writing, including after a reset on another device.
      const book = await request(); if (!stillCurrent()) return;
      const previous = sharedBook; sharedBook = book; lastSharedRead = Date.now();
      if (previous && book.epoch !== previous.epoch) { pendingVisit=false; pendingBadge=0; }
      if (reset) {
        pendingVisit=false; pendingBadge=0;
        const updated = await request({action:'reset',epoch:book.epoch});
        if (!stillCurrent()) return; sharedBook=updated;
        sharedStatus='Notion 紀念冊已清除（本機紀念冊與年度日誌不受影響）';
      } else if (pendingVisit) {
        const badge=pendingBadge; pendingVisit=false; pendingBadge=0;
        try {
          const updated=await request({action:'visit',badge,epoch:book.epoch});
          if (!stillCurrent()) return; sharedBook=updated;
        } catch (e) {
          if (stillCurrent() && e.message!=='memory_changed') { pendingVisit=true; pendingBadge|=badge; }
          throw e;
        }
        sharedStatus='Notion 共享紀念冊已同步';
      } else sharedStatus='Notion 共享紀念冊已同步';
    } catch (e) {
      if (generation===sharedGeneration) {
        if(e.message==='memory_changed'){sharedBook=null;pendingVisit=false;pendingBadge=0;lastSharedRead=-Infinity;}
        sharedStatus=reset?'未能確認雲端清除，請重新同步確認。':'共享紀念冊暫未同步；本機紀錄保留。';
      }
    } finally {
      clearTimeout(timeout);
      if(generation===sharedGeneration){sharedBusy=false;sharedAbort=null;render();}
    }
  }

  let recovery = false, selectedFeeling = '', moodWrite=null, moodRecordId=null, moodRecorded=false, moodConnection='idle', moodCheck=null, frequentStress=false, moodDay='', savedFeeling='', moodAllowed=false, moodRevision=null, moodPendingDate='', moodLastCheck=0, moodManual=false;
  let focusIntent = '', afterFocus = false, taskState = 'unknown', adaptiveMode = 'balanced';
  const panel = document.createElement('section');
  panel.innerHTML = `<h2>🐚 私人陪伴</h2>
    <p id="p4greeting"></p>
    <p id="p4dialogue" aria-live="polite"></p>
    <div id="p4dotChat">
      <button type="button" id="p4dotSend" aria-label="找傲嬌碎嘴魚聊天">💬 找我聊天</button>
       <a id="p4phone" href="shortcuts://run-shortcut?name=Call%20%E5%82%B2%E5%AC%8C%E7%A2%8E%E5%98%B4%E9%AD%9A" aria-label="打給傲嬌碎嘴魚" hidden>📞 打給我</a>
      <p id="p4dotStatus" role="status"></p>
    </div>
    <h3>復原模式</h3>
    <label><input type="checkbox" id="p4recovery"> 今天想放慢步調</label>
    <p id="p4recoveryStatus" role="status"></p>
    <h3>海洋紀念冊 · 親密陪伴</h3>
    <p id="p4affinity"></p><p id="p4milestone"></p><p id="p4badges"></p>
    <details><summary>個人陪伴設定與記憶</summary>
      <p>對話風格：<strong id="p4style">傲嬌碎嘴魚</strong> · 畫室裡的海風、俏皮與關心</p><p><label>今天的心情 <select id="p4moodChoice"><option value="">清除心情（不記錄）</option><option value="skip">不想回答</option><option value="good">還不錯</option><option value="normal">普普通通</option><option value="tired">有點累</option><option value="stress">壓力有點大</option></select></label></p><p><label><input type="checkbox" id="p4moodConsent" disabled> 允許儲存及使用 Notion 心情紀錄</label></p><p><small>不勾選時，只使用本頁主動選擇的心情，不讀取舊紀錄。撤回同意不會刪除既有 Notion 紀錄。</small></p><p><button type="button" id="p4moodDelete" disabled>刪除今天已儲存的心情</button></p><p><button type="button" id="p4moodSave" disabled>儲存今天心情至私人 Notion</button></p><p id="p4moodSaveStatus" role="status"></p><p id="p4moodAdvice" role="status" hidden></p>
      <p>自動日常陪伴：<strong id="p4routine"></strong></p>
      <p id="p4routineReason" role="status"></p>
      <p><small id="p4aiStatus" role="status"></small></p>
      <button type="button" id="p4aiEnable" hidden>啟用裝置 AI（可能需要下載模型）</button>
      <p><label><input type="checkbox" id="p4remember"> 記住非敏感的偏好與紀念冊</label></p>
      <button type="button" id="p4clearMemory">清除本機紀念冊</button>
      <button type="button" id="p4clearShared" disabled>清除 Notion 共享紀念冊</button>
      <p id="p4sharedStatus" role="status"></p>
      <p id="p4memoryStatus" role="status"></p>
      <p id="p4privacyNotice"><small>復原模式僅暫存於本頁。解鎖後需另外授權，才會讀取及儲存 Notion 心情。撤回授權會停止使用既有心情，並不刪除歷史紀錄。新加坡每天只保留最新一筆，當天重選並儲存會更新原紀錄，不另計次數；鎖定會收起心情。清除畫面選擇不刪除資料；「刪除今天已儲存的心情」會將當日紀錄移到 Notion 垃圾桶。選擇性保存固定偏好與紀念冊數字；解鎖後同步共享紀念冊，停用即停止讀寫，但不刪除既有雲端資料。年度日誌與分頁金鑰另行管理。紀念冊不保存對話、任務內容或心情；主動儲存的心情另行保存。不會因沒登入或休息而扣分。</small></p>
    </details>`;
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
      memory.enabled ? '本機與 Notion 紀念冊分別保存；可各自清除。' : '本機記憶已停用，這一頁的互動不會保存。');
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
    if (recovery) return {mode:'rest', reason:'依妳的休息需求調整'};
    if (['tired','stress'].includes(selectedFeeling)) return {mode:'rest', reason:'依妳選擇的心情，先讓自己喘息；不改動計時'};
    if (afterFocus || ['concern','rest'].includes(mood) || focusIntent === 'rest') return {mode:'rest', reason:'現在適合喘口氣'};
    if (focusIntent === 'study') return {mode:'study', reason:'依讀書模式調整'};
    if (focusIntent === 'work') return {mode:'work', reason:'依工作模式調整'};
    if (taskState === 'complete') return {mode:'rest', reason:'目前 Notion 任務皆已完成'};
    if (hour >= 23 || hour < 6) return {mode:'rest', reason:'夜深了，先留點時間給自己'};
    if (['good','normal'].includes(selectedFeeling)) return {mode:'balanced', reason:'依妳選擇的心情，按自己的節奏安排'};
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
  "tap": [
    [
      "playful greeting",
      "哼，又戳我？保鏢小姐的手今天倒是挺閒。"
    ],
    [
      "gentle presence",
      "保鏢小姐，畫室門沒關，想坐一下就坐吧。"
    ],
    [
      "sea imagery",
      "浪花碰了碰岸邊，原來保鏢小姐也想打招呼。"
    ],
    [
      "light teasing",
      "怎麼，連我調顏料的時間都想來打個招呼？"
    ],
    [
      "warm check-in",
      "嘿，今日份的海風收到了，別忘了喝水。"
    ],
    [
      "playful art",
      "喂，別戳到我的新顏料啦。給妳看看今天的顏色。"
    ]
  ],
  "idle": [
    [
      "quiet hydration",
      "保鏢小姐，喝口水啦，畫室的顏料也不是乾著用的。"
    ],
    [
      "sea imagery",
      "窗外的海換了一種藍，妳也抬頭看看吧。"
    ],
    [
      "warm companionship",
      "畫室今天很安靜，想坐就坐，不用找話題。"
    ],
    [
      "playful encouragement",
      "哼，連寄居蟹都會停下來休息，妳也別忙過頭。"
    ],
    [
      "brief encouragement",
      "今天不用填滿整張畫布，留點空白才好看。"
    ],
    [
      "light teasing",
      "保鏢小姐，別忘了眼睛也需要休息。"
    ]
  ],
  "study": [
    [
      "gentle learning",
      "先讀懂這一頁，像調顏色那樣慢慢找對比例。"
    ],
    [
      "playful study",
      "哼，書又不會游走，讀累就先休息一下。"
    ],
    [
      "quiet encouragement",
      "遇到難題，換個角度看，說不定像換一束光。"
    ],
    [
      "restful learning",
      "保鏢小姐，讀完一小段就很不錯，記得眨眨眼。"
    ]
  ],
  "work": [
    [
      "single task",
      "先畫一筆，別把一整張畫塞進腦袋。"
    ],
    [
      "playful work",
      "保鏢小姐，工作歸工作，喝水不能忘。"
    ],
    [
      "gentle presence",
      "慢慢來，畫布不會因為妳停一下就跑掉。"
    ],
    [
      "warm encouragement",
      "先收好眼前的一件事，留點力氣給自己。"
    ]
  ],
  "rest": [
    [
      "soothing sea",
      "待辦先擱在畫室門外，休息一下吧。"
    ],
    [
      "playful rest",
      "哼，休息也算正經事，別偷偷給自己加任務。"
    ],
    [
      "quiet rest",
      "鬆鬆肩膀，喝口水，休息時不用想下一筆。"
    ],
    [
      "gentle pause",
      "給自己一點休息時間，去看看窗外的海色。"
    ],
    [
      "warm freedom",
      "休息不用報告成果，妳舒服就好。"
    ]
  ],
  "comfort": [
    [
      "warm comfort",
      "保鏢小姐，累了就先休息，慢慢呼吸。"
    ],
    [
      "gentle reassurance",
      "把未完成的畫先靠在牆邊，休息不用找理由。"
    ],
    [
      "playful comfort",
      "哼，把責任全往肩上搬做什麼？先休息一下。"
    ],
    [
      "calm companionship",
      "想聊聊就聊兩句，也可以找信任的人陪妳。"
    ],
    [
      "sea imagery",
      "先讓浪花把煩心事帶走一會兒，照顧自己吧。"
    ]
  ],
  "celebrate": [
    [
      "warm progress",
      "這一筆畫得不錯嘛，給自己留一點休息。"
    ],
    [
      "playful pride",
      "哼哼，不愧是保鏢小姐，這次值得好好慶祝。"
    ],
    [
      "balanced encouragement",
      "有進度很好，沒有進度也能休息，別拿自己當機器。"
    ],
    [
      "quiet congratulations",
      "把這一刻收進畫冊，做完就安心歇會兒。"
    ]
  ]
};
  let recentVisual = [];
  function visualCategory(kind) {
    if (kind === 'comfort' || recovery) return 'comfort';
    if (kind === 'rest') return 'rest';
    if (['tired','stress'].includes(selectedFeeling)) return 'comfort';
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
    const fallback = options[Math.floor(Math.random()*options.length)];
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
  // Original, fan-inspired local dialogue. No game transcript, external text
  // generation, task titles, mood history or private chat is stored here.
  function timeBand() {
    const hour=new Date().getHours();
    return hour>=5&&hour<12?'morning':hour>=12&&hour<18?'noon':hour>=18&&hour<23?'evening':'night';
  }
  const greetings={
    morning:[
      '早安，保鏢小姐。先吃點早餐，再慢慢開始今天。',
      '早安，今天第一筆顏色就選妳喜歡的吧。',
      '早安，小魚已經把海風準備好了。妳先喝點水。',
      '早安，保鏢小姐，太陽都來打招呼了，妳慢慢醒就好。',
      '早安。先別跟被窩打架，給自己一點醒來的時間。',
      '早安，窗外的光很好看。哼，今天也要記得照顧自己。',
      '早安，今天的畫布還是空白的，想怎麼畫由妳決定。',
      '早安，保鏢小姐。第一杯水留給自己，待辦可以等等。'
    ],
    noon:[
      '午安，保鏢小姐。忙了半天，記得留點時間給自己。',
      '午安，畫筆也得洗一洗，妳的腦袋當然也要休息。',
      '午安。太陽這麼熱情，先找個舒服的地方坐一下。',
      '午安，保鏢小姐。先補充一點能量，別讓午餐等太久。',
      '午安，半天過去了，妳不需要把另一半也塞得滿滿的。',
      '午安。海面在發光，妳也可以有一段什麼都不用做的時間。',
      '午安，哼，我來提醒妳把肩膀放鬆，不准跟自己過不去。',
      '午安，先讓忙碌的顏色沉一沉，再畫下午的那一筆。'
    ],
    evening:[
      '晚上好。今天辛苦啦，海風也該放慢一點了。',
      '晚上好，保鏢小姐。今天的畫筆可以先放下來。',
      '晚上好。晚霞要退場了，妳也不用急著完成所有事情。',
      '晚上好，哼，今天留一點時間給自己才算有品味。',
      '晚上好，海邊的燈慢慢亮起來了，今晚也給自己一點溫柔。',
      '晚上好。先把疲憊擱在門口，回來就慢慢喘口氣吧。',
      '晚上好，保鏢小姐。今晚的顏色想選安靜一點的嗎？',
      '晚上好，一天已經走了很長一段路，現在可以慢下來。'
    ],
    night:[
      '夜深了，保鏢小姐。把明天的事留給明天吧。',
      '夜深了，畫布先蓋起來吧，明天還能再添顏色。',
      '夜深了。窗外很安靜，妳也可以讓腦袋休息一下。',
      '夜深了，哼，月亮都快打瞌睡了，妳不必跟它比誰撐得久。',
      '夜深了，保鏢小姐。眼睛累了就閉一下，沒有任務非得今晚完成。',
      '夜深了。把沒處理的事暫時擱在海岸，明早再慢慢撿回來。',
      '夜深了，今天畫到這裡就很好，剩下的留白也很美。',
      '夜深了，妳今天已經很努力，先讓自己安穩睡一覺。'
    ]
  };
  const linesByMode={
    good:['哼，今天心情還不錯嘛，畫布上可以多添一筆亮色。','看妳心情好，我也想調一點明亮的珊瑚紅。','那就把這一刻收好，像拾到漂亮的貝殼。','保鏢小姐，今天想做點什麼有趣的事？','心情好也不必忙到底，留點時間給自己。','畫室的光正好，妳也可以享受一下。','嗯，今天的好心情值得一份喜歡的點心。','有點開心就很好啦，不必把它變成待辦。'],
    normal:['普普通通也很好，畫冊不必每頁都驚艷。','保鏢小姐，那就按今天舒服的節奏走吧。','海水有時平靜，有時起浪；平常的一天也很珍貴。','先看眼前想做的一件事，其他不用急。','哼，今天的顏色淡一點也好看。','有空就吹吹風，沒有大事也能好好過一天。','畫室還有一點空位，坐一會兒吧。','日常的色彩不用刻意加深。'],
    balanced:[
      '哼，領一朵給自己的小浪花吧，不用證明什麼。',
      '畫一幅畫也得留白，妳的一天當然也可以。',
      '先挑一件喜歡的事就好，其他慢慢來。',
      '今天的顏色不一定要很耀眼，舒服最重要。',
      '保鏢小姐，沒有人規定每一天都要滿分。',
      '把自己的節奏調得舒服一點，這才是好看的構圖。',
      '哼，這麼認真做什麼，記得也對自己好一點。',
      '有小小的進展就很棒，哪怕停一下也沒關係。'
    ],
    study:[
      '讀書先挑一小段吧，弄懂了比翻過很多頁重要。',
      '像調顏料一樣，把難的知識拆成一點點來學。',
      '讀得累了就停一下，知識不是靠硬撐塞進腦袋的。',
      '挑一個真正想弄懂的重點，不需要一次全都學會。',
      '保鏢小姐，學會一小件新東西就值得肯定。',
      '書頁不會長腿跑掉，讀累了也可以喘口氣。',
      '哼，讀書可不是和時鐘比耐力。理解才算數。',
      '今天能讀多少就讀多少，記得保留一點時間休息。'
    ],
    work:[
      '先把眼前的一件事完成，其他的可以慢慢來。',
      '保鏢小姐，工作再忙，也要給自己留一點空白。',
      '一筆一筆地做，完整的畫自然會慢慢出現。',
      '哼，不用同時照顧所有事情，先處理最清楚的一件。',
      '覺得卡住就停一下，換個角度也許更容易。',
      '先整理最要緊的事，不需要把今天變成馬拉松。',
      '完成一小件就算進展，別忘了看看自己已經走多遠。',
      '事情再多也要留點力氣，妳不是不用休息的機器。'
    ],
    rest:[
      '今天也可以什麼都不趕，泡杯茶慢慢放鬆。',
      '休息不需要報告成果，舒服一點就好。',
      '哼，給眼睛放一個小假吧，海風會等妳。',
      '先把肩膀放鬆，今天的待辦可以暫時往旁邊放。',
      '想安靜地坐著就坐著，沒有什麼非做不可。',
      '喝點水、伸個懶腰，剩下的事等舒服再說。',
      '留一段沒有時鐘催促的時間給自己。',
      '放鬆一下吧，沒有必要把休息也變成任務。'
    ],
    recovery:[
      '今天不用當超人啦，不想做也可以休息。',
      '先把自己照顧好，妳可以把步調放慢。',
      '今天簡單一點也沒有關係，先讓自己喘口氣。',
      '要是還覺得累，就不急著決定下一步，先休息。',
      '不要逼自己立刻振作，讓今天有一點留白。',
      '保鏢小姐，現在只需要照顧好自己就夠了。',
      '哼，休息不是偷懶。妳值得被好好照顧。',
      '先找個舒服的位置休息一下，其他的都可以稍後再想。'
    ]
  };
  const timeTails={
    morning:['先讓今天慢慢醒來。','早上的時間不必趕著用完。','給早晨留一點輕鬆的顏色。','今天才剛開始呢。','先把早餐和水照顧好。','早晨可以從小小的一步開始。','先享受一下窗邊的光。','想開始時再開始。'],
    noon:['先讓中午過得舒服一點。','忙了半天，也該喘口氣了。','給午餐留出時間喔。','下午不用急著塞滿。','讓肩膀先放鬆一下。','正午的海風也會停一停。','稍後再決定下一步。','休息一會兒也算很好的安排。'],
    evening:['今晚給自己留點時間。','把今天慢慢收好吧。','晚上的顏色可以柔和一點。','晚霞不會催促妳。','今天剩下的時間可以舒服一點。','回到小窩就先喘口氣。','今晚也值得一段安靜的時間。','剩下的事可以明天再想。'],
    night:['深夜了，不必跟自己較勁。','先讓螢幕和眼睛都休息。','今晚可以先收起待辦。','明天還有新的顏色。','有點累就準備睡吧。','月光不需要妳加班。','夜晚可以留給自己。','把明早的事交給明早。']
  };
  const dialoguePicks={};
  // Only the previous random *number* is held in sessionStorage to avoid an
  // immediate repeat when the same tab reloads. It contains no time, mood,
  // task, preference, dialogue text, or credential.
  function pickFor(slot,key,pool){
    const cached=dialoguePicks[slot];
    if(cached&&cached.key===key)return cached.index;
    let last=cached?.index;
    const storageKey='rafayel-p4-'+slot+'-pick-v1';
    if(last===undefined)try{const value=sessionStorage.getItem(storageKey);if(value!==null&&/^\d+$/.test(value))last=Number(value);}catch{}
    const options=pool.map((_,i)=>i).filter(i=>i!==last);
    const index=(options.length?options:pool.map((_,i)=>i))[Math.floor(Math.random()*(options.length||pool.length))];
    dialoguePicks[slot]={key,index};
    try{sessionStorage.setItem(storageKey,String(index));}catch{}
    return index;
  }
  function timeGreeting() {
    const period=timeBand(),pool=greetings[period];
    return pool[pickFor('greeting',period,pool)];
  }
  function respond() {
    const period=timeBand(),mode=recovery||['tired','stress'].includes(selectedFeeling)?'recovery':adaptiveMode==='balanced'&&['good','normal'].includes(selectedFeeling)?selectedFeeling:Object.hasOwn(linesByMode,adaptiveMode)?adaptiveMode:'balanced';
    const pool=linesByMode[mode],index=pickFor('response',period+'|'+mode+'|'+selectedFeeling,pool);
    return pool[index]+timeTails[period][index];
  }
  let previousGreeting = '';
  function sgMoodDay(){const d=new Date(Date.now()+8*3600000);return d.toISOString().slice(0,10);}
  function render() {
    if(moodDay&&moodDay!==sgMoodDay()&&!moodWrite){moodCheck?.abort();moodCheck=null;moodConnection='idle';moodDay='';savedFeeling='';selectedFeeling='';moodRecordId=null;moodRecorded=false;frequentStress=false;id('p4moodChoice').value='';setText('p4moodSaveStatus','');void checkMoodConnection();}
    updateRoutine();
    const greeting=timeGreeting();
    if(!previousGreeting || id('line').textContent===previousGreeting) setText('line',greeting);
    previousGreeting=greeting;
    setText('p4greeting',greeting);
    setText('p4dialogue', respond());
    id('p4moodConsent').checked=moodAllowed;
    id('p4moodConsent').disabled=moodConnection!=='ready'||!!moodWrite||moodRevision===null;
    id('p4moodDelete').disabled=moodConnection!=='ready'||!!moodWrite||moodRevision===null;
    id('p4moodDelete').textContent=moodPendingDate?'重試未確認的刪除':'刪除今天已儲存的心情';
    id('p4moodSave').disabled=!selectedFeeling||taskState==='unknown'||moodConnection!=='ready'||!!moodWrite||moodRecorded||!moodAllowed||!!moodPendingDate||moodRevision===null;
    id('p4moodSave').textContent=savedFeeling&&selectedFeeling!==savedFeeling?'更新今天的心情':'儲存今天心情至私人 Notion';
    id('p4moodChoice').disabled=!!moodWrite;
    id('p4moodAdvice').hidden=!(selectedFeeling==='stress'&&frequentStress);
    setText('p4moodAdvice',selectedFeeling==='stress'&&frequentStress?'最近幾天有反覆記下壓力。保鏢小姐，今天先減少一件非必要的事，留出休息和睡眠；也可以找信任的人聊聊。如果壓力持續或影響生活，考慮尋求專業支持。這不是診斷。':'');
    setText('p4recoveryStatus', recovery ? '復原模式已開啟：畫筆先放一放，不催促完成任務。保留原本的專注計時、Notion 同步與統計。若需要，請自行暫停計時。' :
      '累了就將畫筆擱一擱，想休息時隨時開啟。');
    const book = sharedBook || memory;
    const milestone=milestoneForDay(book.days);
    setText('p4affinity', milestone?'親密牽絆 · '+milestone.title:'親密牽絆 · 尚未解鎖第一個親密牽絆');
    setText('p4milestone', milestone?milestone.line:'每一天的陪伴都值得收藏。');
    setText('p4sharedStatus', sharedStatus + (sharedBook ? ' · 本機紀念冊另保留 '+memory.days+' 天' : ''));
    id('p4clearShared').disabled = !memory.enabled || !sharedReady || sharedBusy || !sharedBook;
    const badges = Object.entries({ task:'浪花拾記・完成一件小事',focus:'調色時刻・完成專注時段',rest:'海岸小憩・給自己休息' })
      .filter(([key]) => book.badges & badgeTypes[key]).map(([, label])=>'🐚 '+label);
    setText('p4badges', badges.length ? badges.join(' · ') : '紀念冊還是一張乾淨的畫布，休息和小小的進步都值得慢慢添色。');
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
    if (memory.enabled) { persist(); if(sharedReady){pendingVisit=true;pendingBadge|=badgeTypes[type]||0;void syncShared();} }
  }
  function setRecovery(value) {
    recovery = value === true;
    id('p4recovery').checked = recovery;
    window.dispatchEvent(new CustomEvent('rafayel:recovery', { detail: { enabled: recovery } }));
    render();
  }
  // Open only the locally configured, validated Dot URL.
  function clearDotStatus() { setText('p4dotStatus', ''); }
  id('p4dotSend').onclick = () => {
    let destination;
    try {
      if(id('dotLink').hidden)throw Error('Private link locked');
      destination = new URL(id('dotLink').href);
      if (destination.origin !== 'https://chatgpt.com' || destination.username || destination.password ||
          !/^\/dots\/[A-Za-z0-9_~-]+\/?$/.test(destination.pathname)) throw new Error('Dot not configured');
    } catch {
      setText('p4dotStatus', '請先解鎖陪伴，再開啟私人聊天連結。');
      id('companionKey')?.focus?.();
      return;
    }
    clearDotStatus();
    rememberVisit(); render();
    window.open(destination.origin + destination.pathname, '_blank', 'noopener,noreferrer');
  };
  id('p4recovery').onchange = () => setRecovery(id('p4recovery').checked);
  const moodURL='https://rafayel-notion-api.krystaloyukling.workers.dev/mood-log';
  function clearMoodContext(clearManual=true){
    const hadSensitive=!!(savedFeeling||frequentStress||((clearManual||!moodManual)&&selectedFeeling));
    savedFeeling='';frequentStress=false;moodRecordId=null;moodRecorded=false;
    if(clearManual||!moodManual){selectedFeeling='';moodManual=false;id('p4moodChoice').value='';}
    if(hadSensitive){cancelRequest();requestKey='';suggestion='';attempted=false;}
  }
  function failMoodRead(){moodConnection='unavailable';moodAllowed=false;moodRevision=null;moodLastCheck=0;clearMoodContext(false);setText('p4moodSaveStatus','未能確認隱私設定；已停止讀取和儲存。');}
  function cancelMoodRead(){const check=moodCheck;moodCheck=null;check?.abort();failMoodRead();}
  function applyMoodState(data,read=false){
    if(data.success!==true||data.available!==true||typeof data.allowed!=='boolean'||!Number.isSafeInteger(data.revision)||data.revision<0)throw Error('privacy_control_unavailable');
    const changed=moodRevision!==null&&moodRevision!==data.revision;
    moodAllowed=data.allowed;moodRevision=data.revision;moodDay=data.date||sgMoodDay();moodPendingDate=typeof data.pendingDate==='string'?data.pendingDate:'';
    if(!moodAllowed||moodPendingDate||data.deletedToday){clearMoodContext(changed);}
    else if(read){
      const value=['skip','good','normal','tired','stress'].includes(data.mood)?data.mood:'';
      if(changed){clearMoodContext(true);}
      savedFeeling=value;
      if(!moodManual){selectedFeeling=value;id('p4moodChoice').value=value;}
      moodRecorded=!!savedFeeling&&selectedFeeling===savedFeeling;
    }
    moodLastCheck=Date.now();moodConnection='ready';
  }
  async function checkMoodConnection(force=false){
    if(moodCheck||moodWrite||taskState==='unknown'||(!force&&moodLastCheck&&Date.now()-moodLastCheck<15000))return;
    let key;try{key=sessionStorage.getItem('rafayel-companion-session-v2')}catch{}if(!key)return;
    const c=new AbortController();moodCheck=c;moodConnection='checking';
    const timeout=setTimeout(()=>{if(moodCheck===c){cancelMoodRead();render();}},12000);
    try{
      const res=await fetch(moodURL,{headers:{Authorization:'Bearer '+key},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:c.signal,redirect:'error'});
      const data=await res.json();if(moodCheck!==c||c.signal.aborted)return;
      if(!res.ok)throw Error('unavailable');applyMoodState(data,true);
      setText('p4moodSaveStatus',moodPendingDate?'先完成上次刪除，暫不讀取或儲存。':moodAllowed?(savedFeeling?'私人心情紀錄已連線；今天已記錄，可更改。':'私人心情紀錄已連線。'):'尚未授權；既有紀錄不會讀入小窩。');
    }catch{if(moodCheck===c)failMoodRead();}
    finally{clearTimeout(timeout);if(moodCheck===c){moodCheck=null;if(moodConnection==='checking')failMoodRead();render();}}
  }
  id('p4moodChoice').value='';
  id('p4moodChoice').onchange=()=>{const v=id('p4moodChoice').value;selectedFeeling=['skip','good','normal','tired','stress'].includes(v)?v:'';moodManual=!!selectedFeeling;moodRecordId=null;moodRecorded=!!savedFeeling&&selectedFeeling===savedFeeling;frequentStress=false;render();};
  async function changeMood(method,data){
    if(moodWrite||moodRevision===null||moodConnection!=='ready')return;
    let key;try{key=sessionStorage.getItem('rafayel-companion-session-v2')}catch{}if(!key)return;
    const controller=new AbortController();moodWrite=controller;id('p4moodConsent').disabled=true;id('p4moodDelete').disabled=true;id('p4moodSave').disabled=true;
    const timeout=setTimeout(()=>controller.abort(),15000);
    try{
      const res=await fetch(moodURL,{method,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({...data,revision:moodRevision}),signal:controller.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error'});
      const result=await res.json();if(moodWrite!==controller||controller.signal.aborted)return;
      if(!res.ok)throw Error('not_confirmed');
      applyMoodState(result,false);
      if(method==='POST'){
        savedFeeling=result.mood;selectedFeeling=result.mood;id('p4moodChoice').value=result.mood;moodManual=false;moodRecorded=true;frequentStress=result.mood==='stress'&&result.frequentStress===true;
        setText('p4moodSaveStatus',result.created===false?'今天的心情已更新，僅保留最新一筆。':'今天的心情已儲存至私人 Notion。');
      }else if(method==='DELETE'){clearMoodContext(true);setText('p4moodSaveStatus','已從 Notion 使用中的紀錄移除；垃圾桶與備份仍依 Notion 保留政策處理。');}
      else {clearMoodContext(true);setText('p4moodSaveStatus',moodAllowed?'已授權，可自行選擇心情並儲存。':'已撤回同意；停止讀取舊心情，不影響陪伴。');}
    }catch{if(moodWrite===controller){moodAllowed=false;moodRevision=null;moodConnection='unavailable';clearMoodContext(true);setText('p4moodSaveStatus','尚未確認變更，已停止使用心情紀錄；請重新同步。');}}
    finally{clearTimeout(timeout);if(moodWrite===controller){moodWrite=null;render();if(moodConnection!=='ready')void checkMoodConnection(true);}}
  }
  id('p4moodConsent').onchange=()=>{const allowed=id('p4moodConsent').checked;if(!allowed)clearMoodContext(true);return changeMood('PATCH',{allowed});};
  id('p4moodDelete').onclick=()=>{if(window.confirm('確定將這一天的 Notion 心情紀錄移到垃圾桶？其他日期及非敏感陪伴紀念冊不受影響。')){clearMoodContext(true);return changeMood('DELETE',{date:moodPendingDate||sgMoodDay()});}};
  id('p4moodSave').onclick=()=>{if(!selectedFeeling||!moodAllowed||moodPendingDate||moodRecorded||moodWrite)return;try{moodRecordId=crypto.randomUUID()}catch{return;}return changeMood('POST',{mood:selectedFeeling,date:sgMoodDay(),recordId:moodRecordId});};
  id('p4remember').onchange = () => {
    const enabled = id('p4remember').checked;
    if (!enabled) { stopShared('共享記憶已停用'); memory = { ...defaults(), enabled: false }; }
    else { memory.enabled = true; sharedReady = taskState !== 'unknown'; void syncShared(); }
    persist(); settings(); render();
  };
  id('p4clearShared').onclick = () => { if(!id('p4clearShared').disabled && window.confirm('確定清除 Notion 共享紀念冊？所有裝置將顯示清除後的紀錄；年度日誌不受影響。')) void syncShared(true); };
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
    if(memory.enabled){sharedReady=true;void syncShared();}
    void checkMoodConnection();render();
  });
  window.addEventListener('rafayel:sync-failed', () => { taskState = 'unknown'; cancelMoodRead(); render(); });
  window.addEventListener('rafayel:rest-choice', () => { if(recovery) setRecovery(false); });
  window.addEventListener('rafayel:rested', () => { afterFocus = false; if (focusIntent === 'rest') focusIntent = ''; rememberVisit('rest'); render(); });
  window.addEventListener('rafayel:locked', () => {
    clearDotStatus();
    stopShared('已鎖定 · 本機紀念冊');
    taskState = 'unknown'; recentVisual = []; selectedFeeling=''; id('p4moodChoice').value=''; moodWrite?.abort();moodWrite=null;moodRecordId=null;moodRecorded=false;frequentStress=false;moodCheck?.abort();moodCheck=null;moodConnection='idle';moodDay='';savedFeeling='';moodAllowed=false;moodRevision=null;moodPendingDate='';moodLastCheck=0;moodManual=false;setText('p4moodSaveStatus','');
    cancelRequest(); requestKey = ''; suggestion = ''; attempted = false;
    if (recovery) setRecovery(false); else render();
  });
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== null) return;
    memory = read(); if(!memory.enabled)stopShared('共享記憶已停用'); settings(); render();
  });
  setInterval(() => { if (!document.hidden) render(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) {clearMoodContext(false);void checkMoodConnection(true);render();} else if(!moodManual) {clearMoodContext(false);render();} });
  window.addEventListener('pagehide', () => { clearDotStatus(); cancelRequest(); if (download) download.abort(); attempted = false; });
  const nav=window.navigator;
  id('p4phone').hidden=!(nav && (/iPhone|iPad|iPod/i.test(nav.userAgent||'') || (nav.platform==='MacIntel' && nav.maxTouchPoints>1)));
  settings(); render(); void checkModel();
})();

