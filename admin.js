'use strict';

(()=>{
  const {$,icon,escape:esc,subjectArt,materialLink}=Notebook;
  const {all,levels,kinds}=Catalog;
  const compact=matchMedia('(max-width: 800px)');
  const marker={Theory:'bookOpen',Technique:'lightbulb',Problem:'pencilLine'};
  const form=$('edit'), scroller=$('scroll');
  const prefix=Catalog.key+':draft:';
  const drafts=new Map(), folded=new Set();
  const filters=['find','topic','level','kind'];
  let shelf='library', alphabetical=false, selected=null, writing=null, preview=false;
  let timer, unavailable=false, stale=false, failedDraft=false, lastEditTop=0;
  const uid=()=>crypto.getRandomValues(new Uint32Array(3)).join('-');
  const changing=()=>!!writing&&JSON.stringify(composer.values())!==writing.initial;
  const normal=s=>s.normalize('NFKD').replace(/[\u0300-\u036f'’~]/g,'').toLowerCase();
  const composer=createComposer({onInput:autosave,onSave:save,ask,error});
  const titles=TOPICS.map(t=>t.name);
  const subjectIcons=['hash','variable','network','triangle','compass'];
  const fields=['n','t','st','k','l','q','h','s'];
  const copyFields=m=>Object.fromEntries(fields.map(f=>[f,m[f]||'']));
  const count=(n,s)=>n+' '+s+(n===1?'':'s');
  const listFor=()=>shelf==='drafts'?[...drafts.values()].sort((a,b)=>b.at-a.at)
    : shelf==='trash'?[...all.values()].filter(m=>m.deleted && Catalog.changed(m)):D;
  const materialOf=record=>record.data||record;
  const keyOf=m=>m.key || String(m.id);
  function error(text=''){
    $('issue').textContent=text;
    $('issue').hidden=!text;
  }
  function notify(text,undo=null){
    const n=$('notice');
    clearTimeout(timer);
    n.replaceChildren(document.createTextNode(text));
    if(undo){
      const b=document.createElement('button');
      b.textContent='Undo';b.onclick=()=>{n.hidden=true;undo()};
      n.append(b);
    }
    const close=document.createElement('button');
    close.setAttribute('aria-label','Dismiss');close.innerHTML=icon('x');
    close.onclick=()=>n.hidden=true;n.append(close);
    n.hidden=false;
    timer=setTimeout(()=>n.hidden=true,undo?8500:3800);
  }
  function ask(title,info,label,action,danger=false){
    const dialog=$('confirm');
    $('question').textContent=title;
    $('description').replaceChildren(typeof info==='string'?document.createTextNode(info):info);
    $('cancel').hidden=!action;
    $('cancel').onclick=()=>dialog.close();
    $('accept').classList.toggle('destructive',danger);
    $('accept').textContent=label;
    $('accept').onclick=()=>{dialog.close();action?.()};
    dialog.showModal();
    (action?$('cancel'):$('accept')).focus();
  }
  function checkStorage(){
    try{
      if(Catalog.error||unavailable)throw Error();
      stale=Catalog.stale();
    }catch{unavailable=true}
    const warning=$('warning');
    warning.hidden=!stale&&!unavailable;
    warning.textContent=unavailable?'Browser storage is unavailable. You can read materials, but changes cannot be saved.':
      stale?'The library changed in another tab. Reload to see the latest version. ':'';
    if(stale){
      const b=document.createElement('button');
      b.textContent='Reload';b.onclick=()=>location.reload();warning.append(b);
    }
    $('new').disabled=unavailable||stale;
    $('export').disabled=unavailable||stale;
  }
  function readDrafts(){
    try{
      drafts.clear();
      for(let i=0;i<localStorage.length;i++){
        const name=localStorage.key(i);
        if(!name?.startsWith(prefix))continue;
        try{
          const draft=JSON.parse(localStorage.getItem(name));
          if(prefix+draft.key===name && /^d[\d-]+$/.test(draft.key) &&
             fields.every(f=>typeof draft.data[f]==='string') && titles.includes(draft.data.t) &&
             kinds.includes(draft.data.k)&&levels.includes(draft.data.l))drafts.set(draft.key,draft);
        }catch{/* Leave unreadable entries untouched. */}
      }
    }catch{unavailable=true}
  }
  function removeDraft(key){
    if(!drafts.has(key))return;
    localStorage.removeItem(prefix+key);
    drafts.delete(key);
  }
  function autosave(){
    if(!writing)return;
    const data=composer.values();
    const dirty=JSON.stringify(data)!==writing.initial;
    error();
    try{
      if(dirty||writing.saved){
        const record={key:writing.key,base:writing.base,data,at:Date.now()};
        localStorage.setItem(prefix+record.key,JSON.stringify(record));
        drafts.set(record.key,record);
      }else removeDraft(writing.key);
      failedDraft=false;
    }catch{failedDraft=true;error('Draft could not be saved. Keep this tab open and check browser storage.')}
    $('save-state').textContent=failedDraft?'Unsaved':drafts.has(writing.key)?'Draft saved':writing.base?'Editing':'New material';
    if(shelf==='drafts')renderRows(false);
    else updateCounts();
  }
  function safeToLeave(){
    if(!failedDraft)return true;
    if(!changing()||confirm('Your draft could not be stored. Leave and discard the unsaved changes?')){
      failedDraft=false;return true;
    }
    return false;
  }
  function updateCounts(){
    $('active').querySelector('span').textContent=D.length;
    $('trash').querySelector('span').textContent=[...all.values()].filter(m=>m.deleted&&Catalog.changed(m)).length;
    $('drafts').querySelector('span').textContent=drafts.size;
    document.querySelectorAll('[data-shelf]').forEach(b=>b.setAttribute('aria-pressed',shelf===b.dataset.shelf));
  }
  function matches(){
    const terms=normal($('find').value.trim()).split(/\s+/);
    const records=listFor().filter(record=>{
      const m=materialOf(record);
      if(($('topic').value&&m.t!==$('topic').value)||($('kind').value&&m.k!==$('kind').value)||
        ($('level').value&&m.l!==$('level').value)||
        (shelf==='library'&&$('local').checked&&!Catalog.changed(m)))return false;
      if(!terms[0])return true;
      const note=Lesson.source(m);
      const str=normal([...fields.map(f=>m[f]),...(note?.blocks||[]).map(b=>b.text),note?.check?.prompt,...(note?.check?.options||[])].join(' '));
      return terms.every(s=>str.includes(s));
    });
    return alphabetical?records.sort((a,b)=>materialOf(a).n.localeCompare(materialOf(b).n,'en')):records;
  }
  function itemRow(record){
    const m=materialOf(record);
    const label=m.n.trim()||'Untitled material';
    const info=record.data?(record.base?'Edit':'New')+' · '+m.t:m.k+' · '+m.l;
    return `<li><button data-id="${esc(keyOf(record))}" data-kind="${esc(m.k)}" ${keyOf(record)===selected?'aria-current="true"':''}>
      ${icon(marker[m.k])}<span><strong>${Notebook.inline(label)}</strong><small>${esc(info)}</small></span>
      ${shelf==='library'&&Catalog.changed(m)?'<i title="Local change" aria-label="Local change"></i>':''}
    </button></li>`;
  }
  function reveal(){
    const el=$('rows').querySelector('[aria-current]');
    const rail=getComputedStyle($('rows')).overflowY==='visible'?$('index'):$('rows');
    if(!el||!rail.clientHeight)return;
    const rect=el.getBoundingClientRect(),box=rail.getBoundingClientRect();
    if(rect.top<box.top+38||rect.bottom>box.bottom)rail.scrollTop+=rect.top-box.top-box.height*.3;
  }
  function tabStops(){
    // One Tab stop per group. The arrow keys move between visible materials.
    for(const list of $('rows').querySelectorAll('ul')){
      const current=list.querySelector('[aria-current]')||list.querySelector('button');
      for(const b of list.querySelectorAll('button'))b.tabIndex=b===current?0:-1;
    }
  }
  function renderRows(scroll=false){
    updateCounts();
    const records=matches();
    const showLocal=shelf==='library';
    $('changed-only').hidden=!showLocal;
    const countFilters=Number(!!$('level').value)+Number(!!$('kind').value)+Number(showLocal&&$('local').checked);
    $('filter-count').textContent=countFilters||'';
    const filtered=countFilters||$('topic').value||$('find').value.trim();
    $('match').hidden=!filtered;
    $('total').textContent=count(records.length,'result');
    const groups=alphabetical||shelf==='drafts'?[['',records]]:
      titles.map(t=>[t,records.filter(x=>materialOf(x).t===t)]).filter(([,v])=>v.length);
    const rows=$('rows'),y=rows.scrollTop;
    rows.innerHTML=groups.map(([t,items])=>{
      const j=titles.indexOf(t);
      const list='<ul>'+items.map(itemRow).join('')+'</ul>';
      return t?`<details data-group="${j}" ${folded.has(t)?'':'open'}>
        <summary>${icon(subjectIcons[j])}${esc(t)}<span>${items.length}</span></summary>${list}</details>`:list;
    }).join('');
    rows.querySelectorAll('details').forEach(d=>{
      d.ontoggle=()=>{
        if(!d.isConnected)return;
        const t=titles[d.dataset.group];
        d.open?folded.delete(t):folded.add(t);
      };
    });
    if(!records.length){
      const label=filtered?'No matches':shelf==='drafts'?'No drafts yet':shelf==='trash'?'Trash is empty':'No materials yet';
      const text=filtered?'Try a different search or clear the filters.':shelf==='drafts'?'Start editing a material and your draft will appear here.':shelf==='trash'?'Materials you remove can be restored here.':'Create a material to get started.';
      rows.innerHTML=`<div class="empty-list"><h3>${label}</h3><p>${text}</p>${filtered?'<button id="reset-list">Clear filters</button>':''}</div>`;
      if($('reset-list'))$('reset-list').onclick=reset;
    }
    tabStops();
    rows.scrollTop=y;
    if(scroll)reveal();
    return records;
  }
  function resetFilters(){
    filters.forEach(id=>$(id).value='');
    $('local').checked=false;
    folded.clear();$('rows').scrollTop=0;
  }
  function reset(){resetFilters();filter()}
  function filter(){
    folded.clear();
    $('rows').scrollTop=0;
    const records=renderRows();
    if(!writing&&!records.some(x=>keyOf(x)===selected)){
      if(records.length&&shelf!=='drafts')read(records[0],false);
      else empty();
    }
  }
  function empty(){
    writing=null;selected=null;preview=false;
    error();$('page').hidden=true;$('actions').replaceChildren();$('path').textContent='';
    $('placeholder').hidden=false;
    const message=shelf==='drafts'?'Choose a draft to continue writing.':shelf==='trash'?'Select a removed material to restore it.':'No materials to show.';
    $('placeholder').innerHTML=`${art(0)}<h2>${message}</h2>`;
    document.body.classList.remove('show-doc');
  }
  function switchShelf(target){
    if(!safeToLeave())return;
    shelf=target;writing=null;selected=null;
    resetFilters();
    const records=renderRows();
    if(records.length&&shelf!=='drafts')read(records[0],false);
    else empty();
  }
  function art(i){
    return `<svg class="engraving" viewBox="0 0 100 86" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${subjectArt[i]}</svg>`;
  }
  function pageHeader(m){
    const i=titles.indexOf(m.t);
    return `<header class="paper-head">
      <div>
        <div class="paper-meta" data-kind="${esc(m.k)}">${icon(marker[m.k])}${esc(m.k)}<span>${esc(m.l)}</span></div>
        <h2>${Notebook.inline(m.n.trim()||'Untitled material')}</h2>
      </div>${art(i)}
    </header>`;
  }
  function display(m){
    $('reading').innerHTML=pageHeader(m)+`<div class="lesson-text">${Lesson.content(m,true)}</div>`;
    Lesson.bind(m,$('reading'));
  }
  function button(id,symbol,name,extra='',text=''){
    return `<button type="button" class="${extra||'tool'}" aria-label="${name}" title="${name}" id="${id}">${icon(symbol)}${text?'<span>'+text+'</span>':''}</button>`;
  }
  function mobilePage(open){
    document.body.classList.toggle('show-doc',open);
    if(compact.matches&&open&&!history.state?.studioPage)history.pushState({studioPage:true},'');
  }
  function showItem(open=true){
    error();$('placeholder').hidden=true;$('page').hidden=false;
    form.hidden=true;$('reading').hidden=false;
    scroller.scrollTop=0;
    if(open)mobilePage(true);
  }
  function read(m,open=true){
    if(!safeToLeave())return;
    writing=null;preview=false;selected=keyOf(m);
    showItem(open);
    $('path').innerHTML=`<span>${esc(m.t)}</span>${m.st?icon('chevronRight')+'<span>'+esc(m.st)+'</span>':''}`;
    const actions=$('actions');
    if(m.deleted){
      actions.innerHTML=button('restore','rotateCcw','Restore material','btn','Restore');
      $('restore').onclick=()=>restore(m);
    }else{
      actions.innerHTML=`<a class="tool" id="open-lesson" href="${materialLink(m)}" target="_blank" rel="noopener" title="Open in library" aria-label="Open in library">${icon('arrowUpRight')}</a>
        ${button('duplicate','copy','Duplicate material')}
        ${button('delete','trash','Move to trash','tool danger')}
        ${button('edit-current','squarePen','Edit material','btn','Edit')}`;
      $('edit-current').onclick=()=>edit(m);
      $('duplicate').onclick=()=>duplicate(m);
      $('delete').onclick=()=>ask('Move to trash?',`“${m.n}” will disappear from the library, search and practice. Restore it from Trash at any time in this edition.`,'Move to trash',()=>remove(m),true);
    }
    display(m);
    for(const b of $('rows').querySelectorAll('[data-id]')){
      if(b.dataset.id===selected)b.setAttribute('aria-current','true');
      else b.removeAttribute('aria-current');
    }
    tabStops();
    if(open&&compact.matches)$('reading').focus({preventScroll:true});
  }
  function writeTools(){
    $('path').innerHTML=`<span id="save-state" role="status">${drafts.has(writing.key)?'Draft saved':writing.base?'Editing':'New material'}</span>`;
    $('actions').innerHTML=button('leave','arrowLeft','Back to library','tool','Library')+
      button('preview',preview?'squarePen':'eye',preview?'Write':'Preview','secondary',preview?'Write':'Preview')+
      `<button type="submit" class="btn" form="edit" id="save" aria-keyshortcuts="Control+S Meta+S" title="Save (Ctrl or ⌘ + S)">${icon('check')}${writing.base?'Save changes':'Create material'}</button>`;
    $('leave').onclick=back;
    $('preview').onclick=()=>{
      if(preview){
        preview=false;
        $('reading').hidden=true;form.hidden=false;composer.fit();
        scroller.scrollTop=lastEditTop;
      }else{
        const m=composer.validate();
        if(!m)return;
        error();lastEditTop=scroller.scrollTop;
        preview=true;
        form.hidden=true;$('reading').hidden=false;display(m);
        scroller.scrollTop=0;
      }
      writeTools();$('preview').focus({preventScroll:true});
    };
  }
  function begin(data,base=null,draft=null){
    if(!safeToLeave())return false;
    const returnTo=writing?.returnTo ?? selected;
    selected=shelf==='drafts'&&draft?draft.key:base?keyOf(base):null;
    preview=false;
    showItem();
    form.hidden=false;$('reading').hidden=true;
    composer.load(data,base);
    writing={base,returnTo,key:draft?.key||'d'+uid(),initial:JSON.stringify(composer.values()),saved:!!draft};
    writeTools();
    renderRows(true);
    scroller.scrollTop=0;
    if(!base&&!draft)form.elements.n.focus({preventScroll:true});
    if(draft&&base&&!Catalog.same(all.get(base.id),base))
      error('This material has changed since you started writing. You can save this draft as a new copy.');
    return true;
  }
  function edit(m){
    const draft=[...drafts.values()].sort((a,b)=>b.at-a.at).find(d=>d.base?.id===m.id);
    if(draft){
      begin(draft.data,draft.base,draft);
      notify('Resumed your draft.');
    }else begin(m,m);
  }
  function newItem(){
    begin({n:'',q:'',st:'',h:'',s:'',t:$('topic').value||all.get(Number(selected))?.t||titles[0],
      l:$('level').value||levels[0],k:$('kind').value||'Problem'});
  }
  function duplicate(m){
    const data={...copyFields(m),n:m.n.slice(0,145)+' (copy)'};
    let i=2;
    while(D.some(x=>x.n===data.n&&x.t===data.t))data.n=m.n.slice(0,140)+' (copy '+(i++)+')';
    const note=Lesson.source(m);
    if(note)data.lesson=note;
    if(begin(data)){writing.initial='';autosave();form.elements.n.select()}
  }
  function back(){
    if(!safeToLeave())return;
    if(writing){
      const previous=writing.base ? keyOf(writing.base) : writing.returnTo;
      writing=null;preview=false;selected=null;
      // Leaving a new draft must not reset the shelf, search or filters.
      const visible=matches();
      if(shelf==='drafts'||!visible.length)empty();
      else read(visible.find(m=>keyOf(m)===previous)||visible[0],false);
      renderRows(true);
    }
    if(compact.matches){
      document.body.classList.remove('show-doc');
      reveal();
      ($('rows').querySelector('[aria-current]')||$('find')).focus({preventScroll:true});
    }
  }
  function discard(){
    const key=writing.key;
    const close=()=>{
      try{removeDraft(key)}catch{error('Could not discard this draft.');return}
      failedDraft=false;
      back();notify('Draft discarded.');
    };
    if(drafts.has(key)||changing())ask('Discard draft?','This removes the unsaved draft. The library will stay as it is.','Discard draft',close,true);
    else back();
  }
  function saved(m){
    if(shelf!=='library'||!matches().includes(m)){
      shelf='library';resetFilters();
    }
    folded.delete(m.t);
    selected=keyOf(m);
    renderRows(true);read(m);reveal();
  }
  function save(){
    if(!writing)return;
    const data=composer.validate();
    if(!data)return;
    const {key,base}=writing;
    function commit(id){
      let result;
      try{result=Catalog.save({...data,id})}
      catch(e){error(e.message);checkStorage();return}
      failedDraft=false;
      let message=(base&&base.id===id?'Updated':'Created')+' “'+result.n+'”.';
      try{removeDraft(key)}catch{message+=' Unable to remove the draft.'}
      writing=null;
      saved(result);
      notify(message);
    }
    if(base&&!Catalog.same(all.get(base.id),base)){
      ask('Save as a copy?','The saved material has changed. Your draft can be added as a separate material with its own title.','Save copy',()=>commit(Catalog.nextId));
      return;
    }
    commit(base?.id??Catalog.nextId);
  }
  function remove(m){
    const rows=matches(),i=rows.indexOf(m);
    let deleted;
    try{deleted=Catalog.save({...m,deleted:true})}
    catch(e){error(e.message);checkStorage();return}
    const left=renderRows();
    if(left.length)read(left[Math.min(i,left.length-1)],false);
    else empty();
    if(compact.matches)document.body.classList.remove('show-doc');
    reveal();
    notify('Moved to trash.',()=>restore(deleted));
  }
  function restore(m){
    const current=all.get(m.id);
    if(!current?.deleted)return;
    if(D.some(x=>x.n.toLowerCase()===m.n.toLowerCase()&&x.t===m.t)){
      const field=document.createElement('input');
      field.setAttribute('aria-label','New title');field.maxLength=160;field.value=m.n;
      const label=document.createElement('label');
      label.textContent='That title is already in use. Enter a new title to restore this material.';
      label.append(field);
      ask('Restore material',label,'Restore',()=>{
        const name=field.value.trim();
        if(!name){error('Enter a title to restore this material.');return}
        if(name===m.n){error('Choose another title for this material.');return}
        restore({...m,n:name});
      });
      return;
    }
    if(!safeToLeave())return;
    try{saved(Catalog.save({...m,deleted:false}));notify('Restored “'+m.n+'”.')}
    catch(e){error(e.message);checkStorage()}
  }
  function download(){
    try{
      const url=URL.createObjectURL(new Blob([Catalog.exportText()],{type:'text/javascript'}));
      const a=document.createElement('a');
      a.href=url;a.download='edition.js';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      notify('Export prepared. Replace edition.js in your site folder.');
    }catch(e){checkStorage();notify(e.message)}
  }
  function exportInfo(){
    const changes=[...all.values()].filter(Catalog.changed);
    const container=document.createElement('div');
    const active=changes.filter(x=>!x.deleted),deleted=changes.filter(x=>x.deleted);
    container.innerHTML=`<p>${count(active.length,'saved change')} · ${count(deleted.length,'removal')}</p>
      <p>Replace <b>edition.js</b> in the AIMO folder with this download. Publish the updated folder to share it.</p>
      <p>Books have their own export in <a href="books.html">Books</a>.</p>
      <p>The export excludes drafts, study progress and the contents of deleted custom materials. A new edition starts with an empty Trash.</p>`;
    if(drafts.size)container.insertAdjacentHTML('beforeend',`<p><b>${count(drafts.size,'draft')} left out.</b> Save any drafts you want to include before exporting.</p>`);
    ask('Export library',container,'Download edition.js',download);
  }
  for(const [id,options] of [['topic',titles],['level',levels],['kind',kinds]])
    for(const value of options)$(id).add(new Option(value,value));
  for(const id of [...filters,'local'])$(id).oninput=filter;
  $('filters').onclick=()=>{
    $('filter-detail').hidden=!$('filter-detail').hidden;
    $('filters').setAttribute('aria-expanded',!$('filter-detail').hidden);
  };
  $('sort').onclick=()=>{
    alphabetical=!alphabetical;
    $('sort').querySelector('span').textContent=alphabetical?'A to Z':'Topic order';
    $('sort').title=alphabetical?'Group by topic':'Sort alphabetically';
    $('rows').scrollTop=0;renderRows();
  };
  $('clear').onclick=reset;
  $('new').onclick=newItem;
  $('back').onclick=back;
  $('discard').onclick=discard;
  $('export').onclick=exportInfo;
  $('help').onclick=()=>ask('Saving in Library studio','Edits are kept as drafts in this browser. Save a material to update your local library. To share saved changes, choose Export and replace edition.js in the site folder. Use the same browser and site address to see your work.','Got it');
  document.querySelectorAll('[data-shelf]').forEach(b=>b.onclick=()=>switchShelf(b.dataset.shelf));
  $('rows').onclick=e=>{
    const button=e.target.closest('[data-id]');
    if(!button)return;
    const key=button.dataset.id,draft=drafts.get(key);
    if(draft)begin(draft.data,draft.base,draft);
    else read(all.get(Number(key)));
  };
  $('rows').onkeydown=e=>{
    if(!e.target.matches('button[data-id]'))return;
    const buttons=[...$('rows').querySelectorAll('button[data-id]')].filter(b=>b.offsetHeight);
    const i=buttons.indexOf(e.target);
    const j={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:buttons.length-1}[e.key];
    if(!Number.isInteger(j))return;
    e.preventDefault();
    const next=buttons[Math.min(buttons.length-1,Math.max(0,j))];
    for(const b of next.closest('ul').querySelectorAll('button'))b.tabIndex=b===next?0:-1;
    next.focus();
  };
  $('find').onkeydown=e=>{
    if(e.key==='Enter'||e.key==='ArrowDown'){
      const first=$('rows').querySelector('button[data-id]');
      if(!first)return;
      const group=first.closest('details');
      if(group)group.open=true;
      first.focus();
      if(e.key==='Enter')first.click();
      e.preventDefault();
    }
  };
  document.addEventListener('keydown',e=>{
    if($('confirm').open)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&writing){e.preventDefault();save();return}
    if(e.key==='Escape'&&e.target===$('find'))return;
    if(e.key==='Escape'&&writing&&!e.target.matches('select')){
      if(preview)$('preview').click();else back();
    }
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select')){
      e.preventDefault();
      if(compact.matches)back();
      $('find').focus();
    }
  });
  window.addEventListener('resize',()=>{if(writing&&!preview)composer.fit()});
  window.addEventListener('beforeunload',e=>{if(failedDraft){e.preventDefault();e.returnValue=true}});
  window.addEventListener('popstate',e=>{
    if(!compact.matches)return;
    if(e.state?.studioPage&&selected)mobilePage(true);
    else back();
  });
  window.addEventListener('storage',e=>{
    if(!e.key||e.key===Catalog.key)checkStorage();
    if(!e.key||e.key.startsWith(prefix)){
      if(writing && e.key===prefix+writing.key){
        writing.key='d'+uid();
        notify('Draft changed in another tab. Further edits will make a separate draft.');
      }
      readDrafts();renderRows();
    }
  });
  window.addEventListener('pageshow',e=>{if(e.persisted){checkStorage();readDrafts();renderRows()}});
  readDrafts();
  checkStorage();
  switchShelf('library');
  const linked=location.hash.match(/^#material-(\d+)$/);
  if(linked){
    const item=all.get(Number(linked[1]));
    if(item&&!item.deleted){read(item);reveal()}
    else notify('That material is no longer in the library.');
  }
})();

