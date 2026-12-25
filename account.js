'use strict';

(() => {
  const { $,icon }=Notebook;
  const cloud=AimoCloud;
  const intro=document.querySelector('.page-intro p');
  if(!cloud.enabled) {
    if(cloud.error)intro.textContent=cloud.error;
    return;
  }
  const button=$('sign-in'), dialog=$('access'), form=$('access-form');
  const email=$('email'), password=$('password'), message=$('auth-error');
  const name=$('display-name'),username=$('username'),confirmPassword=$('confirm-password');
  const reveal=$('reveal-password'),edit=$('edit-profile');
  const roles=$('role-options');
  function describeRole() {
    $('role-help').textContent=form.elements.role.value==='teacher'
      ? 'Create groups and follow your students’ progress.'
      : 'Study independently or join a group with a code.';
  }
  roles.onchange=describeRole;
  let mode='in',busy=false,profile=null,original=null,created=false;
  $('account').hidden=false;
  $('account-icon').innerHTML=icon('notebookPen');
  const demo=window.AIMO_FIREBASE.emulator;
  const info=$('account-info');
  const feedback={
    'profile/changed':'Your profile changed in another tab. Close and reopen this form to see the latest version.',
    'unavailable':'Check your connection and try saving again.',
    'auth/invalid-email':'Check the email address.',
    'auth/email-already-in-use':'Try signing in or resetting your password.',
    'auth/weak-password':'Choose a longer password.',
    'auth/password-does-not-meet-requirements':'Choose a stronger password with letters, numbers and a symbol.',
    'auth/network-request-failed':'Check your connection and try again.',
    'auth/too-many-requests':'Too many attempts. Please try again later.',
    'auth/operation-not-allowed':'Email sign-in has not been enabled for this project.',
    'auth/invalid-credential':'Check your email and password or reset your password.'
  };
  function sync() {
    info.textContent=(demo?'Local test · ':'')+(cloud.status||'Connecting…');
    $('retry-sync').hidden=!cloud.pending && !cloud.status.includes('unavailable');
  }
  if(cloud.user) {
    intro.textContent='Your progress, proof drafts and PDF notes sync across devices.';
    $('account-name').textContent=cloud.user.email;
    cloud.watchProfile(value=>{
      profile=value;
      $('account-name').textContent=value?.name||cloud.user.email;
      $('account-handle').hidden=!value;
      $('account-handle').textContent=value?'@'+value.username:'';
      $('account-role').hidden=!value?.role;
      $('account-role').textContent=value?.role==='teacher'?'Teacher':'Student';
      if(value?.role)showClasses(value);
      edit.hidden=false;
      edit.textContent=value?(value.role?'Edit profile':'Choose role'):'Set up profile';
      const badge=$('account-icon');
      badge.classList.toggle('monogram',!!value);
      if(value)badge.textContent=value.name.split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]).join('').toUpperCase();
      else badge.innerHTML=icon('notebookPen');
    },()=>{edit.hidden=false;edit.textContent='Reload profile';edit.onclick=()=>location.reload();});
    edit.onclick=()=>show('edit');
    $('register').hidden=true;
    button.textContent='Sign out';
    button.classList.remove('btn');
    sync();
    document.addEventListener('aimo:sync',sync);
    $('retry-sync').onclick=()=>location.reload();
    button.onclick=async()=>{
      button.disabled=true;
      try {await cloud.account('out');}
      catch { info.textContent='Changes are still pending. Reconnect and retry sync before signing out.';button.disabled=false; }
    };
    // Guest work may belong to a different person using this device.
    const copy=$('import-study');
    try {
      const guest=JSON.parse(localStorage.getItem(Notebook.keys.progress)) || {};
      const ids=D.map(Catalog.itemKey).filter(k=>guest[k]?.done || guest[k]?.saved);
      if(ids.length && !localStorage.getItem('aimo-imported-'+cloud.user.uid)){
        copy.hidden=false;
        copy.onclick=()=>{
          if(!confirm('Copy completed and saved lessons from this browser into your account? Only continue if the guest work is yours.'))return;
          const flags=Notebook.read(Notebook.keys.progress)||{};
          for(const k of ids) {
            // Import only positive marks. A missing flag might still be loading
            // from another device and must never become an explicit removal.
            flags[k]={...flags[k]};
            if(guest[k].saved)flags[k].saved=true;
            if(guest[k].done)flags[k].done=true;
          }
          if(Notebook.write(Notebook.keys.progress,flags)){
            try { localStorage.setItem('aimo-imported-'+cloud.user.uid,'1'); } catch {}
            copy.hidden=true;
            window.dispatchEvent(new StorageEvent('storage',{key:Notebook.keys.progress}));
          }
        };
      }
    } catch {}
  } else {
    intro.textContent='In guest mode, your progress and notes stay in this browser.';
    info.textContent=demo?'Local test accounts only. Use a made-up email and password.':'Sign in to keep progress, drafts and PDF notes together.';
    button.onclick=()=>show('in');
    $('register').onclick=()=>show('create');
  }
  function setVisible(visible) {
    password.type=confirmPassword.type=visible?'text':'password';
    reveal.setAttribute('aria-pressed',String(visible));
    reveal.setAttribute('aria-label',visible?'Hide password':'Show password');
  }
  function issue(text,field) {
    message.textContent=text;
    message.hidden=false;
    if(field){field.setAttribute('aria-invalid','true');field.focus();}
    message.scrollIntoView({block:'nearest'});
  }
  function clearError(){
    message.hidden=true;
    form.querySelectorAll('[aria-invalid]').forEach(field=>field.removeAttribute('aria-invalid'));
  }
  function openProgress() {
    history.replaceState(null,'','progress.html');
    location.reload();
  }
  function show(next) {
    if(busy && !created)return;
    mode=next;
    dialog.dataset.mode=next;
    const reset=next==='reset',create=next==='create',editing=next==='edit';
    clearError();
    original=profile;
    if(editing && !created){
      name.value=profile?.name||'';
      username.value=profile?.username||'';
    }
    $('access-title').textContent=editing?(profile?'Edit profile':'Set up profile'):reset?'Reset password':create?'Create account':'Sign in';
    $('continue').textContent=editing?'Save profile':reset?'Send reset email':$('access-title').textContent;
    $('access-info').textContent=editing?(created?'Your account is ready. Finish your profile below.':'Your sign-in email stays the same.'):
      demo?'Test environment. Use made-up credentials only.':
      reset?'Enter the email you used to sign up.':
      create?'Choose a unique username. Use your email to sign in.':
      'On a shared computer, sign out from My progress when you finish.';
    $('identity-fields').hidden=name.disabled=username.disabled=!(create||editing);
    roles.hidden=roles.disabled=!(create || (editing && !profile?.role));
    if(editing && !created)form.elements.role.value=profile?.role||'student';
    describeRole();
    $('email-label').hidden=email.disabled=editing;
    $('pass-label').hidden=$('password-field').hidden=password.disabled=reset||editing;
    $('confirm-label').hidden=confirmPassword.disabled=!create;
    password.minLength=create?8:1;
    password.autocomplete=create?'new-password':'current-password';
    password.placeholder=create?'At least 8 characters':'';
    password.value=confirmPassword.value='';
    setVisible(false);
    $('reset').hidden=next!=='in';
    $('switch-access').hidden=editing;
    $('switch-access').textContent=next==='in'?'Create account':'Back to sign in';
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    (create||editing?name:email).focus();
  }
  reveal.onclick=()=>setVisible(password.type==='password');
  form.oninput=clearError;
  username.onblur=()=>{username.value=username.value.trim().replace(/^@/,'').toLowerCase().normalize('NFC');};
  $('close-access').onclick=()=>dialog.close();
  $('switch-access').onclick=()=>show(mode==='in'?'create':'in');
  $('reset').onclick=()=>show('reset');
  dialog.oncancel=event=>{if(busy)event.preventDefault();};
  dialog.onclose=()=>{
    password.value=confirmPassword.value=name.value=username.value='';
    form.elements.role.value='student';
    setVisible(false);
    if(created)return openProgress();
    if(['#sign-in','#register'].includes(location.hash))history.replaceState(null,'',location.pathname);
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy)return;
    clearError();
    const details={name:name.value.trim().replace(/\s+/g,' '),username:username.value.trim().replace(/^@/,'').toLowerCase().normalize('NFC')};
    const isProfile=mode==='create'||mode==='edit';
    if(isProfile){
      details.role=profile?.role||form.elements.role.value;
      if(!details.name)return issue('Enter a name or nickname.',name);
      if(!/^[a-zа-яёәғқңөұүһі0-9][a-zа-яёәғқңөұүһі0-9_]{2,23}$/u.test(details.username)){
        return issue('Use 3–24 Latin or Cyrillic letters, digits or underscores. Start with a letter or digit.',username);
      }
      if(mode==='create' && password.value!==confirmPassword.value)return issue('Passwords do not match.',confirmPassword);
    }
    busy=true;
    roles.disabled=true;
    for(const b of form.querySelectorAll('button'))b.disabled=true;
    for(const input of form.querySelectorAll('input'))input.readOnly=true;
    form.setAttribute('aria-busy','true');
    try {
      if(mode!=='edit')await cloud.account(mode,email.value.trim(),password.value);
      if(mode==='create')created=true;
      if(isProfile){
        await cloud.saveProfile(details,original);
        if(created)return openProgress();
        dialog.close();
      }
      if(mode==='reset'){
        $('access-info').textContent='If an account exists, check your inbox for the password reset link.';
        password.value='';
      }
    } catch (error) {
      if(created && mode==='create')show('edit');
      if(mode==='edit' && error.code==='permission-denied'){
        issue('That username is unavailable. Please choose another.',username);
      } else issue(feedback[error.code]||'Could not finish this request. Please try again.');
    } finally {
      busy=false;
      roles.disabled=roles.hidden;
      for(const b of form.querySelectorAll('button'))b.disabled=false;
      for(const input of form.querySelectorAll('input'))input.readOnly=false;
      form.removeAttribute('aria-busy');
    }
  };
  function openFromLink(){
    if(cloud.user||created)return;
    if(location.hash==='#sign-in')show('in');
    if(location.hash==='#register')show('create');
  }
  window.addEventListener('hashchange',openFromLink);
  openFromLink();
})();
