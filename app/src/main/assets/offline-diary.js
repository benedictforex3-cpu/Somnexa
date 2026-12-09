(() => {
  const deviceKey = 'somnexa-offline-owner';
  const entryKey = id => 'somnexa-offline-entries:' + id;
  const owner = () => localStorage.getItem(deviceKey);
  const read = id => JSON.parse(localStorage.getItem(entryKey(id)) || '{}');
  function write(id, entries) {
    if (Object.keys(entries).length) localStorage.setItem(entryKey(id), JSON.stringify(entries));
    else localStorage.removeItem(entryKey(id));
  }
  const localDay = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0,10);
  };
  window.somnexaOfflineDiary = {
    owner, read, write,
    enable(id) { localStorage.setItem(deviceKey, id); },
    disable(id) { if (owner() === id) localStorage.removeItem(deviceKey); }
  };
  const form = document.querySelector('#offlineForm');
  if (!form) return;
  const status = document.querySelector('#offlineStatus');
  try {
    if (!owner()) {
      status.textContent = 'Enable offline logging in Sleep Diary while signed in on this device first.';
      return;
    }
    form.hidden = false;
    form.elements.date.value = form.elements.date.max = localDay();
    form.addEventListener('submit',event=>{
      event.preventDefault();
      try {
        const id = owner();
        if (!id) { status.textContent = 'Offline logging is disabled. Sign in again to enable it.'; form.hidden = true; return; }
        const {date,bed,wake,awake} = form.elements;
        const toMinutes = value => {const [h,m] = value.split(':').map(Number);return h*60+m;};
        const span = (1440 + toMinutes(wake.value) - toMinutes(bed.value)) % 1440;
        if (!span || Number(awake.value) >= span) {status.textContent = 'Check the sleep times and minutes awake.';return;}
        const entries = read(id);
        if (entries[date.value] && !window.confirm('Replace the offline entry for this date?')) return;
        entries[date.value] = {date:date.value,bed:bed.value,wake:wake.value,awake:Number(awake.value),quality:'',notes:''};
        write(id,entries);
        status.textContent = 'Saved on this device. Sign in online with the same account to sync it.';
      } catch { status.textContent = 'The browser could not save this log. Keep a separate copy of your times.'; }
    });
  } catch { status.textContent = 'Offline storage is unavailable in this browser.'; }
})();
