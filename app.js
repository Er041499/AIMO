'use strict';

const Notebook = (() => {
  const $ = id => document.getElementById(id);
  const levels = ['Beginner', 'Intermediate', 'Advanced'];
  const keys = {
    progress: 'olympiad-progress-v2',
    daily: 'olympiad-daily-v1',
    round: 'olympiad-practice-round-1',
  };
  const byId = new Map(D.map(item => [item.id, item]));
  const problems = D.filter(item => item.k === 'Problem');
  const itemKey = Catalog.itemKey;
  const byTopic = new Map(TOPICS.map(t => [t.name, D.filter(item => item.t === t.name)]));
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const record = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const memory = new Map();
  // Never put guest data on screen while Firebase is restoring a student.
  const waiting = new Set(), earlyEdits = new Map();

  function read(key) {
    if (AimoCloud.loading) {
      waiting.add(key);
      return earlyEdits.get(key) ?? null;
    }
    if (AimoCloud.user) return AimoCloud.read(key);
    if (memory.has(key)) return memory.get(key);
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  function write(key, value) {
    if (AimoCloud.loading) {
      waiting.add(key);
      earlyEdits.set(key,structuredClone(value));
      return true;
    }
    if (AimoCloud.user) return AimoCloud.write(key,value);
    try {
      localStorage.setItem(key, JSON.stringify(value));
      memory.delete(key);
      return true;
    } catch {
      memory.set(key, value);
      if (!$('storage-warning')) {
        const warning = document.createElement('p');
        warning.id = 'storage-warning';
        warning.className = 'storage-warning';
        warning.setAttribute('role', 'status');
        warning.textContent = 'Browser storage is unavailable. New changes may be lost when you leave this page.';
        $('main').prepend(warning);
      }
      return false;
    }
  }

  let progress = record(read(keys.progress));
  const status = item => record(progress[itemKey(item)]);
  function update(item, patch) {
    const latest = record(read(keys.progress));
    progress = {...latest, [itemKey(item)]: {...record(latest[itemKey(item)]), ...patch}};
    write(keys.progress, progress);
  }

  // The home page and the practice desk must agree on what can be resumed.
  // A Library studio edit can remove a problem in the middle of a saved round.
  const roundResults = ['Solved', 'Saved for review'];
  const problemKeys = new Set(problems.map(itemKey));
  function practiceRound() {
    const value = read(keys.round);
    if (!Array.isArray(value?.entries) || value.entries.length > 3 ||
        !Number.isInteger(value.index) || value.index < 0 || value.index > value.entries.length) return null;
    const entries = [];
    let index = 0;
    for (const [i, entry] of value.entries.entries()) {
      if (!problemKeys.has(entry?.key) || entries.some(other => other.key === entry.key)) continue;
      const reviewed = i < value.index;
      if (reviewed && !roundResults.includes(entry.result)) return null;
      if (reviewed) index++;
      entries.push({key: entry.key, draft: typeof entry.draft === 'string' ? entry.draft : '',
        result: reviewed ? entry.result : ''});
    }
    return entries.length ? {entries, index} : null;
  }

  const materialLink = item => TOPICS.find(topic => topic.name === item.t).file + (item.fallback ? '' : '#material-' + item.id);
  // Match plain keyboard spellings such as Bezout's, AM-GM and x^2 in both searches.
  function searchable(text) {
    return text.normalize('NFKD').replace(/[\u0300-\u036f'’~^_]/g, '')
      .replace(/[‐‑‒–—−]/g, '-').toLowerCase();
  }
  const category = {Theory:'bookOpen',Technique:'lightbulb',Problem:'pencilLine'};
  // Match the studio's inline markup across chapter pages, practice, and daily problems.
  // Only the fixed tags here are markup. Every user-supplied part passes through escape.
  function inline(value){
    return escape(value).replace(/~([^~\n]+)~/g,'<span class="inline-math">$1</span>')
      .replace(/([\^_])(?:\{([^{}\n]+)\}|\(([^()\n]+)\)|(\d+|[A-Za-z]))/g,(_,op,a,b,c)=>{
        const tag=op==='^'?'sup':'sub';
        return '<'+tag+'>'+(a||b||c)+'</'+tag+'>';
      });
  }
  // Preserve the source text while avoiding line breaks inside short terms.
  function typeset(value) {
    if(/[~^_]/.test(value))return inline(value);
    return String(value).split(/(\([^()\n]{1,16}\)|[a-zA-Z0-9²³ⁿ]+ [−+|×÷] [a-zA-Z0-9²³ⁿ]+)/g)
      .map((part,i) => i%2 ? `<span class="term">${escape(part)}</span>` : escape(part)).join('');
  }

  const meta = item => `<div class="meta">
    <span class="kind k-${escape(item.k)}">${icon(category[item.k])} ${escape(item.k)}</span>
    <span>${escape(item.l)}</span>${item.st ? `<span>${escape(item.st)}</span>` : ''}</div>`;
  const help = item => [[item.h, 'Hint','lightbulb'], [item.s, 'Worked solution','bookOpenCheck']]
    .filter(([text]) => text).map(([text,label,name]) =>
      `<details class="help"><summary>${icon(name)}${label}</summary><p>${typeset(text)}</p></details>`).join('');

  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const feedbackAnimations = new WeakMap();

  function animateFeedback(element, type = 'confirm') {
    if (!motion.matches || typeof element.animate !== 'function') return;
    feedbackAnimations.get(element)?.cancel();
    const keyframes = type === 'enter'
      ? [{opacity: .74, transform: 'translateY(5px)'}, {opacity: 1, transform: 'translateY(0)'}]
      : [{transform: 'scale(.97)'}, {transform: 'scale(1.04)', offset: .48}, {transform: 'scale(1)'}];
    feedbackAnimations.set(element, element.animate(keyframes, {
      duration: 190,
      easing: 'cubic-bezier(.2, .75, .25, 1)'
    }));
  }

  function refreshCard(card, item) {
    const state = status(item);
    card.classList.toggle('done', !!state.done);
    const done = card.querySelector('[data-action="done"]');
    done.setAttribute('aria-pressed', !!state.done);
    done.innerHTML = icon('circleCheck') + (state.done ? 'Completed' : item.k === 'Problem' ? 'Mark solved' : 'Mark studied');
    const saved = card.querySelector('[data-action="saved"]');
    saved.setAttribute('aria-pressed', !!state.saved);
    saved.innerHTML = icon('bookmark') + (state.saved ? 'Saved' : 'Save');
  }

  function card(item) {
    const i = item.id;
    return `<article id="material-${i}" class="card" data-item="${i}" tabindex="-1">
      ${meta(item)}<h3>${inline(item.n)}</h3><p class="statement">${typeset(item.q)}</p>${help(item)}
      <div class="actions"><button type="button" data-action="done"></button><button type="button" data-action="saved"></button></div>
    </article>`;
  }

  function setupLibrary() {
    const list = $('list');
    if (!list) return () => {};
    const items = byTopic.get(document.body.dataset.topic);
    const fields = ['fs', 'fst', 'fk', 'fl', 'sort'].map($).filter(Boolean);
    const searchText = new Map(items.map(item => [item, [item.n, item.q, item.st].join(' ').toLowerCase()]));
    const toggles = {saved: false, unfinished: false};
    const fill = (id, values) => values.forEach(value => $(id)?.add(new Option(value, value)));
    fill('fst', [...new Set(items.map(item => item.st).filter(Boolean))]);
    fill('fk', ['Theory', 'Technique', 'Problem']);
    fill('fl', levels);
    let shown;

    function count() {
      $('count').textContent = `${shown.length} of ${items.length} materials · ${items.filter(item => status(item).done).length} completed`;
    }

    function render() {
      const query = $('fs').value.trim().toLowerCase();
      shown = items.filter(item =>
        (!$('fst')?.value || item.st === $('fst').value) &&
        (!$('fk').value || item.k === $('fk').value) &&
        (!$('fl').value || item.l === $('fl').value) &&
        searchText.get(item).includes(query) &&
        (!toggles.saved || status(item).saved) &&
        (!toggles.unfinished || !status(item).done));
      const open = new Map([...list.querySelectorAll('[data-item]')].map(article => [
        article.id, [...article.querySelectorAll('details')].map(detail => detail.open)
      ]));
      const sort = $('sort').value;
      const groupBy = sort === 'kind' ? 'k' : 'l';
      const groups = sort === 'kind' ? Object.keys(category)
        : sort === 'reverse' ? [...levels].reverse() : levels;
      function section(title, group) {
        return group.length ? `<h2 class="lv">${title}</h2>${group.map(card).join('')}` : '';
      }
      list.innerHTML = (sort === 'title'
        ? section('A–Z',shown.sort((a,b) => a.n.localeCompare(b.n,'en')))
        : groups.map(value => section(value,shown.filter(i => i[groupBy] === value))).join(''))
        || '<p class="empty">No materials match. Clear the filters or try another keyword.</p>';
      $('toc').innerHTML = [...list.querySelectorAll('[data-item]')].map(article => {
        const item = byId.get(Number(article.dataset.item));
        return `<a href="#${article.id}">${inline(item.n)}</a>`;
      }).join('');
      $('contents').hidden = !shown.length;
      updateOutline();
      list.querySelectorAll('[data-item]').forEach(article => {
        refreshCard(article, byId.get(Number(article.dataset.item)));
        article.querySelectorAll('details').forEach((detail, i) => {
          detail.open = open.get(article.id)?.[i] ?? false;
        });
      });
      count();
    }

    fields.forEach(field => field.addEventListener(field.type === 'search' ? 'input' : 'change', render));
    Object.keys(toggles).forEach(key => $(key).addEventListener('click', () => {
      toggles[key] = !toggles[key];
      $(key).setAttribute('aria-pressed', toggles[key]);
      render();
    }));
    $('reset').addEventListener('click', () => {
      fields.forEach(field => { field.value = ''; });
      Object.keys(toggles).forEach(key => {
        toggles[key] = false;
        $(key).setAttribute('aria-pressed', 'false');
      });
      render();
    });
    list.addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const article = button.closest('[data-item]');
      const item = byId.get(Number(article.dataset.item));
      const action = button.dataset.action;
      update(item, {[action]: !status(item)[action]});
      if ((action === 'saved' && toggles.saved) || (action === 'done' && toggles.unfinished)) {
        render();
        $('count').focus();
      } else {
        refreshCard(article, item);
        if (status(item)[action]) animateFeedback(button);
        count();
      }
    });
    const compact = matchMedia('(max-width: 1179px)');
    const fitOutline = () => { $('contents').open = !compact.matches; };
    fitOutline();
    compact.addEventListener('change',fitOutline);
    function updateOutline() {
      const active = [...list.querySelectorAll('article')].find(a => a.getBoundingClientRect().bottom > 110);
      const recent = $('toc').querySelector('[aria-current]');
      const next = active && $('toc').querySelector(`a[href="#${active.id}"]`);
      if (next === recent) return;
      recent?.removeAttribute('aria-current');
      if (!next) return;
      next.setAttribute('aria-current','location');
      if (compact.matches) return;
      const links = $('toc');
      const y = next.getBoundingClientRect().top - links.getBoundingClientRect().top;
      if (y < 0 || y + next.offsetHeight > links.clientHeight) links.scrollTop += y - links.clientHeight/3;
    }
    window.addEventListener('scroll', updateOutline,{passive:true});
    $('toc').addEventListener('click',e => {
      if (compact.matches && e.target.closest('a')) $('contents').open = false;
    });
    function jumpToMaterial() {
      const hash = location.hash.slice(1);
      if (!/^material-\d+$/.test(hash)) return;
      if (!$(hash)) $('reset').click();
      const target = $(hash);
      target?.focus({preventScroll: true});
      target?.scrollIntoView({block: 'start'});
    }
    render();
    jumpToMaterial();
    document.fonts.ready.then(() => { if (location.hash) jumpToMaterial(); });
    window.addEventListener('hashchange', jumpToMaterial);
    $('results').addEventListener('click',e => {
      const link = e.target.closest('a');
      if (link?.pathname !== location.pathname) return;
      // Restore an excluded article before the browser handles the fragment.
      if (!$(link.hash.slice(1))) $('reset').click();
      if (link.hash === location.hash) requestAnimationFrame(jumpToMaterial);
    });
    return () => {
      if (toggles.saved || toggles.unfinished) {
        render();
      } else {
        list.querySelectorAll('[data-item]').forEach(article => refreshCard(article, byId.get(Number(article.dataset.item))));
        count();
      }
    };
  }

  function dayInfo() {
    const date = new Date();
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    const saved = record(read(keys.daily))[day];
    const item = problems.find(m=>m.id===saved?.materialId) || (problems.length ? problems[day % problems.length] : null);
    return {date, day, item};
  }

  function dailyEntry(entries,day,item){
    const entry=record(entries[day]);
    return entry.materialId===undefined || entry.materialId===item.id ? entry : {};
  }

  function dailyStats() {
    const {day} = dayInfo();
    const finished = new Set(Object.entries(record(read(keys.daily)))
      .filter(([key, value]) => /^-?\d+$/.test(key) && value?.completed && Number(key) <= day)
      .map(([key]) => Number(key)));
    let streak = 0;
    let previous = finished.has(day) ? day : day - 1;
    while (finished.has(previous)) {
      streak++;
      previous--;
    }
    return {total: finished.size, streak};
  }

  const subjectArt = (() => {
    const seq = (size, draw) => Array.from({length:size},(_,i)=>draw(i)).join('');
    const point = (i,n,r=37) => [50+r*Math.sin(2*i*Math.PI/n),43-r*Math.cos(2*i*Math.PI/n)].map(v=>+v.toFixed(2));
    const dot = ([x,y],r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
    // Multiplication modulo 64, saddle surface, complete graph, solid and recursive triangle.
    const modular = '<circle cx="50" cy="43" r="37" stroke-width=".8"/>' +
      seq(64,i=>`<path stroke-width=".7" d="M${point(i,64)}L${point(2*i,64)}"/>`+dot(point(i,64),1));
    const surface = seq(2,k=>seq(17,i=>{
      const u = i/8-1;
      const line = Array.from({length:33},(_,j)=>{
        const v=j/16-1;
        const x=50+(k?-1:1)*(u-v)*23;
        const y=43+(u+v)*10+(k?1:-1)*(u*u-v*v)*24;
        return x.toFixed(1)+','+y.toFixed(1);
      });
      return `<path stroke-width=".95" d="M${line.join(' L')}"/>`;
    }));
    const graph = seq(8,i=>seq(i,j=>`<path stroke-width=".86" d="M${point(i,8)}L${point(j,8)}"/>`))
      + seq(8,i=>dot(point(i,8),3.5));
    const solid = '<path d="M50 3L85 23V63L50 83L15 63V23ZM50 3L34 34L15 63H54L85 23L34 34L54 63L50 83M15 23L34 34M54 63H85"/>' +
      '<path stroke-dasharray="2 3" stroke-width=".9" d="M15 23H48L85 23M48 23L50 3M48 23L66 52L85 63M66 52L50 83M48 23L15 63"/>' +
      seq(12,i=>`<path stroke-width=".7" d="M${34+1.67*i} ${34+2.42*i}L${85-2.58*i} ${23+3.33*i}"/>`);
    // A Sierpinski triangle, drawn recursively by removing each central triangle.
    function divide(x,y,side,level) {
      const h = side*Math.sqrt(3)/2;
      if (!level) return `<path d="M${x} ${y}l${side/2} ${h}h-${side}Z"/>`;
      return divide(x,y,side/2,level-1) + divide(x-side/4,y+h/2,side/2,level-1) +
        divide(x+side/4,y+h/2,side/2,level-1);
    }
    const steps = divide(50,5,86,3);
    return [modular,surface,graph,solid,steps];
  })();

  const blurbs = ['Divisibility, primes and modular arithmetic', 'Identities, substitutions and inequalities',
    'Counting methods and graph theory', 'Angles, circles and classical theorems', 'Induction, contradiction and descent'];

  function dashboard() {
    if (!document.querySelector('#dashboard,#topic-grid,#awards,#bookmarks,#daily-preview')) return;
    const completed = D.filter(item => status(item).done).length;
    const solved = problems.filter(item => status(item).done).length;
    const {total, streak} = dailyStats();
    if ($('dashboard')) {
      $('dashboard').innerHTML = [
        ['circleCheck', 'Problems solved', solved, '/ ' + problems.length],
        ['bookOpen', 'Materials completed', completed, '/ ' + D.length],
        ['flame', 'Daily streak', streak, streak === 1 ? 'day' : 'days']
      ].map(([name,label,value,suffix]) => `<div class="stat">${icon(name)}<span>${label}</span><strong>${value} <small>${suffix}</small></strong></div>`).join('');
    }
    
    if ($('topic-grid')) {
      $('topic-grid').innerHTML = TOPICS.map((topic,i) => {
        const items = byTopic.get(topic.name);
        const n = items.filter(item => status(item).done).length;
        return `<a class="subject" href="${escape(topic.file)}">
          <svg class="subject-art" viewBox="0 0 100 86" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${subjectArt[i]}</svg>
          <span class="subject-info"><strong>${escape(topic.name)}</strong><small>${blurbs[i]}</small></span>
          <span class="measure"><span>${n} / ${items.length} completed</span><progress value="${n}" max="${items.length || 1}" aria-label="${escape(topic.name)} progress"></progress></span>
          ${icon('arrowUpRight')}</a>`;
      }).join('');
    }
    if ($('awards')) {
      $('awards').innerHTML = [
        ['First proof','Mark one problem solved.',solved >= 1],
        ['Proof builder','Mark five problems solved.',solved >= 5],
        ['Well rounded','Solve a problem in every topic.',TOPICS.every(t => problems.some(item => item.t === t.name && status(item).done))],
        ['Daily debut','Complete a daily challenge.',total >= 1],
        ['Daily rhythm','Complete five daily challenges.',total >= 5],
        ['All materials complete','Complete all learning materials.',D.length > 0 && completed === D.length]
      ].map(([title,text,earned]) => `<div class="award ${earned ? 'earned':''}">${icon(earned?'medal':'lock')}<div>
        <h3>${title}<span class="visually-hidden">${earned ? 'Earned':'In progress'}</span></h3><small>${text}</small></div></div>`).join('');
    }
    if ($('bookmarks')) {
      const saved = D.filter(item => status(item).saved);
      document.querySelector('#review a').hidden = !saved.some(i=>i.k==='Problem');
      $('bookmarks').innerHTML = saved.length ? saved.map(item =>
        `<a href="${materialLink(item)}">${icon('bookmark')}<span>${inline(item.n)}<small>${escape(item.t)} · ${escape(item.k)} · ${escape(item.l)}</small></span>${icon('arrowRight')}</a>`
      ).join('') : '<p class="muted">Save a lesson or choose “Revisit later” in practice to build your review list.</p>';
    }
    const preview = $('daily-preview');
    if (!preview) return;
    const angleLink = document.querySelector('.angle-sketch');
    if (angleLink) angleLink.href = materialLink(Catalog.related('Angles and circles'));
    practicePreview();
    const {day,date,item} = dayInfo();
    if(!item){
      $('hero-challenge').hidden=true;
      preview.textContent='The daily challenge will return when a problem is available.';
      return;
    }
    const entry = dailyEntry(record(read(keys.daily)),day,item);
    $('today').innerHTML = icon('calendarDays') + new Intl.DateTimeFormat('en', {dateStyle:'full'}).format(date);
    $('hero-challenge').classList.toggle('resume', Boolean(entry?.draft || entry?.completed));
    $('hero-challenge').innerHTML = icon(entry?.completed?'calendarCheck':'calendarDays') + (entry?.completed ? 'Review challenge' : entry?.draft ? 'Continue challenge' : 'Daily challenge');
    const label = entry?.completed ? 'Review challenge' : entry?.draft ? 'Continue challenge' : 'Start challenge';
    preview.innerHTML = `<div class="daily-line">
      <strong>${icon(entry?.completed?'circleCheck':'sun')}${entry?.completed ? 'Challenge complete':'Daily challenge'}</strong>
      <span>${escape(item.t)}</span><span>${escape(item.l)}</span></div>
      <h2>${inline(item.n)}</h2><p>${typeset(item.q)}</p>
      <div class="actions"><a class="btn" href="challenge.html">${label} ${icon('arrowRight')}</a>
      <button id="daily-save" aria-label="Save daily problem" aria-pressed="${!!status(item).saved}" title="Save daily problem">${icon('bookmark')}</button></div>`;
    $('daily-save').onclick = event => {
      const saved = !status(item).saved;
      update(item, {saved});
      event.currentTarget.setAttribute('aria-pressed',saved);
      animateFeedback(event.currentTarget);
    };
  }

  function practicePreview() {
    if (!$('practice-note')) return;
    const round = practiceRound();
    $('practice-link').hidden = !problems.length;
    if (!problems.length) {
      $('practice-note').textContent = 'Add a problem in Library studio to start practicing.';
    } else if (round && round.index < round.entries.length) {
      $('practice-note').textContent = `Pick up at problem ${round.index+1} of ${round.entries.length} in your current round.`;
      $('practice-link').innerHTML = icon('pencilLine') + 'Resume practice';
    } else {
      $('practice-note').textContent = 'Try a round of up to three problems. Choose a topic and difficulty.';
      $('practice-link').innerHTML = icon('pencilLine') + 'Start practice';
    }
  }

  function exercise(item, id) {
    const symbols = [
      ['²', 'squared'], ['³', 'cubed'], ['±', 'plus or minus'], ['√', 'square root'], ['≤', 'less than or equal to'],
      ['≥', 'greater than or equal to'], ['≠', 'not equal to'], ['≡', 'congruent to'],
      ['∈', 'element of'], ['∑', 'sum'], ['⇒', 'implies'], ['∴', 'therefore']
    ];
    return `<div class="exercise">
      <div class="question">
        <p class="problem-topic">${escape(item.t)}<span>${escape(item.l)}</span></p>
        <h2 tabindex="-1">${inline(item.n)}</h2>
        <p class="statement">${typeset(item.q)}</p>
        <div class="proof-help">${help(item)}</div>
      </div>
      <div class="proof">
        <div class="proof-header">
          <label for="${id}">${icon('pencilLine')} Your proof</label>
          <span id="draft-status" role="status"></span>
        </div>
        <div class="proof-editor">
          <div class="symbols" role="toolbar" aria-label="Insert a mathematical symbol">
            ${symbols.map(([symbol, name]) =>
              `<button type="button" title="Insert ${name}" aria-label="Insert ${name}">${symbol}</button>`
            ).join('')}
          </div>
          <textarea id="${id}" rows="8" placeholder="Start with an observation or a smaller case…" aria-describedby="draft-guide"></textarea>
        </div>
        <p id="draft-guide">State the claim, justify each step and check for equality cases.</p>
      </div>
    </div>`;
  }

  // A blank editor during sign-in is not proof that the saved draft is empty.
  // Only lock the editor, not the problem, hints or the rest of the page.
  function restoreDraft(field,buttons,label,key) {
    const waiting=()=>AimoCloud.loading || (AimoCloud.user && !AimoCloud.hasSnapshot(key));
    if(!waiting())return;
    const original=field.placeholder;
    const override=document.createElement('button');
    override.type='button';
    override.textContent='Write anyway';
    override.hidden=true;
    field.closest('.proof').append(override);
    const finish=$('daily-finish');
    field.readOnly=true;
    field.placeholder='Checking for a saved draft…';
    buttons.forEach(button=>button.disabled=true);
    if(finish)finish.disabled=true;
    label.textContent='Loading draft…';
    const timeout=setTimeout(()=>check(true),4500);
    function unlock(){
      clearTimeout(timeout);
      document.removeEventListener('aimo:sync',check);
      window.removeEventListener('offline',check);
      override.remove();
      field.readOnly=false;
      field.placeholder=original;
      buttons.forEach(button=>button.disabled=false);
      if(finish && !$('daily-done')?.textContent)finish.disabled=false;
      label.textContent=field.value?'Draft restored':'Autosaves here';
    }
    function check(slow){
      if(!field.isConnected || !waiting())return unlock();
      if(slow===true || !navigator.onLine || AimoCloud.status.includes('unavailable'))override.hidden=false;
    }
    override.onclick=()=>{
      if(!confirm('Your draft hasn’t loaded. Writing now may overwrite a saved proof. Continue?'))return;
      unlock();
      field.focus();
    };
    document.addEventListener('aimo:sync',check);
    window.addEventListener('offline',check);
    AimoCloud.ready.then(()=>check());
  }

  function bindDraft(id, draft, onChange, key) {
    const field = $(id);
    const status = $('draft-status');
    field.value = typeof draft === 'string' ? draft : '';
    status.textContent = field.value ? 'Draft restored' : 'Autosaves here';
    field.addEventListener('input', () => {
      const message = onChange(field.value) ? (AimoCloud.user?AimoCloud.status:AimoCloud.loading?'Saving…':'Saved in this browser') : 'Not saved';
      if (status.textContent !== message) status.textContent = message;
    });
    const toolbar = field.closest('.proof').querySelector('.symbols');
    const buttons = [...toolbar.querySelectorAll('button')];
    if(key)restoreDraft(field,buttons,status,key);
    // One Tab stop for the toolbar. Arrow keys move within the symbol set.
    toolbar.addEventListener('keydown', event => {
      const current = buttons.indexOf(event.target);
      if (current < 0) return;
      const next = {
        ArrowRight: current + 1,
        ArrowLeft: current - 1,
        Home: 0,
        End: buttons.length - 1
      }[event.key];
      if (!Number.isInteger(next)) return;
      event.preventDefault();
      buttons[(next + buttons.length) % buttons.length].focus();
    });
    buttons.forEach((button, index) => {
      button.tabIndex = index === 0 ? 0 : -1;
      button.addEventListener('focus', () => {
        buttons.forEach(other => { other.tabIndex = other === button ? 0 : -1; });
      });
      button.addEventListener('click', () => {
        field.focus({preventScroll: true});
        field.setRangeText(button.textContent, field.selectionStart, field.selectionEnd, 'end');
        field.dispatchEvent(new Event('input', {bubbles: true}));
      });
    });
  }

  function setupChallenge() {
    const panel = $('challenge');
    if (!panel) return () => {};
    let activeDay;
    let activeProblem;
    function render() {
      const {date, day, item} = dayInfo();
      if(!item){
        panel.textContent='There are no problems in the library yet.';
        return;
      }
      const daily = record(read(keys.daily));
      const entry = dailyEntry(daily,day,item);
      if (activeDay === day && activeProblem === item.id && panel.firstChild) {
        const proof = $('daily-proof');
        const draft = typeof entry.draft === 'string' ? entry.draft : '';
        if (proof.value !== draft) {
          proof.value = draft;
          $('draft-status').textContent = 'Updated in another tab';
        }
        refreshCompletion(entry);
        return;
      }
      activeDay = day;
      activeProblem = item.id;
      $('challenge-date').innerHTML = icon('calendarDays') + escape(new Intl.DateTimeFormat(undefined, {dateStyle: 'full'}).format(date));
      panel.innerHTML = `<article class="practice-panel">
        ${exercise(item, 'daily-proof')}
        <div class="proof-actions">
          <a href="${materialLink(item)}">View in library ${icon('arrowUpRight')}</a>
          <span id="daily-done" role="status" tabindex="-1"></span>
          <button class="btn" id="daily-finish" type="button">Complete challenge</button>
        </div>
      </article>`;
      bindDraft('daily-proof', entry.draft, draft => {
        const latest = record(read(keys.daily));
        return write(keys.daily, {...latest, [day]: {...dailyEntry(latest,day,item), materialId:item.id, draft}});
      },keys.daily);
      $('daily-finish').addEventListener('click', () => {
        if (dayInfo().day !== day) {
          render();
          $('daily-proof').focus();
          return;
        }
        const latest = record(read(keys.daily));
        const current = dailyEntry(latest,day,item);
        if (current.completed) return;
        update(item, {done: true});
        const complete = {...current, materialId:item.id, completed: true};
        write(keys.daily, {...latest, [day]: complete});
        refreshCompletion(complete);
        $('daily-done').focus();
        animateFeedback($('daily-finish'));
      });
      refreshCompletion(entry);
    }

    function refreshCompletion(entry) {
      const button = $('daily-finish');
      button.disabled = !!entry.completed || $('daily-proof').readOnly;
      button.innerHTML = icon('check') + (entry.completed ? 'Challenge complete' : 'Complete challenge');
      const message = entry.completed ? 'Counted toward your daily streak.' : '';
      if ($('daily-done').textContent !== message) $('daily-done').textContent = message;
    }

    render();
    return render;
  }

  function setupNavigation() {
    document.querySelectorAll('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));
    const root = document.documentElement;
    function syncTheme(value) {
      const dark = value === 'dark';
      root.dataset.theme = dark ? 'dark' : 'light';
      $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
      $('theme').title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      $('theme').setAttribute('aria-pressed', dark);
    }
    syncTheme(root.dataset.theme);
    $('theme').addEventListener('click', () => {
      syncTheme(root.dataset.theme === 'dark' ? 'light' : 'dark');
      try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    });

    window.addEventListener('storage', event => {
      if (!event.key || event.key === 'theme') syncTheme(event.newValue);
    });

    if (!$('site-nav')) return; // The studio has its own library navigation.
    const mobile = matchMedia('(max-width: 1040px)');
    const topics = document.querySelector('.topic-nav');
    const menu = $('menu');
    const nav = $('site-nav');
    function hideTopics(e) {
      // The mobile topic list is in the normal flow. Closing it on pointerdown
      // would move the link under the pointer before its click arrives.
      const region = mobile.matches ? nav : topics;
      if (!region.contains(e.target)) topics.open = false;
    }
    document.addEventListener('pointerdown',hideTopics);
    document.addEventListener('focusin',hideTopics);
    topics.addEventListener('click',e=>{ if(e.target.closest('a')) topics.open=false; });
    function setMenu(open) {
      if(!open) topics.open=false;
      menu.setAttribute('aria-expanded', open);
      menu.innerHTML = icon(open ? 'x' : 'menu');
      nav.hidden = mobile.matches && !open;
      nav.classList.toggle('open', mobile.matches && open);
    }
    function layout() {
      menu.hidden = !mobile.matches;
      setMenu(!mobile.matches);
    }
    menu.addEventListener('click', () => setMenu(nav.hidden));
    function dismiss(event) {
      if (mobile.matches && !nav.hidden && !event.target.closest('.mast')) setMenu(false);
    }
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    nav.addEventListener('click', event => {
      if (mobile.matches && event.target.closest('a')) setMenu(false);
    });
    mobile.addEventListener('change', layout);
    layout();

    const dialog = document.createElement('dialog');
    dialog.className = 'dialog';
    dialog.setAttribute('aria-label','Search AIMO');
    dialog.innerHTML = `<div class="search-header">${icon('search')}
      <input type="search" id="query" placeholder="Search topics, materials and labs" aria-label="Search AIMO" autofocus>
      <button id="close-search" aria-label="Close search">${icon('x')}</button>
    </div><p id="result-count" role="status"></p><div id="results"></div>`;
    document.body.append(dialog);
    const items = [
      ...TOPICS.map(t => [t.name, 'Topic', t.file, t.blurb]),
      ...D.map(i => [i.n, [i.t,i.k,i.l,i.st].filter(Boolean).join(' · '), materialLink(i), i.q]),
      ['Polynomial root finder', 'Math labs', 'labs.html#roots', 'polynomial roots equations square root graph'],
      ['Grid paths', 'Math labs', 'labs.html#paths', 'shortest paths'],
      ['Square residues', 'Math labs', 'labs.html#residues', 'power residues modular arithmetic exponent modulus'],
      ['Triangular sums', 'Math labs', 'labs.html#induction', 'induction'],
      ['Handshakes', 'Math labs', 'labs.html#handshakes', 'graph theory'],
      ['GeoGebra board', 'Math labs', 'labs.html#geometry', 'geometry constructions'],
      ['Practice studio', 'Practice', 'practice.html'],
      ['Proof puzzles', 'Practice', 'puzzles.html'],
      ['Daily challenge', 'Practice', 'challenge.html'],
      ['My progress', 'Study', 'progress.html', 'saved bookmarks review'],
      ['Study guide', 'Study', 'index.html#guide'],
      ['Books', 'Library studio', 'books.html', 'bookshelf PDF reading list add a book'],
      ['Library studio', 'Library', 'admin.html', 'edit materials']
    ].map(([title,info,link,content]) => ({
      title, info, link, name: searchable(title),
      text: searchable([title,info,content].join(' '))
    }));
    let books = [];
    function setBooks(shelf) {
      const next = shelf.map(({id,title,author,topic}) => ({
        title, info: ['Book', author, topic].filter(Boolean).join(' · '),
        link: 'reader.html?book=' + encodeURIComponent(id), name: searchable(title),
        text: searchable(['book',title,author,topic].join(' ')), book: true
      }));
      if (JSON.stringify(books) === JSON.stringify(next)) return;
      books = next;
      if (dialog.open) search();
    }
    const homeShelf = $('home-shelf');
    let shelfRequest = 0;
    async function refreshBooks() {
      if (homeShelf || !dialog.open) return;
      const request = ++shelfRequest;
      try {
        const store = await AimoCloud.loadBookStore();
        // Listing reads metadata and Blob handles only. Never fetch or open PDFs here.
        const shelf = await store.list();
        if (request === shelfRequest) setBooks(shelf.books.map(entry=>entry.meta));
      } catch {
        // A missing shelf must not prevent searching the lessons and labs.
      }
    }
    if (homeShelf) document.addEventListener('aimo-books', event => setBooks(event.detail));
    else {
      window.addEventListener('storage', event => {
        if (!event.key || (typeof BookStore !== 'undefined' && event.key === BookStore.key)) refreshBooks();
      });
      window.addEventListener('focus', refreshBooks);
    }
    function search() {
      const query = searchable($('query').value.trim());
      const words = query.split(/\s+/);
      const results = items.concat(books).filter(item => words.every(word => item.text.includes(word)));
      const rank = item => item.name === query ? 0 : item.name.startsWith(query) ? 1 :
        words.every(word => item.name.includes(word)) ? 2 : 3;
      if (query) results.sort((a, b) => rank(a) - rank(b));
      $('result-count').textContent = results.length ? results.length + (results.length === 1 ? ' result' : ' results') : 'No matches. Try a shorter keyword.';
      $('results').innerHTML = results.map(({title,info,link,book}) =>
        `<a href="${escape(link)}">${book ? escape(title) : inline(title)}<small>${escape(info)}</small></a>`).join('');
      $('results').scrollTop = 0;
    }
    function openSearch() {
      topics.open=false;
      if (mobile.matches) {setMenu(false);menu.focus();}
      $('query').value = '';
      search();
      dialog.showModal();
      refreshBooks();
    }
    $('query').addEventListener('input', search);
    $('search-open').addEventListener('click', openSearch);
    $('close-search').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('a')) dialog.close();
    });
    dialog.addEventListener('keydown', event => {
      const links = [...$('results').children];
      if (event.target === $('query') && event.key === 'Enter') links[0]?.click();
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      const next = links.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1);
      (next < 0 ? $('query') : links[next])?.focus();
    });
    document.addEventListener('keydown', event => {
      if (event.defaultPrevented || document.querySelector('dialog[open]')) return;
      if(event.key==='Escape' && topics.open){
        event.preventDefault();
        topics.open=false;
        topics.querySelector('summary').focus();
        return;
      }
      if (event.key === 'Escape' && mobile.matches && !nav.hidden) {
        event.preventDefault();
        setMenu(false);
        menu.focus();
      }
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey &&
          !event.target.closest('input,textarea,select,[contenteditable]')) {
        event.preventDefault();
        openSearch();
      }
    });
  }

  setupNavigation();
  document.addEventListener('aimo:sync',()=>{
    const label=$('draft-status');
    if(label)label.textContent=AimoCloud.status;
  });
  function expandGuide() {
    if (['#plan','#contests'].includes(location.hash)) {
      const section = $(location.hash.slice(1));
      if (section) {section.open = true;section.scrollIntoView();}
    }
  }
  expandGuide();
  window.addEventListener('hashchange', expandGuide);
  const refreshLibrary = setupLibrary();
  const refreshDaily = setupChallenge();
  dashboard();

  window.addEventListener('storage', event => {
    if (!event.key || event.key === keys.progress) {
      progress = record(read(keys.progress));
      refreshLibrary();
    }
    if (!event.key || event.key === keys.progress || event.key === keys.daily) dashboard();
    if (event.key === keys.round) practicePreview();
    if (!event.key || event.key === keys.daily) refreshDaily();
  });
  if (AimoCloud.loading) AimoCloud.ready.then(()=>{
    for (const [key,value] of earlyEdits) write(key,AimoCloud.combine(key,read(key),value));
    for (const key of waiting) window.dispatchEvent(new StorageEvent('storage',{key}));
    earlyEdits.clear();
    waiting.clear();
  });
  if ($('challenge') || $('daily-preview') || $('dashboard')) {
    let day = dayInfo().day;
    function checkDate() {
      const next = dayInfo().day;
      if (next === day) return;
      day = next;
      refreshDaily();
      dashboard();
    }
    document.addEventListener('visibilitychange', checkDate);
    setInterval(checkDate, 30000);
  }

  return {icon, subjectArt, inline, typeset, exercise, bindDraft, $, read, write, keys, itemKey, status, update, escape, meta, help, materialLink, problems, practiceRound, roundResults, searchable, animateFeedback};
})();
