(() => {
  const defaultPlan = {kind:'standard', cadence:'fixed', wake:'', alternate:'', zone:''};
  const types = {
    standard:'General routine', student:'Student', shifts:'Shift worker',
    parent:'Parent or caregiver', travel:'Traveller'
  };
  const prompts = {
    standard:'Log your main sleep period, including any time awake.',
    student:'Log your main sleep before or after classes. Note schedule changes such as exams if useful.',
    shifts:'Log your longest sleep period, even if you slept during the day. Use the date you woke up.',
    parent:'Log your main sleep and estimate the time you spent awake when your sleep was interrupted.',
    travel:'Use the clock times at your current location and record the date you woke up.'
  };
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let plan = {...defaultPlan};
  let currentAccount = null;
  const key = id => 'somnexa-routine:' + id;
  const wakeFor = () => plan.cadence === 'alternate' && plan.alternate ? plan.alternate : plan.wake || state.wake;
  const zone = () => plan.zone || deviceZone;
  const localTime = date => new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short',timeZone:zone()}).format(date);
  const nowParts = date => Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone(),year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(date).map(p=>[p.type,p.value]));
  const previousLog = openLog;
  openLog = function(record) {
    previousLog(record);
    if (!record && currentAccount) {
      $('#wake').value = wakeFor();
      $('#bed').value = time(minutes(wakeFor()) - target());
    }
    let prompt = $('#routineDiaryPrompt');
    if (!prompt) {
      prompt = document.createElement('p');
      prompt.id = 'routineDiaryPrompt';
      prompt.className = 'small-print';
      $('#sleepForm').querySelector('.dialog-head').after(prompt);
    }
    prompt.textContent = prompts[plan.kind] || prompts.standard;
  };

  function routine() {
    const zones = [...new Set([deviceZone,'UTC','Africa/Lagos',...(Intl.supportedValuesOf?.('timeZone') || [])])].sort();
    return `<section class="card workspace-card"><h2>Routine and time zone</h2>
      <p>${safe(prompts[plan.kind] || prompts.standard)}</p>
      <form id="sleepPlanForm" class="form-grid">
        <label>My routine<select name="kind">${Object.entries(types).map(([value,name])=>`<option value="${value}" ${plan.kind===value?'selected':''}>${name}</option>`).join('')}</select></label>
        <label>Schedule in use<select name="cadence"><option value="fixed" ${plan.cadence==='fixed'?'selected':''}>Usual schedule</option><option value="alternate" ${plan.cadence==='alternate'?'selected':''}>Alternate schedule</option></select></label>
        <label>Usual wake time<input type="time" name="wake" value="${safe(plan.wake||state.wake)}" required></label>
        <label>Alternate wake time<input type="time" name="alternate" value="${safe(plan.alternate)}"></label>
        <label>Display and reminder time zone<select name="zone"><option value="">Device time zone (${safe(deviceZone)})</option>${zones.map(value=>`<option ${plan.zone===value?'selected':''}>${safe(value)}</option>`).join('')}</select></label>
        <button class="primary">Save schedule on this device</button>
      </form><p class="small-print">Switch schedules when your shift changes. Diary entries use the clock times you enter.</p></section>`;
  }

  function diary() {
    const offline = window.somnexaOfflineDiary;
    let enabled = false, pending = 0;
    try { enabled = offline.owner() === currentAccount; pending = Object.keys(offline.read(currentAccount)).length; } catch {}
    return `<section class="card workspace-card"><h2>Offline logging</h2>
      <p>Use this on a private device. Basic entries are stored in this browser until they sync to your account. Existing cloud entries take priority if dates overlap.</p>
      <button class="secondary" id="toggleOfflineDiary">${enabled?'Disable offline logging':'Enable offline logging'}</button>
      ${enabled?'<a class="secondary" href="/offline-diary.html">Open offline diary</a>':''}
      ${pending?`<p>${pending} pending on this device.</p><button class="secondary" id="retryOfflineSync">Sync now</button><button class="secondary" id="discardOfflineDiary">Clear pending entries</button>`:''}
      <p id="offlineDiaryStatus" class="small-print" role="status"></p></section>`;
  }

  function report() {
    const daysInReport = days(14);
    const recent = state.records.filter(r=>daysInReport.includes(r.date)).sort((a,b)=>a.date.localeCompare(b.date));
    const naps = (window.somnexaWellness?.get()?.naps || []).filter(n=>daysInReport.includes(n.date));
    return head('Sleep report','Review two weeks of self-reported sleep. Print or save a copy to share yourself.') +
      `<section class="card"><h2>Two-week sleep report</h2><p>${fmtDate(daysInReport[13])} – ${fmtDate(daysInReport[0])}</p>
      <p>${recent.length} of 14 dates logged · Average main sleep ${human(avg(recent))} · ${naps.length} naps, ${human(naps.reduce((total,n)=>total+Number(n.minutes),0))} total</p>
      <div class="table-wrap"><table><thead><tr><th>Wake date</th><th>Tried to sleep</th><th>Final wake</th><th>Estimated sleep</th><th>Daytime sleepiness (1–5)</th><th>Naps</th></tr></thead><tbody>
      ${[...daysInReport].reverse().map(date=>{
        const r=recent.find(entry=>entry.date===date);
        const dayNaps=naps.filter(n=>n.date===date);
        return `<tr><td>${fmtDate(date)}</td><td>${r?safe(timeLabel(r.bed)):'—'}</td><td>${r?safe(timeLabel(r.wake)):'—'}</td><td>${r?human(duration(r)):'—'}</td><td>${r?.sleepiness!=null?safe(r.sleepiness):'—'}</td><td>${dayNaps.length?human(dayNaps.reduce((total,n)=>total+Number(n.minutes),0)):'—'}</td></tr>`;
      }).join('')}</tbody></table></div>
      <p class="small-print">Clock times are shown as logged. Blank cells indicate an unlogged detail. This is a summary of diary entries.</p>
      <div class="report-actions"><button class="primary" id="printSleepReport">Print or save as PDF</button></div></section>`;
  }

  async function programmes({client,admin}) {
    $('#content').innerHTML = head('Sleep programmes','Find upcoming sleep webinars and programmes.') +
      `<section class="card"><div class="workspace-events" id="publishedSleepEvents" role="status">Loading events…</div></section>
      ${admin?`<section class="card workspace-card"><h2>Publish an event</h2><form id="publishSleepEvent" class="form-grid"><label>Event name<input name="title" maxlength="120" required></label><label>Type<select name="kind"><option>Webinar</option><option>Programme</option></select></label><label>Start time in your device time zone<input name="starts" type="datetime-local" required></label><label>Registration link<input name="link" type="url" maxlength="500" required></label><label>Description<textarea name="description" maxlength="1200"></textarea></label><button class="primary">Publish event</button></form><p role="status" id="eventPublishStatus"></p></section>`:''}`;
    const list = $('#publishedSleepEvents');
    async function refresh() {
      const {data,error} = await client.from('somnexa_programmes').select('id,title,description,kind,starts_at,link').gte('starts_at',new Date().toISOString()).order('starts_at').limit(100);
      if (!list.isConnected) return;
      if (error || !data?.length) {
        list.textContent = error?'Upcoming events couldn’t load. Open this page again to retry.':'No upcoming events have been published.';
        return;
      }
      list.innerHTML = data.map(event=>`<article class="card"><h2>${safe(event.title)}</h2><p>${safe(event.kind)} · ${safe(localTime(new Date(event.starts_at)))} (${safe(zone())})</p><p>${safe(event.description)}</p><a href="${safe(event.link)}" target="_blank" rel="noopener noreferrer">Event registration</a>${admin?` <button type="button" class="secondary" data-remove-event="${safe(event.id)}">Remove event</button>`:''}</article>`).join('');
    }
    if (admin) {
      list.addEventListener('click',async event=>{
        const id=event.target.closest('button')?.dataset.removeEvent;
        if (!id || !confirm('Remove this event from Somnexa?')) return;
        const {error}=await client.from('somnexa_programmes').delete().eq('id',id);
        if (!list.isConnected) return;
        if (error) $('#eventPublishStatus').textContent='Could not remove this event.';
        else await refresh();
      });
      $('#publishSleepEvent').addEventListener('submit',async event=>{
        event.preventDefault();
        const form=event.currentTarget, fields=form.elements, button=form.querySelector('button');
        const start=new Date(fields.starts.value);
        let url;
        try { url=new URL(fields.link.value); } catch {}
        const status=$('#eventPublishStatus');
        if (!url || url.protocol!=='https:' || !Number.isFinite(start.getTime()) || start<=new Date()) {
          status.textContent='Enter a future start time and an HTTPS registration link.'; return;
        }
        button.disabled=true;
        const {error}=await client.from('somnexa_programmes').insert({title:fields.title.value.trim(),kind:fields.kind.value,starts_at:start.toISOString(),link:url.href,description:fields.description.value.trim()});
        if (!list.isConnected) return;
        button.disabled=false;
        status.textContent=error?'Could not publish this event.':'Event published.';
        if (!error) {form.reset();await refresh();}
      });
    }
    await refresh();
  }

  document.addEventListener('submit',event=>{
    if (event.target.id!=='sleepPlanForm' || !currentAccount) return;
    event.preventDefault();
    const data=Object.fromEntries(new FormData(event.target));
    if (data.cadence==='alternate' && !data.alternate) {toast('Enter an alternate wake time.');return;}
    try {localStorage.setItem(key(currentAccount),JSON.stringify(data));plan=data;render();toast('Routine saved on this device.');}
    catch {toast('This device could not save the routine.');}
  });
  document.addEventListener('click',async event=>{
    const id=event.target.closest('button')?.id;
    if (!currentAccount) return;
    if (id==='printSleepReport') {
      document.body.classList.add('print-sleep-report');
      if(window.SomnexaAndroid){window.SomnexaAndroid.printReport();setTimeout(()=>document.body.classList.remove('print-sleep-report'),3000);}else{try {window.print();} finally {document.body.classList.remove('print-sleep-report');}}
    }
    const offline=window.somnexaOfflineDiary;
    if (id==='toggleOfflineDiary') {
      try {
        if (offline.owner()===currentAccount) offline.disable(currentAccount);
        else {
          const enablingAccount=currentAccount;
          if (!window.SomnexaAndroid) {
          if (!('serviceWorker' in navigator)) throw new Error('Unavailable');
          await navigator.serviceWorker.register('/somnexa-sw.js',{scope:'/'});
          await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Unavailable')),5000))]);
          if (!await caches.match('/offline-diary.html')) throw new Error('Unavailable');
          }
          if (currentAccount!==enablingAccount || page!=='diary') return;
          offline.enable(enablingAccount);
        }
        render();
      } catch { if ($('#offlineDiaryStatus')) $('#offlineDiaryStatus').textContent='Offline logging could not be enabled in this browser.'; }
    }
    if (id==='discardOfflineDiary' && confirm('Clear unsynced entries from this browser?')) {
      try {offline.write(currentAccount,{});render();} catch {toast('Could not clear local entries.');}
    }
  });
  window.somnexaWorkspace = {
    open(id) {currentAccount=id;try {plan={...defaultPlan,...JSON.parse(localStorage.getItem(key(id))||'{}')};} catch {plan={...defaultPlan};}},
    reset() {currentAccount=null;plan={...defaultPlan};},
    zone, localTime, nowParts, wakeFor, routine, diary, report, programmes,
    reflection:()=>plan.kind==='standard'?'':prompts[plan.kind]
  };
})();
