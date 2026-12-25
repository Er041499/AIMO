'use strict';

(() => {
  const {$,escape:esc,icon} = Notebook;
  const form = $('book-form'), editor = $('book-dialog'), confirm = $('confirm');
  const file = $('pdf-file'), drop = $('drop-book'), url = $('book-url'), title = $('book-title');
  const save = $('book-save'), accept = $('accept');
  let current, selected, suggested, noticeTimer, busy = false;
  function message(id,text='') {
    $(id).textContent = text;
    $(id).hidden = !text;
  }
  function notice(text) {
    const n = $('notice');
    clearTimeout(noticeTimer);
    n.textContent = text;
    const close = document.createElement('button');
    close.setAttribute('aria-label','Dismiss');
    close.innerHTML = icon('x');
    close.onclick = () => n.hidden = true;
    n.append(close);
    n.hidden = false;
    noticeTimer = setTimeout(()=>n.hidden=true,4800);
  }
  function source() {
    const link = form.elements.source.value === 'link';
    $('file-input').hidden = link;
    $('link-input').hidden = !link;
    url.required = link;
    url.disabled = !link;
    file.disabled = link;
    message('book-error');
  }
  function choose(f) {
    if (f && !/\.pdf$/i.test(f.name)) {
      choose(null);
      message('book-error','Choose a PDF file. For online books, use Web link.');
      file.value = '';
      return;
    }
    selected = f;
    if (f && (!title.value.trim() || title.value === suggested)) {
      suggested = f.name.replace(/\.pdf$/i,'').replace(/_/g,' ').trim().slice(0,180);
      title.value = suggested;
    }
    const keep = current?.meta.file;
    $('pdf-name').textContent = f ? f.name : keep ? 'Current PDF' : 'Choose a PDF';
    $('pdf-size').textContent = f || keep ?
      Books.bytes(f ? f.size : current.meta.bytes) + ' · Choose a different file' : 'or drop it here';
    message('book-error');
  }
  function edit(entry, mode='pdf') {
    current = entry;
    suggested = '';
    form.reset();
    const m = entry?.meta;
    title.value = m?.title || '';
    $('book-author').value = m?.author || '';
    $('book-topic').value = m?.topic || '';
    $('book-description').value = m?.description || '';
    url.value = m?.url || '';
    form.elements.source.value = m ? (m.url?'link':'pdf') : mode;
    choose(null);
    source();
    $('book-heading').textContent = entry ? 'Edit book' : 'Add book';
    save.textContent = entry ? 'Save changes' : 'Add book';
    editor.showModal();
    (entry ? title : mode === 'pdf' ? file : url).focus({preventScroll:true});
    editor.scrollTop = 0;
  }
  $('new').onclick = $('first-pdf').onclick = () => edit(null);
  $('first-url').onclick = () => edit(null,'link');
  $('book-close').onclick = $('book-cancel').onclick = () => editor.close();
  editor.onclose = () => { form.reset(); current = selected = null; };
  form.querySelectorAll('[name="source"]').forEach(radio=>radio.onchange=source);
  file.onchange = () => { if (file.files.length) choose(file.files[0]); };
  drop.ondragover = e => {
    e.preventDefault();
    drop.classList.add('over');
  };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => {
    e.preventDefault();
    drop.classList.remove('over');
    if (busy) return;
    const files = e.dataTransfer.files;
    if (files.length !== 1) {
      choose(null);
      return message('book-error','Drop one PDF at a time.');
    }
    file.value = '';
    choose(files[0]);
  };

  function lock(dialog, state) {
    busy = state;
    dialog.setAttribute('aria-busy',state);
    for (const el of dialog.querySelectorAll('button, input:not(:disabled), textarea, [data-locked]')) {
      if (state) { el.disabled = true; el.dataset.locked = ''; }
      else if (el.hasAttribute('data-locked')) { el.disabled = false; delete el.dataset.locked; }
    }
  }
  editor.oncancel = confirm.oncancel = e => { if (busy) e.preventDefault(); };
  async function isPDF(f) {
    const head = await f.slice(0,12).text();
    const tail = await f.slice(-4096).text();
    return /^%PDF-\d\.\d/.test(head) && tail.includes('%%EOF');
  }
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const link = form.elements.source.value === 'link';
    function fail(text,field) {
      message('book-error',text);
      field.focus();
    }
    const m = {
      id:current?.id || BookStore.uid(), version:BookStore.uid(),
      title:title.value.trim(), author:$('book-author').value.trim(),
      topic:$('book-topic').value.trim(), description:$('book-description').value.trim()
    };
    if (!m.title) return fail('Enter a book title.', title);
    let pdf;
    if (link) {
      m.url = BookStore.webLink(url.value);
      if (!m.url) return fail('Use an https:// link without a username or password.',url);
    } else if (selected) {
      pdf = new Blob([selected],{type:'application/pdf'});
      m.bytes = pdf.size;
      m.file = 'books/'+BookStore.uid()+'.pdf';
    } else if (current?.meta.file) {
      pdf = current.pdf;
      m.bytes = current.meta.bytes;
      m.file = current.meta.file;
    } else return fail('Choose a PDF or switch to Web link.',file);
    const action = current ? 'Book updated.' : 'Book added.';
    const label = save.textContent;
    lock(editor,true);
    save.textContent = 'Saving…';
    try {
      if (!link && selected && !await isPDF(pdf)) throw Error('This file does not look like a complete PDF. Choose another file.');
      await BookStore.change(current,m,pdf);
      await Books.refresh(true);
      Books.reset();
      editor.close();
      Books.reveal(m.id);
      notice(action);
    } catch (err) {
      message('book-error',err.message);
      $('book-error').scrollIntoView({block:'nearest'});
    } finally {
      lock(editor,false);
      save.textContent = label;
    }
  };

  function ask(question,html,label,action,danger=false) {
    $('question').textContent = question;
    $('description').innerHTML = html;
    accept.textContent = label;
    accept.classList.toggle('destructive',danger);
    message('action-error');
    $('cancel').onclick = () => confirm.close();
    accept.onclick = async () => {
      if (busy) return;
      lock(confirm,true);
      accept.textContent = danger ? 'Deleting…' : 'Preparing…';
      try {
        await action();
        confirm.close();
      } catch (err) {
        message('action-error',err.message);
      } finally {
        accept.textContent = label;
        lock(confirm,false);
      }
    };
    confirm.showModal();
  }
  $('book-rows').onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    const entry = Books.entries.find(b=>b.id===(button.dataset.edit||button.dataset.remove));
    if (!entry) return;
    if (button.dataset.edit) return edit(entry);
    const live = BookStore.published.get(entry.id);
    const explanation = live ? 'This hides the book in this browser. Export and publish the updated list to remove it from your site.' :
      'This removes the book from this browser. Keep a copy if you need it later.';
    ask('Delete book?',`<p><b>${esc(entry.meta.title)}</b></p><p>${explanation}</p>`,'Delete book',async()=>{
      await BookStore.change(entry,null);
      await Books.refresh(true);
      notice('Book removed.');
    },true);
  };

  $('export').onclick = () => {
    const entries = Books.entries;
    const options = entries.map(({meta:m},i) => `<label><input type="checkbox" value="${i}" checked>
      <span>${esc(m.title)}<small>${esc([m.author,m.url ? 'Web link' : Books.bytes(m.bytes)].filter(Boolean).join(' · '))}</small></span></label>`).join('');
    ask('Export books',`<p>Select the books to include on your site. Anyone can read them once you publish the files.</p>
      ${options ? '<div class="export-list">'+options+'</div>' : ''}
      <p>Extract the ZIP beside <b>index.html</b>. Replace <b>book-list.js</b> and merge any new PDFs into <b>books/</b>. Keep existing PDFs that are still in use.</p>
      <p>Only selected titles will appear. Remove old PDF files separately if you no longer want them online.</p>`,
      'Download ZIP',async()=>{
        const stale = 'The bookshelf changed in another tab. Close this window and select the books again.';
        if (entries !== Books.entries) throw Error(stale);
        const selected = [...$('description').querySelectorAll('input:checked')].map(input=>entries[Number(input.value)]);
        const list = selected.map(entry=>entry.meta);
        const data = 'const bookList = '+JSON.stringify(list,null,2).replaceAll('<','\\u003c')+';\n';
        const files = [{name:'book-list.js',blob:new Blob([data],{type:'text/javascript'})}];
        const paths = new Set();
        for (const {meta,pdf} of selected) {
          if (!pdf || paths.has(meta.file)) continue;
          files.push({name:meta.file,blob:pdf});
          paths.add(meta.file);
        }
        const zip = await BookZip.create(files);
        // A different tab can edit or remove a PDF while the dialog is open
        // or while its bytes are being read. Don't export that old snapshot.
        const latest = await BookStore.list();
        if (latest.error) throw Error(latest.error);
        if (latest.books.length !== entries.length || latest.books.some(({id,meta,revision},i) =>
            id !== entries[i].id || meta.version !== entries[i].meta.version || revision !== entries[i].revision)) {
          await Books.refresh();
          throw Error(stale);
        }
        const anchor = document.createElement('a');
        anchor.href = URL.createObjectURL(zip);
        anchor.download = 'AIMO-books.zip';
        anchor.click();
        setTimeout(()=>URL.revokeObjectURL(anchor.href),60000);
        notice('Book export prepared.');
      });
  };
  document.addEventListener('keydown',e=>{
    if (editor.open && (e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='s') {
      e.preventDefault();
      if (!busy) form.requestSubmit();
    }
    if (editor.open || confirm.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key==='/' && !e.target.closest('input,select,textarea') && Books.entries.length) {
      e.preventDefault();
      $('book-search').focus();
    }
  });
})();

