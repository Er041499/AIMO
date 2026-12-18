'use strict';

// The form works on a detached copy. Neither preview nor autosave modifies a lesson.
function createComposer({onInput, onSave, ask, error}){
  const {$,icon,escape:esc}=Notebook;
  const form=$('edit'), f=form.elements, body=$('body-fields');
  const fields=['n','t','st','k','l','h','s'];
  const labels={text:'Paragraph',formula:'Equation',heading:'Heading',list:'List',diagram:'Interactive diagram'};
  const hints={text:'Write the explanation…',formula:'a^{2} + b^{2} = c^{2}',heading:'Section title',list:'One item per line'};
  let base=null, blocks=[], check=null, type, recent=null;
  for(const [name,values] of [['t',TOPICS.map(x=>x.name)],['k',Catalog.kinds],['l',Catalog.levels]]){
    for(const v of values)f[name].add(new Option(v,v));
  }
  const button=(name,text,action,disable=false)=>`<button type="button" class="tool" data-op="${action}" aria-label="${text}" title="${text}" ${disable?'disabled':''}>${icon(name)}</button>`;
  function palette(){
    const pairs=Lesson.symbolsFor(f.t.value);
    const more=[['^{}','superscript'],['_{}','subscript'],['~','inline math']];
    $('symbols').innerHTML=[...pairs,...more].map(([v,label],i)=>
      `<button type="button" tabindex="${i?-1:0}" title="Insert ${label}" aria-label="Insert ${label}" data-symbol="${v}">${({'^{}':'xⁿ','_{}':'xₙ','~':'𝑥'})[v]||v}</button>`).join('');
    $('subtopics').replaceChildren(...[...new Set(D.filter(m=>m.t===f.t.value && m.st).map(m=>m.st))].map(s=>new Option(s,s)));
  }
  function quickFields(){
    if(!check)return '';
    return `<fieldset id="quick-fields">
      <legend>${icon('circleCheck')} Quick check</legend>
      <button type="button" class="tool danger" data-op="remove-check">Remove check</button>
      <label>Question<textarea name="prompt" rows="1" required placeholder="Ask a short question…">${esc(check.prompt)}</textarea></label>
      <p>Mark the correct answer.</p>
      ${check.options.map((v,i)=>`<div class="answer" data-option="${i}">
        <input type="radio" name="right" value="${i}" aria-label="Answer ${i+1} is correct" ${check.right===i?'checked':''}>
        <input name="choice" aria-label="Answer ${i+1}" placeholder="Answer ${i+1}" required value="${esc(v)}">
        ${button('x','Remove answer '+(i+1),'remove-answer',check.options.length<=2)}
      </div>`).join('')}
      ${check.options.length<6?'<button type="button" class="tool add-choice" data-op="add-answer">'+icon('plus')+'Add answer</button>':''}
      <label>Explanation <small>After a correct answer</small><textarea rows="2" name="explanation">${esc(check.explanation)}</textarea></label>
      <label>Clue <small>After a wrong answer</small><textarea rows="1" name="clue">${esc(check.hint)}</textarea></label>
    </fieldset>`;
  }
  function drawBody(){
    const first=blocks.findIndex(b=>b.kind==='text');
    const diagram=blocks.some(b=>b.kind==='diagram');
    const problem=type==='Problem';
    body.innerHTML=blocks.map(({kind,text},i)=>{
      const name=problem?'Problem statement':labels[kind];
      const unique=kind==='text'&&blocks.filter(b=>b.kind==='text').length===1;
      return `<div class="block" data-block="${i}" data-kind="${kind}">
        <div class="block-head">
          <label for="section-${i}">${name}</label>
          ${problem||blocks.length===1?'':`<div class="studio-actions">
            ${button('arrowUp','Move '+name.toLowerCase()+' up','up',!i)}
            ${button('arrowDown','Move '+name.toLowerCase()+' down','down',i===blocks.length-1)}
            ${unique?'':button('x','Remove '+name.toLowerCase(),'remove')}
          </div>`}
        </div>
        ${kind==='diagram'?`<select id="section-${i}">${Object.entries(Catalog.diagrams).map(([k,v])=>`<option value="${k}" ${text===k?'selected':''}>${v}</option>`).join('')}</select>`:
        `<div class="formatted"><textarea id="section-${i}" ${first===i?'name="q"':''} rows="${problem?4:kind==='text'?2:1}" placeholder="${problem?'State the problem…':hints[kind]}" required>${esc(text)}</textarea><div aria-hidden="true" class="math-copy"></div></div>`}
      </div>`;
    }).join('');
    if(!problem){
      body.insertAdjacentHTML('beforeend',`<div class="additions">
        <label class="visually-hidden" for="new-section">Section to add</label>
        <select id="new-section">${Object.entries(labels).filter(([k])=>k!=='diagram'||!diagram).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>
        <button type="button" data-op="add">${icon('plus')} Add section</button>
        ${check?'':'<button type="button" class="tool" data-op="add-check">'+icon('plus')+' Quick check</button>'}
      </div>`+quickFields());
    }
    recent=null;
    fit();
  }
  function collect(){
    blocks.forEach((b,i)=>{
      const text=$('section-'+i).value;
      if(text!==b.text)delete b.wide;
      b.text=text;
    });
    if(check)check={prompt:f.prompt.value,options:[...form.querySelectorAll('[name=choice]')].map(o=>o.value),
      right:f.right.value===''?-1:Number(f.right.value),explanation:f.explanation.value,hint:f.clue.value};
  }
  function fit(){
    if(form.hidden)return;
    for(const el of form.querySelectorAll('textarea'))resize(el);
  }
  function resize(el){
    if(!el.clientWidth||el.tagName!=='TEXTAREA')return;
    el.style.height='auto';
    el.style.height=(el.scrollHeight+2)+'px';
    // Keep the real text control for selection, undo, dictation and keyboard editing.
    // Outside the active field, show the same math the student will see.
    const wrapper=el.closest('.formatted');
    if(wrapper){
      const equation=wrapper.parentElement.dataset.kind==='formula';
      const formatted=!!el.value.trim()&&(equation||/[~^_]/.test(el.value));
      wrapper.classList.toggle('has-math',formatted);
      wrapper.lastElementChild.innerHTML=formatted?(equation?Lesson.math:Lesson.rich)(el.value):'';
    }
  }
  function load(item,original){
    base=original;
    for(const name of fields)f[name].value=item[name]||'';
    type=f.k.value;
    const lesson=structuredClone(Lesson.source(item));
    blocks=lesson?.blocks||[{kind:'text',text:item.q||''}];
    check=lesson?.check||null;
    $('original').hidden=!base||!Catalog.original(base);
    $('bottom-save').textContent=base?'Save changes':'Create material';
    palette();
    drawBody();
  }
  function values(){
    collect();
    const data=Object.fromEntries(fields.map(name=>[name,f[name].value]));
    if(base)data.id=base.id;
    data.k=type;
    const old=base && Lesson.source(base);
    const sameBlocks=JSON.stringify(blocks)===JSON.stringify(old?.blocks);
    data.q=sameBlocks?base.q:blocks.filter(b=>b.kind!=='diagram').map(b=>b.text).join('\n\n');
    if(type!=='Problem' && (blocks.length>1||check||old||/[~]/.test(data.q))){
      data.lesson={blocks:structuredClone(blocks)};
      if(check)data.lesson.check=structuredClone(check);
      // Metadata-only edits and "Load original" should still follow the built-in source.
      const seed=base&&Catalog.original(base);
      if(seed && type===seed.k && !data.h && !data.s &&
          JSON.stringify(data.lesson)===JSON.stringify(Lesson.source(seed))){
        data.q=seed.q;
        delete data.lesson;
      }
    }
    return data;
  }
  function validate(){
    const data=values();
    function fail(el,text){
      error(text);
      el.focus({preventScroll:true});
      el.scrollIntoView({block:'center'});
      return null;
    }
    if(!data.n.trim())return fail(f.n,'Give the material a title.');
    if(D.some(m=>m.id!==base?.id&&m.t===data.t&&m.n.trim().toLowerCase()===data.n.trim().toLowerCase()))
      return fail(f.n,'That title is already in this topic. Choose a different title.');
    for(const el of form.querySelectorAll('[required]')){
      if(!el.value.trim())return fail(el,'Fill in this field or remove the empty section.');
    }
    if(check){
      const opts=check.options.map(s=>s.trim().toLowerCase());
      const repeat=opts.findIndex((s,i)=>opts.indexOf(s)!==i);
      if(repeat!==-1)return fail(form.querySelectorAll('[name=choice]')[repeat],'Use different answers for the quick check.');
      if(check.right<0)return fail(form.querySelector('[name=right]'),'Choose the correct answer.');
    }
    return data;
  }
  function changeType(){
    const next=f.k.value;
    if(next===type)return;
    collect();
    function apply(){
      if(next==='Problem'){
        const text=blocks.filter(b=>b.kind!=='diagram').map(b=>b.text.replaceAll('~','')).join('\n\n');
        blocks=[{kind:'text',text}];
        check=null;
      }
      type=next;
      f.k.value=next;
      drawBody();
      onInput();
    }
    if(next==='Problem'&&(blocks.length>1||check)){
      f.k.value=type;
      ask('Convert to a problem?','This turns lesson sections into a single statement and removes the diagram and quick check from this draft. The saved lesson stays intact until you save.','Convert',apply);
    }else apply();
  }
  body.addEventListener('click',e=>{
    const btn=e.target.closest('[data-op]');
    if(!btn)return;
    collect();
    const op=btn.dataset.op;
    const i=Number(btn.closest('[data-block]')?.dataset.block);
    const j=Number(btn.closest('[data-option]')?.dataset.option);
    let focus;
    function refresh(){
      drawBody();
      const el=focus && form.querySelector(focus);
      if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest'})}
      onInput();
    }
    if(op==='add'){
      const kind=$('new-section').value;
      focus='#section-'+blocks.length;
      blocks.push({kind,text:kind==='diagram'?String([0,18,36,54,63][TOPICS.findIndex(t=>t.name===f.t.value)]):''});
    }else if(op==='up'||op==='down'){
      const to=i+(op==='up'?-1:1);
      [blocks[i],blocks[to]]=[blocks[to],blocks[i]];
      focus='#section-'+to;
    }else if(op==='remove'){
      const remove=()=>{blocks.splice(i,1);focus='#section-'+Math.min(i,blocks.length-1);refresh()};
      if(blocks[i].text.trim())ask('Remove section?','Remove this section from your draft?','Remove',remove,true);
      else remove();
      return;
    }else if(op==='add-check'){
      check={prompt:'',options:['',''],right:-1,explanation:'',hint:''};
      focus='[name=prompt]';
    }else if(op==='remove-check'){
      ask('Remove quick check?','Remove this question and its answers from your draft?','Remove',()=>{check=null;focus='[data-op=add-check]';refresh()},true);
      return;
    }else if(op==='add-answer'){
      focus='[data-option="'+check.options.length+'"] [name=choice]';
      check.options.push('');
    }else if(op==='remove-answer'){
      check.options.splice(j,1);
      if(check.right===j)check.right=-1;
      else if(check.right>j)check.right--;
      focus='[data-option="'+Math.min(j,check.options.length-1)+'"] [name=choice]';
    }
    refresh();
  });
  $('original').onclick=()=>ask('Load the original lesson?','Replace the fields in this draft with the original material. Review the result before saving.','Load original',()=>{
    load(Catalog.original(base),base);onInput();
  });
  $('notation').onclick=()=>ask('Math notation','Choose a symbol to insert it at the cursor. Use ^{12} for an exponent or _{n} for a subscript. In lesson paragraphs, put ~ around an expression, like ~a^{2} + b^{2}~. Equation sections already use math notation.','Got it');
  form.addEventListener('focusin',e=>{
    if(e.target.matches('textarea,input[name=choice]'))recent=e.target;
  });
  $('symbols').onkeydown=e=>{
    const items=[...$('symbols').children],i=items.indexOf(e.target);
    const j={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:items.length-1}[e.key];
    if(Number.isInteger(j)){
      e.preventDefault();
      const next=items[(j+items.length)%items.length];
      e.target.tabIndex=-1;next.tabIndex=0;next.focus();
    }
  };
  $('symbols').onclick=e=>{
    const s=e.target.closest('button')?.dataset.symbol;
    if(!s)return;
    const field=recent?.isConnected?recent:f.q;
    const a=field.selectionStart,b=field.selectionEnd,chosen=field.value.slice(a,b);
    const token=s.endsWith('{}')?s.slice(0,2)+chosen+'}':s==='~'?'~'+chosen+'~':s;
    if(field.maxLength>=0 && field.value.length+token.length-b+a>field.maxLength)return;
    field.focus();
    field.setRangeText(token,a,b,'end');
    if(!chosen && token.length>1)field.setSelectionRange(a+token.length-1,a+token.length-1);
    field.dispatchEvent(new Event('input',{bubbles:true}));
  };
  form.oninput=e=>{
    if(e.target===f.k){changeType();return}
    if(e.target===f.t)palette();
    if(e.target===f.n && f.n.value.includes('\n'))f.n.value=f.n.value.replace(/\n+/g,' ');
    resize(e.target);
    onInput();
  };
  f.k.onchange=changeType;
  form.onsubmit=e=>{e.preventDefault();onSave()};
  return {load,values,validate,fit};
}

