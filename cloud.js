'use strict';

// Keep the static notebook usable with no account, no Firebase project or file://.
const AimoCloud = (() => {
  const scripts=document.currentScript.dataset.scripts.split(' ');
  const config=window.AIMO_FIREBASE;
  const state={user:null,enabled:false,loading:true,status:'',error:''};
  const progress='olympiad-progress-v2', daily='olympiad-daily-v1', round='olympiad-practice-round-1';
  const sets=['olympiad-puzzles-v1','notebook-investigations-v1-induction','notebook-investigations-v1-handshakes'];
  const records=new Map(), pending=new Map(), timers=new Map(), sending=new Set();
  let api,auth,db,uid,prefix,swapping=false,started=false;
  function script(src,independent=false) {
    return new Promise((resolve,reject)=>{
      const s=document.createElement('script');
      s.async=independent;
      s.onload=resolve;
      s.onerror=()=>reject(Error('Could not load '+src));
      s.src=src;
      document.head.append(s);
    });
  }
  // The home shelf already loads both scripts. Other pages need them only
  // when search opens, independently of Firebase and the page controllers.
  let bookScripts;
  function loadBookStore() {
    if (!bookScripts) bookScripts=(async()=>{
      if (typeof bookList==='undefined') await script('book-list.js',true);
      if (typeof BookStore==='undefined') await script('book-store.js',true);
      return BookStore;
    })().catch(error=>{ bookScripts=null; throw error; });
    return bookScripts;
  }
  function status() {
    const items=[...records.values()];
    const failure=items.find(item=>item.writeError);
    if (!navigator.onLine) state.status='Offline';
    else if (items.some(item=>item.failed)) state.status='Sync unavailable. Check your connection and permissions.';
    else if (failure) state.status=failure.writeError;
    else if (items.some(item=>item.slow)) state.status='Waiting for the server';
    else if (pending.size) state.status='Saving…';
    else state.status=items.some(item=>item.waiting)?'Syncing…':'Synced';
    state.pending=pending.size;
    document.dispatchEvent(new Event('aimo:sync'));
  }
  function parse(data,fallback=null) {
    try { return JSON.parse(data)??fallback; } catch { return fallback; }
  }
  function group(key) {
    if(key===progress)return 'progress';
    if(key===round)return 'practice';
    if(key===daily)return 'daily';
    if(sets.includes(key))return ['puzzles','sums','graphs'][sets.indexOf(key)];
    if(key.startsWith('aimo-proof:'))return 'proof-'+encodeURIComponent(key.slice(11)).replaceAll('.','%2E');
    if(/^page-[a-z0-9_-]{1,110}$/i.test(key))return key;
  }
  // Merge independent switches, days and puzzle completions inside a transaction.
  function combine(key,base,delta) {
    if(sets.includes(key)) return [...new Set([...(Array.isArray(base)?base:[]),...delta])];
    if(key===daily || key===progress) {
      const result={...base};
      for(const [id,flags] of Object.entries(delta)) {
        if (id==='__proto__')continue;
        const replace=key===daily && flags.materialId!=null && result[id]?.materialId!=null &&
          flags.materialId!==result[id].materialId;
        result[id]=replace?flags:{...result[id],...flags};
      }
      return result;
    }
    return delta;
  }
  function difference(key,old,value) {
    if(key!==daily && key!==progress)return value;
    const changes={};
    for(const [name,entry] of Object.entries(value)) {
      if (JSON.stringify(entry)===JSON.stringify(old?.[name]))continue;
      changes[name]=Object.fromEntries(Object.entries(entry).filter(([flag,on])=>old?.[name]?.[flag]!==on));
      if(key===daily && entry.materialId!=null)changes[name].materialId=entry.materialId;
    }
    return changes;
  }
  const refFor=key=>api.doc(db,'users',uid,'study',group(key));
  const cacheKey=key=>prefix+key;
  function cached(key) {
    // Distinguish a confirmed empty record (null) from a first visit (undefined).
    try {
      const raw=sessionStorage.getItem(cacheKey(key));
      if(raw!==null)return JSON.parse(raw);
    } catch { /* Ignore unreadable cache entries. */ }
  }
  function hasSnapshot(key) {
    return pending.has(key) || records.get(key)?.base!==undefined;
  }
  function store(key,value) {
    try {sessionStorage.setItem(cacheKey(key),JSON.stringify(value));return true;} catch {return false;}
  }
  function notify(key) {
    if(started)window.dispatchEvent(new StorageEvent('storage',{key}));
  }
  function watch(key) {
    if (records.has(key))return records.get(key).ready;
    const item={base:cached(key),waiting:true};
    records.set(key,item);
    item.ready=new Promise(resolve=>{
      const timeout=setTimeout(()=>{
        // A timeout is not an empty record. The reader can use its cached page
        // while this promise waits for the first actual result.
        if(item.waiting){item.slow=true;status();}
      },4500);
      api.onSnapshot(refFor(key),snap=>{
        if(snap.metadata.hasPendingWrites)return;
        clearTimeout(timeout);
        item.waiting=false;
        const previous=read(key);
        item.base=parse(snap.data()?.payload);
        store(key,item.base);
        item.slow=false;
        if(JSON.stringify(read(key))!==JSON.stringify(previous))notify(key);
        status();
        resolve();
      },()=>{
        clearTimeout(timeout);
        item.waiting=false;
        item.failed=true;
        status();
        resolve();
      });
    });
    return item.ready;
  }
  function read(key) {
    if(!group(key))return cached(key)??null;
    if(!records.has(key))watch(key);
    const base=records.get(key).base;
    const value=pending.has(key)?combine(key,base,pending.get(key)):base;
    return value==null?null:structuredClone(value);
  }
  // Pending work is scoped to this tab, Firebase project and student. Replaying a
  // patch after navigation is idempotent and does not copy the guest's records.
  function write(key,value) {
    if(!group(key))return store(key,value);
    const delta=structuredClone(difference(key,read(key),value));
    pending.set(key,combine(key,pending.get(key),delta));
    const saved=store('outbox',[...pending]);
    clearTimeout(timers.get(key));
    timers.set(key,setTimeout(()=>{timers.delete(key);flush(key);},key===progress || sets.includes(key)?50:1100));
    status();
    return saved;
  }
  async function flush(key) {
    if(!pending.has(key) || sending.has(key) || !navigator.onLine || auth.currentUser?.uid!==uid)return;
    sending.add(key);
    const delta=pending.get(key), ref=refFor(key);
    try {
      const result=await api.runTransaction(db,async tx=>{
        const snap=await tx.get(ref);
        const value=combine(key,parse(snap.data()?.payload),delta);
        const payload=JSON.stringify(value);
        if(payload.length>180000)throw Error('size');
        tx.set(ref,{payload,updatedAt:api.serverTimestamp()});
        return value;
      });
      if(auth.currentUser?.uid!==uid)return;
      const item=records.get(key);
      const previous=read(key);
      item.base=result;
      store(key,result);
      if(pending.get(key)===delta)pending.delete(key);
      store('outbox',[...pending]);
      item.writeError='';
      // A transaction may merge server data before the first listener update.
      if(JSON.stringify(read(key))!==JSON.stringify(previous))notify(key);
      if(key===progress)syncGroups();
    } catch(e) {
      records.get(key).writeError=e.message==='size'?'Too much text to sync. Shorten your draft.':'Changes pending. Retry sync in My progress.';
    } finally {
      sending.delete(key);
      status();
      if(pending.has(key) && pending.get(key)!==delta && !timers.has(key))flush(key);
    }
  }
  async function retry() {
    await Promise.all([...pending.keys()].map(flush));
    status();
  }
  function watchNotes(book,update,failed) {
    const collection=api.collection(db,'users',uid,'books',book,'entries');
    return api.onSnapshot(collection,snap=>{
      const rows=[];
      for(const entry of snap.docs) {
        const value=entry.data();
        const rects=parse(value.rects,[]);
        if(!Array.isArray(rects) || !rects.every(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)))continue;
        rows.push({...value,id:entry.id,rects:rects.length?rects:undefined});
      }
      update(rows.sort((a,b)=>a.page-b.page || a.created-b.created));
    },failed);
  }
  async function changeNote(book,before,after) {
    const ref=api.doc(db,'users',uid,'books',book,'entries',(before||after).id);
    await api.runTransaction(db,async tx=>{
      const snap=await tx.get(ref);
      if(snap.data()?.revision!==before?.revision)throw Error('conflict');
      if(after)tx.set(ref,{
        page:after.page,type:after.type,text:after.text||'',quote:after.quote||'',
        colour:after.colour||'gold',rects:JSON.stringify(after.rects||[]),
        created:after.created,revision:BookStore.uid(),updatedAt:api.serverTimestamp()
      });
      else tx.delete(ref);
    });
  }

  function clearTab() {
    if(!prefix)return;
    try {
      for(let i=sessionStorage.length-1;i>=0;i--){
        const k=sessionStorage.key(i);
        if(k?.startsWith(prefix))sessionStorage.removeItem(k);
      }
    } catch { /* Tab storage can be blocked. */ }
  }
  function watchProfile(update,failed) {
    return api.onSnapshot(api.doc(db,'users',uid),snap=>{
      if(!snap.metadata.hasPendingWrites)update(snap.data()||null);
    },failed);
  }
  async function saveProfile(profile,previous) {
    const owner=auth.currentUser?.uid;
    if(!owner || (uid && uid!==owner))throw Error('account changed');
    const ref=api.doc(db,'users',owner);
    const claim=handle=>api.doc(db,'usernames',handle);
    const {name,username,role}=profile;
    await api.runTransaction(db,async tx=>{
      const old=(await tx.get(ref)).data();
      if(old?.username!==previous?.username || old?.name!==previous?.name || old?.role!==previous?.role){
        throw Object.assign(Error('Profile changed'),{code:'profile/changed'});
      }
      if(old?.username!==username) {
        if(old)tx.delete(claim(old.username));
        tx.set(claim(username),{uid:owner});
      }
      tx.set(ref,{name,username,role,updatedAt:api.serverTimestamp()});
    });
  }
  // Class membership is separate from the private study and notebook collections.
  const groupRef=code=>api.doc(db,'groups',code);
  const memberRef=(code,id)=>api.doc(db,'groups',code,'members',id);
  const linkRef=(code,id)=>api.doc(db,'users',id,'classLinks',code);
  const stamp=()=>api.serverTimestamp();
  const linkData=g=>({title:g.title,teacher:g.teacher,updatedAt:stamp()});
  const readGroup=code=>api.runTransaction(db,async tx=>(await tx.get(groupRef(code))).data());
  function watchLinks(update,error) {
    return api.onSnapshot(api.collection(db,'users',uid,'classLinks'),{includeMetadataChanges:true},snap=>{
      // An empty offline cache is not confirmation that a student has no groups.
      if(snap.metadata.fromCache || snap.metadata.hasPendingWrites)return;
      update(snap.docs.map(row=>({...row.data(),code:row.id})));
    },error);
  }
  function watchGroup(code,update,error) {
    return api.onSnapshot(groupRef(code),snap=>update(snap.data()),error);
  }
  function watchMembers(code,update,error) {
    return api.onSnapshot(api.collection(db,'groups',code,'members'),snap=>{
      update(snap.docs.map(row=>({...row.data(),id:row.id})));
    },error);
  }
  async function createGroup(title,teacher) {
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code=Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>alphabet[n%32]).join('');
    const group={owner:uid,title,teacher,open:true,updatedAt:stamp()};
    await api.runTransaction(db,async tx=>{
      if((await tx.get(groupRef(code))).exists())throw Error('collision');
      tx.set(groupRef(code),group);
      tx.set(linkRef(code,uid),linkData(group));
    });
    return code;
  }
  function setEnrollment(code,open) {
    return api.runTransaction(db,async tx=>tx.update(groupRef(code),{open,updatedAt:stamp()}));
  }
  // Repair old invitation names after a profile edit, even if the teacher
  // navigated away before all groups could be updated.
  function refreshTeacher(code) {
    return api.runTransaction(db,async tx=>{
      const person=(await tx.get(api.doc(db,'users',uid))).data();
      const group=(await tx.get(groupRef(code))).data();
      if(group?.owner!==uid || person?.role!=='teacher')return;
      const patch={teacher:person.name,updatedAt:stamp()};
      if(group.teacher!==person.name)tx.update(groupRef(code),patch);
      tx.update(linkRef(code,uid),patch);
    });
  }
  function removeMember(code,id=uid) {
    return api.runTransaction(db,async tx=>{
      tx.delete(memberRef(code,id));
      tx.delete(linkRef(code,id));
    });
  }
  function shareProgress(code,invitation) {
    return api.runTransaction(db,async tx=>{
      const ref=memberRef(code,uid);
      const previous=(await tx.get(ref)).data();
      if(invitation) {
        const group=(await tx.get(groupRef(code))).data();
        if(!group?.open || invitation.owner!==group.owner)throw Error('closed');
        if(invitation.teacher!==group.teacher)throw Error('changed');
        if(previous)throw Error('joined');
      } else if(!previous)return;
      const person=(await tx.get(api.doc(db,'users',uid))).data();
      const record=parse((await tx.get(refFor(progress))).data()?.payload,{});
      const completed=D.filter(m=>record[Catalog.itemKey(m)]?.done);
      const summary={name:person.name,username:person.username,done:completed.length,total:D.length,
        solved:completed.filter(m=>m.k==='Problem').length,problems:D.filter(m=>m.k==='Problem').length,
        topics:TOPICS.map(t=>completed.filter(m=>m.t===t.name).length)};
      if(previous && Object.keys(summary).every(k=>JSON.stringify(previous[k])===JSON.stringify(summary[k])))return;
      if(invitation)tx.set(linkRef(code,uid),linkData(invitation));
      tx.set(ref,{...summary,updatedAt:stamp()});
    });
  }
  let sharedLinks, watchingLinks=false, sharingVersion=0;
  function sharingFailed(){
    state.shareError=true;
    document.dispatchEvent(new Event('aimo:sharing-error'));
  }
  function syncGroups() {
    // Retry a report interrupted by navigation without blocking personal saves.
    if(auth.currentUser?.uid!==uid)return;
    const version=++sharingVersion;
    store('reportDue',true);
    if(!navigator.onLine || typeof Catalog==='undefined' || !api.collection)return;
    if(!watchingLinks){
      watchingLinks=true;
      watchLinks(links=>{
        sharedLinks=links;
        syncGroups();
      },()=>{watchingLinks=false;sharedLinks=undefined;sharingFailed();});
      return;
    }
    if(!sharedLinks)return;
    Promise.all(sharedLinks.map(({code})=>shareProgress(code))).then(()=>{
      if(version===sharingVersion && auth.currentUser?.uid===uid){
        store('reportDue',false);
        if(state.shareError){
          state.shareError=false;
          document.dispatchEvent(new Event('aimo:sharing-restored'));
        }
      }
    },()=>{if(version===sharingVersion)sharingFailed();});
  }
  state.classes={readGroup,watchLinks,watchGroup,watchMembers,createGroup,setEnrollment,removeMember,shareProgress,refreshTeacher,syncGroups};
  async function account(method,email,password) {
    if (method==='reset')return api.sendPasswordResetEmail(auth,email);
    if (method==='out') {
      await Promise.race([retry(),new Promise(resolve=>setTimeout(resolve,3000))]);
      if (pending.size && !confirm('Some changes have not synced. Sign out and discard pending work in this tab?'))throw Error('pending');
    }
    swapping=true;
    try {
      if(method==='out'){
        await api.signOut(auth);
        clearTab();
      } else if(method==='create') {
        await api.createUserWithEmailAndPassword(auth,email,password);
        // Keep this dialog open while reserving the username. A conflict needs
        // only a new username, never a second Auth account.
        return;
      } else await api.signInWithEmailAndPassword(auth,email,password);
      history.replaceState(null,'','progress.html');
      location.reload();
    } catch(e) {swapping=false;throw e;}
  }
  function switchAccount() {
    if(swapping)return;
    if(auth.currentUser?.uid!==uid)clearTab();
    document.body.hidden=true;
    location.reload();
  }
  async function connect() {
    if(!config || location.protocol==='file:')return;
    const local=config.emulator===true;
    if(local && (!['localhost','127.0.0.1'].includes(location.hostname) || !config.projectId?.startsWith('demo-')))return;
    if(!config.apiKey || !config.appId || !config.projectId)throw Error('Missing Firebase web configuration');
    // Keep the SDK outside the execution queue for local page scripts.
    await script('firebase-sdk.js',true);
    api=FirebaseSDK;
    const app=api.initializeApp(config);
    auth=api.getAuth(app);
    db=api.getFirestore(app);
    if(local) {
      api.connectAuthEmulator(auth,'http://127.0.0.1:19099',{disableWarnings:true});
      api.connectFirestoreEmulator(db,'127.0.0.1',18080);
    }
    await auth.authStateReady();
    state.user=auth.currentUser;
    state.enabled=true;
    uid=state.user?.uid;
    api.onAuthStateChanged(auth,user=>{ if(user?.uid!==uid) switchAccount(); });
    window.addEventListener('pageshow',e=>{if(e.persisted)switchAccount();});
    if(!uid)return;
    prefix='aimo:'+config.projectId+':'+uid+':';
    const keys=[];
    if(scripts.includes('app.js')) {
      keys.push(progress);
      if(document.querySelector('#dashboard,#challenge,#daily-preview'))keys.push(daily);
      if(scripts.includes('practice.js') || document.querySelector('#daily-preview'))keys.push(round);
      if(scripts.includes('puzzles.js'))keys.push(sets[0]);
      if(scripts.includes('labs.js'))keys.push(...sets.slice(1));
    }
    const queue=cached('outbox');
    if(Array.isArray(queue))for(const row of queue) {
      if(!Array.isArray(row) || typeof row[0]!=='string')continue;
      const [key,delta]=row;
      if(!group(key) || (sets.includes(key) && !Array.isArray(delta)))continue;
      if((key===daily || key===progress) && (!delta || typeof delta!=='object'))continue;
      pending.set(key,delta);
      keys.push(key);
    }
    window.addEventListener('online',()=>{
      retry();
      if(cached('reportDue') || state.shareError)syncGroups();
    });
    window.addEventListener('offline',status);
    window.addEventListener('pagehide',retry);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)retry();});
    // Cached records are usable immediately. Storage listeners refresh each view
    // separately as Firestore replies, even on slow or disconnected networks.
    keys.forEach(watch);
    if(cached('reportDue'))syncGroups();
    retry();
  }
  async function identify() {
    try {await connect();}
    catch {state.error='Sign-in unavailable. Using guest mode.';state.enabled=false;state.user=null;}
    state.loading=false;
    if (state.enabled || state.error) {
      const link=document.querySelector('.my-progress');
      if(link && !state.user && !state.error && !document.querySelector('#access')){
        const signIn=document.createElement('a');
        signIn.href='progress.html#sign-in';
        signIn.className='account-link';
        signIn.textContent='Sign in';
        link.before(signIn);
      }
      if(state.user)document.body.classList.add('signed-in');
    }
  }
  async function start() {
    started=true;
    // Only these controllers need the current identity before they start.
    // All public content, navigation and labs can run as soon as their JS arrives.
    const personal=['account.js','reader.js','chapter.js'];
    const ui=scripts.filter(src=>!personal.includes(src));
    await Promise.all(ui.map(src=>script(src)));
    await state.ready;
    await Promise.all(scripts.filter(src=>personal.includes(src)).map(src=>script(src)));
  }
  Object.assign(state,{account,read,write,retry,watch,hasSnapshot,watchNotes,changeNote,watchProfile,saveProfile,combine,loadBookStore});
  state.ready=identify();
  start().catch(()=>{
    const problem=document.createElement('p');
    problem.className='storage-warning';
    problem.textContent='A page component could not be loaded. Please reload the page.';
    document.body.prepend(problem);
  });
  return state;
})();
