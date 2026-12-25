'use strict';
const RootFinder = (() => {
  const { $, icon }=Notebook;
  const examples=['x³ − 4x','(x − 2)²(x + 1)','x² + 1','√(x + 5) = 3'];
  let last=examples[0];
  const fmt=(n,d=10)=>String(Number(n.toPrecision(d))).replaceAll('-','−');
  function number({x,y},digits){
    if(!y)return fmt(x,digits);
    const imaginary=(Math.abs(y)===1?'':fmt(Math.abs(y),digits))+'i';
    return (x?fmt(x,digits)+(y<0?' − ':' + '):y<0?'−':'')+imaginary;
  }
  function graph(coeff,roots,evaluate,digits){
    const real=roots.filter(r=>!r.y);
    const centers=(real.length?real:roots).map(r=>r.x);
    const min=Math.min(0,...centers),max=Math.max(0,...centers);
    const margin=(max-min)*.22||Math.max(2,...roots.map(r=>Math.abs(r.y)*1.5));
    const lo=min-margin, hi=max+margin;
    const value=evaluate|| (x=>coeff.reduceRight((y,c)=>x*y+c,0));
    const points=Array.from({length:601},(_,i)=>lo+i/600*(hi-lo)).concat(real.map(r=>r.x))
      .sort((a,b)=>a-b).map(x=>[x,value(x)]);
    const values=points.map(p=>p[1]).filter(y=>!Number.isNaN(y));
    if(!values.length)return '<p>No real graph in this interval.</p>';
    const bottom=Math.min(...values,0),top=Math.max(...values,0);
    const span=top-bottom||2;
    const low=bottom-.13*span,high=top+.13*span;
    if(![...values,low,high].every(Number.isFinite)||high===low)return '<p>Graph outside the display range.</p>';
    const X=x=>50+528*((x-lo)/(hi-lo)), Y=y=>15+297*((high-y)/(high-low));
    const ticks=(a,b,n)=>{
      const size=(b-a)/n;
      const pow=10**Math.floor(Math.log10(size));
      const step=[1,2,2.5,5,10].find(v=>v*pow>=size)*pow;
      return Array.from({length:n+1},(_,i)=>(Math.ceil(a/step)+i)*step).filter(v=>v<=b);
    };
    const labels=ticks(lo,hi,7).map(x=>`<path class="${x?'grid':'axis'}" d="M${X(x)} 15V312"/><text x="${X(x)}" y="337">${fmt(x,4)}</text>`).join('')+
      ticks(low,high,5).map(y=>`<path class="${y?'grid':'axis'}" d="M50 ${Y(y)}H578"/><text x="41" y="${Y(y)+5}" text-anchor="end">${fmt(y,3)}</text>`).join('');
    const lines=[''];
    for(const [x,y] of points){
      if(Number.isNaN(y)){if(lines.at(-1))lines.push('');continue}
      lines[lines.length-1]+=X(x).toFixed(2)+','+Y(y).toFixed(2)+' ';
    }
    return `<svg viewBox="0 0 600 350" role="img" aria-label="Graph with ${real.length} distinct real roots">
      ${labels}${lines.filter(Boolean).map(line=>'<polyline points="'+line+'"/>').join('')}
      ${real.map(({x},i)=>`<circle data-point="${i}" cx="${X(x)}" cy="${Y(0)}" r="6"><title>x = ${fmt(x,digits)}</title></circle>`).join('')}
      </svg>`;
  }
  function open(panel){
    panel.innerHTML=`<div class="root-lab">
      <h2 id="lab-title">Polynomial root finder</h2>
      <p id="root-help">Type ^ for a power or sqrt( ) for a square root. Use → to move outside the radical.</p>
      <form id="root-form">
        <div class="math-box">
          <div class="math-editor">
            <div id="typeset" aria-hidden="true"></div>
            <input id="polynomial" aria-label="Polynomial or equation" aria-describedby="root-help root-error" spellcheck="false" autocomplete="off" autocapitalize="off" maxlength="240">
          </div>
          <div class="math-keys">
            <button type="button" data-math="square" title="Square"><var>x</var><sup>2</sup><span class="visually-hidden"> Square</span></button>
            <button type="button" data-math="power" title="Insert exponent"><var>x</var><sup>n</sup><span class="visually-hidden"> Insert exponent</span></button>
            <button type="button" data-math="sqrt" aria-label="Square root" title="Square root"><span class="math-radical"><span class="math-radicand">x</span></span></button>
            <button type="button" data-math="right" aria-label="Move right" title="Move right">→</button>
          </div>
        </div>
        <button class="btn" type="submit">Find roots ${icon('arrowRight')}</button>
      </form>
      <p role="alert" id="root-error" hidden></p>
      <div class="root-examples"><span>Try</span>${examples.map((v,i)=>`<button type="button" data-example="${i}">${v.startsWith('√')?'<span class="visually-hidden">Square root of </span><span class="math-radical"><span class="math-radicand">x + 5</span></span> = 3':v}</button>`).join('')}</div>
      <div class="root-work" id="root-work">
        <figure><div id="root-graph"></div><figcaption id="root-caption"></figcaption></figure>
        <section aria-live="polite" aria-atomic="true" id="root-answer"></section>
      </div>
      <details class="root-tips"><summary>How to read the results</summary>
        <p>The solver moves all terms to the left and looks for values that make the result zero. Real roots are marked on the x-axis. Nonreal roots appear in conjugate pairs, with i² = −1.</p>
        <p>Multiplicity counts how many times a factor occurs. At a double root the curve touches the axis and turns back. At a simple root it crosses.</p>
        <p>Use real coefficients and powers up to degree 12. Divide only by constants. For a square root containing x, use one distinct radicand. The solver checks real solutions against the original equation after squaring. Results are rounded to 10 significant digits, with extra digits when needed to distinguish nearby roots.</p>
      </details>
    </div>`;
    const field=$('polynomial'),work=$('root-work'),error=$('root-error');
    const typeset=mathInput(field,$('typeset'));
    let timer;
    function run(){
      clearTimeout(timer);
      if(!field.isConnected)return;
      typeset();
      const source=field.value.trim();
      let result,digits=10;
      try{
        result=Polynomial.solve(source);
        const {roots}=result;
        while(new Set(roots.map(r=>number(r,digits))).size<roots.length){
          if(digits===17)throw new Error('These roots are too close to distinguish reliably.');
          digits++;
        }
      }
      catch(err){
        error.textContent=err.message;error.hidden=false;work.hidden=true;
        field.setAttribute('aria-invalid','true');return;
      }
      last=field.value;
      field.removeAttribute('aria-invalid');error.hidden=true;error.textContent='';work.hidden=false;
      const {coeff,roots,evaluate,identity}=result;
      const real=roots.filter(r=>!r.y),complex=roots.filter(r=>r.y);
      $('root-graph').innerHTML=graph(coeff,roots,evaluate,digits);
      $('root-caption').textContent=real.length?'Marked points show the real roots.':identity?
        'The graph lies on the x-axis wherever the expression is defined.':'The graph has no real zeros.';
      function group(title,items){
        if(!items.length)return '';
        return `<h4>${title}</h4><ul>${items.map((r,i)=>`<li ${r.y?'':'data-real="'+i+'"'}><span><var>x</var> = ${number(r,digits)}</span>${r.m>1?'<small>Multiplicity '+r.m+'</small>':''}</li>`).join('')}</ul>`;
      }
      $('root-answer').innerHTML=roots.length?
        `<h3>${roots.length} distinct root${roots.length===1?'':'s'}</h3>
        ${group('Real',real)}${group('Complex (nonreal)',complex)}
        <p>${evaluate?'Real solutions only':'Degree '+(coeff.length-1)} · Up to ${digits} significant digits</p>`:
        evaluate&&identity?'<h3>Identity on its domain</h3><p>The equation holds exactly where every expression under a square root is nonnegative.</p>':
        evaluate?'<h3>No real solutions</h3><p>No candidate satisfies the original equation.</p>':
        `<h3>${coeff.length?'No roots':'Every value is a root'}</h3><p>${coeff.length?'The expression reduces to a nonzero constant.':'The expression is identically zero.'}</p>`;
      panel.querySelectorAll('[data-real]').forEach((row,i)=>{
        const point=$('root-graph').querySelector('[data-point="'+i+'"]');
        if(!point)return;
        for(const el of [row,point]){
          el.onpointerenter=()=>{row.classList.add('marked');point.classList.add('marked')};
          el.onpointerleave=()=>{row.classList.remove('marked');point.classList.remove('marked')};
        }
      });
    }
    field.value=last;
    $('root-form').onsubmit=e=>{e.preventDefault();run()};
    field.oninput=()=>{
      // Preserve even a partial expression if the student leaves before the debounce.
      last=field.value;
      clearTimeout(timer);
      error.hidden=true;
      timer=setTimeout(run,400);
    };
    panel.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{
      field.value=examples[b.dataset.example];run();
    });
    run();
  }
  return {open};
})();
