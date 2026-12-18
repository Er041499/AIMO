'use strict';

// Original positions are permanent fragment IDs. Never recycle an ID after deletion.
const Catalog = (() => {
  const originals = D.map((m,id)=>({st:'',h:'',s:'',...m,id}));
  const fields = ['t','st','k','l','n','q','h','s'];
  const kinds = ['Theory','Technique','Problem'];
  const levels = ['Beginner','Intermediate','Advanced'];
  const key = 'aimo-library-v1:' + edition.version;
  const diagrams = {'0':'Divisibility dots','18':'Area model','36':'Choose three','54':'Inscribed angle','63':'Logical implication'};
  function validLesson(lesson){
    const {blocks,check}=lesson;
    const text=s=>typeof s==='string' && s.trim().length>0;
    if(!Array.isArray(blocks)||!blocks.some(b=>b?.kind==='text'))return false;
    if(!blocks.every(b=>b && text(b.text) && (b.kind==='diagram'?
        Object.hasOwn(diagrams,b.text):['text','heading','formula','list'].includes(b.kind))))return false;
    if(blocks.filter(b=>b.kind==='diagram').length>1)return false;
    return !check || (text(check.prompt) && Array.isArray(check.options) &&
      check.options.length>=2 && check.options.length<=6 && check.options.every(text) &&
      Number.isInteger(check.right) && check.right>=0 && check.right<check.options.length &&
      typeof check.explanation==='string' && typeof check.hint==='string');
  }
  const valid = m => m && Number.isSafeInteger(m.id) && m.id>=0 &&
    TOPICS.some(t=>t.name===m.t) && kinds.includes(m.k) && levels.includes(m.l) &&
    fields.every(f=>typeof m[f]==='string') && m.n.trim() && m.q.trim() &&
    (!m.lesson || (m.k!=='Problem' && validLesson(m.lesson)));
  let snapshot=null, error='';
  let changes=edition.changes;
  try {
    snapshot=localStorage.getItem(key);
    if(snapshot!==null)changes=JSON.parse(snapshot);
    if(!Array.isArray(changes)||!changes.every(valid))throw Error();
  }catch{
    changes=edition.changes;
    error='Local edits could not be loaded. Check browser storage before editing.';
  }
  const all=new Map(originals.map(m=>[m.id,m]));
  for(const m of changes)all.set(m.id,m);
  let nextId=Math.max(edition.nextId||0,Math.max(...all.keys())+1);
  D=[...all.values()].filter(m=>!m.deleted);
  const original=m=>originals[m.id];
  const published=new Map(edition.changes.map(m=>[m.id,m]));
  const same=(a,b)=>!!a && !!b && a.id===b.id && !!a.deleted===!!b.deleted &&
    fields.every(f=>a[f]===b[f]) && JSON.stringify(a.lesson)===JSON.stringify(b.lesson);
  const changed=m=>!same(published.get(m.id)||original(m),m);
  const itemKey=m=>{
    const seed=original(m);
    return seed ? seed.t+'::'+seed.n : 'aimo:'+m.id;
  };
  function related(name){
    const seed=originals.find(m=>m.n===name);
    const current=all.get(seed?.id);
    return current&&!current.deleted?current:{t:seed?.t,n:'All materials',fallback:true};
  }
  function save(m){
    if(error)throw Error(error);
    const clean={id:m.id,deleted:!!m.deleted};
    for(const f of fields)clean[f]=(m[f]??'').trim();
    if(m.lesson)clean.lesson=structuredClone(m.lesson);
    if(!valid(clean))throw Error('Please provide a title and material text.');
    if(!clean.deleted&&D.some(x=>x.id!==m.id&&x.t===clean.t&&x.n.trim().toLowerCase()===clean.n.toLowerCase()))
      throw Error('That title already exists in this topic. Choose a different title.');
    const updated=changes.filter(x=>x.id!==m.id);
    if(!original(m) || clean.deleted || clean.lesson || fields.some(f=>clean[f]!==original(m)[f]))updated.push(clean);
    const next=JSON.stringify(updated);
    if(localStorage.getItem(key)!==snapshot)throw Error('Another tab changed the library. Reload before saving.');
    try{localStorage.setItem(key,next)}catch{throw Error('Could not save. Check browser storage and try again.')}
    // Update the open studio only after the browser has accepted the write.
    snapshot=next;
    changes=updated;
    nextId=Math.max(nextId,clean.id+1);
    all.set(clean.id,clean);
    D=[...all.values()].filter(item=>!item.deleted);
    return clean;
  }
  function exportText(){
    if(error)throw Error(error);
    if(localStorage.getItem(key)!==snapshot)throw Error('Reload to include changes from another tab.');
    // Exclude private drafts, progress and the content of deleted materials.
    const published=changes.filter(m=>!m.deleted||original(m)).map(m=>m.deleted?{...original(m),deleted:true}:m);
    const version=crypto.getRandomValues(new Uint32Array(4)).join('-');
    return 'const edition = '+JSON.stringify({version,nextId,changes:published},null,2).replaceAll('<','\\u003c')+';\n';
  }
  // Preserve shared links when an editor moves a lesson between subjects.
  function followMove(){
    const match=location.hash.match(/^#material-(\d+)$/);
    if(!match||!document.body.dataset.topic)return;
    const m=all.get(Number(match[1]));
    if(!m||m.deleted||document.body.dataset.topic===m.t)return;
    location.replace(TOPICS.find(t=>t.name===m.t).file+location.hash);
  }
  followMove();
  window.addEventListener('hashchange',followMove);
  window.addEventListener('storage',e=>{
    if(e.key!==key||document.querySelector('#studio,#edition-notice'))return;
    const notice=document.createElement('div');
    notice.id='edition-notice';
    notice.className='storage-warning';
    notice.setAttribute('role','status');
    const refresh=document.createElement('button');
    refresh.textContent='Reload';
    refresh.onclick=()=>location.reload();
    notice.append('Library updated in another tab. ',refresh);
    document.querySelector('main').prepend(notice);
  });
  window.addEventListener('pageshow',e=>{
    if(e.persisted&&!error&&!document.getElementById('studio')&&localStorage.getItem(key)!==snapshot)location.reload();
  });
  return {all,original,itemKey,related,levels,kinds,save,exportText,error,key,diagrams,changed,same,
    get nextId(){return nextId}, stale:()=>localStorage.getItem(key)!==snapshot};
})();
