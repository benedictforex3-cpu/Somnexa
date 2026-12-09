(() => {
  const base = overview;
  const clock = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : null;
  const spread = times => {
    const sorted = times.map(clock).filter(v => v !== null).sort((a, b) => a - b);
    if (sorted.length < 3) return 'Need 3 logged times';
    const gaps = sorted.map((v, i) => (sorted[i + 1] ?? sorted[0] + 1440) - v);
    return human(1440 - Math.max(...gaps));
  };
  overview = function () {
    const today = day(dateKey());
    const keys = Array.from({length: 14}, (_, i) => {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      return dateKey(date);
    });
    const byDate = new Map(state.records.map(record => [record.date, record]));
    const collect = dates => dates.map(key => byDate.get(key)).filter(r => r && clock(r.bed) !== null && clock(r.wake) !== null && Number.isFinite(duration(r)));
    const recent = collect(keys.slice(0, 7));
    const previous = collect(keys.slice(7));
    const mean = records => Math.round(records.reduce((sum, r) => sum + duration(r), 0) / records.length);
    let takeaway = 'Log three nights to see how much your bedtime and wake time vary.';
    if (recent.length >= 3) {
      takeaway = 'Look at how much your bedtimes and wake times varied. Pick one time to keep more consistent this week.';
      if (previous.length >= 3) {
        const change = mean(recent) - mean(previous);
        takeaway = change === 0 ? 'Your average matched the previous seven days.' :
          `You averaged ${human(Math.abs(change))} ${change > 0 ? 'more' : 'less'} sleep than in the previous seven days (${previous.length} nights logged).`;
      }
    }
    const card = `<section class="card weekly-reflection"><h2>Weekly reflection</h2><p>${fmtDate(keys[6])} – ${fmtDate(keys[0])} · ${recent.length} of 7 nights logged</p>
      ${recent.length ? `<div class="garden-stats"><div class="garden-stat"><b>${human(mean(recent))}</b><span>Average sleep</span></div><div class="garden-stat"><b>${spread(recent.map(r => r.bed))}</b><span>Bedtime range</span></div><div class="garden-stat"><b>${spread(recent.map(r => r.wake))}</b><span>Wake-time range</span></div></div>` : ''}
      <p>${takeaway}</p>${window.somnexaWorkspace?.reflection()?'<p class="small-print">'+safe(window.somnexaWorkspace.reflection())+'</p>':''}</section>`;
    return base() + card;
  };
  render();
})();
