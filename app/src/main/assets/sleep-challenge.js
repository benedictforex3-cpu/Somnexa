(() => {
  'use strict';
  const habits = {
    wind:'Set a study or work cut-off',
    screens:'Put my phone away before sleep',
    wake:'Keep a consistent wake time',
    space:'Make my sleep space quieter or darker',
    shift:'Protect my main sleep period after a shift'
  };
  const challenges = () => window.somnexaWellness.get().sleepChallenge;
  function shiftDate(date, offset) {
    const value = new Date(date + 'T12:00:00Z');
    value.setUTCDate(value.getUTCDate() + offset);
    return value.toISOString().slice(0,10);
  }
  function planDays(start) {
    return Array.from({length:7}, (_, i) => shiftDate(start,i));
  }
  let pending = false;

  function startCard() {
    return `<section class="card"><h2>Choose one habit to try</h2>
      <p>Start today. Log sleep in your regular diary and check in here on the days you try your habit.</p>
      <form id="startSleepChallenge"><label>My habit<select name="habit" required><option value="">Choose one</option>${Object.entries(habits).map(([id,label])=>`<option value="${id}">${safe(label)}</option>`).join('')}</select></label>
      <button type="submit" class="primary">Start my 7-day challenge</button></form></section>`;
  }

  function renderChallenge() {
    const challenge = challenges();
    const intro = head('7-day sleep challenge','Try one habit for a week and see how it fits your life.');
    if (!challenge || !Object.hasOwn(habits,challenge.habit)) return intro + startCard();
    const today = dateKey();
    const dates = planDays(challenge.start);
    const end = dates.at(-1);
    const diary = new Set(state.records.map(record=>record.date));
    const completed = challenge.result != null;
    const checkins = challenge.checkins || {};
    const attempts = dates.filter(date=>checkins[date]==='yes').length;
    const logged = dates.filter(date=>diary.has(date)).length;
    const canReflect = today>=end && !completed;
    return intro + `<section class="card"><h2>${safe(habits[challenge.habit])}</h2>
      <p>${fmtDate(dates[0])} – ${fmtDate(end)} · ${attempts} days tried · ${logged} diary entries</p>
      <div class="table-wrap"><table><thead><tr><th>Date</th><th>Sleep diary</th><th>Did you try your habit?</th></tr></thead><tbody>
      ${dates.map(date=>`<tr><td>${fmtDate(date)}</td><td>${diary.has(date)?'Logged':'—'}</td><td>${date<=today&&!completed?`<select data-challenge-date="${date}" aria-label="Habit check-in for ${fmtDate(date)}"><option value="">No check-in</option><option value="yes" ${checkins[date]==='yes'?'selected':''}>I tried it</option><option value="no" ${checkins[date]==='no'?'selected':''}>I didn’t try it</option></select>`:date>today?'Upcoming':checkins[date]==='yes'?'Tried':checkins[date]==='no'?'Didn’t try':'No check-in'}</td></tr>`).join('')}
      </tbody></table></div><div class="challenge-actions"><button class="secondary" data-page="diary">Sleep diary</button><button class="secondary" data-page="reminders">Smart reminders</button><button class="secondary" data-page="overview">Weekly reflection</button></div>
    </section>
    ${canReflect?`<section class="card challenge-followup"><h2>What would you do next?</h2><form id="finishSleepChallenge">
      <label>My next step<select name="result" required><option value="">Choose one</option><option value="keep">Keep this habit</option><option value="adjust">Adjust this habit</option><option value="try">Try another habit</option></select></label>
      <label>What helped or got in the way? <textarea name="note" maxlength="300" placeholder="Optional reflection"></textarea></label>
      <button class="primary">Finish challenge</button></form></section>`:''}
    ${completed?`<section class="card challenge-followup"><h2>My reflection</h2><p>${safe(({keep:'Keep this habit',adjust:'Adjust this habit',try:'Try another habit'})[challenge.result]||'Completed')}</p><p class="challenge-note">${safe(challenge.note||'')}</p><button class="secondary" id="restartSleepChallenge">Start another challenge</button></section>`:''}`;
  }

  async function save(update) {
    if (pending || document.documentElement.classList.contains('auth-locked')) return;
    const before = window.somnexaWellness.get();
    const next = {...before,sleepChallenge:update};
    const view = $('#content').firstElementChild;
    pending = true;
    if (page==='challenge') $('#content').querySelectorAll('button,select,textarea').forEach(control=>control.disabled=true);
    try {
      window.somnexaWellness.set(next);
      const ok = await window.somnexaCloudSaveWellness(next);
      if (ok && view?.isConnected && page==='challenge') render();
      if (!ok && view?.isConnected) {
        toast('Challenge changes are on this page. Retry cloud sync in Settings before leaving.');
      }
    } finally {
      pending=false;
      if (view?.isConnected) $('#content').querySelectorAll('button,select,textarea').forEach(control=>control.disabled=false);
    }
  }

  document.addEventListener('submit',event=>{
    if (!['startSleepChallenge','finishSleepChallenge'].includes(event.target.id)) return;
    event.preventDefault();
    const form=new FormData(event.target);
    const current=challenges();
    if (event.target.id==='startSleepChallenge' && Object.hasOwn(habits,form.get('habit')) && !current) {
      void save({habit:form.get('habit'),start:dateKey(),checkins:{}});
    }
    if (event.target.id==='finishSleepChallenge' && current && !current.result && dateKey()>=shiftDate(current.start,6) && ['keep','adjust','try'].includes(form.get('result'))) {
      void save({...current,result:form.get('result'),note:String(form.get('note')||'').trim().slice(0,300)});
    }
  });
  document.addEventListener('change',event=>{
    const date=event.target.dataset.challengeDate, value=event.target.value, current=challenges();
    if (!date || !current || current.result || date>dateKey() || !planDays(current.start).includes(date) || !['','yes','no'].includes(value)) return;
    const checkins={...current.checkins};
    if(value)checkins[date]=value;else delete checkins[date];
    void save({...current,checkins});
  });
  document.addEventListener('click',event=>{
    if (event.target.closest('#restartSleepChallenge') && challenges()?.result && confirm('Replace your completed challenge with a new one?')) void save(null);
  });
  window.somnexaChallenge={
    render:renderChallenge,planDays,
    dashboard() {
      const active=challenges();
      return `<section class="card challenge-followup dashboard-challenge"><div class="challenge-badge" aria-hidden="true">✓</div><div class="dashboard-challenge-copy"><h2>7-day sleep challenge</h2><p>${active?'See your progress and reflect on the habit you chose.':'Pick one sleep habit to try this week and track what happens.'}</p></div><button class="primary" data-page="challenge">${active?'Open my challenge':'Start the challenge'}</button></section>`;
    }
  };
})();
