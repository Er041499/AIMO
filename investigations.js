'use strict';

// These investigations live inside the usual Math labs navigation.
// Each task supplies a diagram, a way to test a construction, and a proof.
const Investigations = (() => {
  const {icon, materialLink, read, write, animateFeedback} = Notebook;
  const sessions = new Map();
  const seq = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join('');
  const line = (a,b,cls='') => `<line class="${cls}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
  const label = ([x,y],t,cls='') => `<text x="${x}" y="${y}" class="${cls}">${t}</text>`;
  const dot = ([x,y],r,cls) => `<circle cx="${x}" cy="${y}" r="${r}" class="${cls}"/>`;
  const metric = (name, value) => `<span><small>${name}</small><strong>${value}</strong></span>`;
  const numeric = (name,unit='') => `<label class="answer">${name}<span><input required type="number" step="1" min="0" autocomplete="off" inputmode="numeric">${unit}</span></label>`;

  function open(panel,lab) {
    const key = 'notebook-investigations-v1-' + lab.id;
    const tasks = {induction,handshakes}[lab.id];
    const session = sessions.get(lab.id) || {page:0, states:[]};
    sessions.set(lab.id,session);
    const done = new Set((Array.isArray(read(key)) ? read(key) : []).filter(i=>Number.isInteger(i) && i>=0 && i<tasks.length));

    let markSteps;
    window.addEventListener('storage',event=>{
      if(event.key!==key)return;
      const saved=read(key);
      done.clear();
      if(Array.isArray(saved))for(const i of saved)if(Number.isInteger(i)&&i>=0&&i<tasks.length)done.add(i);
      markSteps?.();
    });
    function show(page, focus=false) {
      session.page=page;
      const task=tasks[page];
      const state=session.states[page] ||= {values:[...task.start], entries:[]};
      const material=Catalog.related(task.lesson);
      panel.innerHTML=`
        <div class="investigation">
          <div class="experiment">
            <figure>
              <div class="fig-tools"><span>${task.figure}</span>
                <button type="button" class="restart">${icon('rotateCcw')}Reset</button>
              </div>
              <svg class="plot" viewBox="0 0 540 410" aria-label="${task.figure}" role="group"></svg>
              <figcaption class="readings" aria-live="polite"></figcaption>
            </figure>
            <div class="instruments"></div>
          </div>
          <section class="assignment" aria-labelledby="lab-title">
            <div class="stages"><span>Challenge ${page+1} of ${tasks.length}</span>
              <div role="group" aria-label="Choose a challenge">${seq(tasks.length,i=>
                `<button type="button" data-page="${i}" title="${tasks[i].title}" ${page===i?'aria-current="step"':''}>${i+1}</button>`)}</div>
            </div>
            <h2 id="lab-title" tabindex="-1">${task.title}</h2>
            <p class="brief">${task.brief}</p>
            <div class="conditions"></div>
            <form class="test">
              ${task.question?`<p class="question">${task.question}</p>`:''}
              <div class="fields">${task.fields || ''}</div>
              <div class="test-actions"><button class="btn" type="submit">${task.fields?'Check answer':'Check graph'} ${icon('arrowRight')}</button>
              <button class="clue" type="button" aria-expanded="false" aria-controls="lab-hint">${icon('lightbulb')}Hint</button></div>
              <p id="lab-hint" hidden>${task.hint}</p>
              <p class="response" role="status"></p>
            </form>
            <details class="reason"><summary>${icon('bookOpen')}Worked proof</summary>${task.proof}</details>
            <a class="reading" href="${materialLink(material)}">${Notebook.escape(material.n)} ${icon('arrowUpRight')}</a>
            <button type="button" hidden class="advance btn btn-secondary"></button>
          </section>
        </div>`;
      const root=panel.firstElementChild;
      const get=sel=>root.querySelector(sel);
      const figure=get('.plot'), tools=get('.instruments'), reply=get('.response');
      const fields=Array.from(root.querySelectorAll('.answer input'));
      const controls=task.controls || [];
      const values=state.values;
      const advance=get('.advance');
      const stages=[...root.querySelectorAll('[data-page]')];
      function mark() {
        stages.forEach((btn,i)=>{
          btn.classList.toggle('passed',done.has(i));
          btn.setAttribute('aria-label',`${i+1}. ${tasks[i].title}${done.has(i)?', completed':''}`);
        });
      }
      markSteps=mark;
      mark();
      stages.forEach((btn,i)=>btn.onclick=()=>{if(i!==page)show(i,true)});
      function clearFeedback() {
        reply.textContent='';
        reply.classList.remove('correct');
        advance.hidden=true;
      }
      function paint() {
        const view=task.draw(values);
        figure.innerHTML=view.svg;
        get('.readings').innerHTML=view.readings;
        get('.conditions').innerHTML=(view.targets?'<small>Current / target</small>':'')+(view.targets || []).map(([name,actual,goal,unit])=>
          `<div class="target ${actual===goal?'reached':''}"><span>${name}</span><span>${actual}${unit} / ${goal}${unit}</span>${icon(actual===goal?'circleCheck':'circleDashed')}</div>`).join('');
        controls.forEach((c,i)=>{
          const slider=tools.querySelectorAll('input')[i];
          const [min,max]=c.bounds(values);
          slider.min=min;
          slider.max=max;
          slider.value=values[i];
          const value=values[i]+(c.unit || '');
          slider.setAttribute('aria-valuetext', value);
          slider.previousElementSibling.lastElementChild.textContent=value;
          slider.style.setProperty('--amount', (values[i]-min)/Math.max(1,max-min)*100+'%');
        });
      }
      function change(){
        clearFeedback();
        paint();
      }
      const board={figure,tools,values,change,paint,history:state.history ||= []};
      tools.innerHTML=`<p class="instruction">${task.instruction}</p>`;
      if(controls.length){
        tools.insertAdjacentHTML('beforeend',`<div class="lab-controls sliders">${controls.map((c,i)=>`<div>
          <label for="adjust-${i}">${c.label} <span></span></label>
          <input id="adjust-${i}" type="range" step="${c.step || 1}"></div>`).join('')}</div>`);
        tools.querySelectorAll('input').forEach((input,i)=>input.oninput=()=>{
          values[i]=Number(input.value);
          change();
        });
      }
      task.bind?.(board);
      fields.forEach((input,i)=>{
        input.value=state.entries[i] || '';
        input.oninput=()=>{state.entries[i]=input.value;clearFeedback()};
      });
      get('.restart').onclick=()=>{
        session.states[page]=null;
        show(page);
        panel.querySelector('.restart').focus({preventScroll:true});
      };
      get('.clue').onclick=e=>{
        const hint=get('#lab-hint');
        hint.hidden=!hint.hidden;
        e.currentTarget.setAttribute('aria-expanded', String(!hint.hidden));
      };
      get('.test').onsubmit=e=>{
        e.preventDefault();
        const error=task.check(values,fields.map(field=>field.valueAsNumber));
        clearFeedback();
        if(error){
          reply.textContent=error;
          return;
        }
        done.add(page);
        write(key,[...done]);
        mark();
        reply.classList.add('correct');
        reply.textContent=task.success+(done.size===tasks.length?' All three challenges complete.':'');
        animateFeedback(reply,'enter');
        const next=tasks.findIndex((_,i)=>i>page && !done.has(i));
        const pending=next>=0?next:tasks.findIndex((_,i)=>!done.has(i));
        advance.hidden=pending<0;
        advance.innerHTML='Next challenge '+icon('arrowRight');
        advance.onclick=()=>show(pending,true);
      };
      paint();
      if(focus){
        get('#lab-title').focus({preventScroll:true});
        if(root.getBoundingClientRect().top<75)root.scrollIntoView({block:'start'});
      }
    }
    show(session.page);
  }

  const triangle=n=>n*(n+1)/2;
  function tile(x,y,s,cls) {
    const side=s*.9;
    return `<rect class="${cls}" x="${x+s*.05}" y="${y+s*.05}" width="${side}" height="${side}" rx="${Math.min(s*.1,2)}"/>`;
  }
  const induction=[
    {
      title:'A strip of rows',figure:'Consecutive sums',lesson:'Mathematical induction',start:[4,10],
      brief:'Row r of the staircase has r tiles. Choose a strip and compare its total with the average of its first and last rows multiplied by the number of rows.',
      instruction:'Move the endpoints to try smaller sums. The blue rows count.',
      controls:[{label:'First row',bounds:([a,b])=>[1,b]},{label:'Last row',bounds:([a])=>[a,18]}],
      draw([a,b]){
        const n=Math.max(12,b), s=324/n, x=270-n*s/2;
        const svg=seq(n,i=>seq(i+1,j=>tile(x+j*s,41+i*s,s,i+1<a||i+1>b?'faint':'blue'))+
          ([a,b].includes(i+1)?label([x-24,41+(i+.5)*s],i+1,'number'):''));
        return {svg,readings:metric('Rows',b-a+1)+metric('Mean length',(a+b)/2)+metric('Tiles',triangle(b)-triangle(a-1))};
      },
      question:'A strip of 15 consecutive rows contains 945 tiles. Find its endpoints without drawing the full staircase.',
      fields:numeric('First row')+numeric('Last row'),
      check(v,[a,b]){
        if(b-a!==14)return 'Count both endpoints. Fifteen rows span fourteen steps.';
        if(a!==56)return `Your rows contain ${15*(a+b)/2} tiles. Compare their mean length with 945 ÷ 15.`;
      },
      success:'Yes. Rows 56 through 70 are centered on row 63.',
      hint:'Pair the first row with the last, the second with the second to last, and so on. Which row is left over?',
      proof:'<p>With endpoints a and b, reversing the strip and adding it to itself gives 15 rows of length a + b. Hence 15(a + b) = 2 · 945.</p><p>So a + b = 126 and b − a = 14. Adding and subtracting gives b = 70 and a = 56. In general the sum from a to b is (b − a + 1)(a + b)/2.</p>'
    },
    {
      title:'Square staircases',figure:'Two ways to count',lesson:'Mathematical induction',start:[8,6],
      brief:'A staircase of n rows contains Tₙ = n(n + 1)/2 tiles. At n = 8 it matches a 6 × 6 square. Find a larger match on the board.',
      instruction:'Find equal areas with n greater than 8. Each small tile counts once.',
      controls:[{label:'Rows n',bounds:()=>[2,50]},{label:'Side k',bounds:()=>[2,36]}],
      draw([n,k]){
        const s=210/Math.max(n,k);
        const svg=seq(n,i=>seq(i+1,j=>tile(140-n*s/2+j*s,298-(n-i)*s,s,'blue')))+
          seq(k,i=>seq(k,j=>tile(400-k*s/2+j*s,298-(k-i)*s,s,'amber')))+
          label([140,340],`T${String(n).split('').map(d=>'₀₁₂₃₄₅₆₇₈₉'[d]).join('')}`,'math')+
          label([400,340],k+'²','math')+label([270,195],triangle(n)===k*k?'=':triangle(n)>k*k?'>':'<','math');
        return {svg,readings:metric('Staircase',triangle(n))+metric('Square',k*k)+metric('Difference',triangle(n)-k*k)};
      },
      question:'For your larger match set x = 2n + 1. The rule (x, k) ↦ (3x + 8k, x + 3k) gives another match. Find its new row count and side.',
      fields:numeric('New n')+numeric('New k'),
      check([n,k],[nn,kk]){
        if(n<=8)return 'Start by finding a match with more than eight rows.';
        if(triangle(n)!==k*k)return 'The two shapes still have different areas. Get the difference to zero before applying the rule.';
        if(nn===3*(2*n+1)+8*k)return 'That is the new x. Convert it back to a row count using n = (x − 1)/2.';
        if(nn!==288||kk!==204)return 'Use the original x and k in both expressions. Then undo the substitution for x.';
      },
      success:'Correct. Both shapes now contain 41,616 tiles.',
      hint:'Try k = 35 and look near n = 50. After finding the matching staircase, remember that the rule returns x, not the row count.',
      proof:'<p>T₄₉ = 49 · 50/2 = 1,225 = 35². This gives x = 99. Applying the rule gives x′ = 577 and k′ = 204, so n′ = 288.</p><p>Why does the rule work? Tₙ = k² is equivalent to x² − 8k² = 1. Expanding (3x + 8k)² − 8(x + 3k)² gives x² − 8k² again. The new x is odd, so (x′ − 1)/2 is an integer. Repeating the rule produces infinitely many matches.</p>'
    },
    {
      title:'A sum of cubes',figure:'Nested squares',lesson:'Telescoping sums and products',start:[5,0],
      brief:'The large square has side Tₙ = 1 + ⋯ + n. Its inner square has side Tₙ₋₁. Rearrange the two colored strips to see why the border contains n³ tiles.',
      instruction:'Change n to test the identity. Switch views to straighten the border.',
      controls:[{label:'Index n',bounds:()=>[2,10]}],
      bind({tools,values,paint}){
        const button=document.createElement('button');
        button.className='unfold';
        button.type='button';
        const sync=()=>{button.textContent=values[1]?'Show nested squares':'Straighten border';};
        button.onclick=()=>{values[1]=1-values[1];sync();paint()};
        sync();tools.querySelector('.sliders').append(button);
      },
      draw([n,flat]){
        const t=triangle(n), p=t-n;
        let svg='';
        if(flat){
          const s=460/(n*n), top=204-n*s/2;
          svg=seq(n,i=>seq(n*n,j=>tile(40+j*s,top+i*s,s,j<p?'amber':'blue')))+
            label([40+p*s/2,top-26],p,'number')+label([500-t*s/2,top-26],t,'number')+
            label([20,205],n,'number')+label([270,top+n*s+45],`${n} × (${p} + ${t}) = ${n}³`,'math');
        }else{
          const s=305/t;
          svg=seq(t,i=>seq(t,j=>tile(117.5+j*s,51+i*s,s,i>=p?'blue':j>=p?'amber':'faint')))+
            label([270,382],t,'number')+label([88,51+s*p/2],p,'number')+label([88,356-s*n/2],n,'number');
        }
        return {svg,readings:metric('Outer square',t*t)+metric('Inner square',p*p)+metric('Border',n**3)};
      },
      question:'If 11³ + 12³ + ⋯ + m³ = 393,875, find m. What is the side length Tₘ of the final square?',
      fields:numeric('Last index m')+numeric('Side Tₘ'),
      check(v,[m,t]){
        if(t!==630)return 'The sum begins at 11. Restore the missing inner square of side T₁₀ before taking a square root.';
        if(m!==35)return 'The square has the right side length. Solve m(m + 1) = 2 · 630 for the positive index.';
      },
      success:'Exactly. Removing those borders leaves a square of side 55.',
      hint:'Write each cube as a difference of two consecutive squares of triangular numbers. Which terms survive when you add them?',
      proof:'<p>Tₙ − Tₙ₋₁ = n and Tₙ + Tₙ₋₁ = n². Multiplying gives Tₙ² − Tₙ₋₁² = n³.</p><p>The intermediate squares cancel, leaving Tₘ² − T₁₀² = 393,875. Thus Tₘ² = 393,875 + 55² = 396,900, giving Tₘ = 630. Finally 35 · 36/2 = 630, so m = 35.</p>'
    }
  ];

  // Store each undirected pair once. Count triples directly to check every construction.
  const people='ABCDEF';
  const pair=(i,j)=>people[Math.min(i,j)]+people[Math.max(i,j)];
  const positions=[[270,63],[450,134],[450,276],[270,347],[90,276],[90,134]];
  const outside=[[270,20],[498,125],[498,285],[270,390],[42,285],[42,125]];
  function inspect(edges) {
    const degree=[0,0,0,0,0,0], blue=[], amber=[];
    for(let i=0;i<6;i++) for(let j=i+1;j<6;j++){
      const ij=edges.includes(pair(i,j));
      if(ij) {degree[i]++;degree[j]++}
      for(let k=j+1;k<6;k++){
        if(ij===edges.includes(pair(i,k)) && ij===edges.includes(pair(j,k))) (ij?blue:amber).push([i,j,k]);
      }
    }
    const seen=new Set([0]);
    for(const i of seen) for(let j=0;j<6;j++) if(edges.includes(pair(i,j)))seen.add(j);
    return {degree,blue,amber,connected:seen.size===6};
  }
  function graphView([edges,selected,trace],task) {
    const {degree,blue,amber}=inspect(edges);
    const triangles=task.twoColors?blue.concat(amber):blue;
    const active=triangles[trace];
    const highlight=active?`<polygon class="marked ${trace<blue.length?'':'other'}" points="${active.map(i=>positions[i]).join(' ')}"/>`:'';
    const links=seq(6,i=>seq(i,j=>{
      const on=edges.includes(pair(i,j));
      if(!on&&!task.twoColors)return '';
      const hit=active&&active.includes(i)&&active.includes(j);
      return line(positions[i],positions[j],`connection ${on?'':'other'} ${hit?'heavy':active?'dim':''}`);
    }));
    const vertices=seq(6,i=>{
      const name=people[i], pick=selected===i;
      const friends=edges.filter(p=>p.includes(name)).join(', ').replaceAll(name,'');
      return `<g class="person ${pick?'chosen':''}" role="button" tabindex="0" data-person="${i}" aria-pressed="${pick}" aria-label="${name} ${degree[i]} handshake${degree[i]===1?'':'s'}. Partners: ${friends||'none'}">
        ${dot(positions[i],35,'halo')}${dot(positions[i],26,'person-dot')}
        ${label(outside[i],name+' ','letter') + label(positions[i],degree[i],'degree')}</g>`;
    });
    return {svg:highlight+links+vertices,readings:metric('Handshakes',edges.length)+
      (task.twoColors?metric('Blue triples',blue.length)+metric('Amber triples',amber.length):
      metric('Triangles',blue.length)+metric('Degree sum',edges.length*2))};
  }
  function bindGraph({figure,tools,values,change,paint,history},task) {
    tools.insertAdjacentHTML('beforeend',`<div class="graph-tools"><button type="button" class="undo">Undo</button>
      <button type="button" class="clear-edges">Clear edges</button>
      <button type="button" class="trace">Trace triangles</button></div><p class="graph-status" role="status"></p>`);
    const [undo,clear,trace]=tools.querySelectorAll('button');
    const status=tools.querySelector('.graph-status');
    function refresh(note=''){
      const [edges,selected,index]=values;
      const {blue,amber}=inspect(edges);
      const triangles=task.twoColors?blue.concat(amber):blue;
      undo.disabled=!history.length;
      clear.disabled=!edges.length;
      trace.disabled=!triangles.length;
      if(index!==-1){
        const names=triangles[index].map(i=>people[i]).join('');
        status.textContent=`${index<blue.length?'Blue':'Amber'} triangle ${names} · ${index+1} of ${triangles.length}`;
      } else if(selected!==-1)status.textContent=`${people[selected]} selected. Choose a partner or select ${people[selected]} again to cancel.`;
      else status.textContent=note || 'The number inside each vertex counts its blue edges.';
    }
    function replace(edges,note){
      values.splice(0,3,edges,-1,-1);
      change();
      refresh(note);
    }
    function pick(i){
      const [edges,first]=values;
      if(first<0 || first===i){
        values[1]=first===i?-1:i;
        values[2]=-1;
        paint();refresh();return;
      }
      const edge=pair(first,i), existed=edges.includes(edge);
      history.push(edges);
      replace(existed?edges.filter(e=>e!==edge):[...edges,edge],edge+(existed?' removed.':' added.'));
    }
    function activate(event){
      const button=event.target.closest('[data-person]');
      if(!button)return;
      const i=button.dataset.person;
      pick(Number(i));
      if(event.type==='keydown')figure.querySelector('[data-person="'+i+'"]').focus({preventScroll:true});
    }
    figure.onclick=activate;
    figure.onkeydown=e=>{
      if(e.key===' '||e.key==='Enter'){
        e.preventDefault();
        if(!e.repeat)activate(e);
      }
    };
    undo.onclick=()=>{if(history.length)replace(history.pop(),'Last change undone.')};
    clear.onclick=()=>{history.push(values[0]);replace([],'All handshakes cleared.')};
    trace.onclick=()=>{
      const {blue,amber}=inspect(values[0]);
      const total=blue.length+(task.twoColors?amber.length:0);
      values[1]=-1; values[2]=values[2]+1>=total?-1:values[2]+1;
      paint();refresh();
    };
    refresh();
  }
  const handshakes=[
    {
      title:'Build a network',figure:'Degrees and connectivity', lesson:'Graphs and the handshaking lemma',
      brief:'Six people meet at a table. Make one connected network with the exact handshake counts below. Any pair can shake hands at most once.',
      question:'A and B need 3 each, C and D need 2 each, and E and F need 1 each.',
      start:[['AB','BC','CD','DE','EF'],-1,-1],
      check([edges]){
        const {degree,connected}=inspect(edges);
        const goal=[3,3,2,2,1,1];
        const i=degree.findIndex((d,i)=>d!==goal[i]);
        if(i!==-1)return `${people[i]} has degree ${degree[i]}. Aim for ${goal[i]} while keeping the other counts in mind.`;
        if(!connected)return 'The degrees fit, but the graph splits into separate groups. Rewire two edges to join them.';
      },
      success:'Connected, with all six degrees correct. The degree sum is 12, so there are six handshakes.',
      hint:'First form a cycle through A, B, C and D. Where can you attach the two remaining people?',
      proof:'<p>The required degrees sum to 12, and each handshake adds exactly two to that sum. Six edges are necessary.</p><p>For one construction use AB, BC, CD, DA, AE and BF. The first four edges form a cycle, and the last two attach E and F to that cycle. Every pair is now connected by a path.</p>'
    },
    {
      title:'No mutual trio',figure:'Triangle-free graphs',lesson:'Bipartite graphs and Mantel’s theorem',
      brief:'Build a graph on six people with at least nine handshakes but no trio who all shook hands with each other.',
      question:'After building it, use the degrees at the ends of an edge to explain why ten handshakes are impossible.',
      start:[['AB','BC','CD','DE','EF','AF'],-1,-1],
      check([edges]){
        const {blue}=inspect(edges);
        if(blue.length)return `${blue[0].map(i=>people[i]).join('')} forms a triangle. Break one of its three edges and try a different pair.`;
        if(edges.length<9)return `No triangle so far. You still need ${9-edges.length} more handshake${edges.length===8?'':'s'}.`;
      },
      success:'Nine edges with no triangles. This reaches the maximum for six vertices.',
      hint:'Split the vertices into two equal groups. Connect everyone to the opposite group only. For a proof, adjacent vertices cannot have a common neighbor.',
      proof:'<p>Join each of A, C, E to each of B, D, F. All nine edges run between the two groups, so a triangle is impossible.</p><p>Let m be the number of edges in any triangle-free graph on six vertices. For each edge uv, the two neighbor sets are disjoint, so d(u) + d(v) ≤ 6. Summing over edges gives ∑ d(v)² ≤ 6m, since each vertex contributes its degree once per incident edge.</p><p>By Cauchy–Schwarz, (2m)² = (∑ d(v))² ≤ 6∑ d(v)² ≤ 36m. Hence m ≤ 9.</p>'
    },
    {
      title:'Two inevitable triangles',figure:'Ramsey theory',lesson:'Six people (Ramsey R(3, 3) = 6)',twoColors:true,
      brief:'A solid blue edge means two people shook hands. A dashed amber edge means they did not. Make exactly one all-blue triangle and one all-amber triangle.',
      question:'Now imagine eight people. Over all possible colorings, what is the smallest total number of single-color triangles?',
      fields:numeric('Minimum for eight people'),
      start:[['AB','BC','AC','DE','EF','DF'],-1,-1],
      check([edges],[answer]){
        const {blue,amber,degree}=inspect(edges);
        if(blue.length===1&&amber.length===1){
          if(answer!==8)return 'Your six-person graph works. With eight people there are 56 triangles. Each mixed triangle has two corners where different colors meet.';
          return;
        }
        const i=degree.findIndex(d=>d<2||d>3);
        if(i!==-1)return `${people[i]} has ${degree[i]} blue edges. Try keeping the blue degree of every vertex at 2 or 3.`;
        return `There are ${blue.length} blue and ${amber.length} amber triangles. Change an edge to split that total evenly.`;
      },
      success:'Correct. Six people force at least two single-color triangles, and eight force at least eight.',
      hint:'Try a blue six-cycle with one extra chord. For eight people, a vertex with d blue edges has d(7 − d) pairs of incident edges of different colors. Maximize this product, then count each mixed triangle twice.',
      proof:'<p>At a vertex with d blue edges there are d(5 − d) mixed pairs of incident edges. This is at most 6 for integer d. The total over six vertices is at most 36.</p><p>Each triangle using both colors contributes exactly two mixed pairs. Thus at most 18 of the 20 triangles use both colors. At least two use just one. For equality, take the blue cycle ABCDEFA and add AC. ABC is the sole blue triangle and BDF is the sole amber triangle.</p><p>With eight vertices, d(7 − d) ≤ 12. There are at most 8 · 12/2 = 48 mixed triangles among 56 triples. At least eight triangles use one color. To attain eight, split the vertices into two groups of four. Color all edges within groups blue and all other edges amber. The only single-color triangles are the four triples in each group.</p>'
    }
  ].map(task=>({
    ...task,
    instruction:'Select two vertices to toggle a handshake. Select the same pair again to reverse it.',
    draw:values=>graphView(values,task),
    bind:board=>bindGraph(board,task)
  }));
  return {open};
})();

