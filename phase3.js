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
  /* Annual diary: daily numeric local snapshots, synced only after authenticated tasks. */
  const JOURNAL_KEY='rafayel-phase3-journal-v1';
  const JOURNAL_SYNC='rafayel-journal-sync-v1';
  let journalSync=true;try{journalSync=localStorage.getItem(JOURNAL_SYNC)!=='off'}catch{}
  const JOURNAL_URL='https://rafayel-notion-api.krystaloyukling.workers.dev/journal';
  const SESSION_KEY='rafayel-companion-session-v2';
  const jFields=['study','work','rest','other','tasks','sessions'];
  const jDate=x=>typeof x==='string'&&/^20\d\d-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
  const jKey=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(x);
  const randomRecord=()=>{try{return crypto.randomUUID()}catch{return ''}};
  let viewYear=new Date().getFullYear(),viewMonth=new Date().getMonth()+1;
  let diary={},remoteDiary=[],journalUnlocked=false,journalBusy=false,journalAbort=null,journalGeneration=0,lastJournalRequest=0,lastJournalWrite=0,journalStable=true,journalStatus='本機紀錄',lastDiaryPaint='';
  function cleanRow(date,x={}) {
    const r={date,key:jKey(x.key)?x.key:randomRecord(),visited:x.visited===true,uploaded:typeof x.uploaded==='string'?x.uploaded:''};
    for(const k of jFields)r[k]=Math.min(safeNumber(x[k]),['tasks','sessions'].includes(k)?10000:86400);
    return r;
  }
  try {
    const saved=JSON.parse(localStorage.getItem(JOURNAL_KEY)||'{}');
    if(saved&&typeof saved==='object'&&!Array.isArray(saved))for(const [date,row] of Object.entries(saved))if(jDate(date)&&row&&typeof row==='object')diary[date]=cleanRow(date,row);
    // Migrate the one existing daily snapshot, never invent earlier history or a mode split.
    const legacy=JSON.parse(localStorage.getItem(STORAGE)||'null');
    if(legacy&&jDate(legacy.date)&&!diary[legacy.date]&&(legacy.focus||legacy.completed||legacy.sessions))diary[legacy.date]=cleanRow(legacy.date,{visited:true,other:legacy.focus,tasks:legacy.completed,sessions:legacy.sessions});
  }catch{}
  function journalRow(date=day()){return diary[date]||(diary[date]=cleanRow(date));}
  function journalPersist(force=false){
    if(!force&&Date.now()-lastJournalWrite<5000)return;
    try{localStorage.setItem(JOURNAL_KEY,JSON.stringify(diary));lastJournalWrite=Date.now();journalStable=true;}catch{journalStable=false;journalStatus='瀏覽器無法長期保存日誌；此頁暫存且不自動上傳。';}
  }
  function visitJournal(date=day()){
    const row=journalRow(date);
    if(!row.visited){row.visited=true;journalPersist(true);}
  }
  visitJournal();
  function journalInterval(mode,from,to,force=false){
    for(let start=from;start<to;){
      const endOfDay=new Date(start);endOfDay.setHours(24,0,0,0);
      const stop=Math.min(to,endOfDay.getTime());if(!(stop>start))break;
      const row=journalRow(day(start)),field=['study','work','rest'].includes(mode)?mode:'other';
      row.visited=true;row[field]=Math.min(86400,row[field]+(stop-start)/1000);start=stop;
    }
    journalPersist(force);
  }
  function snapshot(row){let left=86400;const out={date:row.date,key:row.key,visited:row.visited};
    for(const k of ['study','work','rest','other']){out[k]=Math.min(left,Math.floor(safeNumber(row[k])));left-=out[k];}
    out.tasks=Math.min(10000,Math.floor(safeNumber(row.tasks)));out.sessions=Math.min(1000,Math.floor(safeNumber(row.sessions)));return out;
  }
  function keyFromSession(){try{return sessionStorage.getItem(SESSION_KEY)||''}catch{return ''}}
  function safeRemote(row){return row&&jDate(row.date)&&jKey(row.key)&&typeof row.visited==='boolean'&&jFields.every(k=>Number.isSafeInteger(row[k])&&row[k]>=0&&row[k]<=86400);}
  const duration=x=>{const min=Math.floor(x/60);return min>=60?Math.floor(min/60)+' 小時 '+(min%60)+' 分':min+' 分';};
  function monthlySummary(days,year,currentMonth,currentDay){
    const months=Array.from({length:12},()=>({days:0,study:0,work:0,rest:0,recorded:false}));
    const dayRecords=new Map();
    for(const row of days){
      const m=months[Number(row.date.slice(5,7))-1];if(!m)continue;
      m.recorded=true;m.days+=row.visited?1:0;
      for(const k of ['study','work','rest'])m[k]+=row[k];
      dayRecords.set(row.date,row);
    }
    const totals={days:0,study:0,work:0,rest:0};
    for(const m of months)for(const k of Object.keys(totals))totals[k]+=m[k];
    const compact=x=>{const min=Math.floor(x/60);return min>=60?Math.floor(min/60)+'時 '+(min%60)+'分':min+' 分';};
    const cells=m=>[m.days+' 天',compact(m.study),compact(m.work),compact(m.rest)];
    const blank=['—','—','—','—'];
    const month=String(currentMonth).padStart(2,'0');
    const count=new Date(Number(year),currentMonth,0).getDate();
    const rows=Array.from({length:count},(_,i)=>{
      const date=year+'-'+month+'-'+String(i+1).padStart(2,'0'),r=dayRecords.get(date);
      return [String(i+1)+' 日',...(r?cells({days:r.visited?1:0,study:r.study,work:r.work,rest:r.rest}):blank)];
    });
    rows.push(['本月',...cells(months[currentMonth-1])]);
    const offset=(new Date(Number(year),currentMonth-1,1).getDay()+6)%7;
    const calendar=Array.from({length:42},(_,i)=>{const d=i-offset+1;if(d<1||d>count)return null;const date=year+'-'+month+'-'+String(d).padStart(2,'0'),r=dayRecords.get(date);return {d,today:d===currentDay,recorded:!!r,visited:r?.visited===true,study:Math.floor((r?.study||0)/60),work:Math.floor((r?.work||0)/60),rest:Math.floor((r?.rest||0)/60)};});
    const monthTotal='本月｜'+['陪伴 '+cells(months[currentMonth-1])[0],'讀書 '+duration(months[currentMonth-1].study),'工作 '+duration(months[currentMonth-1].work),'休息 '+duration(months[currentMonth-1].rest)].join(' · ');
    return {summary:year+' 年 '+currentMonth+' 月',rows,highlight:currentDay-1,heading:'日期',calendar,monthTotal,annual:totals,annualTotal:'全年陪伴 '+totals.days+' 天'};
  }
  const calendarTime=minutes=>Math.floor(minutes/60)+' 時 '+(minutes%60)+' 分';
  function annualPie(totals){
    const series=[['工作',totals.work,'#7083b8'],['讀書',totals.study,'#8aaee2'],['休息',totals.rest,'#a5d8f2']];
    const sum=series.reduce((a,x)=>a+x[1],0);
    let start=0;
    return series.map(([label,seconds,color])=>{const percent=sum?100*seconds/sum:0;const item={label,seconds,color,percent,start,end:start+percent};start+=percent;return item;});
  }

  let privateMonth='',privateEvents=[],privateCalendarReady=false;
  const privateMonthCache=new Map();let paintedPrivateMonth='',paintedPrivateEvents=null;
  function selectPrivateMonth(month){privateMonth=month;privateEvents=privateMonthCache.get(month)||[];privateCalendarReady=true;id('p3yearDetails').dataset.privateCalendar='on';lastDiaryPaint='';}
  const calendarMonthKey=()=>String(viewYear)+'-'+String(viewMonth).padStart(2,'0');
  const dateKey=d=>calendarMonthKey()+'-'+String(d).padStart(2,'0');
  const modeNames={studying:'讀書',working:'工作',resting:'休息'};
  function eventName(e){
    const t=String(e?.name||'');
    const tag=(Array.isArray(e?.tags)?e.tags:[]).find(x=>Object.hasOwn(modeNames,x));
    return tag&&t.toLowerCase()===tag?modeNames[tag]:t;
  }
  function privateForDay(date){return privateEvents.filter(e=>typeof e.first==='string'&&typeof e.last==='string'&&e.first<=date&&date<=e.last)}
  function imageIcon(icon){
    if(icon?.kind==='emoji'){const e=document.createElement('span');e.className='p3notionEmoji';e.textContent=icon.value;return e}
    if(icon?.kind!=='image'||typeof icon.value!=='string')return null;
    try{const u=new URL(icon.value);if(u.protocol!=='https:'||u.username||u.password)return null;
      const img=document.createElement('img');img.className='p3notionIcon';img.src=u.href;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';return img;
    }catch{return null}
  }
  function privateCard(e,full=false){
    const card=document.createElement(full?'li':'span');card.className=full?'p3notionDetailCard':'p3notionChip';
    const icon=imageIcon(e.icon);if(icon)card.append(icon);
    const text=document.createElement('span');text.className='p3notionText';text.textContent=eventName(e);card.append(text);
    return card;
  }
  window.addEventListener('rafayel:calendar-month',event=>{
    const value=event.detail;
    if(!value||value.month!==calendarMonthKey()||!Array.isArray(value.entries))return;
    if(Array.isArray(value.months)&&value.months.length<=13){for(const bucket of value.months){if(typeof bucket?.month==='string'&&/^20[0-9]{2}-(?:0[1-9]|1[0-2])$/.test(bucket.month)&&Array.isArray(bucket.entries))privateMonthCache.set(bucket.month,bucket.entries)}}
    privateMonthCache.set(value.month,value.entries);
    selectPrivateMonth(value.month);
    lastDiaryPaint='';showYear();
    id('p3todayAgenda').hidden=true;
  });
  window.addEventListener('rafayel:focus-calendar-created',event=>{
    if(!privateCalendarReady)return;
    const e=event.detail;
    if(!e||typeof e.first!=='string'||!/^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(e.first)||e.first!==e.last||!Array.isArray(e.tags)||!e.tags.some(t=>Object.hasOwn(modeNames,t)&&e.name?.toLowerCase()===t))return;
    const month=e.first.slice(0,7);
    // An unseen month will be read normally when opened; never replace its full calendar with a lone card.
    if(!privateMonthCache.has(month))return;
    const prior=privateMonthCache.get(month),exists=prior.findIndex(x=>x.first===e.first&&x.last===e.last&&x.name?.toLowerCase()===e.name.toLowerCase()&&x.tags?.some(t=>e.tags.includes(t)));
    if(exists>=0&&prior[exists].icon)return;
    const next=exists>=0?prior.map((x,j)=>j===exists?{...x,icon:e.icon||x.icon}:x):[...prior,e].sort((a,b)=>a.start.localeCompare(b.start)||a.name.localeCompare(b.name));
    privateMonthCache.set(month,next);
    if(month===calendarMonthKey()){selectPrivateMonth(month);showYear();}
  });
  window.addEventListener('rafayel:calendar-loading',event=>{
    const month=event.detail?.month||calendarMonthKey();if(month!==calendarMonthKey())return;
    selectPrivateMonth(month);id('p3todayAgendaRows').replaceChildren();
    id('p3todayAgenda').hidden=privateMonthCache.has(month);
    setText('p3todayAgendaStatus','正在同步許願池月曆…');showYear();
  });
  window.addEventListener('rafayel:calendar-error',event=>{
    const month=event.detail?.month||calendarMonthKey();if(month!==calendarMonthKey())return;
    selectPrivateMonth(month);id('p3todayAgendaRows').replaceChildren();
    id('p3todayAgenda').hidden=false;
    setText('p3todayAgendaStatus',privateMonthCache.has(month)?'暫時無法更新許願池，保留本次解鎖已載入的行程。':'暫時無法讀取許願池，將自動再試。');showYear();
  });
  window.addEventListener('rafayel:calendar-clear',()=>{
    privateMonthCache.clear();lastAgendaSample=null;privateMonth='';privateEvents=[];privateCalendarReady=false;paintedPrivateMonth='';paintedPrivateEvents=null;
    delete id('p3yearDetails').dataset.privateCalendar;
    id('p3todayAgendaRows').replaceChildren();id('p3todayAgendaStatus').textContent='';id('p3todayAgenda').hidden=true;
    if(privateDialogue)message('私人行程已收起。今天想聊什麼，都可以慢慢來。');
    closeTalkChoices();lastDiaryPaint='';showYear();
  });
  function showYear(){
    const now=new Date(),year=String(viewYear);
    const combined=new Map();
    for(const row of [...remoteDiary,...Object.values(diary).map(snapshot)]){
      if(!row.date.startsWith(year+'-'))continue;
      const key=row.date+'|'+row.key,previous=combined.get(key);
      if(!previous)combined.set(key,{...row});else{previous.visited||=row.visited;for(const k of jFields)previous[k]=Math.max(previous[k],row[k]);}
    }
    const byDay=new Map();
    for(const row of combined.values()){
      const total=byDay.get(row.date)||{date:row.date,visited:false,study:0,work:0,rest:0};
      total.visited||=row.visited;for(const k of ['study','work','rest'])total[k]+=row[k];
      byDay.set(row.date,total);
    }
    const view=monthlySummary([...byDay.values()],year,viewMonth,now.getFullYear()===viewYear&&now.getMonth()+1===viewMonth?now.getDate():-1);
    const today=byDay.get(day())||diary[day()]||{visited:false,study:0,work:0,rest:0};
    const todayText='今天｜陪伴 '+(today.visited?'1 天':'—')+' · 讀書 '+duration(today.study)+' · 工作 '+duration(today.work)+' · 休息 '+duration(today.rest);
    setText('p3summary',todayText);
    const sig=JSON.stringify(view)+'|'+journalStatus;
    if(sig===lastDiaryPaint)return;lastDiaryPaint=sig;
    setText('p3yearSummary',view.summary);setText('p3journalStatus',journalStatus);setText('p3dateHeading',view.heading);
    const root=id('p3journalRows');root.replaceChildren();
    const grid=id('p3calendar'),table=id('p3yearTable');const retainPrivateGrid=privateCalendarReady&&paintedPrivateMonth===privateMonth&&paintedPrivateEvents===privateEvents;if(!retainPrivateGrid){grid.replaceChildren();paintedPrivateMonth=privateCalendarReady?privateMonth:'';paintedPrivateEvents=privateCalendarReady?privateEvents:null;}
    const annual=id('p3annual'),legend=id('p3annualRows'),pie=id('p3annualPie');
    annual.hidden=!view.annual;legend.replaceChildren();pie.replaceChildren();setText('p3annualTotal',view.annualTotal||'');
    if(view.annual){
      const slices=annualPie(view.annual),sum=slices.reduce((total,x)=>total+x.seconds,0);
      if(sum>0){
        pie.style.background='conic-gradient('+slices.filter(x=>x.seconds>0).map(x=>x.color+' '+x.start+'% '+x.end+'%').join(',')+')';
        for(const x of slices.filter(x=>x.seconds>0)){
          const angle=(x.start+x.percent/2)*Math.PI*2/100,tag=document.createElement('span');
          const small=x.percent<14,tiny=x.percent<5,radius=tiny?40:small?36:28;
          tag.className='p3pieLabel'+(small?' p3pieSmall':'')+(tiny?' p3pieTiny':'');tag.style.left=(50+radius*Math.sin(angle))+'%';tag.style.top=(50-radius*Math.cos(angle))+'%';tag.style.color='#0d1438';if(small){const label=document.createElement('span');label.textContent=x.label;const percent=document.createElement('span');percent.textContent=(x.percent<1?x.percent.toFixed(1):x.percent.toFixed(1).replace(/\\.0$/,''))+'%';tag.append(label,percent);}else tag.textContent=x.label+' '+Math.round(x.percent)+'%';pie.append(tag);
        }
        pie.setAttribute('aria-label',slices.map(x=>x.label+' '+x.percent.toFixed(1)+'%').join('，'));
      } else {
        pie.style.background='#b7c6dd';const empty=document.createElement('span');empty.className='p3pieEmpty';empty.textContent='尚無計時紀錄';pie.append(empty);pie.setAttribute('aria-label','尚無計時紀錄');
      }
      for(const x of slices){const row=document.createElement('div');row.className='p3pieLegend';const chip=document.createElement('i');chip.style.background=x.color;const label=document.createElement('span');label.textContent=x.label;const result=document.createElement('strong');result.textContent=calendarTime(Math.floor(x.seconds/60))+' · '+(sum?x.percent.toFixed(1)+'%':'—');row.append(chip,label,result);legend.append(row);}
      const total=document.createElement('p');total.className='p3pieTotal';total.textContent='全年計時合計 '+calendarTime(Math.floor(sum/60));legend.append(total);
    }
    grid.hidden=!view.calendar;table.hidden=!!view.calendar;setText('p3monthTotal',view.monthTotal||'');
    if(view.calendar){
      if(retainPrivateGrid)return;
      for(const name of ['一','二','三','四','五','六','日']){const h=document.createElement('div');h.className='p3calHead';h.textContent=name;grid.append(h);}
      for(const d of view.calendar){const box=document.createElement(d?'button':'div');box.className='p3calCell';if(d){box.type='button';box.onclick=()=>setText('p3dayDetail',viewYear+' 年 '+viewMonth+' 月 '+d.d+' 日｜'+(d.recorded?'工作 '+calendarTime(d.work)+' · 讀書 '+calendarTime(d.study)+' · 休息 '+calendarTime(d.rest):'尚無紀錄'));if(d.today)box.classList.add('p3calToday');const date=document.createElement('strong');date.textContent=String(d.d);box.append(date);if(d.visited){const dot=document.createElement('i');dot.className='p3calDot';dot.setAttribute('aria-hidden','true');box.append(dot);}const privateView=privateCalendarReady&&privateMonth===calendarMonthKey();if(!privateView&&d.recorded){const group=document.createElement('div');group.className='p3calEntries';for(const [label,minutes] of [['工作',d.work],['讀書',d.study],['休息',d.rest]]){const line=document.createElement('span');line.className='p3calEntry';const name=document.createElement('b');name.textContent=label;const time=document.createElement('span');time.textContent=calendarTime(minutes);line.append(name,time);group.append(line);}box.append(group);const compact=document.createElement('span');compact.className='p3calCompact';compact.textContent=d.visited?'查看':'—';box.append(compact);}else if(!privateView){const dash=document.createElement('span');dash.className='p3calNoData';dash.textContent='—';box.append(dash);}if(privateView){const eventDate=dateKey(d.d),events=privateForDay(eventDate);if(events.length){const list=document.createElement('div');list.className='p3notionCards';for(const e of events)list.append(privateCard(e));box.append(list);}box.onclick=null;box.setAttribute('title',events.map(eventName).join(' · '));}box.setAttribute('aria-label',d.d+' 日'+(d.recorded?('，陪伴 '+(d.visited?'有':'無')+'，讀書 '+d.study+' 分鐘，工作 '+d.work+' 分鐘，休息 '+d.rest+' 分鐘'):'，尚無紀錄'));}else box.classList.add('p3calBlank');grid.append(box);}
      return;
    }
    for(const [rowIndex,values] of view.rows.entries()){
      const tr=document.createElement('tr');if(rowIndex===view.highlight)tr.style.background='rgba(135,165,225,0.19)';if(rowIndex===view.rows.length-1){tr.style.fontWeight='bold';tr.style.borderTop='1px solid currentColor';}
      for(const [i,value] of values.entries()){
        const td=document.createElement(i===0?'th':'td');if(i===0)td.scope='row';td.textContent=value;td.style.padding='0.1em';td.style.height='1.25em';td.style.verticalAlign='middle';tr.append(td);
      }
      root.append(tr);
    }
  }
  async function syncJournal(force=false,readYear=false){
    const key=keyFromSession();
    if(!journalSync||!journalUnlocked||!key||journalBusy||!journalStable)return;
    if(!force&&Date.now()-lastJournalRequest<120000)return;
    lastJournalRequest=Date.now();journalBusy=true;
    const generation=journalGeneration,controller=new AbortController();journalAbort=controller;
    const timeout=setTimeout(()=>controller.abort(),12000);
    const headers={Authorization:'Bearer '+key,'Content-Type':'application/json'};
    try {
      const dirty=Object.values(diary).filter(r=>jKey(r.key)&&r.visited&&r.uploaded!==JSON.stringify(snapshot(r))).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
      for(const row of dirty){
        if(controller.signal.aborted||generation!==journalGeneration)break;
        const data=snapshot(row),signature=JSON.stringify(data);
        const res=await fetch(JOURNAL_URL,{method:'PATCH',headers,body:signature,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
        const reply=await res.json();
        if(generation!==journalGeneration||controller.signal.aborted)return;
        if(!res.ok||!reply.success||!safeRemote(reply.entry)||reply.entry.date!==data.date||reply.entry.key!==data.key)throw Error('sync failed');
        row.uploaded=signature;journalPersist(true);
      }
      if(generation===journalGeneration&&!controller.signal.aborted){
        const year=String(viewYear);
        if(/^20\d\d$/.test(year)){
          const res=await fetch(JOURNAL_URL+'?year='+year,{headers,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});
          const reply=await res.json();
          if(generation!==journalGeneration||controller.signal.aborted)return;
          if(!res.ok||!reply.success||!Array.isArray(reply.entries))throw Error('read failed');
          if(year===String(viewYear))remoteDiary=reply.entries.filter(safeRemote);
        }
      }
      if(generation===journalGeneration)journalStatus='已自動同步至 Notion';
    }catch{if(generation===journalGeneration)journalStatus='本機紀錄已保留；背景同步待重試。';}
    finally{clearTimeout(timeout);if(generation===journalGeneration){journalBusy=false;journalAbort=null;showYear();}}
  }

  let previous = null, current = null, todayProgress = null, syncState = 'unknown';
  let active = null, selectedMode = null, elapsed = 0, reminded = false, recovery = false;

  const panel = document.createElement('section');
  panel.innerHTML = '<h2>🐟 海洋陪伴日誌</h2><p id="p3mood" role="status"></p><p id="p3dialogue" aria-live="polite"></p><p id="p3summary"></p><button type="button" id="p3talk">聊聊今天</button><button type="button" id="p3rest">我休息好了</button><div id="p3talkChoices" hidden role="group" aria-label="今天的心情"><p>今天過得怎麼樣？</p><button type="button" id="p3talkGood">還不錯</button><button type="button" id="p3talkTired">有點累</button><button type="button" id="p3talkStress">壓力有點大</button><button type="button" id="p3talkSkip">先陪陪我</button></div><div id="p3yearDetails"><h3>🌊 年度陪伴日誌</h3><div id="p3monthNav"><button type="button" id="p3prev" aria-label="上個月">‹</button><p id="p3yearSummary"></p><button type="button" id="p3next" aria-label="下個月">›</button><button type="button" id="p3today">本月</button></div><div class="p3calendarFrame"><div id="p3calendar" role="group" aria-label="每月陪伴月曆" hidden></div><table id="p3yearTable" style="width:100%;table-layout:fixed;border-collapse:collapse;height:100%;text-align:center;font-size:clamp(0.7rem,2.25vw,0.9rem);line-height:1.15;overflow-wrap:anywhere" hidden><thead><tr><th scope="col" id="p3dateHeading">日期</th><th scope="col">陪伴</th><th scope="col">讀書</th><th scope="col">工作</th><th scope="col">休息</th></tr></thead><tbody id="p3journalRows"></tbody></table></div><p id="p3dayDetail" role="status">選擇日期查看詳細時間。</p><p id="p3monthTotal"></p><div id="p3todayAgenda" hidden><p id="p3todayAgendaStatus" role="status"></p><ul id="p3todayAgendaRows"></ul></div><details id="p3annualDetails"><summary>年度回顧</summary><div id="p3annual" hidden><div class="p3annualChart"><div id="p3annualPie" role="img" aria-label="年度時間圓餅圖"></div><div id="p3annualRows"></div></div><p id="p3annualTotal"></p></div><p id="p3journalStatus" role="status"></p><label><input type="checkbox" id="p3journalSync"> 同步年度日誌至 Notion</label><p><small>關閉後本機繼續記錄，不讀寫 Notion 日誌；既有雲端紀錄請在 Notion 管理。</small></p><p><small>陪伴以小窩開啟的日期計算；• 表示當天有陪伴，工作／讀書／休息以時、分顯示；— 表示尚無紀錄。全年可查看年度回顧；點擊日期查看詳細時間。</small></p><p><small id="p3privacy">日誌只保存日期、計時與任務完成數；開啟日誌同步且 Notion 已連線時自動同步。無對話、心情、任務名稱或金鑰。各裝置計時加總可能重疊，任務次數以每日較高觀察數估計。可在 Notion 管理保存的日誌。</small></p></details></div>';
  id('clock').closest('section').after(panel);
  id('p3talkChoices').hidden=true;

  function setText(name, value) {
    const output = id(name);
    if (output.textContent !== value) output.textContent = value;
  }
  let privateDialogue = false;
  function message(text, isPrivate=false) { privateDialogue=isPrivate; setText('p3dialogue', text); }
  function closeTalkChoices() { id('p3talkChoices').hidden=true; }
  function persist() {
    try { localStorage.setItem(STORAGE, JSON.stringify(stats)); storageAvailable = true; }
    catch { storageAvailable = false; }
  }
  function rollover(now = Date.now()) {
    if (stats.date !== day(now)) {
      stats = empty(day(now));
      if(!document.hidden)visitJournal(day(now));
      // An overnight snapshot comparison could attribute yesterday's changes to today.
      previous = null;
      persist();
      return true;
    }
    return false;
  }
  function mood() {
    if (recovery) return 'recovery';
    const mode=active?.mode || selectedMode;
    if(mode==='rest')return 'rest';
    if(reminded)return 'concern';
    if(['study','work'].includes(mode)||active)return 'focus';
    if(current?.total&&current.completed===current.total)return 'proud';
    if(current?.completed>0||stats.completed>0||stats.sessions>0)return 'happy';
    return 'idle';
  }
  const moodLines={idle:['小魚在看海 🐟','畫室的顏料正好乾了 🐟','悠閒地吹海風 🐟'],focus:['畫室安靜模式 🌊','小魚陪妳專心 🌊','認真守著這一筆 🌊'],rest:['小魚也歇一會兒 🫧','跟著潮水放慢 🫧','畫筆暫時放下 🫧'],recovery:['畫布留白中 🫧','讓海風慢下來 🫧','陪妳慢慢喘息 🫧'],concern:['小魚皺起眉頭 💜','該讓眼睛歇會兒 💜','有點放心不下妳 💜'],happy:['畫布多了一抹亮色 ✨','浪花替妳鼓掌 ✨','小魚的心情亮了 ✨'],proud:['哼，小魚有點得意 ✨','今天的畫值得裱起來 ✨','替保鏢小姐鼓掌 ✨']};
  let moodPick={key:'',label:''};
  let lastCalendarPaint=-Infinity;
  function paint() {
    const visual=mood(),h=new Date().getHours(),band=h<5||h>=23?'night':h<12?'morning':h<18?'noon':'evening',key=visual+'|'+band;
    if(moodPick.key!==key){const pool=moodLines[visual].filter(x=>x!==moodPick.label);moodPick={key,label:pool[Math.floor(Math.random()*pool.length)]};}
    const moodText=moodPick.label;
    setText('p3mood','傲嬌碎嘴魚的心情：'+moodText);
    const el=id('p3mood');
    if(el.dataset.visualMood!==visual||el.dataset.visualLabel!==moodText){el.dataset.visualMood=visual;el.dataset.visualLabel=moodText;window.dispatchEvent(new CustomEvent('rafayel:visual-mood',{detail:{mood:visual,label:moodText}}));}
    if(Date.now()-lastCalendarPaint>=15000){lastCalendarPaint=Date.now();showYear();}
    if (!storageAvailable) setText('p3privacy', '瀏覽器目前無法保存統計，僅於此頁暫存。不保存 Notion 任務內容或金鑰。');
    else setText('p3privacy', '日誌只保存日期、計時與任務完成數；開啟日誌同步且 Notion 已連線時自動同步。無對話、心情、任務名稱或金鑰。各裝置計時加總可能重疊，任務次數以每日較高觀察數估計。可在 Notion 管理保存的日誌。');
  }
  // Compose context-aware lines locally, without storing conversations or sending data to any model.
  const usedLines=new Set();
  let previousLine='';
  const endings=["哼，照妳自己的節奏畫就好。","不用跟時鐘比快，畫室也有留白。","先喝口水吧，別把自己忘了。","海潮不催妳，慢慢來。","給今天留點舒服的空白。","小魚也不會一口氣游遍整片海。","想先歇一歇，都由妳決定。","保鏢小姐，妳自己也要好好照顧。"];
  const gentle=["畫筆放一放吧，保鏢小姐。","累了就在窗邊坐一下。","哼，休息不需要先交一幅作品。","海水也有退潮的時候。","今天的畫可以明天接著畫。","先喝水，讓肩膀鬆一點。"];
  const reminders=["畫筆用了這麼久，也得讓眼睛歇一歇。","保鏢小姐，喝口水啦。","去看看遠處的光，別一直盯著螢幕。","哼，不用跟時鐘比耐力。","給肩膀和眼睛放個小假。"];
  const idle=["保鏢小姐，今天想從哪一抹顏色開始？","哼，畫室門沒關，來坐坐吧。","今天想先做哪一件小事？","先喘口氣，沒想好也不用急。","小魚今天想看海，妳呢？"];
  const free=["清單沒塞滿？那就留點空白。","難得有空，不妨去看看海色。","哼，空閒也是很好的顏色。","今天可以慢慢喝一杯喜歡的飲料。","畫冊不必每頁都畫滿。"];
  const finished=["全部任務完成啦，保鏢小姐，做得不錯嘛！","清單收好了，畫室也該收工啦。","哼，今天的努力可以裱起來了。","這頁畫得不錯，先安心休息吧。","任務都收好啦，別急著加新的。"];
  const restOpen=["休息好了？哼，慢慢回來就好。","歡迎回到畫室，保鏢小姐。","剛才的空白留得很好。","想再休息一下也沒關係啦。","海潮不急著回來，妳也不用急。","先伸個懶腰，再決定要不要繼續。"];
  function varied(openings, closes=endings) {
    const all=openings.flatMap(a=>closes.map(b=>a+' '+b));
    let choices=all.filter(x=>x!==previousLine&&!usedLines.has(x));
    if(!choices.length){for(const x of all)usedLines.delete(x);choices=all.filter(x=>x!==previousLine);}
    const line=(choices.length?choices:all)[Math.floor(Math.random()*(choices.length||all.length))];
    usedLines.add(line);previousLine=line;return line;
  }
  function contextual() {
    if (recovery) return varied(gentle);
    if (reminded) return varied(reminders);
    if (syncState === 'failed') return varied(['Notion 暫時沒有更新成功。','清單暫時連不上，先不用急。','妳的任務資料尚未刷新。','連線等一下再看看就好。'],endings);
    if (!current) return varied(idle);
    if (!current.total) return varied(free);
    if (current.completed === current.total) return varied(finished);
    const done=current.completed,left=current.total-done;
    if (!done) return varied(['清單上還有 '+left+' 項，先挑一件開始。','保鏢小姐，'+left+' 項不用一次做完。','今天的 '+left+' 項任務可以慢慢拆開。','先從 '+left+' 項裡選最重要的一件吧。','清單等著妳，不需要一口氣趕完。','先想想今天最想完成哪一件。','還有 '+left+' 項，別急著全都處理。','一件一件來，先做容易開始的那個。']);
    return varied(['已經完成 '+done+' 項，還有 '+left+' 項。','今天的 '+done+' 項成果很值得肯定。','又往前走了 '+done+' 小步，剩下的慢慢來。','哼，'+done+' 項已經搞定啦。','還有 '+left+' 項，先看看哪一件最重要。','妳已經完成 '+done+' 項任務，喘口氣也可以。','別小看已完成的 '+done+' 項喔。','清單正在變短，妳的努力都算數。']);
  }
  function talk() { message(contextual()); }
  // Explicit companionship actions use the already authenticated, fixed calendar
  // snapshot for today's date, never the currently selected month or a new network request.
  // The agenda is planned activity, not evidence of completion.
  function todayCompanionContext() {
    if (syncState!=='connected'||!journalUnlocked||!privateCalendarReady) return null;
    const date=day(), entries=privateMonthCache.get(date.slice(0,7));
    const agenda=Array.isArray(entries)?entries.filter(e=>typeof e.first==='string'&&typeof e.last==='string'&&e.first<=date&&date<=e.last):null;
    const progress=todayProgress||current;
    return {agenda, done:progress?.completed||0, total:progress?.total||0};
  }
  // Randomly pick a real scheduled activity, not a focus-mode card generated
  // by the companion. User-owned titles stay in page memory and are rendered
  // as text, never sent to an external model or saved in conversation history.
  let lastAgendaSample=null;
  function isFocusModeCard(e) {
    const title=String(e?.name||'').trim().toLowerCase();
    return ['working','studying','resting','工作','讀書','休息'].includes(title) ||
      (Array.isArray(e?.tags)&&e.tags.some(tag=>Object.hasOwn(modeNames,String(tag).toLowerCase())));
  }
  function randomAgendaLine(context) {
    if(!Array.isArray(context.agenda))return '今天的行程還沒翻開，先在畫室坐一下吧。';
    const available=[...new Set(context.agenda.filter(e=>!isFocusModeCard(e)).map(eventName).map(n=>n.replace(/\s+/g,' ').trim()).filter(Boolean))];
    if(!available.length){
      lastAgendaSample=null;
      return varied([
        '今天沒有其他已安排的活動，正好在畫布上留一片空白。',
        '難得有一段空檔，去看看窗外的顏色吧。',
        '哼，今天不用把一整張畫布填滿。',
        '沒有額外行程也很好，保鏢小姐，先吹吹海風吧。',
        '今天不必找事做，喝杯喜歡的飲料也很好。',
        '把今天的空白留給妳自己，想怎麼過都可以。'
      ],['']).trim();
    }
    const date=day();
    const candidates=available.length>1&&lastAgendaSample?.date===date?available.filter(n=>n!==lastAgendaSample.name):available;
    const name=candidates[Math.floor(Math.random()*candidates.length)];
    if(!name)return '今天可以照妳自己舒服的節奏安排。';
    lastAgendaSample={date,name};
    const label='「'+(name.length>70?name.slice(0,67)+'…':name)+'」';
    const phrases=recovery?[
      '今天有'+label+'，但畫筆也能先放一放，休息不需要理由。',
      '看見'+label+'了，今天可以自己決定節奏。'
    ]:/github|project|command center|專案/i.test(name)?[
      '今天有'+label+'。哼，先完成一筆，再想下一筆嘛。',
      '今天安排了'+label+'，別急著把整張畫一次畫完。',
      '看到'+label+'了，留下一點清楚的進度就很好。'
    ]:/uol|cisco|course|學習|考試|certification|研究/i.test(name)?[
      '今天有'+label+'，像調顏料一樣慢慢弄懂一個重點吧。',
      '今天安排了'+label+'，讀到累了就放下書看看遠處。',
      '哼，'+label+'可以一小段一小段來，不用跟時鐘較勁。'
    ]:/ballet|exercise|運動|skincare|self care|保養/i.test(name)?[
      '今天有'+label+'，那是留給自己的顏色，慢慢享受。',
      '今天安排了'+label+'，保鏢小姐，選舒服的節奏就好。',
      '看到'+label+'了，別忘了生活也有好玩的地方。'
    ]:/medium|youtube|article|創作|writing/i.test(name)?[
      '今天有'+label+'，有靈感就先記一筆，畫布可以慢慢填。',
      '今天安排了'+label+'，哼，先讓想法有個形狀就好了。',
      '看到'+label+'了，留點空白，創作才有呼吸的地方。'
    ]:[
      '今天有'+label+'，想怎麼安排這一筆由妳決定。',
      '看到'+label+'了，別忘了留點時間給自己。',
      '今日畫冊裡有'+label+'，慢慢過就好。'
    ];
    return phrases[Math.floor(Math.random()*phrases.length)];
  }
  function todayReflection(context) {
    const plan=randomAgendaLine(context);
    const progress=context.total?'即時任務已完成 '+context.done+'／'+context.total+' 項。':'今天沒有讀到即時待辦。';
    const ending=recovery?'畫筆先放一放，妳可以慢慢休息。':context.done>0?'哼，已經做過的每一筆都算數，別忘了照顧自己。':endings[Math.floor(Math.random()*endings.length)];
    return '保鏢小姐，'+plan+'\n'+progress+'\n'+ending;
  }
  function openTodayTalk() {
    const context=todayCompanionContext();
    if(context){closeTalkChoices();message(todayReflection(context),true);return;}
    id('p3talkChoices').hidden=false;
    message('保鏢小姐，今天的畫布是什麼顏色？選一下最接近妳的心情就好。');
  }
  const localMoodReplies={
    good:['今天的顏色挺亮嘛，這份好心情留給自己。','哼哼，有一點值得開心的事情就很棒嘛。'],
    tired:['累了就先把畫筆擱在一旁，不用證明什麼。','保鏢小姐，今天先留點力氣給自己吧。'],
    stress:['先不要一次想完所有事情。慢慢呼吸，妳可以停一下。','事情再多也不用一口氣處理，現在先照顧自己。'],
    skip:['不用解釋今天發生什麼，安靜地待一會兒也好。','那就先陪妳吹吹海風吧，不急著說話。']
  };
  for(const [name,kind] of [['p3talkGood','good'],['p3talkTired','tired'],['p3talkStress','stress'],['p3talkSkip','skip']]){
    id(name).onclick=()=>{closeTalkChoices();message(varied(localMoodReplies[kind]));};
  }
  function restReflection() {
    const context=todayCompanionContext();
    if(!context)return varied(restOpen,['想繼續、再休息一下，或什麼都不做，都可以。','妳自己決定下一步，不用急。']);
    const progress=context.done>0?'妳剛才的努力值得肯定：即時任務已完成 '+context.done+'／'+context.total+' 項。':'休息本身就值得肯定，不需要先完成任務才可以休息。';
    return '歡迎回來，保鏢小姐。'+progress+'\n'+randomAgendaLine(context)+'\n'+'哼，想繼續畫下一筆，還是再休息一會兒，都由妳決定。';
  }
  function celebrate(count) {
    stats.completed += count;
    const j=journalRow(stats.date);j.visited=true;j.tasks+=count;journalPersist(true);
    persist();
    message(recovery ? '做了一點就很棒啦。不用再多做什麼，休息也值得肯定。' : reminded
      ? '又完成 ' + count + ' 項！做得很好，現在真的該休息一下啦。'
      : '哼哼，又完成 ' + count + ' 項任務！這一筆值得收進畫冊。');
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
    const weekDays=['星期一','星期二','星期三','星期四','星期五','星期六','星期日'];
    const weekday=weekDays[(new Date().getDay()+6)%7];
    const grouped=tasks.some(t=>Object.hasOwn(t,'weekday'));
    const todayTasks=grouped?tasks.filter(t=>t.weekday===weekday):null;
    todayProgress=todayTasks?{total:todayTasks.length,completed:todayTasks.filter(t=>t.checked===true).length}:null;
    syncState = 'connected';
    closeTalkChoices();journalUnlocked=true;void syncJournal();
    if (added) celebrate(added);
    else if (changed) talk();
    paint();
  });
  window.addEventListener('rafayel:sync-failed', () => {
    rollover();
    // A read/PATCH error does not prove the task list is current. Keep only the
    // in-memory baseline to observe confirmed changes after a successful retry.
    current = null;todayProgress=null;
    syncState = 'failed';
    talk();
    paint();
  });
  window.addEventListener('rafayel:locked', () => {
    rollover();
    previous = null;
    current = null;todayProgress=null;
    syncState = 'locked';
    lastAgendaSample=null;closeTalkChoices();journalUnlocked=false;journalGeneration++;journalAbort?.abort();journalAbort=null;journalBusy=false;remoteDiary=[];lastJournalRequest=0;journalStatus=journalSync?'本機紀錄':'日誌雲端同步已停用';
    message('陪伴已鎖定。想聊天的時候，我就在這裡。');
    showYear();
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
    const rolled=rollover(now);
    if (!active) return;
    const until = Math.min(now, active.end);
    if (until <= active.last) return;
    const seconds = (until - active.last) / 1000;
    journalInterval(active.mode,active.last,until,rolled);
    if(active.mode==='rest'){active.last=until;return;}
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
    message(varied(restOpen));
    window.dispatchEvent(new Event('rafayel:rested'));
  }
  window.addEventListener('rafayel:focus', event => {
    const { action, mode, end, startedAt } = event.detail;
    const now = Date.now();
    advance(now);
    if (action === 'start') {
      selectedMode = mode;
      active = { mode, end, last: startedAt };
    } else if (action === 'finish') {
      if (active?.mode === 'rest') rested();
      else if (active) {
        stats.sessions++;
        const j=journalRow(stats.date);j.visited=true;j.sessions++;journalPersist(true);
        persist();
        if (!reminded) message('一個專注時段完成啦！記得給自己一點喘息的時間。');
      }
      journalPersist(true);
      active = null;
      selectedMode = null;
    } else if (action === 'stop' || action === 'mode') {
      if (action === 'mode') selectedMode = mode;
      journalPersist(true);
      active = null;
    }
    paint();
  });
  function selectMonth(delta) {
    const d=delta===0?new Date():new Date(viewYear,viewMonth-1+delta,1);
    const oldYear=viewYear;viewYear=d.getFullYear();viewMonth=d.getMonth()+1;
    if(oldYear!==viewYear){remoteDiary=[];lastJournalRequest=-Infinity;void syncJournal(true,true);}
    setText('p3dayDetail','選擇日期查看詳細時間。');if(privateCalendarReady)selectPrivateMonth(calendarMonthKey());showYear();const cached=privateCalendarReady&&privateMonthCache.has(calendarMonthKey());if(cached)id('p3todayAgenda').hidden=true;window.dispatchEvent(new CustomEvent('rafayel:calendar-select',{detail:{month:calendarMonthKey(),cached}}));
  }
  id('p3journalSync').checked=journalSync;
  id('p3journalSync').onchange=()=>{
    journalSync=id('p3journalSync').checked;
    try{localStorage.setItem(JOURNAL_SYNC,journalSync?'on':'off')}catch{}
    journalGeneration++;journalAbort?.abort();journalAbort=null;journalBusy=false;remoteDiary=[];lastJournalRequest=0;
    journalStatus=journalSync?'本機紀錄 · 等待同步':'日誌雲端同步已停用';
    showYear();if(journalSync)void syncJournal(true,true);
  };
  id('p3prev').onclick=()=>selectMonth(-1);id('p3next').onclick=()=>selectMonth(1);id('p3today').onclick=()=>selectMonth(0);
  id('p3talk').onclick = () => { advance(); openTodayTalk(); paint(); };
  id('p3rest').onclick = () => {
    advance();closeTalkChoices();rested();
    window.dispatchEvent(new Event('rafayel:rest-choice'));
    const context=todayCompanionContext();
    message(restReflection(),!!context);paint();
  };
  // Flush on navigation and catch up after timer throttling or page visibility changes.
  window.addEventListener('pagehide', () => { advance(); journalPersist(true); });
  document.addEventListener('visibilitychange', () => { if(!document.hidden)visitJournal();advance(); paint();if(!document.hidden)void syncJournal(); });
  setInterval(() => { advance(); if(!document.hidden){visitJournal();paint();} }, 1000);
  setInterval(() => { if(!document.hidden)void syncJournal(); }, 30000);
  talk();
  paint();
})();


