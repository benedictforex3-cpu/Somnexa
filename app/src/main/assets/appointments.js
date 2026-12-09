(() => {
  'use strict';
  const pageSize = 25;
  const table = 'somnexa_appointments';
  const formatter = new Intl.DateTimeFormat('en-CA', {timeZone:'Africa/Lagos', year:'numeric', month:'2-digit', day:'2-digit'});
  function dateLabel(date) {
    const parts = Object.fromEntries(formatter.formatToParts(date).map(({type,value})=>[type,value]));
    return `${parts.year}-${parts.month}-${parts.day}`;
  }
  const statuses = {requested:'Awaiting review', confirmed:'Confirmed', declined:'Declined', cancelled:'Cancelled'};

  const displaySlot = (date,time) => {
    const display=window.somnexaWorkspace?.localTime(new Date(date+'T'+time.slice(0,5)+':00+01:00'));
    return display ? display + ' (' + window.somnexaWorkspace.zone() + ')' : date+' at '+time.slice(0,5)+' (Lagos time)';
  };

  async function mount({client, account, profile}) {
    const container = $('#content');
    container.innerHTML = head('Appointments', 'Request a sleep consultation with Professor Morenikeji Komolafe.') + '<section class="card"><p role="status">Loading appointments…</p></section>';
    const panel = container.lastElementChild;
    const alive = () => panel.isConnected && page === 'appointments';
    const access = await client.rpc('somnexa_can_manage_appointments');
    if (!alive()) return;
    const manager = access.data === true;
    if (access.error) {
      panel.textContent = 'Appointments could not load. Reopen Appointments to try again.';
      return;
    }

    const today = new Date();
    const latest = new Date(today.getTime() + 90 * 86400000);
    panel.innerHTML = `<h2>Request an appointment</h2>
      <p>Choose a preferred date and time in Lagos time. Wait for confirmation before making plans.</p>
      ${profile.guardian_managed ? '<p>The parent or legal guardian who manages this account should submit the request.</p>' : ''}
      <form class="form-grid">
        <label>Preferred date<input name="date" type="date" min="${dateLabel(today)}" max="${dateLabel(latest)}" required></label>
        <label>Preferred time<select name="time" required><option value="">Choose a time</option>${Array.from({length:48},(_,i)=>{const time=String(Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00');return `<option value="${time}">${time}</option>`;}).join('')}</select></label>
        <label class="consent"><input type="checkbox" required> I agree to share my account name, email and requested time with the Somnexa administrator and consultant for scheduling.</label>
        <p class="small-print" id="appointmentLocalPreview" role="status"></p><button class="primary" type="submit">Send appointment request</button>
      </form><p role="status" class="appointment-message"></p>
      <h2>My appointments</h2><div class="appointment-own"></div>
      ${manager ? '<h2>Appointment management</h2><div class="appointment-queue"></div>' : ''}`;
    const message = panel.querySelector('.appointment-message');

    async function list(element, managing, offset = 0) {
      element.textContent = 'Loading…';
      let query = client.from(table).select('id,requester_name,requester_email,preferred_date,preferred_time,status')
        .order('created_at', {ascending:false}).order('id').range(offset, offset + pageSize);
      if (!managing) query = query.eq('user_id', account.id);
      const {data,error} = await query;
      if (!alive()) return;
      if (error) {element.textContent = 'Could not load this list. Reopen Appointments to retry.';return;}
      element.replaceChildren();
      const rows = data.slice(0, pageSize);
      if (!rows.length) element.textContent = 'No appointments to show.';
      for (const row of rows) {
        const item = document.createElement('article');
        item.className = 'appointment-item';
        const title = document.createElement('strong');
        title.textContent = `${displaySlot(row.preferred_date,row.preferred_time)} · ${statuses[row.status]}`;
        item.append(title);
        if (managing) {
          const contact = document.createElement('p');
          contact.textContent = `${row.requester_name} · ${row.requester_email}`;
          item.append(contact);
        }
        const actions = managing
          ? row.status === 'requested' ? [['Confirm time','confirmed'],['Decline','declined']] : row.status === 'confirmed' ? [['Cancel','cancelled']] : []
          : ['requested','confirmed'].includes(row.status) ? [['Cancel request','cancelled']] : [];
        for (const [label, status] of actions) {
          addButton(item,label,async () => {
            if (!window.confirm(`${label} for ${row.preferred_date} at ${row.preferred_time.slice(0,5)} Lagos time?`)) return;
            const buttons = [...item.querySelectorAll('button')];
            buttons.forEach(button=>button.disabled=true);
            const {data,error} = await client.from(table).update({status}).eq('id',row.id).eq('status',row.status).select('id');
            if (!alive()) return;
            message.textContent = error?.code === '23505' ? 'That time is already confirmed for another appointment.' :
              error ? 'The status could not be updated. Check the time and try again.' :
              !data.length ? 'This request changed elsewhere. The list has been refreshed.' : 'Appointment updated.';
            refresh();
          });
        }
        element.append(item);
      }
      if (offset) addButton(element,'Previous',()=>list(element,managing,offset - pageSize));
      if (data.length > pageSize) addButton(element,'Next',()=>list(element,managing,offset + pageSize));
    }

    function addButton(parent,label,action) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.textContent = label;
      button.addEventListener('click',action);
      parent.append(button);
    }

    function refresh() {
      void list(panel.querySelector('.appointment-own'),false);
      if (manager) void list(panel.querySelector('.appointment-queue'),true);
    }

    panel.querySelector('form').addEventListener('change',event=>{const {date,time}=event.currentTarget.elements;panel.querySelector('#appointmentLocalPreview').textContent=date.value&&time.value?'Your selected time: '+displaySlot(date.value,time.value):'';});
    panel.querySelector('form').addEventListener('submit',async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button');
      button.disabled = true;
      message.textContent = 'Sending…';
      const {error} = await client.from(table).insert({preferred_date:form.elements.date.value,preferred_time:form.elements.time.value});
      if (!alive()) return;
      button.disabled = false;
      if (error) {
        message.textContent = error.code === '23505' ? 'You already have a request for that time.' :
          error.code === '22023' ? 'Choose a future time within 90 days.' : 'Could not submit your request. Please try again.';
        return;
      }
      form.reset();
      message.textContent = 'Request sent. Check My appointments for updates.';
      refresh();
    });
    refresh();
  }

  window.somnexaAppointments = {mount};
})();
