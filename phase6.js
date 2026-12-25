/* Browser-only visual pet; no new sensitive storage or external API. */
(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const KEY = 'rafayel-phase6-visual-v1';
  const IDLE_MS = 10 * 60 * 1000;
  const moodLabels = { idle:'悠閒陪伴 🐟', focus:'專心陪伴 🌊', rest:'陪妳休息 🫧', recovery:'陪妳慢慢來 🫧', concern:'關心妳 💜', happy:'替妳開心 ✨', proud:'得意洋洋 ✨' };
  let prefs = { motion:true, idle:true };
  let storageOK = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (typeof saved?.motion === 'boolean') prefs.motion = saved.motion;
    if (typeof saved?.idle === 'boolean') prefs.idle = saved.idle;
  } catch { storageOK = false; }
  let mini = false, activeFocus = false, lastActivity = Date.now(), idleShown = false, idleIndex = 0, installPrompt = null;
  const portrait = id('p6portrait');
  id('portrait').closest('section').dataset.p6Panel = 'pet';
  id('clock').closest('section').dataset.p6Panel = 'focus';
  const reduced = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function text(name,value) { const el=id(name); if (el.textContent !== value) el.textContent=value; }
  function setMood(mood) {
    const visual = Object.hasOwn(moodLabels,mood) ? mood : 'idle';
    portrait.dataset.mood = visual;
    text('p6visualMood', '海洋心情 · '+moodLabels[visual]);
  }
  function setPeriod() {
    const h = new Date().getHours();
    document.body.dataset.p6Period = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'day' : h >= 18 && h < 23 ? 'evening' : 'night';
  }
  function activity() { lastActivity=Date.now(); idleShown=false; }
  function settings() {
    id('p6motion').checked=prefs.motion;
    id('p6idle').checked=prefs.idle;
    document.body.dataset.p6Motion=prefs.motion && !reduced?.matches ? 'on' : 'off';
    if (!prefs.motion || reduced?.matches) portrait.classList.remove('p6-tapped');
    if (reduced?.matches) text('p6settingsStatus','裝置已設定減少動態效果，目前不播放動畫。');
    else text('p6settingsStatus',(prefs.motion?'動態效果已開啟：浮動、光暈與觸碰波紋。':'動態效果已關閉：靜態肖像。')+(storageOK?'':' 偏好僅暫存於此頁，無法保存到瀏覽器。'));
  }
  function save() {
    try { localStorage.setItem(KEY,JSON.stringify(prefs)); storageOK=true; } catch { storageOK=false; }
    settings();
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
  id('p6motion').onchange=()=>{ prefs.motion=id('p6motion').checked; save(); };
  id('p6idle').onchange=()=>{ prefs.idle=id('p6idle').checked; activity(); save(); };
  reduced?.addEventListener?.('change',settings);
  portrait.onclick=()=>{
    activity();
    // Reuse the existing Traditional Chinese dialogue and optional voice controls.
    if (document.body.dataset.p6Motion==='on') {
      portrait.classList.remove('p6-tapped');
      // Read layout to restart the short animation on another tap.
      void portrait.offsetWidth;
      portrait.classList.add('p6-tapped');
    }
    say(id('p4recovery')?.checked?'comfort':'idle');
  };
  portrait.addEventListener('animationend',event=>{ if(event.animationName==='p6-tap') portrait.classList.remove('p6-tapped'); });
  window.addEventListener('rafayel:visual-mood',e=>setMood(e.detail?.mood));
  window.addEventListener('rafayel:focus',e=>{
    if(e.detail?.action==='start') activeFocus=true;
    if(['stop','finish','mode'].includes(e.detail?.action)) activeFocus=false;
    activity();
  });
  // The lock is the existing authentication control, not a second session.
  window.addEventListener('rafayel:locked',()=>{ activity(); refreshMiniLock(); });
  window.addEventListener('rafayel:tasks',refreshMiniLock);
  document.addEventListener('pointerdown',activity,{passive:true});
  document.addEventListener('keydown',activity);
  document.addEventListener('visibilitychange',()=>{ activity(); if(!document.hidden) setPeriod(); });
  const idleLines = ['保鏢小姐，記得喝點水。不急，照自己的步調就好。','今天的海風很舒服。想休息一下就休息吧。','不用一直忙碌啦，給自己留一點空間。'];
  function tick() {
    setPeriod(); refreshMiniLock();
    if (!prefs.idle || document.hidden || activeFocus || idleShown || Date.now()-lastActivity<IDLE_MS) return;
    // One quiet text-only greeting per idle period, never while a timer is active.
    text('line',idleLines[idleIndex++ % idleLines.length]);
    idleShown=true;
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
  setMood(id('p3mood').dataset.visualMood || 'idle');
  setPeriod(); settings(); setMini(false); installedState();
  setInterval(tick,15000);
})();
