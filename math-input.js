'use strict';

// Keep a native text field for keyboard, clipboard and accessibility support.
// Every displayed character retains a position in the editable source string.
function mathInput(field,view){
  const digits='⁰¹²³⁴⁵⁶⁷⁸⁹';
  const marker=(parent,i)=>{
    const el=document.createElement('span');
    el.dataset.pos=i;
    el.className='math-stop';
    parent.append(el);
    return el;
  };
  function render(){
    const source=field.value;
    const start=field.selectionStart,end=field.selectionEnd;
    const cursor=field.selectionDirection==='backward'?start:end;
    let i=0,active;
    view.replaceChildren();
    function stop(parent){
      const node=marker(parent,i);
      if(i<=cursor&&!(i===cursor&&active?.dataset.pos===String(i)&&active.closest('sup')))active=node;
    }
    function glyph(parent,value,cls='',length=1){
      const el=document.createElement('span');
      el.textContent=value;
      el.className=cls;
      if(start<i+length&&end>i)el.classList.add('math-selected');
      parent.append(el);
      i+=length;
    }
    function write(parent,inside=false){
      let depth=0;
      while(i<source.length){
        const rest=source.slice(i),ch=source[i];
        stop(parent);
        if(inside&&ch===')'&&depth===0)return;
        const root=rest.match(/^(?:\\?sqrt|√)\s*\(/i);
        const short=rest.match(/^(?:\\?sqrt|√)\s*(x|\d+\.?\d*|\.\d+)/i);
        if(root||short){
          const group=document.createElement('span');
          group.className='math-radical';
          const bar=document.createElement('span');
          bar.className='math-radicand';
          if(start<=i&&end>i)group.classList.add('math-selected');
          group.append(bar);
          parent.append(group);
          i+=root?root[0].length:short[0].length-short[1].length;
          const content=i;
          if(root){
            write(bar,true);
            if(i===content)glyph(bar,' ','math-slot',0);
            if(source[i]===')')i++;
          }else{
            for(const c of short[1]){stop(bar);glyph(bar,c,c==='x'?'variable':'')}
          }
          continue;
        }
        const power=rest.match(/^(?:\^|\*\*)\s*([({]?)/);
        if(power||digits.includes(ch)){
          const sup=document.createElement('sup');
          parent.append(sup);
          if(power)i+=power[0].length;
          const begin=i;
          while(i<source.length&&/[0-9⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(source[i])){
            stop(sup);
            const n=digits.indexOf(source[i]);
            glyph(sup,n<0?source[i]:String(n));
          }
          stop(sup);
          if(begin===i)glyph(sup,' ','math-slot',0);
          if(power?.[1]&&source[i]===(power[1]==='('?')':'}'))i++;
          continue;
        }
        if(ch==='(')depth++;
        if(ch===')')depth--;
        const value=ch==='-'?'−':ch==='*'?'·':ch;
        glyph(parent,value,/^x$/i.test(ch)?'variable':/[+=−·]/.test(value)?'operator':'');
      }
      stop(parent);
    }
    write(view);
    if(!source)glyph(view,'x² − 5x + 6','math-placeholder',0);
    if(document.activeElement===field&&start===end&&active){
      active.classList.add('math-cursor');
      const r=active.getBoundingClientRect(),v=view.getBoundingClientRect();
      if(r.x>v.right-10)view.scrollLeft+=r.x-v.right+20;
      if(r.x<v.left+5)view.scrollLeft-=v.left-r.x+18;
    }
  }
  function insert(left,right=''){
    const a=field.selectionStart,b=field.selectionEnd;
    const selected=field.value.slice(a,b);
    if(field.value.length+left.length+right.length>field.maxLength)return;
    field.focus({preventScroll:true});
    field.setRangeText(left+selected+right,a,b,'end');
    const pos=a+left.length+selected.length+(selected?right.length:0);
    field.setSelectionRange(pos,pos);
    field.dispatchEvent(new Event('input',{bubbles:true}));
  }
  field.addEventListener('keydown',e=>{
    const i=field.selectionStart;
    if(i!==field.selectionEnd)return;
    const before=field.value.slice(0,i);
    const emptyRoot=before.match(/(?:\\?sqrt|√)\s*\($/i);
    if(e.key==='='&&field.value[i]===')'&&/(?:\\?sqrt|√)\s*\(/i.test(before)){
      field.setSelectionRange(i+1,i+1);
    }else if(e.key===')'&&field.value[i]===')'){
      e.preventDefault();field.setSelectionRange(i+1,i+1);
    }else if(e.key==='Backspace'&&emptyRoot&&field.value[i]===')'){
      e.preventDefault();field.setRangeText('',emptyRoot.index,i+1,'end');
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  // Use the typeset widths, including raised digits, for pointer positioning.
  function nearest(x){
    let best=Infinity,pos=0;
    for(const m of view.querySelectorAll('[data-pos]')){
      const diff=Math.abs(m.getBoundingClientRect().x-x);
      if(diff<best){best=diff;pos=Number(m.dataset.pos)}
    }
    return pos;
  }
  let anchor=null;
  field.onpointerdown=e=>{
    if(e.button!==0)return;
    const pos=nearest(e.clientX);
    if(e.pointerType==='touch'){
      field.onpointerup=()=>{field.focus();field.setSelectionRange(pos,pos);render();field.onpointerup=null};
      return;
    }
    e.preventDefault();
    field.focus({preventScroll:true});
    field.setPointerCapture(e.pointerId);
    anchor=pos;field.setSelectionRange(pos,pos);render();
  };
  field.onpointermove=e=>{
    if(anchor===null||!field.hasPointerCapture(e.pointerId))return;
    const tip=nearest(e.clientX);
    field.setSelectionRange(Math.min(anchor,tip),Math.max(anchor,tip),tip<anchor?'backward':'forward');
    render();
  };
  field.onlostpointercapture=()=>anchor=null;
  field.ondblclick=()=>field.select();
  for(const event of ['input','select','selectionchange','keyup','focus','blur'])field.addEventListener(event,render);
  for(const key of field.form.querySelectorAll('[data-math]')){
    key.onmousedown=e=>e.preventDefault();
    key.onclick=()=>{
      if(key.dataset.math==='right'){
        const pos=field.selectionEnd+1;
        field.focus({preventScroll:true});
        field.setSelectionRange(pos,pos);render();
      }else if(key.dataset.math==='sqrt')insert('√(',')');
      else {
        const power=key.dataset.math==='square'?'^2':'^';
        if(field.selectionStart!==field.selectionEnd)insert('(',')'+power);
        else insert(power);
      }
    };
  }
  return render;
}
