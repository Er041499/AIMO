'use strict';

// Class lists contain only the public name, handle and completion counts.
function showClasses(profile) {
  const { $, icon, escape: esc }=Notebook;
  const root=$('classes'), api=AimoCloud.classes;
  if(!root.hidden) {
    root.dispatchEvent(new Event('profile-change'));
    return;
  }
  root.hidden=false;
  const teacher=profile.role==='teacher';
  const add=$('group-add'), list=$('group-list'), view=$('group-view');
  const dialog=$('group-dialog'), field=$('group-input'), submit=$('group-confirm');
  const status=$('class-feedback'), problem=$('group-error');
  let groups=[],current='',roster=[],group,stopGroup,stopMembers,busy=false,mode,invite,code,student;
  $('class-heading').textContent=teacher?'Teaching groups':'My groups';
  add.lastElementChild.textContent=teacher?'Create group':'Join group';
  const format=k=>k.slice(0,5)+'–'+k.slice(5);
  const tell=text=>{status.hidden=!text;status.textContent=text;};
  const error=()=>tell('Groups could not sync. Check your connection and reload this page.');
  const sharingMessage='Sharing is pending. Reconnect or reload to retry.';
  const sharingError=()=>tell(sharingMessage);
  document.addEventListener('aimo:sharing-error',sharingError);
  document.addEventListener('aimo:sharing-restored',()=>{
    if(status.textContent===sharingMessage)tell('Group progress synced.');
  });
  const liveNames=new Map(), renaming=new Set();
  const updateShared=()=>{
    if(!teacher){
      if(groups.length)api.syncGroups();
      return;
    }
    for(const row of groups){
      if(row.teacher===$('account-name').textContent || renaming.has(row.code))continue;
      renaming.add(row.code);
      api.refreshTeacher(row.code).catch(error).finally(()=>renaming.delete(row.code));
    }
  };
  root.addEventListener('profile-change',updateShared);
  if(teacher)window.addEventListener('online',updateShared);
  function showForm(action,title,help,button,label='',placeholder=''){
    mode=action;
    $('group-title').textContent=title;
    $('group-help').textContent=help;
    $('group-field').hidden=field.disabled=!label;
    $('group-field').firstElementChild.textContent=label;
    field.maxLength=action==='create'?64:20;
    field.placeholder=placeholder;
    field.value='';
    field.spellcheck=false;
    problem.hidden=true;
    submit.textContent=button;
    if(!dialog.open)dialog.showModal();
    (label?field:submit).focus();
  }
  add.onclick=()=>teacher
    ?showForm('create','Create group','You’ll get a private invitation code to share with your students.','Create group','Group name','e.g. Geometry · Grade 9')
    :showForm('find','Join group','Enter the invitation code from your teacher. You can review the group before joining.','Find group','Group code','XXXXX–XXXXX');
  $('group-close').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault();};
  field.oninput=()=>{problem.hidden=true;};
  function fail(text){
    problem.textContent=text;
    problem.hidden=false;
    if(!field.disabled)field.focus();
  }
  $('group-form').onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    busy=true;
    submit.disabled=$('group-close').disabled=field.readOnly=true;
    try{
      if(!navigator.onLine)return fail('Connect to the internet and try again.');
      if(mode==='create'){
        const title=field.value.trim().replace(/\s+/g,' ');
        if(!title)return fail('Enter a group name.');
        const created=await api.createGroup(title,$('account-name').textContent);
        choose(created);
        tell('Group created. Share the code with your students.');
      } else if(mode==='find'){
        code=field.value.replace(/[\s–—-]/g,'').toUpperCase();
        if(!/^[A-Z2-9]{10}$/.test(code))return fail('Enter all 10 characters of the group code.');
        if(groups.some(g=>g.code===code))return fail('You already belong to this group.');
        invite=await api.readGroup(code);
        if(!invite)return fail('Group not found. Check the code with your teacher.');
        if(!invite.open)return fail('This teacher has closed enrollment.');
        showForm('join',invite.title,'Teacher: '+invite.teacher+'. Joining shares your display name, username, completed material counts by topic and number of problems solved. Your email, drafts, notes and books stay private.','Join & share progress');
        return;
      } else if(mode==='join'){
        await api.shareProgress(code,invite);
        tell('Joined '+invite.title+'.');
      } else if(mode==='leave'){
        await api.removeMember(code);
        tell('You left the group. Your study record is unchanged.');
      } else if(mode==='remove'){
        await api.removeMember(code,student.id);
        tell('Student removed from this group.');
      }
      dialog.close();
    }catch(err){
      if(err.message==='changed'){
        add.click();
        field.value=format(code);
        fail('The teacher’s name changed. Check the invitation again before joining.');
        return;
      }
      fail(err.message==='closed'?'Enrollment is closed.':err.message==='joined'?'You already belong to this group.':
        'Could not finish. Check your connection and try again.');
    }finally{
      busy=false;
      submit.disabled=$('group-close').disabled=field.readOnly=false;
      if(dialog.open&&field.disabled)submit.focus();
    }
  };
  function empty(title,text){
    return `<div class="class-empty">${icon(teacher?'bookOpen':'graduationCap')}<div><strong>${esc(title)}</strong><p>${esc(text)}</p></div></div>`;
  }
  function showGroups(){
    if(!groups.length){
      list.innerHTML=teacher
        ?empty('Start your first group','Invite students with a code and follow their progress by topic.')
        :empty('Have an invitation code?','Join a group to share your progress with your teacher.');
      view.replaceChildren();
      return;
    }
    if(!teacher){
      list.innerHTML=groups.map(g=>`<div class="my-class"><div><h3>${esc(g.title)}</h3><p>Teacher · <span>${esc(liveNames.get(g.code)?.name||g.teacher)}</span></p></div><button data-leave="${esc(g.code)}">Leave group</button></div>`).join('')
        +'<p class="class-caption">Only your name, username and progress counts are shared. Leaving stops sharing.</p>';
      return;
    }
    list.innerHTML=`<div class="group-settings">
      <label>Group<select id="group-select">${groups.map(g=>`<option value="${esc(g.code)}" ${g.code===current?'selected':''}>${esc(g.title)}</option>`).join('')}</select></label>
      <div class="invitation"><span>Invitation code</span><div><code>${esc(format(current))}</code>
        <button id="copy-code" title="Copy invitation code">${icon('files')} Copy</button></div></div>
      <button id="lock-group" disabled>Loading…</button>
    </div>`;
    $('group-select').onchange=e=>choose(e.target.value);
    $('copy-code').onclick=async()=>{
      try{await navigator.clipboard.writeText(current);tell('Invitation code copied.');}
      catch{tell('Select and copy the code shown above.');}
    };
    $('lock-group').onclick=async e=>{
      const button=e.currentTarget;
      button.disabled=true;
      try{await api.setEnrollment(current,!group.open);}
      catch{error();}
      finally{button.disabled=false;}
    };
    updateLock();
  }
  function updateLock(){
    const lock=$('lock-group');
    if(!group || !lock)return;
    lock.disabled=false;
    lock.textContent=group.open?'Close enrollment':'Open enrollment';
    $('copy-code').disabled=!group.open;
    lock.title=group.open?'Stop new students joining. Current students keep access.':'Let students join with this code.';
  }
  function choose(id){
    if(current===id)return;
    current=id;
    stopGroup?.();
    stopMembers?.();
    group=null;
    roster=[];
    view.textContent='Loading students…';
    tell('');
    if(groups.some(g=>g.code===id))showGroups();
    stopGroup=api.watchGroup(id,data=>{group=data;updateLock();},error);
    stopMembers=api.watchMembers(id,rows=>{
      roster=rows.sort((a,b)=>a.name.localeCompare(b.name));
      showRoster();
    },error);
  }
  function showRoster(){
    if(!roster.length){
      view.innerHTML=empty('No students yet','Students will appear here when they join with your code.');
      return;
    }
    const opened=new Set([...view.querySelectorAll('details[open]')].map(el=>el.dataset.id));
    const rate=r=>r.total?100*r.done/r.total:0;
    const mean=Math.round(roster.reduce((sum,m)=>sum+rate(m),0)/roster.length);
    view.innerHTML=`<div class="roster-head"><h3>${roster.length} student${roster.length===1?'':'s'}</h3><span>${mean}% average completion</span></div>
      <div class="roster-labels"><span>Student</span><span>Materials completed</span><span>Problems solved</span></div>`+
      roster.map(r=>`<details class="class-student" data-id="${esc(r.id)}" ${opened.has(r.id)?'open':''}><summary>
        <span class="student-name">${esc(r.name)}<small>@${esc(r.username)}</small></span>
        <span class="completed-count"><progress value="${r.done}" max="${r.total||1}" aria-label="Materials completed"></progress>
        <span>${r.done} / ${r.total} <span class="compact-label">materials</span></span></span>
        <span>${r.solved} / ${r.problems} <span class="compact-label">solved</span></span>
        ${icon('chevronDown')}</summary>
        <div class="class-detail"><div>${TOPICS.map((t,i)=>`<span>${esc(t.name)} <b>${r.topics[i]}</b></span>`).join('')}</div>
        <button type="button" data-remove="${esc(r.id)}">Remove student</button></div></details>`).join('')+
      '<p class="class-caption">Select a student for counts by topic. Progress reflects the materials students mark as complete.</p>';
  }
  list.onclick=e=>{
    const leave=e.target.closest('[data-leave]');
    if(!leave)return;
    code=leave.dataset.leave;
    showForm('leave','Leave group?','Your teacher will lose access to your progress in this group. Your own work stays saved.','Leave group');
  };
  view.onclick=e=>{
    const remove=e.target.closest('[data-remove]');
    if(!remove)return;
    student=roster.find(r=>r.id===remove.dataset.remove);
    code=current;
    showForm('remove','Remove student?',student.name+' will no longer share progress with this group. Their own work stays saved.','Remove student');
  };
  list.textContent='Loading groups…';
  api.watchLinks(rows=>{
    groups=rows.sort((a,b)=>a.title.localeCompare(b.title));
    if(!teacher){
      // Students only read the name on each group, never the teacher profile.
      for(const [id,entry] of liveNames)if(!groups.some(g=>g.code===id)){
        entry.stop();
        liveNames.delete(id);
      }
      for(const {code:id} of groups)if(!liveNames.has(id)){
        const entry={};
        liveNames.set(id,entry);
        entry.stop=api.watchGroup(id,data=>{
          if(!data || liveNames.get(id)!==entry)return;
          entry.name=data.teacher;
          const label=list.querySelector(`[data-leave="${id}"]`)?.closest('.my-class').querySelector('p span');
          if(label)label.textContent=entry.name;
        },error);
      }
    }
    if(teacher && groups.length && !groups.some(g=>g.code===current))choose(groups[0].code);
    else showGroups();
    updateShared();
  },()=>{list.replaceChildren();error();});
}
