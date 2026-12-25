'use strict';

// PDFs are normally compressed already. Store the original blobs and compute
// checksums in small chunks so exporting doesn't require a second copy in JS.
const BookZip = (() => {
  const crcTable = Uint32Array.from({length: 256}, (_, byte) => {
    let crc = byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    return crc;
  });

  async function crc32(blob) {
    let crc = 0xffffffff;
    const chunk = 1024 * 1024;
    for (let at = 0; at < blob.size; at += chunk) {
      const bytes = new Uint8Array(await blob.slice(at, at + chunk).arrayBuffer());
      for (let i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function safePart(part) {
    return /^[a-z0-9_-][a-z0-9_.-]*$/i.test(part) && !part.endsWith('.') &&
      !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part);
  }

  function header(central, entry, checksum) {
    const size = central ? 46 : 30;
    const bytes = new Uint8Array(size + entry.path.length);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
    if (central) {
      view.setUint16(4, 20, true);
      view.setUint32(42, entry.offset, true);
    }
    // Both header formats contain the same block, starting at different offsets.
    const start = central ? 6 : 4;
    view.setUint16(start, 20, true);
    view.setUint16(start + 2, 0x0800, true); // UTF-8, no compression
    view.setUint16(start + 8, 0x21, true); // 1980-01-01, the first valid ZIP date
    view.setUint32(start + 10, checksum, true);
    view.setUint32(start + 14, entry.blob.size, true);
    view.setUint32(start + 18, entry.blob.size, true);
    view.setUint16(start + 22, entry.path.length, true);
    bytes.set(entry.path, size);
    return bytes;
  }

  async function create(files) {
    if (!Array.isArray(files) || files.length >= 0xffff) throw Error('Too many files for a ZIP archive.');
    const encoder = new TextEncoder();
    let dataSize = 0, directorySize = 0;
    const paths = [];
    const entries = files.map(({name, blob}) => {
      if (typeof name !== 'string' || name.length > 0xffff || !name.split('/').every(safePart)) {
        throw Error('Invalid file name in the book export.');
      }
      if (!(blob instanceof Blob)) throw Error('A file is missing from the book export.');
      paths.push(name.toLowerCase() + '/');
      const path = encoder.encode(name);
      const offset = dataSize;
      dataSize += 30 + path.length + blob.size;
      directorySize += 46 + path.length;
      if (dataSize + directorySize + 22 >= 0xffffffff) throw Error('This export exceeds the ZIP size limit.');
      return {path, blob, offset};
    });
    // Reject duplicate paths and file/folder conflicts even on case-insensitive disks.
    paths.sort();
    if (paths.some((path, i) => i && path.startsWith(paths[i - 1]))) {
      throw Error('The book export contains conflicting file names.');
    }

    const data = [], directory = [];
    for (const entry of entries) {
      const checksum = await crc32(entry.blob);
      data.push(header(false, entry, checksum), entry.blob);
      directory.push(header(true, entry, checksum));
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, directorySize, true);
    end.setUint32(16, dataSize, true);
    return new Blob([...data, ...directory, end], {type: 'application/zip'});
  }
  return {create};
})();
