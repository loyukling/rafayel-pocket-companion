/* Browser-only visual pet; no new sensitive storage or external API. */
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const IDLE_MS = 10 * 60 * 1000;
  const FOLLOWUP_MS = 15 * 60 * 1000;
  const moodLabels = { idle:'悠閒陪伴 🐟', focus:'專心陪伴 🌊', rest:'陪妳休息 🫧', recovery:'陪妳慢慢來 🫧', concern:'關心妳 💜', happy:'替妳開心 ✨', proud:'得意洋洋 ✨' };
  // Legacy visual toggles are no longer used; no interaction settings are stored.
  try { localStorage.removeItem('rafayel-phase6-visual-v1'); } catch {}
  let mini = false, activeFocus = false, nextIdleAt = Date.now()+IDLE_MS, installPrompt = null;
  let dialogueController = null, dialogueTimer = null;
  const portrait = id('p6portrait');
  id('portrait').closest('section').dataset.p6Panel = 'pet';
  id('clock').closest('section').dataset.p6Panel = 'focus';
  const reduced = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function text(name,value) { const el=id(name); if (el.textContent !== value) el.textContent=value; }
  function setMood(mood,label) {
    const visual = Object.hasOwn(moodLabels,mood) ? mood : 'idle';
    if (portrait.dataset.mood && portrait.dataset.mood !== visual) cancelDialogue();
    portrait.dataset.mood = visual;
    text('p6visualMood', '海洋心情 · '+(typeof label==='string'&&label?label:moodLabels[visual]));
  }
  function setPeriod() {
    const h = new Date().getHours();
    document.body.dataset.p6Period = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'day' : h >= 18 && h < 23 ? 'evening' : 'night';
  }
  function cancelDialogue() {
    if (dialogueTimer !== null) { clearTimeout(dialogueTimer); dialogueTimer = null; }
    if (dialogueController) { dialogueController.abort(); dialogueController = null; }
  }
  function activity() { nextIdleAt=Date.now()+IDLE_MS; cancelDialogue(); portrait.classList.remove('p6-speaking'); }
  function settings() {
    document.body.dataset.p6Motion= !reduced?.matches ? 'on' : 'off';
    if (reduced?.matches) portrait.classList.remove('p6-tapped','p6-speaking');
    text('p6settingsStatus',reduced?.matches ? '依裝置設定減少動態效果 · 自動文字陪伴' : '自動動態效果 · 偶爾文字問候');
  }
  function speak(kind) {
    cancelDialogue();
    const controller = new AbortController();
    dialogueController = controller;
    const baseline = id('line').textContent;
    const detail = {kind,signal:controller.signal,reply(value) {
      if (controller.signal.aborted || dialogueController !== controller || document.hidden ||
          (kind === 'idle' && activeFocus) || id('line').textContent !== baseline || typeof value !== 'string') return false;
      text('line',value);
      if (document.body.dataset.p6Motion === 'on' && !portrait.classList.contains('p6-tapped')) {
        portrait.classList.remove('p6-speaking');
        void portrait.offsetWidth;
        portrait.classList.add('p6-speaking');
      }
      cancelDialogue();
      return true;
    }};
    window.dispatchEvent(new CustomEvent('rafayel:companion-dialogue',{detail}));
    if (controller.signal.aborted) return;
    // A ready model may take a moment. A bounded wait delivers the local fallback
    // rather than leaving a tap unanswered or writing a stale response.
    if (detail.pending && typeof detail.fallback === 'function') {
      dialogueTimer=setTimeout(()=>{ if (!controller.signal.aborted) detail.fallback(); if (dialogueController===controller) cancelDialogue(); },1200);
    } else if (!detail.fallback) {
      // Backward-compatible text-only fallback if a previous shell script is cached.
      say(kind==='tap'?'idle':kind); cancelDialogue();
    }
  }
  function refreshMiniLock() {
    const lock=id('lockNotion');
    id('p6miniLock').hidden=!mini;
    id('p6miniLock').disabled=!lock || lock.disabled;
  }
  function setMini(enabled) {
    mini=enabled;
    document.body.dataset.p6Mini=mini?'on':'off';
    id('p6mini').setAttribute('aria-pressed',String(mini));
    text('p6mini',mini?'返回完整陪伴':'🫧 迷你陪伴');
    refreshMiniLock();
  }
  id('p6mini').onclick=()=>{ activity(); setMini(!mini); };
  id('p6miniLock').onclick=()=>{ const lock=id('lockNotion'); if(lock && !lock.disabled) lock.click(); refreshMiniLock(); };
  for (const [name,kind] of [['p6poke','tap'],['p6comfort','comfort'],['p6rest','rest']]) {
    const button=id(name); if (button) button.onclick=()=>{ activity(); speak(kind); };
  }
  reduced?.addEventListener?.('change',settings);
  let previousPortraitTap=-Infinity;
  portrait.onclick=event=>{
    activity();
    if(event&&event.detail>0){const now=Date.now();if(now-previousPortraitTap>=0&&now-previousPortraitTap<=420){previousPortraitTap=-Infinity;event.preventDefault();const uri='spotify:playlist:6KaW5YgXF9Pro6G2PbABbM';window.dispatchEvent(new CustomEvent('rafayel:spotify-open',{detail:{uri}}));location.href=uri;return;}previousPortraitTap=now;}
    // The portrait responds immediately with the tap effect, independent of AI availability.
    if (document.body.dataset.p6Motion==='on') {
      portrait.classList.remove('p6-tapped');
      // Read layout to restart the short animation on another tap.
      void portrait.offsetWidth;
      portrait.classList.add('p6-tapped');
    }
    speak(id('p4recovery')?.checked?'comfort':'tap');
  };
  portrait.addEventListener('animationend',event=>{ if(event.animationName==='p6-tap') portrait.classList.remove('p6-tapped'); if(event.animationName==='p6-say-glow') portrait.classList.remove('p6-speaking'); });
  window.addEventListener('rafayel:visual-mood',e=>setMood(e.detail?.mood,e.detail?.label));
  window.addEventListener('rafayel:focus',e=>{
    if(e.detail?.action==='start') activeFocus=true;
    if(['stop','finish','mode'].includes(e.detail?.action)) activeFocus=false;
    activity();
  });
  // The lock is the existing authentication control, not a second session.
  window.addEventListener('rafayel:locked',()=>{ activity(); refreshMiniLock(); });
  window.addEventListener('rafayel:tasks',refreshMiniLock);
  window.addEventListener('rafayel:celebration',activity);
  window.addEventListener('pagehide',cancelDialogue);
  document.addEventListener('pointerdown',activity,{passive:true});
  document.addEventListener('keydown',activity);
  document.addEventListener('visibilitychange',()=>{ activity(); if(!document.hidden) setPeriod(); });
  function tick() {
    setPeriod(); refreshMiniLock();
    if (document.hidden || activeFocus || Date.now()<nextIdleAt) return;
    // No backlog: one quiet text greeting, then a cooldown. Never during focus.
    nextIdleAt=Date.now()+FOLLOWUP_MS;
    speak('idle');
  }

  function installStatus(value) { text('p6installStatus',value); id('p6installStatus').hidden=!value; }
  const standalone=()=>window.matchMedia?.('(display-mode: standalone)').matches || window.navigator?.standalone===true;
  function installedState() {
    if(standalone()) { id('p6install').hidden=true; installStatus('目前以獨立 App 視窗開啟。'); }
    else id('p6install').hidden=false;
  }
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault(); installPrompt=e; installStatus(''); installedState();
  });
  window.addEventListener('appinstalled',()=>{ installPrompt=null; id('p6install').hidden=true; installStatus('已安裝口袋陪伴。'); });
  id('p6install').onclick=async()=>{
    if (installPrompt) {
      const prompt=installPrompt; installPrompt=null;
      try {
        await prompt.prompt();
        const choice=await prompt.userChoice;
        installStatus(choice?.outcome==='accepted'?'安裝要求已接受。':'已取消安裝，仍可繼續使用網頁。');
      } catch { installStatus('目前無法顯示安裝提示，請使用瀏覽器的安裝或加入主畫面功能。'); }
    } else {
      installStatus('若瀏覽器支援，請從選單選擇「安裝應用程式」；iPhone/iPad Safari 請使用分享選單的「加入主畫面」。');
    }
  };
  // Cache only this repo's public static app shell, never the cross-origin Worker.
  if (window.navigator?.serviceWorker && window.isSecureContext) {
    window.navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{ /* Page remains fully usable without SW. */ });
  }
  setMood(id('p3mood').dataset.visualMood || 'idle',id('p3mood').dataset.visualLabel);
  setPeriod(); settings(); setMini(false); installedState();
  setInterval(tick,15000);
})();
