(() => {
  'use strict';
  let promptEvent = null;
  const standalone = window.matchMedia('(display-mode: standalone)');
  const apple = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function installed() {
    return standalone.matches || navigator.standalone === true;
  }

  function refresh() {
    document.querySelectorAll('[data-install-somnexa]').forEach(button => {
      button.hidden = installed();
      button.textContent = promptEvent ? 'Install Somnexa' : 'Add Somnexa to Home Screen';
    });
  }

  function mount(container) {
    if (!container || container.querySelector('[data-install-somnexa]')) return;
    const block = document.createElement('div');
    block.className = 'install-somnexa-block';
    block.innerHTML = '<button class="secondary" type="button" data-install-somnexa>Add Somnexa to Home Screen</button><p class="small-print" data-install-status role="status" hidden></p>';
    container.append(block);
    refresh();
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    promptEvent = null;
    document.querySelectorAll('[data-install-somnexa]').forEach(button => {button.hidden=true;});
  });
  standalone.addEventListener('change',refresh);

  document.addEventListener('click', async event => {
    const button = event.target.closest('[data-install-somnexa]');
    if (!button) return;
    const status = button.parentElement.querySelector('[data-install-status]');
    if (promptEvent) {
      const current = promptEvent;
      promptEvent = null;
      try {
        const result = await current.prompt();
        if (result.outcome === 'accepted') {
          button.hidden = true;
          return;
        }
      } catch {
        // Fall back to browser installation instructions.
      }
      refresh();
    }
    status.textContent = apple
      ? 'Open Somnexa in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown and tap Add.'
      : 'Open Somnexa in Chrome. Tap the three-dot menu, then Add to Home screen or Install app.';
    status.hidden = false;
  });
  window.somnexaInstall = {mount};
})();
