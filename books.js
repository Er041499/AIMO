'use strict';

const Books = (() => {
  const {$, icon, escape:esc, searchable, subjectArt} = Notebook;
  const {published} = BookStore;
  const home = $('home-shelf');
  const search = $('book-search'), filter = $('book-filter');
  const bytes = n => n < 1048576 ? Math.max(1,Math.round(n/1024)) + ' KB' :
    Number((n/1048576).toFixed(1)) + ' MB';
  let books = [], signature, load = 0, readOnly = true, removed = 0;
  const urls = new Map();
  function address({meta, pdf}) {
    if (!pdf) return meta.url || meta.file;
    if (!urls.has(meta.version)) urls.set(meta.version,URL.createObjectURL(pdf));
    return urls.get(meta.version);
  }
  function engraving(i) {
    return `<svg viewBox="0 0 100 86" fill="none" stroke="currentColor" stroke-width="1.35"
      stroke-linejoin="round" aria-hidden="true">${subjectArt[i]}</svg>`;
  }
  function cover(meta) {
    const index = TOPICS.findIndex(t => t.name === meta.topic);
    const type = index >= 0 ? index : [...meta.title].reduce((n,c) => n+c.codePointAt(0),0) % subjectArt.length;
    return `<span class="cloth cloth-${type}" aria-hidden="true"><span>AIMO</span>${engraving(type)}<i></i></span>`;
  }
  function row(entry) {
    const m = entry.meta;
    const extra = m.url ? new URL(m.url).hostname : 'PDF · ' + bytes(m.bytes);
    const pub = published.get(m.id);
    const state = pub?.version === m.version ? 'Published' : pub ? 'Local edit' : 'This browser';
    const name = m.title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,130);
    const open = `href="reader.html?book=${m.id}"`;
    if (home) return `<a class="home-volume" ${open}>
      ${cover(m)}<span class="volume-caption"><strong>${esc(m.title)}</strong>
      <small>${esc(m.author || m.topic || extra)}</small></span>${icon('arrowRight')}</a>`;
    return `<article class="volume" id="book-${m.id}" tabindex="-1" aria-labelledby="title-${m.id}">
      ${cover(m)}
      <div class="volume-body">
        <p class="volume-info">${[m.topic,extra,state].filter(Boolean).map(s=>'<span>'+esc(s)+'</span>').join('')}</p>
        <h3 id="title-${m.id}"><a ${open}>${esc(m.title)}</a></h3>
        ${m.author ? '<p class="volume-by">'+esc(m.author)+'</p>' : ''}
        ${m.description ? '<p class="volume-text">'+esc(m.description)+'</p>' : ''}
        <div class="volume-access">
          <a class="text-link" ${open}>${icon('bookOpen')} Read book</a>
          ${m.url ? '' : `<a class="text-link" href="${esc(address(entry))}" download="${esc(name)}.pdf">${icon('download')} Download</a>`}
        </div>
      </div>
      <div class="volume-actions">
        <button class="tool" data-edit="${m.id}" aria-label="Edit ${esc(m.title)}" ${readOnly?'disabled':''}>${icon('squarePen')} Edit</button>
        <button class="tool danger" data-remove="${m.id}" title="Delete book" aria-label="Delete ${esc(m.title)}" ${readOnly?'disabled':''}>${icon('trash')}</button>
      </div>
    </article>`;
  }
  function render() {
    if (home) {
      $('home-books').hidden = !books.length;
      home.innerHTML = books.slice(0,3).map(row).join('');
      document.dispatchEvent(new CustomEvent('aimo-books',{detail:books.map(b=>b.meta)}));
      return;
    }
    const terms = searchable(search.value.trim()).split(/\s+/);
    const matches = books.filter(({meta:m}) => {
      const text = searchable([m.title,m.author,m.topic,m.description].join(' '));
      return (!filter.value || filter.value === m.topic) && terms.every(w=>text.includes(w));
    });
    $('book-rows').innerHTML = matches.map(row).join('');
    $('book-count').textContent = books.length ? books.length : '';
    $('book-result').textContent = matches.length + (matches.length===1?' book':' books');
    $('blank-shelf').hidden = !!books.length || readOnly;
    $('no-books').hidden = !books.length || !!matches.length;
    document.querySelector('.book-tools').hidden = !books.length;
    $('new').disabled = readOnly;
    $('export').disabled = readOnly || !(books.length || removed);
  }
  function reset() {
    search.value = filter.value = '';
    render();
  }
  function reveal(id) {
    const book = $('book-'+id);
    if (!book) return;
    book.focus({preventScroll:true});
    book.scrollIntoView({block:'nearest'});
    Notebook.animateFeedback(book, 'enter');
  }
  function followHash() {
    const id = location.hash.slice(6);
    if (!location.hash.startsWith('#book-') || !books.some(b=>b.id===id)) return;
    if (!$('book-'+id)) reset();
    reveal(id);
  }
  async function refresh(force=false) {
    const request = ++load;
    const data = await BookStore.list();
    if (request !== load) return;
    const next = JSON.stringify([data.error,data.removed,...data.books.map(b=>b.revision||b.meta.version)]);
    if (!force && signature === next) return;
    const first = signature === undefined;
    signature = next;
    books = data.books;
    readOnly = !!data.error;
    removed = data.removed;
    for (const [version,url] of urls) {
      if (books.some(b=>b.meta.version===version)) continue;
      URL.revokeObjectURL(url);
      urls.delete(version);
    }
    if (!home) {
      $('book-warning').textContent = data.error;
      $('book-warning').hidden = !data.error;
      const previous = filter.value;
      const topics = [...new Set(books.map(b=>b.meta.topic).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
      filter.replaceChildren(new Option('All topics',''),...topics.map(s=>new Option(s,s)));
      if (topics.includes(previous)) filter.value = previous;
      $('book-topics').replaceChildren(...[...new Set([...TOPICS.map(t=>t.name),...topics])].map(s=>new Option(s,s)));
    }
    render();
    if (first && !home) followHash();
  }
  if (!home) {
    $('book-art').innerHTML = [1,3,0].map((i,j) =>
      `<span class="cloth cloth-${i}"><span>${['Algebra','Geometry','Number theory'][j]}</span>${engraving(i)}<i></i></span>`).join('');
    search.oninput = filter.onchange = render;
    $('book-clear').onclick = () => { reset(); search.focus(); };
    window.addEventListener('hashchange',followHash);
  }
  window.addEventListener('storage',event=>{ if (!event.key || event.key===BookStore.key) refresh(); });
  window.addEventListener('pageshow',event=>{ if (event.persisted) refresh(); });
  window.addEventListener('focus',()=>refresh());
  refresh();
  return {refresh,reset,reveal,bytes,get entries(){return books},get removed(){return removed}};
})();

