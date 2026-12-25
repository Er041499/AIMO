'use strict';

// A notebook belongs to one shelf entry and one PDF fingerprint. It never
// travels with the published manifest, or changes the bytes of the user's PDF.
function createNotebook({book,title,go}) {
  const $ = id => document.getElementById(id);
  const panel=$('notebook'), opener=$('open-notebook'), library=$('note-library');
  const list=$('entry-list'), search=$('note-query'), action=$('page-action');
  const form=$('note-editor'), field=$('note-text'), excerpt=$('excerpt');
  const bookmark=$('bookmark'), add=$('new-note'), menu=$('selection-tools');
  const small=matchMedia('(max-width: 800px)');
  const cloud=!!AimoCloud.user;
  let db, channel, paper, page=0, target=0, entries=[], tab='notes', editing, pending;
  let busy=false, generation=0, selected, active, ready=false;
  opener.hidden=false;

  function element(tag, cls, text) {
    const el=document.createElement(tag);
    if (cls) el.className=cls;
    if (text!=null) el.textContent=text;
    return el;
  }
  function command(name,label,run) {
    const button=element('button','plain');
    button.title=label;
    button.setAttribute('aria-label',label);
    button.innerHTML=icon(name);
    button.onclick=run;
    return button;
  }
  function report(text='') {
    $('note-error').textContent=text;
    $('note-error').hidden=!text;
    if (text && !panel.open) open();
  }
  function announce(text) {
    $(small.matches && panel.open?'note-status':'live').textContent=text;
  }

  // Separate object store so exporting or replacing a public book can never
  // include private annotations. Compare revisions before writing in two tabs.
  async function connect() {
    try {
      if(cloud) {
        db=AimoCloud;
        document.querySelector('.note-footer small').lastChild.textContent='Private notebook';
        db.watchNotes(book,records=>{
          entries=records;
          ready=true;
          refreshView();
        },unavailable);
        return;
      }
      db=await new Promise((resolve,reject)=>{
        const request=indexedDB.open(BookStore.key+':notebooks',1);
        request.onupgradeneeded=()=>{
          const store=request.result.createObjectStore('entries',{keyPath:['book','id']});
          store.createIndex('book','book');
        };
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(request.error);
      });
      db.onversionchange=()=>{db.close(); unavailable();};
      try {
        channel=new BroadcastChannel(BookStore.key+':notebooks');
        channel.onmessage=e=>{if (e.data===book) refresh();};
      } catch { /* Focus also refreshes the notebook. */ }
      window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
      window.addEventListener('focus',refresh);
      await refresh();
    } catch { unavailable(); }
  }
  function unavailable() {
    db=null;
    $('note-error').hidden=false;
    $('note-error').textContent=cloud?'Can’t open your notebook. Check your connection and reload.':'Notebook storage is unavailable. Allow site storage and reload the book.';
    controls();
  }
  async function refresh() {
    if (!db || cloud) return;
    const token=++generation;
    try {
      const records=await new Promise((resolve,reject)=>{
        const req=db.transaction('entries').objectStore('entries').index('book').getAll(book);
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
      });
      if (token!==generation) return;
      records.sort((a,b)=>a.page-b.page || a.created-b.created);
      if (ready && records.length===entries.length && records.every((r,i)=>r.revision===entries[i].revision)) return;
      entries=records;
      ready=true;
      refreshView();
    } catch { unavailable(); }
  }
  async function commit(before,after,message) {
    if (busy || !db) return false;
    busy=true;
    controls();
    report();
    let conflict=false;
    try {
      const id=(before||after).id;
      if(cloud) {
        await db.changeNote(book,before,after);
        announce(message);
        return true;
      }
      await new Promise((resolve,reject)=>{
        const tx=db.transaction('entries','readwrite'), store=tx.objectStore('entries');
        const req=store.get([book,id]);
        req.onsuccess=()=>{
          if (req.result?.revision!==before?.revision) {
            conflict=true;
            tx.abort();
          } else if (after) {
            store.put({...after,book,revision:BookStore.uid()});
          } else store.delete([book,id]);
        };
        tx.oncomplete=resolve;
        tx.onabort=()=>reject(tx.error);
      });
      channel?.postMessage(book);
      await refresh();
      announce(message);
      return true;
    } catch(error) {
      if(cloud && error.message!=='conflict') {
        report('Couldn’t sync this entry. Check your connection and try again.');
        return false;
      }
      if (cloud || conflict) await refresh();
      conflict=conflict || error.message==='conflict';
      report(conflict?'This entry changed in another tab. Copy any unsaved text, then reopen the entry.':
        'Couldn’t save this change. Check browser storage and try again.');
      return false;
    } finally {
      busy=false;
      controls();
    }
  }

  const markAt=n=>entries.find(item=>item.id==='p'+n);
  function controls() {
    const saved=!!markAt(target);
    const disabled=!db || !ready || busy || !paper || target!==page;
    bookmark.disabled=disabled;
    bookmark.setAttribute('aria-pressed',saved);
    bookmark.setAttribute('aria-label',(saved?'Bookmarked page ':'Bookmark page ')+target);
    bookmark.title=saved?'Remove bookmark':'Bookmark this page';
    bookmark.querySelector('span').textContent=saved?'Bookmarked':'Bookmark';
    add.disabled=disabled;
    action.disabled=disabled;
    action.querySelector('span').textContent=tab==='notes'?'Add note on page '+target:
      (saved?'Remove bookmark on page ':'Bookmark page ')+target;
    action.querySelector('.icon').outerHTML=icon(tab==='notes'?'plus':'bookmark');
    $('export-notes').disabled=!entries.length;
    $('cancel-note').disabled=busy;
    $('save-note').disabled=busy || !db || !(field.value.trim() || editing?.quote);
    $('save-note').textContent=editing?.quote && !field.value.trim()?'Save highlight':'Save note';
    field.readOnly=busy;
  }
  function toggleBookmark() {
    if (bookmark.disabled) return;
    const old=markAt(page);
    const heading=[...paper.querySelectorAll('.textLayer span')].map(n=>n.textContent.trim())
      .find(s=>s.length>=4 && !/^\d+$/.test(s) && s!==s.toUpperCase());
    const next=old?null:{id:'p'+page,type:'bookmarks',page,created:Date.now(),text:heading?.slice(0,90)||''};
    return commit(old,next,(old?'Removed bookmark on page ':'Bookmarked page ')+page);
  }
  bookmark.onclick=toggleBookmark;

  // The same panel docks on a wide screen and becomes a native modal sheet on a phone.
  function showPanel() {
    if (small.matches) panel.showModal();
    else panel.show();
    opener.setAttribute('aria-expanded','true');
  }
  function open() {
    if (!panel.open) showPanel();
    if (editing) field.focus();
  }
  function close() {
    panel.close();
    opener.setAttribute('aria-expanded','false');
    opener.focus({preventScroll:true});
  }
  $('close-notebook').onclick=close;
  opener.onclick=()=>panel.open?close():open();
  panel.oncancel=e=>{e.preventDefault();close();};
  small.onchange=()=>{
    if (panel.open) {panel.close();showPanel();}
  };
  document.addEventListener('keydown',e=>{
    if (e.key!=='Escape' || document.querySelector('dialog:modal')) return;
    if (!menu.hidden) clearSelection();
    else if (panel.open && !(e.target===search && search.value)) close();
  });
  function showTab(value) {
    tab=value;
    search.value='';
    list.scrollTop=0;
    controls();
    renderList();
  }
  $('show-notes').onclick=()=>showTab('notes');
  $('show-bookmarks').onclick=()=>showTab('bookmarks');
  search.oninput=renderList;
  action.onclick=()=>tab==='notes'?startNote():toggleBookmark();
  add.onclick=()=>startNote(selected);
  function refreshView() {
    controls();
    renderList();
    paint();
    for (const cell of $('thumbnails').children) decorate(cell,Number(cell.dataset.page));
  }
  function decorate(cell,n) {
    const marked=!!markAt(n);
    cell.classList.toggle('marked',marked);
    cell.setAttribute('aria-label','Page '+n+(marked?', bookmarked':''));
  }
  function visit(item) {
    active=item.id;
    if (small.matches) close();
    if (item.page===page && target===page && paper) {
      paint();
      focusEntry(item);
    } else {
      pending=item;
      go(item.page);
    }
    for (const row of list.children) row.classList.toggle('chosen',row.dataset.entry===active);
  }
  function focusEntry(item) {
    const mark=paper.querySelector('[data-entry="'+item.id+'"]');
    if (mark) mark.scrollIntoView({block:'center',inline:'center'});
    else $('reading').scrollTo(0,0);
  }
  function reveal(id) {
    const row=[...list.children].find(node=>node.dataset.entry===id);
    if (row) {
      row.scrollIntoView({block:'nearest'});
      row.querySelector('button').focus({preventScroll:true});
    }
  }
  function matchesEntry(item,term) {
    return !term || [item.text,item.quote,'Page '+item.page].some(s=>s?.toLowerCase().includes(term));
  }
  function renderList() {
    const isNotes=tab==='notes';
    for (const type of ['notes','bookmarks']) {
      const filter=$('show-'+type);
      filter.setAttribute('aria-pressed',tab===type);
      filter.querySelector('small').textContent=entries.filter(item=>item.type===type).length;
    }
    const items=entries.filter(item=>item.type===tab);
    const term=search.value.trim().toLowerCase();
    $('find-notes').hidden=!items.length && !term;
    search.placeholder=isNotes?'Search notes':'Search bookmarks';
    search.setAttribute('aria-label',search.placeholder);
    const fragment=document.createDocumentFragment();
    for (const item of items) {
      if (!matchesEntry(item,term)) continue;
      const row=element('article','entry');
      row.dataset.entry=item.id;
      row.classList.toggle('chosen',item.id===active);
      const head=element('div','entry-heading');
      const label='Page '+item.page;
      const link=element('button','plain jump-entry',label);
      link.title='Go to page '+item.page;
      link.insertAdjacentHTML('beforeend',icon('arrowUpRight'));
      link.onclick=()=>visit(item);
      head.append(link);
      if (isNotes) {
        head.append(command('squarePen','Edit note on page '+item.page,()=>startNote(item,item)),
          command('trash','Delete note on page '+item.page,()=>removeNote(item)));
      } else {
        head.append(command('bookmark','Remove bookmark on page '+item.page,async()=>{
          if (await commit(item,null,'Bookmark removed')) action.focus();
        }));
      }
      row.append(head);
      if (item.quote) {
        const quote=element('blockquote','',item.quote);
        quote.dataset.colour=item.colour;
        quote.dir='auto';
        row.append(quote);
      }
      if (item.text) {
        const body=element('p','',item.text);
        body.dir='auto';
        row.append(body);
      }
      fragment.append(row);
    }
    if (!fragment.childNodes.length) {
      const empty=element('div','note-empty');
      empty.innerHTML=icon(term?'search':isNotes?'pencilLine':'bookmark');
      empty.append(element('h3','',term?'No matches':isNotes?'No notes yet':'No bookmarks yet'),
        element('p','',term?'Try another word or a page number.':isNotes?
          'Select a passage to highlight it, or add a note to the whole page.':
          'Bookmark a page to find it here when you return.'));
      fragment.append(empty);
    }
    list.replaceChildren(fragment);
  }

  function draft(clip) {
    return {id:BookStore.uid(),type:'notes',page,created:Date.now(),text:'',colour:'gold',...clip};
  }
  function startNote(clip,before) {
    if (editing) {
      open();
      report('Finish or cancel the current note before starting another.');
      return;
    }
    if (!before && add.disabled) return;
    editing={...draft(clip),before};
    clearSelection();
    report();
    field.value=editing.text;
    field.placeholder=editing.quote?'Add a comment to this passage…':'Write your thoughts, a proof or a question…';
    $('note-label').textContent=(before?'Edit note':'New note')+' · Page '+editing.page;
    excerpt.hidden=!editing.quote;
    excerpt.querySelector('blockquote').textContent=editing.quote||'';
    form.elements.colour.value=editing.colour;
    excerpt.dataset.colour=editing.colour;
    library.hidden=true;
    form.hidden=false;
    controls();
    open();
    paint();
  }
  function finishNote(saved) {
    editing=null;
    report();
    field.value='';
    form.hidden=true;
    library.hidden=false;
    // Cancelling should take the reader back to the exact list they left.
    // Clear a search only if it would hide the newly saved entry.
    if (saved && (tab!=='notes' || !matchesEntry(saved,search.value.trim().toLowerCase()))) showTab('notes');
    else {
      controls();
      if (saved) renderList();
    }
    paint();
  }
  field.oninput=controls;
  form.onchange=()=>{
    excerpt.dataset.colour=form.elements.colour.value;
    paint();
  };
  form.onkeydown=e=>{
    if ((e.ctrlKey||e.metaKey) && e.key==='Enter') {
      e.preventDefault();
      if (!$('save-note').disabled) form.requestSubmit();
    }
  };
  window.addEventListener('beforeunload',e=>{
    if (editing && (editing.text!==field.value || editing.colour!==form.elements.colour.value)) {
      e.preventDefault();
      e.returnValue=true;
    }
  });
  $('cancel-note').onclick=()=>{
    finishNote();
    action.focus();
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if ($('save-note').disabled) return;
    const {before,...item}=editing;
    item.text=field.value.trim();
    item.colour=form.elements.colour.value;
    if (await commit(before,item,'Saved on page '+item.page)) {
      active=item.id;
      finishNote(item);
      if (panel.open) reveal(item.id);
    }
  };
  function removeNote(item) {
    const dialog=$('remove-entry');
    dialog.returnValue='cancel';
    $('remove-label').textContent=item.text?'Delete note?':'Delete highlight?';
    dialog.querySelector('p').textContent='This will remove '+(item.quote && item.text?'the note and its highlight':'this entry')+' from page '+item.page+'.';
    dialog.onclose=async()=>{
      if (dialog.returnValue!=='delete') return;
      if (await commit(item,null,'Entry deleted')) action.focus();
    };
    dialog.showModal();
  }
  $('export-notes').onclick=()=>{
    const md=['# '+title,'','AIMO · Notebook',''];
    for (const item of entries) {
      md.push('## Page '+item.page+' · '+(item.type==='bookmarks'?'Bookmark':item.text?'Note':'Highlight'),'');
      if (item.quote) md.push('> '+item.quote.replace(/\n/g,'\n> '),'');
      if (item.text) md.push(item.text,'');
    }
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([md.join('\n')],{type:'text/markdown;charset=utf-8'}));
    link.download=title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,120)+' - Notebook.md';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  };

  // Take rectangles from the individual PDF text runs. A Range across multiple
  // absolutely positioned spans also includes their wrappers in some browsers.
  // Store page-relative fractions so marks survive zoom and re-rendering.
  function capture() {
    const selection=getSelection();
    const layer=paper?.querySelector('.textLayer');
    if (!layer || page!==target || selection.isCollapsed || !selection.rangeCount) return;
    const range=selection.getRangeAt(0);
    if (!layer.contains(range.commonAncestorContainer)) return;
    const quote=selection.toString().trim().replace(/\s+/g,' ');
    if (!quote) return;
    const box=paper.getBoundingClientRect(), rects=[];
    const walker=document.createTreeWalker(layer,NodeFilter.SHOW_TEXT);
    const part=document.createRange();
    while (walker.nextNode()) {
      const node=walker.currentNode;
      if (!range.intersectsNode(node)) continue;
      part.setStart(node,node===range.startContainer?range.startOffset:0);
      part.setEnd(node,node===range.endContainer?range.endOffset:node.length);
      for (const r of part.getClientRects()) {
        if (r.width<.1 || r.height<.1) continue;
        rects.push([(r.left-box.left)/box.width,(r.top-box.top)/box.height,r.width/box.width,r.height/box.height]);
      }
    }
    if (rects.length) return {quote,rects};
  }
  function paint() {
    if (!paper) return;
    paper.classList.toggle('marked',!!markAt(page));
    const layer=element('div','highlights');
    layer.setAttribute('aria-hidden','true');
    const onPage=entries.filter(item=>item.page===page && item.rects && item.id!==editing?.id);
    if (editing?.rects && editing.page===page) onPage.push({...editing,colour:form.elements.colour.value});
    for (const item of onPage) {
      for (const [x,y,w,h] of item.rects) {
        const mark=element('i',item.id===active?'active':'');
        mark.dataset.entry=item.id;
        mark.dataset.colour=item.colour;
        Object.assign(mark.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
        layer.append(mark);
      }
    }
    paper.querySelector('.highlights')?.remove();
    paper.append(layer);
  }
  function inspectHighlight(e) {
    if (editing || !getSelection().isCollapsed || page!==target) return;
    const box=paper.getBoundingClientRect();
    const x=(e.clientX-box.left)/box.width, y=(e.clientY-box.top)/box.height;
    const match=entries.find(item=>item.page===page &&
      item.rects?.some(([l,t,w,h])=>x>=l && x<=l+w && y>=t && y<=t+h));
    if (!match) return;
    active=match.id;
    showTab('notes');
    open();
    paint();
    reveal(match.id);
  }

  function hideMenu() {
    menu.hidden=true;
    selected=null;
  }
  function clearSelection() {
    hideMenu();
    getSelection().removeAllRanges();
  }
  function placeMenu() {
    if (!selected) return;
    const [x,y,w,h]=selected.rects[selected.rects.length-1];
    const box=paper.getBoundingClientRect(), area=$('reading').getBoundingClientRect();
    const bottom=box.top+(y+h)*box.height;
    const center=box.left+(x+w/2)*box.width;
    menu.hidden=bottom<area.top || bottom>area.bottom || center<area.left || center>area.right;
    if (menu.hidden) return;
    const above=box.top+y*box.height-menu.offsetHeight-10;
    menu.style.top=(bottom+menu.offsetHeight+14>area.bottom?Math.max(area.top+4,above):bottom+10)+'px';
    menu.style.left=Math.max(5,Math.min(center-menu.offsetWidth/2,area.right-menu.offsetWidth-5))+'px';
  }
  let selectionFrame;
  function updateSelection() {
    cancelAnimationFrame(selectionFrame);
    selectionFrame=requestAnimationFrame(()=>{
      if (editing || !db || !ready || document.querySelector('dialog:modal')) return hideMenu();
      const clip=capture();
      if (!clip) return hideMenu();
      selected=clip;
      placeMenu();
    });
  }
  document.addEventListener('selectionchange',updateSelection);
  $('reading').addEventListener('scroll',placeMenu,{passive:true});
  menu.onpointerdown=e=>e.preventDefault();
  menu.onmousedown=e=>e.preventDefault();
  add.onmousedown=e=>{if(selected)e.preventDefault();};
  $('quote-note').onclick=()=>startNote(selected);
  $('keep-highlight').onclick=async()=>{
    if (!selected || busy) return;
    const item=draft(selected);
    if (await commit(null,item,'Passage highlighted on page '+item.page)) {
      active=item.id;
      clearSelection();
      if (panel.open) {showTab('notes');reveal(item.id);}
      paint();
    }
  };
  connect();
  return {
    loading(number) {
      target=number;
      if (pending?.page!==number) pending=null;
      if (page!==number) {
        active=pending?.id;
        for (const row of list.children) row.classList.toggle('chosen',!!active && row.dataset.entry===active);
      }
      hideMenu();
      controls();
    },
    display(number,sheet) {
      page=number;
      paper=sheet;
      paper.onclick=inspectHighlight;
      controls();
      paint();
      if (pending) {focusEntry(pending);pending=null;}
    },
    decorate
  };
}

