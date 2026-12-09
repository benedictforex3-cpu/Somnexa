(() => {
  'use strict';
  function mount(root,{workspace=false}={}) {
    if (!root || root.dataset.libraryReady) return;
    root.dataset.libraryReady='true';
    const cards=[...root.querySelectorAll('[data-library-path]')];
    const picker=root.querySelector('#learning-paths');
    if (!cards.length || !picker) return;
    const savedLink=root.querySelector('[data-saved-path]');
    const paths=new Map(cards.map(card=>[card.dataset.libraryPath,{
      card,
      panel:root.querySelector(card.getAttribute('href')),
      name:card.querySelector('strong').textContent
    }]).filter(([,path])=>path.panel));
    const lesson=document.createElement('div');
    lesson.className='library-topics library-lesson';
    lesson.hidden=true;
    picker.after(lesson);
    let active='';
    let saving=false;
    function saved() {
      return workspace ? window.somnexaWellness?.get()?.libraryPath : null;
    }
    function refresh() {
      const selected=saved(),path=paths.get(selected);
      if(path){
        savedLink.textContent='My saved path · '+path.name;
        savedLink.href='#path-'+selected;
        savedLink.dataset.libraryPath=selected;
        savedLink.hidden=false;
      }else savedLink.hidden=true;
      for(const [id,item] of paths) {
        if(id===active)item.card.setAttribute('aria-current','true');
        else item.card.removeAttribute('aria-current');
        item.save.hidden=!workspace;
        item.save.disabled=saving || selected===id;
        item.save.textContent=selected===id?'Saved to my account':'Save as my path';
      }
    }
    function select(id,focus) {
      const path=paths.get(id);
      if(!path)return;
      active=id;
      lesson.hidden=false;
      for(const [key,item] of paths)item.panel.hidden=key!==id;
      refresh();
      if(focus) {
        path.panel.tabIndex=-1;
        path.panel.focus({preventScroll:true});
        path.panel.scrollIntoView({block:'start'});
      }
    }
    for(const [id,path] of paths) {
      const controls=document.createElement('div');
      controls.className='library-lesson-actions';
      const back=document.createElement('a');
      back.href='#learning-paths';
      back.textContent='Choose another path';
      const save=document.createElement('button');
      save.type='button';
      save.className='secondary';
      save.hidden=!workspace;
      const notice=document.createElement('span');
      notice.setAttribute('role','status');
      notice.className='small-print';
      path.save=save;
      save.addEventListener('click',async()=>{
        if(saving||!workspace||!window.somnexaSaveLibraryPath)return;
        saving=true;
        refresh();
        notice.textContent='Saving…';
        try {
          const ok=await window.somnexaSaveLibraryPath(id);
          if(!root.isConnected)return;
          notice.textContent=ok?'Saved.':'Could not save. Please try again.';
        } finally {saving=false;if(root.isConnected)refresh();}
      });
      controls.append(back,save,notice);
      path.panel.append(controls);
      path.panel.hidden=true;
      lesson.append(path.panel);
    }
    root.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      const link=event.target.closest('a[href^="#"]');
      const href=link?.getAttribute('href');
      if(!href)return;
      const id=link.dataset.libraryPath || (href.startsWith('#path-')?href.slice(6):null);
      if(id&&paths.has(id)) {
        event.preventDefault();
        if(!workspace)history.replaceState(null,'',href);
        select(id,true);
      }else if(href==='#learning-paths') {
        event.preventDefault();
        if(!workspace)history.replaceState(null,'',href);
        picker.tabIndex=-1;
        picker.focus({preventScroll:true});
        picker.scrollIntoView({block:'start'});
      }
    });
    const initial=workspace?saved():location.hash.startsWith('#path-')?location.hash.slice(6):null;
    if(paths.has(initial))select(initial,!workspace);
    else refresh();
  }
  window.somnexaLibrary={mount};
  mount(document.querySelector('.library-main'));
})();
