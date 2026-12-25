'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const area = $('reading'), desk = $('desk'), input = $('page-number'), tools = $('tools');
  const pages = $('pages'), thumbs = $('thumbnails');
  const jump = $('page-jump');
  const id = new URL(location.href).searchParams.get('book');
  let pdf, page = 1, shown = 0, mode = 'page', scale = 1, positionKey, notebook;
  let request = 0, painting, textLayer, objectUrl, currentSheet;
  let resumePending = false, savePage = false;
  const scripts = new Map();
  function load(src) {
    if (!scripts.has(src)) scripts.set(src, new Promise((resolve,reject) => {
      const script = document.createElement('script');
      script.onload = resolve;
      script.onerror = () => reject(Error('Reader component unavailable'));
      script.src = src;
      document.head.append(script);
    }));
    return scripts.get(src);
  }

  // The optional PDF.js resources are local. Decode only the requested asset.
  class ReaderData {
    async fetch({filename}) {
      await load('pdfjs-data.js');
      if (!Object.prototype.hasOwnProperty.call(window.aimoPdfData, filename)) throw Error('Missing PDF resource');
      const raw = atob(window.aimoPdfData[filename]);
      return Uint8Array.from(raw,c=>c.charCodeAt(0));
    }
  }

  document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
  function theme(value) {
    const dark = value === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('theme').setAttribute('aria-pressed',dark);
    $('theme').title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    $('theme').innerHTML = icon(dark?'sun':'moon');
  }
  theme(document.documentElement.dataset.theme);
  $('theme').onclick = () => {
    theme(document.documentElement.dataset.theme==='dark'?'light':'dark');
    try { localStorage.setItem('theme',document.documentElement.dataset.theme); } catch {}
  };
  window.addEventListener('storage', event=>{ if(event.key==='theme')theme(event.newValue); });
  if (document.fullscreenEnabled) {
    const full = $('fullscreen');
    full.hidden = false;
    full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch { full.hidden = true; }
    };
    document.addEventListener('fullscreenchange',()=>{
      full.setAttribute('aria-pressed',!!document.fullscreenElement);
      full.title = document.fullscreenElement?'Exit full screen':'Full screen';
    });
  }
  function message(title,detail) {
    desk.hidden = true;
    $('message').hidden = false;
    $('message-title').textContent = title;
    $('detail').textContent = detail;
    $('return-link').hidden = false;
    area.setAttribute('aria-busy','false');
  }
  function webView(src,local=false) {
    $('message').hidden = tools.hidden = true;
    $('external').hidden = false;
    const frame = $('web-book');
    frame.title = $('title').textContent;
    if (local) {
      // A loose file:// copy cannot fetch sibling files. Try the browser's PDF viewer.
      frame.removeAttribute('sandbox');
      $('frame-note').textContent = 'Local PDF preview. If the page stays blank, use Download.';
    }
    frame.src = src;
  }
  function passwordPrompt(update, reason) {
    const panel = $('password'), field = $('passcode');
    $('wrong-password').hidden = reason !== pdfjsLib.PasswordResponses.INCORRECT_PASSWORD;
    field.value = '';
    $('unlock').onsubmit = e => {
      e.preventDefault();
      const value = field.value;
      field.value = '';
      panel.close();
      update(value);
    };
    const stop = () => {
      field.value = '';
      panel.close();
      message('Book locked','Reopen this book from the shelf to try again.');
    };
    $('stop').onclick = stop;
    panel.oncancel = stop;
    panel.showModal();
    field.focus();
  }
  function updateControls() {
    $('prev').disabled = page<=1;
    $('next').disabled = page>=pdf.numPages;
    // Opening the phone keyboard resizes the viewport and redraws the PDF.
    // Keep an in-progress page number until go() or the change handler commits it.
    if (document.activeElement!==input) input.value = page;
    $('count').textContent = pdf.numPages;
    $('line').style.transform = 'scaleX(' + page/pdf.numPages + ')';
    $('scale').textContent = Math.round(scale*100)+'%';
    $('scale').setAttribute('aria-label',$('scale').textContent+' zoom. Reset to 100%');
    $('minus').disabled = scale<=.1;
    $('plus').disabled = scale>=5;
    const label = mode==='width'?'Fit page':'Fit width';
    $('fit').title = label;
    $('fit').setAttribute('aria-label',label);
    $('fit').querySelector('span').textContent = label;
  }
  function pageScale(base) {
    if (mode==='custom') return scale;
    const gap = parseFloat(getComputedStyle(desk).paddingLeft)*2;
    const width = Math.max(1,area.clientWidth-gap-1)/base.width;
    if (mode==='width') return width;
    return Math.min(width, Math.max(1,area.clientHeight-gap-1)/base.height);
  }
  async function draw() {
    const ticket = ++request, n = page;
    notebook?.loading(n);
    painting?.cancel();
    area.setAttribute('aria-busy','true');
    updateControls();
    try {
      const sheet = await pdf.getPage(n);
      if (ticket!==request) return;
      const base = sheet.getViewport({scale:4/3});
      scale = Math.min(5,pageScale(base));
      updateControls();
      const viewport = sheet.getViewport({scale:scale*4/3});
      const w = viewport.width, h = viewport.height;
      // Cap raster memory on phones. Keep the page in CSS pixels, even at high zoom.
      const ratio = Math.min(Math.max(devicePixelRatio,1.5),2.5,Math.sqrt(13000000/(w*h)),8192/w,8192/h);
      const paper = document.createElement('article');
      paper.className = 'sheet';
      paper.setAttribute('aria-label','Page '+n+' of '+pdf.numPages);
      paper.style.width = w+'px'; paper.style.height = h+'px';
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.floor(w*ratio));
      canvas.height = Math.max(1,Math.floor(h*ratio));
      canvas.setAttribute('aria-hidden','true');
      paper.append(canvas);
      painting = sheet.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0],annotationMode:pdfjsLib.AnnotationMode.ENABLE});
      await painting.promise;
      if (ticket!==request) return;
      painting = null;
      const changed = shown!==n;
      const center = (area.scrollLeft+area.clientWidth/2) / area.scrollWidth;
      const above = area.scrollTop / area.scrollHeight;
      const old = desk.querySelector('canvas');
      textLayer?.cancel();
      desk.replaceChildren(paper);
      if (old) old.width = old.height = 0;
      desk.hidden = false;
      $('message').hidden = true;
      area.scrollTop = changed ? 0 : Math.round(above*area.scrollHeight);
      area.scrollLeft = changed ? 0 : Math.round(center*area.scrollWidth-area.clientWidth/2);
      area.setAttribute('aria-busy','false');
      if (changed) {
        $('live').textContent = paper.getAttribute('aria-label');
        if (savePage) {
          if (AimoCloud.user) AimoCloud.write(positionKey,n);
          else try { localStorage.setItem(positionKey,String(n)); } catch {}
          savePage = false;
        }
        if (shown && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
          paper.animate([{opacity:.72},{opacity:1}],{duration:130,easing:'ease-out'});
        }
      }
      const previous = currentSheet;
      currentSheet = sheet;
      shown = n;
      notebook?.display(n,paper);
      if (previous && previous!==sheet) previous.cleanup();
      // Text selection is optional for scanned books or PDFs with damaged fonts.
      try {
        const layer = document.createElement('div');
        layer.className = 'textLayer';
        layer.style.setProperty('--total-scale-factor',viewport.scale*(viewport.userUnit || 1));
        paper.append(layer);
        textLayer = new pdfjsLib.TextLayer({textContentSource:sheet.streamTextContent(),container:layer,viewport});
        await textLayer.render();
      } catch { /* The rendered page remains readable. */ }
    } catch (err) {
      if (ticket!==request || err.name==='RenderingCancelledException') return;
      painting = null;
      message('Page '+n+' couldn’t be displayed','Try another page or download the original PDF.');
    }
  }
  function go(value) {
    if (!pdf) return;
    resumePending = false;
    const next = Number.isSafeInteger(value) ? Math.min(pdf.numPages,Math.max(1,value)) : page;
    input.value = next;
    if (next===page && !desk.hidden) return;
    page = next;
    savePage = true;
    draw();
  }
  function zoom(value) {
    if (!pdf) return;
    mode = 'custom';
    scale = Math.min(5,Math.max(.1,value));
    draw();
  }
  $('prev').onclick = () => go(page-1);
  $('next').onclick = () => go(page+1);
  $('jump').onsubmit = e => { e.preventDefault(); go(Number(input.value)); input.blur(); };
  input.onfocus = () => input.select();
  input.onchange = () => {
    if (/^\d+$/.test(input.value)) go(Number(input.value));
    else input.value = page;
  };
  $('plus').onclick = () => zoom(scale*1.25);
  $('minus').onclick = () => zoom(scale/1.25);
  $('scale').onclick = () => zoom(1);
  $('fit').onclick = () => { mode=mode==='width'?'page':'width'; draw(); };
  let resizeTimer;
  const resize = new ResizeObserver(()=>{
    clearTimeout(resizeTimer);
    if (pdf && shown && mode!=='custom') resizeTimer = setTimeout(draw,130);
  });
  document.addEventListener('keydown',e=>{
    if (!pdf || document.querySelector('dialog:modal') || e.ctrlKey || e.metaKey || e.altKey ||
        e.target.closest('input,textarea,#notebook,#selection-tools')) return;
    const actions = {
      ArrowRight:()=>go(page+1), ArrowLeft:()=>go(page-1),
      Home:()=>go(1), End:()=>go(pdf.numPages), '+':()=>$('plus').click(),
      '=':()=>$('plus').click(), '-':()=>$('minus').click(), '0':()=>zoom(1)
    };
    actions.PageDown = () => area.scrollTop+area.clientHeight>=area.scrollHeight-2
      ? go(page+1) : area.scrollBy(0,Math.floor(area.clientHeight*.9));
    actions.PageUp = () => area.scrollTop<=1
      ? go(page-1) : area.scrollBy(0,-Math.floor(area.clientHeight*.9));
    if (Object.hasOwn(actions,e.key)) { e.preventDefault(); actions[e.key](); }
  });
  let finger;
  area.addEventListener('touchstart',e=>{
    finger = e.touches.length===1 && area.scrollWidth<=area.clientWidth+1 ? e.touches[0] : null;
  },{passive:true});
  area.addEventListener('touchend',e=>{
    if (!finger || !pdf || window.getSelection()?.toString() || window.visualViewport?.scale>1) return;
    const dx=e.changedTouches[0].clientX-finger.clientX, dy=e.changedTouches[0].clientY-finger.clientY;
    finger=null;
    if (Math.abs(dx)>65 && Math.abs(dx)>2*Math.abs(dy)) go(page+(dx<0?1:-1));
  },{passive:true});

  // Only visible thumbnails are rendered, one at a time, even for large textbooks.
  const queue = new Set();
  let thumbnailTask, working=false;
  async function paintThumbnails() {
    if (working) return;
    working=true;
    while (pages.open && queue.size) {
      const cell = queue.values().next().value;
      queue.delete(cell);
      const n=Number(cell.dataset.page);
      let sheet;
      try {
        sheet=await pdf.getPage(n);
        if (!pages.open || !cell.isConnected || !cell.matches('[data-visible]')) continue;
        const base=sheet.getViewport({scale:1});
        const viewport=sheet.getViewport({scale:Math.min(246/base.width,322/base.height)});
        const canvas=document.createElement('canvas');
        canvas.setAttribute('aria-hidden','true');
        canvas.width=Math.ceil(viewport.width); canvas.height=Math.ceil(viewport.height);
        thumbnailTask=sheet.render({canvas,viewport});
        await thumbnailTask.promise;
        if (pages.open && cell.isConnected && cell.hasAttribute('data-visible')) {
          cell.firstElementChild.classList.remove('unavailable');
          cell.firstElementChild.replaceChildren(canvas);
        }
      } catch (error) {
        if (error.name!=='RenderingCancelledException') cell.firstElementChild.classList.add('unavailable');
      }
      finally {
        thumbnailTask=null;
        if (sheet && n!==page) sheet.cleanup();
      }
    }
    working=false;
  }
  const observer=new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) {
      target.toggleAttribute('data-visible',isIntersecting);
      if (isIntersecting && target.isConnected) queue.add(target);
      else {
        queue.delete(target);
        target.firstElementChild.replaceChildren();
      }
    }
    paintThumbnails();
  },{root:thumbs,rootMargin:'100px'});
  $('browse').onclick=()=>{
    jump.value=page;
    jump.setCustomValidity('');
    $('page-total').textContent='of '+pdf.numPages;
    const fragment=document.createDocumentFragment();
    for (let n=1;n<=pdf.numPages;n++) {
      const cell=document.createElement('button');
      cell.dataset.page=n;
      cell.setAttribute('aria-label','Page '+n);
      cell.tabIndex=page===n?0:-1;
      if (page===n) {
        cell.setAttribute('aria-current','page');
        // Keep the on-screen keyboard closed until the jump field is tapped.
        cell.autofocus=true;
      }
      const preview=document.createElement('span');
      preview.className='page-preview';
      const caption=document.createElement('span');
      caption.className='page-caption';
      if (n===page) caption.innerHTML=icon('bookOpen');
      caption.append(String(n));
      cell.append(preview,caption);
      notebook?.decorate(cell,n);
      fragment.append(cell);
    }
    thumbs.replaceChildren(fragment);
    pages.showModal();
    const active=thumbs.children[page-1];
    active.scrollIntoView({block:'center'});
    for (const cell of thumbs.children) observer.observe(cell);
  };
  jump.onfocus=()=>jump.select();
  jump.oninput=()=>jump.setCustomValidity('');
  $('page-finder').onsubmit=e=>{
    e.preventDefault();
    const n=Number(jump.value);
    if (!Number.isInteger(n) || n<1 || n>pdf.numPages) {
      jump.setCustomValidity('Choose a page from 1 to '+pdf.numPages+'.');
      jump.reportValidity();
      return;
    }
    pages.close();
    go(n);
  };
  thumbs.onkeydown=e=>{
    const cell=e.target.closest('button[data-page]');
    if (!cell || e.ctrlKey || e.altKey || e.metaKey) return;
    const columns=getComputedStyle(thumbs).gridTemplateColumns.split(' ').length;
    const n=Number(cell.dataset.page);
    const to={ArrowLeft:n-1,ArrowRight:n+1,ArrowUp:n-columns,ArrowDown:n+columns,Home:1,End:pdf.numPages};
    if (!Object.hasOwn(to,e.key)) return;
    e.preventDefault();
    const target=thumbs.children[Math.min(pdf.numPages,Math.max(1,to[e.key]))-1];
    cell.tabIndex=-1;
    target.tabIndex=0;
    target.focus({preventScroll:true});
    target.scrollIntoView({block:'nearest'});
  };
  thumbs.onclick=e=>{
    const cell=e.target.closest('button[data-page]');
    if (cell) { pages.close(); go(Number(cell.dataset.page)); }
  };
  $('close-pages').onclick=()=>pages.close();
  pages.onclose=()=>{
    if (pages.open) return;
    observer.disconnect();
    queue.clear();
    thumbnailTask?.cancel();
    thumbs.replaceChildren();
  };

  async function openBook() {
    if (!/^[0-9a-f]{24}$/.test(id)) return message('Select a book','Open a title from your bookshelf to start reading.');
    const {books,error}=await BookStore.list(id);
    const book=books.find(entry=>entry.id===id);
    if (!book) return message('Book unavailable',error || 'This title may have been removed or saved in a different browser.');
    const m=book.meta;
    $('shelf').href='books.html#book-'+id;
    document.title=m.title+' · AIMO';
    $('title').textContent=$('title').title=m.title;
    $('byline').textContent=[m.author,m.topic].filter(Boolean).join(' · ');
    $('byline').hidden=!$('byline').textContent;
    if (m.url) {
      $('original').hidden=false;
      $('original').href=m.url;
      if (!new URL(m.url).pathname.toLowerCase().endsWith('.pdf')) return webView(m.url);
    } else {
      const file=$('download');
      file.hidden=false;
      file.href=book.pdf ? (objectUrl=URL.createObjectURL(book.pdf)) : m.file;
      file.download=m.title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').slice(0,130)+'.pdf';
      if (!book.pdf && location.protocol==='file:') return webView(m.file,true);
    }
    try {
      await load('pdfjs.js');
      if (location.protocol==='file:') await load('pdfjs-worker.js');
      else pdfjsLib.GlobalWorkerOptions.workerSrc=new URL('pdfjs-worker.js',location.href).href;
      const source=book.pdf ? {data:new Uint8Array(await book.pdf.arrayBuffer())} :
        {url:new URL(m.url || m.file,location.href).href};
      const task=pdfjsLib.getDocument({...source,BinaryDataFactory:ReaderData,useWorkerFetch:false,
        enableXfa:false,enableWebGPU:false,disableWorkerRendering:true,isEvalSupported:false});
      task.onPassword=passwordPrompt;
      pdf=await task.promise;
      if (!pdf.numPages) throw Error('Empty PDF');
      positionKey=BookStore.key+':page:'+id+':'+(pdf.fingerprints[0]||m.version);
      if(AimoCloud.user){
        positionKey='page-'+id+'-'+(pdf.fingerprints[0]||m.version);
        // Display the cached page immediately. A late reply may restore the
        // position only before the reader starts interacting with the book.
        resumePending=true;
        const stopResume=()=>{resumePending=false;};
        const actions=['pointerdown','keydown','wheel'];
        for (const action of actions) document.addEventListener(action,stopResume,{once:true,passive:true});
        AimoCloud.watch(positionKey).then(()=>{
          for (const action of actions) document.removeEventListener(action,stopResume);
          if (!resumePending) return;
          resumePending=false;
          const saved=AimoCloud.read(positionKey);
          if (Number.isInteger(saved) && saved>=1 && saved<=pdf.numPages && saved!==page) {
            page=saved;
            draw();
          }
        });
        page=AimoCloud.read(positionKey);
      } else try { page=Number(localStorage.getItem(positionKey)); } catch {}
      if (!Number.isInteger(page) || page<1 || page>pdf.numPages) page=1;
      if (typeof createNotebook==='function') {
        notebook=createNotebook({book:positionKey,title:m.title,go});
      }
      tools.hidden=false;
      resize.observe(area);
      await draw();
    } catch {
      if (m.url) return webView(m.url);
      message('Couldn’t open this PDF','Check the file or use Download. For published books, make sure the PDF was uploaded with the book list.');
    }
  }
  window.addEventListener('pagehide',event=>{
    if (!event.persisted && objectUrl) URL.revokeObjectURL(objectUrl);
  });
  openBook().catch(()=>message('Book unavailable','Please return to Books and try again.'));
})();

