'use strict';
(()=>{
  const {$,escape:esc,icon,materialLink}=Notebook;
  const {all,kinds,levels,original}=Catalog;
  const sheet=$('sheet'),form=$('edit'),detail=$('detail'),f=form.elements;
  const size=12, removed=[...all.values()].filter(m=>m.deleted);
  const fields=['n','t','st','k','l','q','h','s'];
  let page=0,trash=false,editing=null,baseline='';
  function message(id,text){
    $(id).textContent=text;
    $(id).hidden=!text;
  }
  function fill(select,values){
    for(const value of values)select.add(new Option(value,value));
  }
  for(const [id,name,values] of [['topic','t',TOPICS.map(t=>t.name)],['kind','k',kinds],['level','l',levels]]){
    fill($(id),values);
    fill(f[name],values);
  }
  function suggest(){
    $('subtopics').replaceChildren(...[...new Set(D.filter(m=>m.t===f.t.value&&m.st).map(m=>m.st))].map(v=>new Option(v,v)));
  }
  f.t.onchange=suggest;
  const filters=['find','topic','kind','level'];
  function render(){
    const terms=$('find').value.toLowerCase().trim().split(/\s+/);
    const matches=(trash?removed:D).filter(m=>
      (!$('topic').value||m.t===$('topic').value)&&(!$('kind').value||m.k===$('kind').value)&&
      (!$('level').value||m.l===$('level').value)&&
      terms.every(t=>[m.n,m.st,m.q,m.h,m.s].join(' ').toLowerCase().includes(t)));
    page=Math.max(0,Math.min(page,Math.ceil(matches.length/size)-1));
    const start=page*size;
    $('active').setAttribute('aria-pressed',!trash);
    $('trash').setAttribute('aria-pressed',trash);
    $('active').querySelector('span').textContent=D.length;
    $('trash').querySelector('span').textContent=removed.length;
    $('rows').innerHTML=matches.slice(start,start+size).map(m=>`<li class="ed-row" data-id="${m.id}">
      <button class="ed-item" data-do="read">${icon({Theory:'bookOpen',Technique:'lightbulb',Problem:'pencilLine'}[m.k])}
        <span><strong>${esc(m.n)}</strong><small>${esc([m.k,m.st].filter(Boolean).join(' · '))}</small></span>
      </button><span>${esc(m.t)}</span><span>${esc(m.l)}</span>
      <div class="ed-actions">${trash?'<button data-do="restore">Restore</button>':
        '<button data-do="edit">Edit</button><button class="danger" data-do="delete">Delete</button>'}</div></li>`).join('');
    message('empty',matches.length?'':trash&&!removed.length?'Trash is empty.':'No matches. Try clearing the filters.');
    $('total').textContent=matches.length?`${start+1}–${Math.min(start+size,matches.length)} of ${matches.length}`:'0 materials';
    $('prev').disabled=!page;
    $('next').disabled=start+size>=matches.length;
  }
  function reset(){
    filters.forEach(id=>$(id).value='');
    page=0;render();
  }
  $('active').onclick=()=>{trash=false;reset()};
  $('trash').onclick=()=>{trash=true;reset()};
  $('clear').onclick=reset;
  for(const id of filters)$(id).oninput=()=>{page=0;render()};
  for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{
    page+=step;render();document.querySelector('.shelves').scrollIntoView({block:'start'});
    $('rows').querySelector('button')?.focus({preventScroll:true});
  };

  function open(title,edit=false){
    $('heading').textContent=title;
    form.hidden=!edit;detail.hidden=edit;detail.replaceChildren();
    message('issue','');
    if(!sheet.open)sheet.showModal();
    sheet.scrollTop=0;
    (edit?f.n:$('close')).focus({preventScroll:true});
  }
  function values(){return Object.fromEntries(new FormData(form))}
  function populate(m){
    for(const name of fields)f[name].value=m[name]||'';
    suggest();
  }
  function edit(m){
    editing=m;
    populate(m||{t:$('topic').value||TOPICS[0].name,k:$('kind').value||kinds[0],l:$('level').value||levels[0]});
    $('original').hidden=!m||!original(m);
    $('special').hidden=!m||!original(m)||original(m).k==='Problem';
    $('save').textContent=m?'Save changes':'Create material';
    baseline=JSON.stringify(values());
    open(m?'Edit material':'New material',true);
  }
  $('new').onclick=()=>edit(null);
  $('original').onclick=()=>populate(original(editing));
  function close(){
    if(form.hidden||JSON.stringify(values())===baseline||confirm('Discard unsaved changes?'))sheet.close();
  }
  $('close').onclick=$('cancel').onclick=close;
  sheet.oncancel=e=>{e.preventDefault();close()};
  function attempt(fn){
    try{fn()}catch(e){message('issue',e.message);$('issue').scrollIntoView({block:'nearest'})}
  }
  function commit(m,action){
    attempt(()=>{
      Catalog.save(m);
      const state={message:action+' “'+m.n.trim()+'”.',trash,page,filters:filters.map(id=>$(id).value)};
      if(action==='Created'||action==='Restored'){
        state.trash=false;state.filters=[];state.page=0;state.show=m.id;
      }
      try{sessionStorage.setItem('aimo-editor-return',JSON.stringify(state))}catch{}
      sheet.close();
      location.reload();
    });
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const data=values();
    if(!data.n.trim()||!data.q.trim()){
      message('issue','Enter a title and material text.');
      (!data.n.trim()?f.n:f.q).focus();return;
    }
    const id=editing?.id??Catalog.nextId;
    commit({...data,id},editing?'Updated':'Created');
  };
  function act(action,m){
    if(action==='edit')return edit(m);
    if(action==='restore'){
      open('Restore material');
      detail.innerHTML=`<p>Return “${esc(m.n)}” to ${esc(m.t)}?</p><div class="ed-actions"><button data-do="cancel">Cancel</button><button class="btn" data-do="confirm">Restore</button></div>`;
    }else if(action==='delete'){
      open('Delete material?');
      detail.innerHTML=`<p>Move “${esc(m.n)}” to Trash? It will disappear from the library, search and practice. You can restore it here.</p><div class="ed-actions"><button data-do="cancel">Cancel</button><button class="danger btn" data-do="confirm">Move to trash</button></div>`;
    }else{
      open(m.n);
      detail.innerHTML=`<p class="muted">${esc([m.t,m.st,m.k,m.l].filter(Boolean).join(' · '))}</p>
        <p class="body-copy">${esc(m.q)}</p>
        ${[['Hint',m.h],['Worked solution',m.s]].filter(([,v])=>v).map(([label,v])=>'<h3>'+label+'</h3><p class="body-copy">'+esc(v)+'</p>').join('')}
        <div class="ed-actions">${m.deleted?'<button data-do="restore" class="btn">Restore</button>':
          '<a href="'+materialLink(m)+'">Open in library ↗</a><button class="btn" data-do="edit">Edit material</button>'}</div>`;
    }
    detail.onclick=e=>{
      const op=e.target.closest('button')?.dataset.do;
      if(op==='cancel')close();
      else if(op==='confirm')commit({...m,deleted:action==='delete'},action==='delete'?'Deleted':'Restored');
      else if(op)act(op,m);
    };
  }
  $('rows').onclick=e=>{
    const button=e.target.closest('button');
    if(button)act(button.dataset.do,all.get(Number(button.closest('li').dataset.id)));
  };
  $('export').onclick=()=>{
    open('Export library');
    detail.innerHTML='<p>Download <b>edition.js</b> to share your edited library. Replace the file of the same name in your site folder and publish that folder.</p><p>Only active changes and removal records are included. Your progress and proof drafts stay private. The new edition starts with an empty Trash.</p><div class="ed-actions"><button class="btn">Download edition.js</button></div>';
    detail.onclick=e=>{
      if(!e.target.closest('button'))return;
      attempt(()=>{
        const url=URL.createObjectURL(new Blob([Catalog.exportText()],{type:'text/javascript'}));
        const link=document.createElement('a');
        link.download='edition.js';link.href=url;link.click();
        setTimeout(()=>URL.revokeObjectURL(url),30000);
      });
    };
  };
  let state;
  try{
    state=JSON.parse(sessionStorage.getItem('aimo-editor-return'));
    sessionStorage.removeItem('aimo-editor-return');
  }catch{}
  if(state){
    trash=state.trash;page=state.page;
    filters.forEach((id,i)=>$(id).value=state.filters[i]||'');
    if(state.show!==undefined)page=Math.floor(D.findIndex(m=>m.id===state.show)/size);
    message('notice',state.message);
    history.scrollRestoration='manual';window.scrollTo(0,0);
  }
  if(Catalog.error)message('notice',Catalog.error);
  window.addEventListener('storage',e=>{
    if(e.key===Catalog.key)message('notice','This library changed in another tab. Reload to see the latest version.');
  });
  render();
})();
