// Storico dei capi: IndexedDB, solo su questo dispositivo.
let dbPromise;
function db() {
  return dbPromise ??= new Promise((ok, ko) => {
    const req = indexedDB.open('misure', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('works', { keyPath: 'id' });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => ko(req.error);
  });
}
async function run(mode, action) {
  const tx = (await db()).transaction('works', mode);
  const req = action(tx.objectStore('works'));
  return new Promise((ok, ko) => {
    tx.oncomplete = () => ok(req?.result);
    tx.onerror = tx.onabort = () => ko(tx.error);
  });
}
export const saveWork = (work) => run('readwrite', (s) => s.put(work));
export const deleteWork = (id) => run('readwrite', (s) => s.delete(id));
export const listWorks = async () => (await run('readonly', (s) => s.getAll())).sort((a, b) => b.date - a.date);
export const exportWorks = async () => new Blob([JSON.stringify({ app: 'misure', works: await listWorks() })], { type: 'application/json' });
export async function importWorks(file) {
  const data = JSON.parse(await file.text());
  const works = data?.app === 'misure' && Array.isArray(data.works) ? data.works : null;
  if (!works || !works.every((w) => w.id && w.name && w.input && w.result)) throw new Error('File non valido');
  for (const w of works) await saveWork(w);
  return works.length;
}

export function shrinkPhoto(file, max = 1600) {
  return new Promise((ok, ko) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Foto non leggibile')); };
    img.src = url;
  });
}
