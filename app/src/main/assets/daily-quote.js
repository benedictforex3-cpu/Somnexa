(() => {
  'use strict';
  const startDay = Date.UTC(2026, 11, 9) / 86400000;
  const calendar = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos', year: 'numeric', month: 'numeric', day: 'numeric'
  });
  const quotes = somnexaSleepQuotes;
  let account = null;
  let cycleNumber = -1;
  let order = [];
  const memory = new Map();

  function dayNumber(now) {
    const parts = Object.fromEntries(calendar.formatToParts(now).map(p => [p.type, p.value]));
    return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / 86400000;
  }

  function shuffle(cycle) {
    let seed = (0x9e3779b9 ^ Math.imul(cycle + 1, 0x85ebca6b)) >>> 0;
    const result = Array.from(quotes, (_, index) => index);
    for (let i = result.length - 1; i > 0; i--) {
      seed = (seed + 0x6d2b79f5) | 0;
      let value = Math.imul(seed ^ seed >>> 15, seed | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      const swap = Math.floor(((value ^ value >>> 14) >>> 0) / 4294967296 * (i + 1));
      [result[i], result[swap]] = [result[swap], result[i]];
    }
    return result;
  }

  function dailyQuote(now = new Date()) {
    const day = dayNumber(now);
    const elapsed = Math.max(0, day - startDay);
    const cycle = Math.floor(elapsed / quotes.length);
    if (cycle !== cycleNumber) {
      order = shuffle(cycle);
      if (cycle > 0 && order[0] === shuffle(cycle - 1).at(-1)) {
        [order[0], order[1]] = [order[1], order[0]];
      }
      cycleNumber = cycle;
    }
    return {day, text: quotes[order[elapsed % quotes.length]]};
  }

  function dismiss() {
    document.getElementById('dailySleepQuote')?.remove();
  }

  function show() {
    if (!account || document.hidden || document.documentElement.classList.contains('auth-locked')) return;
    const {day, text} = dailyQuote();
    const key = 'somnexa-daily-quote:' + account;
    let seen = memory.get(account);
    try { seen = localStorage.getItem(key) ?? seen; } catch {}
    if (seen === String(day)) return;
    memory.set(account, String(day));
    try { localStorage.setItem(key, String(day)); } catch {}
    dismiss();

    const card = document.createElement('aside');
    card.id = 'dailySleepQuote';
    card.className = 'daily-sleep-quote';
    card.setAttribute('aria-labelledby', 'dailySleepQuoteTitle');
    card.innerHTML = '<button type="button" aria-label="Dismiss daily sleep quote">×</button><h2 id="dailySleepQuoteTitle">Daily sleep quote</h2><blockquote></blockquote><p>Somnexa</p>';
    card.querySelector('blockquote').textContent = text;
    card.querySelector('button').addEventListener('click', dismiss);
    document.body.append(card);
  }

  document.addEventListener('visibilitychange', show);
  setInterval(show, 15000);
  window.somnexaDailyQuote = {
    dailyQuote,
    open(id) { if (account !== id) dismiss(); account = id; show(); },
    reset() { account = null; dismiss(); }
  };
})();
