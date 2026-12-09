(()=>{
  const key='somna-theme';
  let theme='light';
  try { theme=localStorage.getItem(key)|| (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'); } catch {}
  const button=document.createElement('button');
  button.type='button';button.className='theme-toggle';
  function apply(){
    const dark=theme==='dark';
    document.documentElement.dataset.theme=dark?'dark':'light';
    button.textContent=dark?'☀':'☾';
    button.setAttribute('aria-label',dark?'Switch to light theme':'Switch to dark theme');
    button.title=button.getAttribute('aria-label');
    button.setAttribute('aria-pressed',String(dark));
    try{localStorage.setItem(key,theme)}catch{}
  }
  button.addEventListener('click',()=>{theme=theme==='dark'?'light':'dark';apply()});
  document.querySelector('.header-right').prepend(button);apply();
})();
