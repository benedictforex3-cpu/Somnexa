(() => {
  'use strict';
  window.somnexaCalendar = {
    open() {}, reset() {},
    card() {
      return '<section class="card" style="margin-top:18px"><h2>Google Calendar reminders</h2><p>Google Calendar connects through your regular browser. Sign in to the same Somnexa account there and open Smart reminders to connect or update your calendar.</p><button type="button" class="secondary" id="openAndroidCalendar">Open Calendar setup in browser</button></section>';
    },
    mount() {
      document.querySelector('#openAndroidCalendar')?.addEventListener('click',()=>window.SomnexaAndroid.openCalendar());
    }
  };
})();
