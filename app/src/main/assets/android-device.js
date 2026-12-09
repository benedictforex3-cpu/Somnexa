(() => {
  'use strict';
  const device = window.SomnexaAndroid;
  if (!device) return;
  const originalClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function() {
    if (!this.download || !this.href.startsWith('blob:')) return originalClick.call(this);
    const name = this.download;
    const extension = name.split('.').at(-1).toLowerCase();
    if (!['csv','xlsx','ics','json'].includes(extension)) return originalClick.call(this);
    const href = this.href;
    void fetch(href).then(response=>response.blob()).then(blob=>{
      if (blob.size > 10_000_000) throw new Error('Export too large');
      const reader = new FileReader();
      reader.onload = () => device.saveExport(name,extension,String(reader.result).split(',')[1]);
      reader.onerror = () => toast('Could not read the export.');
      reader.readAsDataURL(blob);
    }).catch(()=>toast('Could not save this export.'));
  };
})();
