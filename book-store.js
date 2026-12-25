'use strict';

// A published shelf is a static manifest. Local edits and PDF bytes live together
// in one IndexedDB record so a failed write never leaves a broken file reference.
const BookStore = (() => {
  const key = 'aimo-books:' + new URL('.', location.href).pathname;
  const published = new Map();
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)),
    x => x.toString(16).padStart(2, '0')).join('');
  const validId = s => typeof s === 'string' && /^[0-9a-f]{24}$/.test(s);
  function webLink(value) {
    if (typeof value !== 'string' || !/^https:\/\//i.test(value.trim())) return '';
    try {
      const url = new URL(value);
      return url.hostname && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }
  function valid(m) {
    return m && validId(m.id) && validId(m.version) &&
      [m.title, m.topic, m.author, m.description].every(v => typeof v === 'string') &&
      m.title.trim() && (m.url ? !m.file && webLink(m.url) === m.url :
        /^books\/[0-9a-f]{24}\.pdf$/.test(m.file) && Number.isSafeInteger(m.bytes) && m.bytes > 0);
  }
  const listing = typeof bookList !== 'undefined' && Array.isArray(bookList) ? bookList : null;
  for (const m of listing || []) if (valid(m)) published.set(m.id, m);

  let connection;
  function open() {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open(key, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('books', {keyPath:'id'});
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); connection = null; };
        resolve(request.result);
      };
    }).catch(e => { connection = null; throw e; });
    return connection;
  }
  async function list(onlyId) {
    let records = [], error = '';
    if (!listing || listing.length !== published.size) {
      error = 'The published book list is missing or invalid. Check book-list.js before exporting.';
    }
    try {
      const db = await open();
      records = await new Promise((resolve,reject) => {
        const request = db.transaction('books').objectStore('books').getAll(onlyId);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } catch {
      error = 'Book storage is unavailable. Allow site storage in this browser to add or edit books.';
    }
    const entries = new Map([...published].map(([id,meta]) => [id,{id,meta}]));
    let removed = 0;
    for (const record of records) {
      if (record.removed) {
        if (entries.delete(record.id)) removed++;
      } else if (valid(record.meta) && record.meta.id === record.id &&
          (!record.pdf || (record.pdf instanceof Blob && record.pdf.type === 'application/pdf' &&
            record.meta.bytes === record.pdf.size))) {
        entries.set(record.id, record);
      } else {
        error = 'A saved book could not be read. Check your browser storage before exporting.';
      }
    }
    const books = [...entries.values()].sort((a,b) => a.meta.title.localeCompare(b.meta.title, undefined, {numeric:true}));
    return {books, removed, error};
  }

  // Check the revision inside the transaction. Two tabs cannot silently replace
  // the same book or resurrect an entry removed while the edit form was open.
  async function change(before, meta, pdf) {
    const id = before?.id || meta.id;
    if (meta && (!valid(meta) || meta.id !== id)) throw Error('Check the book details and try again.');
    const db = await open();
    await new Promise((resolve,reject) => {
      const tx = db.transaction('books','readwrite');
      const store = tx.objectStore('books');
      const get = store.get(id);
      let conflict = false;
      get.onsuccess = () => {
        if (get.result?.revision !== before?.revision) {
          conflict = true;
          tx.abort();
          return;
        }
        if (meta) store.put({id, revision:uid(), meta, pdf});
        else if (published.has(id)) store.put({id, revision:uid(), removed:true});
        else store.delete(id);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(conflict ? Error('This book changed in another tab. Close this window and reopen the book.') :
        Error(tx.error?.name === 'QuotaExceededError' ? 'Not enough browser storage. Free some space or use a web link.' :
          'The book could not be saved. Check browser storage and try again.'));
    });
    try { localStorage.setItem(key,uid()); } catch { /* Focus also refreshes the shelf. */ }
  }
  return {uid, published, webLink, list, change, key};
})();

