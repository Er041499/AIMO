'use strict';

// The chapter keeps the original data, fragment identifiers and progress keys.
// Lesson.content renders the same structured material as the studio preview.
(() => {
  const { $, update, status, materialLink, read, write, itemKey, escape: esc, animateFeedback, icon } = Notebook;
  const chapter = D.filter(m => m.t === document.body.dataset.topic);
  const levels = ['Beginner','Intermediate','Advanced'];
  const kinds = ['Theory','Technique','Problem'];
  const symbols = {Theory:'bookOpen',Technique:'lightbulb',Problem:'pencilLine'};
  const subtopics = [...new Set(chapter.map(m=>m.st).filter(Boolean))];
  const byId = new Map(chapter.map(m=>[materialLink(m).split('#')[1],m]));
  const idFor = m => materialLink(m).split('#')[1];
  const topicSlug=document.body.dataset.topic.toLowerCase().replaceAll(' ','-');
  const cursorKey = 'notebook-'+topicSlug+'-last';
  const compact = matchMedia('(max-width: 760px)');
  const list = $('lesson-menu'), reader = $('reader'), study = $('library');
  const drawer = $('chapter-drawer'), filters=$('chapter-filters');
  const find = $('fs'), blank=document.querySelector('.no-match');
  const remembered = chapter.find(m=>itemKey(m)===read(cursorKey));
  let current = byId.get(location.hash.slice(1)) || remembered || chapter.find(m=>!status(m).done) || chapter[0];
  let shown = [], preferences={}, focusMode=false;
  const folded = new Set();

  const expandIcon = on => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="${on?'M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6':'M9 4H4v5M15 4h5v5M4 15v5h5M20 15v5h-5'}"/></svg>`;

  // Index and filter controls
  const filterForm=$('filter-form');
  $('fst').closest('label').hidden=!subtopics.length;
  for(const [select,values] of [['fst',subtopics],['fk',kinds],['fl',levels]]) {
    for(const value of values) $(select).add(new Option(value,value));
  }
  const { searchable } = Notebook;
  const tokens=new Map(chapter.map(item=>{
    const text=document.createElement('div');
    // Student search should not give away words from hidden solutions or checks.
    text.innerHTML=Lesson.source(item)?.blocks.map(Lesson.renderBlock).join('')||'';
    const printed=[...text.children].map(el=>el.textContent);
    return [item,searchable([item.n,item.st,item.k,item.l,item.q,...printed].join(' '))];
  }));
  const words=()=>searchable(find.value.trim()).split(/\s+/);
  function groupsBy(prefs) {
    const terms=words();
    const filtered=chapter.filter(m=>
      (!prefs.kind || m.k===prefs.kind) &&
      (!prefs.subtopic || m.st===prefs.subtopic) &&
      (!prefs.level || m.l===prefs.level) &&
      (!prefs.saved || status(m).saved) &&
      (!prefs.unfinished || !status(m).done) &&
      terms.every(w=>tokens.get(m).includes(w)));
    if(prefs.sort==='title')return [['A–Z',filtered.sort((a,b)=>a.n.localeCompare(b.n,'en'))]];
    const byKind=prefs.sort==='kind';
    const groups=byKind?kinds:prefs.sort==='reverse'?[...levels].reverse():levels;
    return groups.map(g=>[g,filtered.filter(m=>m[byKind?'k':'l']===g)]).filter(([,ms])=>ms.length);
  }
  function difficulty(level) {
    const index=levels.indexOf(level);
    if(index<0)return icon(symbols[level]||'listOrdered');
    return `<span aria-hidden="true" class="order-icon">${[0,1,2].map(i=>`<i class="${i>index?'dim':''}"></i>`).join('')}</span>`;
  }
  function describe(m) {
    const state=status(m);
    return m.n+', '+m.k+', '+m.l+(state.done?', completed':'')+(state.saved?', saved':'');
  }
  function chapterStats(){
    const amount=chapter.filter(m=>status(m).done).length;
    $('chapter-meter').max=chapter.length||1;
    $('chapter-meter').value=amount;
    $('completion').textContent=$('mobile-count').textContent=`${amount} of ${chapter.length} complete`;
  }
  function renderList(groups, reveal=false){
    const oldPos=list.scrollTop;
    const entries=Object.values(preferences).filter(Boolean).length;
    $('show-filters').classList.toggle('engaged',entries>0);
    $('show-filters').setAttribute('aria-label',entries?`Filter and sort, ${entries} active`:'Filter and sort');
    document.querySelector('.results-line').hidden=!entries&&!find.value.trim();
    $('result-summary').textContent=`${shown.length} of ${chapter.length} shown`;
    list.innerHTML=groups.filter(([,items])=>items.length).map(([group,items])=>{
      if(reveal && items.includes(current))folded.delete(group);
      return `<details data-section="${esc(group)}" ${folded.has(group)?'':'open'}>
        <summary>${difficulty(group)}${esc(group)} <span class="section-total">${items.length}</span></summary>
        ${items.map(m=>{
          const state=status(m);
          return `<a class="lesson-link${state.done?' completed':''}" href="#${idFor(m)}"
            aria-label="${esc(describe(m))}" ${m===current?'aria-current="page"':''}>
            ${icon(state.done?'circleCheck':symbols[m.k])}
            <span>${Notebook.inline(m.n)}</span>${state.saved?icon('bookmark'):''}
          </a>`;
        }).join('')}
      </details>`;
    }).join('')||'<p class="index-empty">No matching lessons. Try a shorter search or clear the filters.</p>';
    for(const section of list.querySelectorAll('details')){
      section.ontoggle=()=>{
        if(!section.isConnected)return;
        const key=section.dataset.section;
        if(section.open)folded.delete(key);
        else folded.add(key);
      };
    }
    list.scrollTop=oldPos;
    if(reveal)revealIndexEntry();
    chapterStats();
  }
  function revealIndexEntry(){
    const link=list.querySelector('[aria-current]');
    if(!link || !list.clientHeight)return;
    const row=link.getBoundingClientRect(),box=list.getBoundingClientRect();
    if(row.top<box.top || row.bottom>box.bottom)list.scrollTop+=row.top-box.top-list.clientHeight*.3;
  }

  function clearSearch(){
    find.value='';
    preferences={};
    folded.clear();
  }
  function getForm(){
    return Object.fromEntries(new FormData(filterForm));
  }
  function resultCount(){
    const n=groupsBy(getForm()).reduce((total,[,items])=>total+items.length,0);
    $('apply-filters').textContent=`Show ${n} result${n===1?'':'s'}`;
  }
  $('show-filters').onclick=()=>{
    for(const control of filterForm.elements){
      if(!control.name)continue;
      if(control.type==='checkbox')control.checked=!!preferences[control.name];
      else control.value=preferences[control.name] || '';
    }
    resultCount();
    filters.showModal();
  };
  filterForm.onchange=resultCount;
  $('reset-filters').onclick=()=>{filterForm.reset();resultCount()};
  $('cancel-filters').onclick=()=>filters.close();
  filterForm.onsubmit=event=>{
    event.preventDefault();
    preferences=getForm();
    filters.close();
    folded.clear();
    applyFilters();
    if(drawer.open&&shown.length===1)openLesson(shown[0]);
  };
  $('clear-all').onclick=()=>{clearSearch();applyFilters();find.focus({preventScroll:true})};
  $('show-all').onclick=()=>{clearSearch();applyFilters();focusArticle()};
  find.oninput=()=>{folded.clear();applyFilters(true)};
  find.onkeydown=e=>{
    if((e.key==='Enter'||e.key==='ArrowDown')&&shown.length){
      e.preventDefault();
      if(e.key==='Enter')openLesson(shown[0]);
      else {
        const first=list.querySelector('details');
        first.open=true;
        first.querySelector('a').focus();
      }
    }
  };
  function attachIndex(){
    if(!compact.matches && drawer.open)drawer.close();
    (compact.matches?drawer:$('chapter-rail')).append($('chapter-index'));
    if(compact.matches)focusMode=false;
    study.classList.toggle('reading-only',focusMode);
    syncFocus();
    revealIndexEntry();
  }
  $('show-index').onclick=()=>{
    drawer.showModal();
    $('hide-index').focus({preventScroll:true});
    revealIndexEntry();
  };
  $('hide-index').onclick=()=>drawer.close();
  compact.addEventListener('change',attachIndex);
  for(const modal of [filters,drawer]){
    modal.addEventListener('click',e=>{
      if(e.target!==modal)return;
      const r=modal.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
    });
  }

  // Keep controls and progress in sync without rebuilding the student's open proof.
  const initialItem=current;
  function syncFocus(){
    const button=reader.querySelector('.focus-switch');
    if(!button)return;
    button.setAttribute('aria-pressed',focusMode);
    button.title=focusMode?'Show contents (Esc)':'Focus on this lesson';
    button.innerHTML=expandIcon(focusMode);
  }
  function setFocusMode(on){
    focusMode=on&&!compact.matches;
    study.classList.toggle('reading-only',focusMode);
    syncFocus();
    if(!focusMode)revealIndexEntry();
  }
  function syncStatus(){
    const state=status(current);
    const save=reader.querySelector('.saved'), done=reader.querySelector('.mark-complete');
    save.setAttribute('aria-pressed',!!state.saved);
    save.title=state.saved?'Remove from saved':'Save for later';
    reader.querySelector('.saved-link').hidden=!state.saved;
    done.setAttribute('aria-pressed',!!state.done);
    done.title=state.done?'Mark as unfinished':'Mark as complete';
    done.innerHTML=icon(state.done?'circleCheck':'check')+(state.done?'Completed':current.k==='Problem'?'Mark solved':'Mark complete');
  }
  function stepLinks(){
    const index=shown.indexOf(current);
    const prev=shown[index-1],next=shown[index+1];
    const steps=reader.querySelector('.lesson-steps');
    const link=(item,forward)=>item?`<a class="${forward?'forward':'backward'}" href="#${idFor(item)}" rel="${forward?'next':'prev'}">
      ${forward?'':icon('arrowLeft')}
      <span><small>${forward?'Next':'Previous'}</small><strong>${Notebook.inline(item.n)}</strong></span>
      ${forward?icon('arrowRight'):''}</a>`:'';
    steps.hidden=shown.length===1;
    steps.innerHTML=link(prev,false)+(!next||!prev?`<span class="position">${index+1} / ${shown.length}</span>`:'')+link(next,true);
  }
  function renderArticle(){
    for(const link of document.querySelectorAll('a[href^="admin.html"]')){
      link.href='admin.html'+(current?'#material-'+current.id:'');
    }
    reader.hidden=!current;
    blank.hidden=!!current;
    if(!current){
      reader.replaceChildren();
      setFocusMode(false);
      if(!chapter.length){
        blank.querySelector('h2').textContent='No materials yet';
        blank.querySelector('p').textContent='This topic is empty.';
        $('show-all').hidden=true;
        return;
      }
      blank.querySelector('p').textContent=preferences.saved
        ?'No saved items match these filters. Use the bookmark on a lesson to save it for later.'
        :'Try another search or clear your filters to browse the whole chapter.';
      return;
    }
    const item=current;
    // A status change or a filter which retains this lesson should leave open details intact.
    if(reader.firstElementChild?.id!==idFor(item)){
      reader.innerHTML=`<article id="${idFor(item)}" aria-labelledby="lesson-name" tabindex="-1">
        <div class="lesson-top">
          <div class="lesson-source">
            <span class="lesson-label" data-kind="${esc(item.k)}">${icon(symbols[item.k])}${esc(item.k)}</span>
            <span>${esc(item.l)}</span>${item.st?'<span>'+esc(item.st)+'</span>':''}
          </div>
          <div class="lesson-options">
            <button class="quiet saved" type="button" aria-label="Save for later">${icon('bookmark')}</button>
            <button class="quiet focus-switch" type="button" aria-label="Focus mode"></button>
          </div>
        </div>
        <h2 id="lesson-name">${Notebook.inline(item.n)}</h2>
        <div class="lesson-text">${Lesson.content(item)}</div>
        <div class="finish">
          <button class="btn mark-complete" type="button"></button>
          <a class="saved-link" href="progress.html#review">Saved lessons ${icon('arrowUpRight')}</a>
        </div>
        <nav class="lesson-steps" aria-label="Other lessons"></nav>
      </article>`;
      Lesson.bind(item,reader);
      if(item.k==='Problem'){
        // Drafts follow the permanent material key even when a topic changes.
        const key='aimo-proof:'+itemKey(item);
        $('working').dataset.draftKey=key;
        const draft=read(key)??read('number-theory-proof:'+itemKey(item));
        Notebook.bindDraft('working',draft,value=>write(key,value),key);
      }
      syncFocus();
    }
    syncStatus();
    stepLinks();
  }
  function populate(preferred,reveal){
    const groups=groupsBy(preferences);
    shown=groups.flatMap(([,items])=>items);
    current=shown.includes(preferred)?preferred:shown[0]||null;
    renderList(groups,reveal);
    renderArticle();
  }
  function focusArticle(align=false){
    const target=reader.firstElementChild||blank.querySelector('h2');
    target.focus({preventScroll:true});
    if(align || study.getBoundingClientRect().top < document.querySelector('.mast').getBoundingClientRect().bottom ||
        target.getBoundingClientRect().top>window.innerHeight*.55 || compact.matches){
      study.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  let lastSelected=initialItem,searchPreview=false;
  function applyFilters(searching=false){
    const prior=current;
    populate(current||lastSelected,true);
    if(current && prior!==current && (searching || byId.has(location.hash.slice(1)))){
      // Keep one Back destination for the original lesson, not one per keystroke.
      const hash='#'+idFor(current);
      if(searching && !searchPreview && location.hash!==hash){
        history.pushState(null,'',hash);
        searchPreview=true;
      }else if(location.hash!==hash)history.replaceState(null,'',hash);
    }
    if(!drawer.open && prior!==current && study.getBoundingClientRect().top<0){
      study.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function openLesson(item,{push=true,align=true}={}){
    if(!item)return;
    searchPreview=false;
    const changed = item !== current;
    if(drawer.open)drawer.close();
    if(filters.open)filters.close();
    if(!shown.includes(item))clearSearch();
    populate(item,true);
    lastSelected=item;
    write(cursorKey,itemKey(item));
    const hash='#'+idFor(item);
    if(push&&location.hash!==hash)history.pushState(null,'',hash);
    focusArticle(align);
    if(changed)animateFeedback(reader.firstElementChild,'enter');
  }
  function handleLink(event){
    const link=event.target.closest('a');
    if(!link || link.pathname!==location.pathname || event.button ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    const item=byId.get(link.hash.slice(1));
    if(!item)return;
    event.preventDefault();
    const dialog=link.closest('dialog');
    if(dialog?.open)dialog.close();
    openLesson(item,{align:!list.contains(link)});
  }
  list.addEventListener('click',handleLink);
  reader.addEventListener('click',handleLink);
  $('results').addEventListener('click',handleLink);
  reader.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.classList.contains('focus-switch')){
      setFocusMode(!focusMode);
      return;
    }
    const key=button.classList.contains('saved')?'saved':
      button.classList.contains('mark-complete')?'done':null;
    if(!key)return;
    const item=current;
    update(item,{[key]:!status(item)[key]});
    applyFilters();
    if(item===current)animateFeedback(button);
    else focusArticle();
  });
  $('random-problem').hidden=!chapter.some(m=>m.k==='Problem');
  $('random-problem').onclick=()=>{
    const pool=chapter.filter(item=>item.k==='Problem'&&item!==current);
    if(!pool.length){focusArticle(true);return;}
    const unfinished=pool.filter(item=>!status(item).done);
    const options=unfinished.length?unfinished:pool;
    openLesson(options[Math.floor(Math.random()*options.length)]);
  };
  document.addEventListener('keydown',event=>{
    if(!event.defaultPrevented&&event.key==='Escape'&&focusMode&&!document.querySelector('dialog[open],.topic-nav[open]'))setFocusMode(false);
  });
  window.addEventListener('hashchange',()=>{
    const item=byId.get(location.hash.slice(1));
    if(item)openLesson(item,{push:false});
    else if(!location.hash)openLesson(initialItem,{push:false,align:false});
  });
  window.addEventListener('storage',event=>{
    const field=$('working');
    if(field && event.key===field.dataset.draftKey) {
      const text=read(event.key);
      if(typeof text==='string' && text!==field.value) {
        field.value=text;
        $('draft-status').textContent=AimoCloud.user?'Draft synced':'Updated in another tab';
      }
    }
    if(!event.key||event.key===Notebook.keys.progress){
      applyFilters();
      if(filters.open)resultCount();
    }
  });
  attachIndex();
  populate(initialItem,true);
  document.fonts.ready.then(revealIndexEntry);
  if(byId.has(location.hash.slice(1))){
    write(cursorKey,itemKey(initialItem));
    requestAnimationFrame(()=>study.scrollIntoView({block:'start',behavior:'instant'}));
  }
})();

