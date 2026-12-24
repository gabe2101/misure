// Progetti, foto e copie automatiche: IndexedDB, solo su questo dispositivo.
// Niente si cancella subito: progetti e foto eliminati restano 30 giorni con la data in "deleted".
const DAY = 864e5, KEEP_DELETED = 30 * DAY, KEEP_COPIES = 10;
const isImage = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(s);
const readable = (w) => !!(w?.id && w.name && w.input && w.result);

// Fino alla versione 1 la foto era una sola, dentro il progetto.
function split({ photo, ...work }) {
  if (!isImage(photo)) return { work };
  return { work: { ...work, thumb: photo }, photo: { id: `${work.id}-1`, work: work.id, date: work.date, data: photo, thumb: photo } };
}

let dbPromise;
function db() {
  return dbPromise ??= new Promise((ok, ko) => {
    const req = indexedDB.open('misure', 2);
    req.onupgradeneeded = (e) => {
      const d = req.result;
      if (e.oldVersion < 1) d.createObjectStore('works', { keyPath: 'id' });
      const photos = d.createObjectStore('photos', { keyPath: 'id' });
      photos.createIndex('work', 'work');
      d.createObjectStore('copies', { keyPath: 'when' });
      if (e.oldVersion === 1) {
        req.transaction.objectStore('works').openCursor().onsuccess = (ev) => {
          const c = ev.target.result;
          if (!c) return;
          const { work, photo } = split(c.value);
          if (photo) { photos.put(photo); c.update(work); }
          c.continue();
        };
      }
    };
    req.onsuccess = () => { req.result.onclose = () => { dbPromise = null; }; req.result.onversionchange = () => { req.result.close(); dbPromise = null; }; ok(req.result); };
    req.onerror = () => { dbPromise = null; ko(req.error); };
  });
}
// Un'operazione riesce tutta o non cambia niente; "strict" aspetta che sia davvero scritta sul disco.
async function run(names, mode, action) {
  const open = async () => (await db()).transaction(names, mode, { durability: 'strict' });
  let tx;
  try { tx = await open(); } catch { dbPromise = null; tx = await open(); } // iPhone può chiudere il database mentre l'app è in sottofondo
  return new Promise((ok, ko) => {
    let req;
    tx.oncomplete = () => ok(req?.result);
    tx.onerror = tx.onabort = () => ko(tx.error);
    req = action(...names.map((n) => tx.objectStore(n)));
  });
}
const all = (name) => run([name], 'readonly', (s) => s.getAll());

/* ---------- progetti ---------- */
export const saveWork = (work) => { work.updated = Date.now(); return run(['works'], 'readwrite', (s) => s.put(work)); };
export const listWorks = async () => (await all('works')).filter((w) => readable(w) && !w.deleted).sort((a, b) => b.date - a.date);
export const deleteWork = (work) => run(['works'], 'readwrite', (s) => s.put({ ...work, deleted: Date.now() }));

/* ---------- foto ---------- */
export const savePhoto = (photo) => run(['photos'], 'readwrite', (s) => s.put(photo));
export const listPhotos = async (work) => (await run(['photos'], 'readonly', (s) => s.index('work').getAll(work))).filter((p) => !p.deleted).sort((a, b) => a.date - b.date);
export const deletePhoto = (photo) => savePhoto({ ...photo, deleted: Date.now() });
// Foto di un progetto buttato prima di salvarlo. Se il progetto esiste, non si tocca niente.
export const dropDraftPhotos = (work) => run(['works', 'photos'], 'readwrite', (works, photos) => {
  works.count(work).onsuccess = (e) => {
    if (e.target.result) return;
    photos.index('work').openCursor(work).onsuccess = (ev) => { const c = ev.target.result; if (c) { c.delete(); c.continue(); } };
  };
});

/* ---------- eliminati di recente ---------- */
export async function listDeleted() {
  const works = await all('works'), live = new Set(works.filter((w) => !w.deleted).map((w) => w.id));
  const photos = (await all('photos')).filter((p) => p.deleted && live.has(p.work));
  return { works: works.filter((w) => w.deleted && readable(w)), photos };
}
export const restore = (name, id) => run([name], 'readwrite', (s) => {
  s.get(id).onsuccess = (e) => { const x = e.target.result; if (x) { delete x.deleted; if (name === 'works') x.updated = Date.now(); s.put(x); } };
});

/* ---------- copie automatiche: la prima volta che si apre l'app in un giorno, senza foto ---------- */
const stamp = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19); };
export const listCopies = async () => (await all('copies')).sort((a, b) => (a.when < b.when ? 1 : -1));
async function makeCopy() {
  const works = await listWorks();
  if (!works.length) return; // una copia vuota non deve mai prendere il posto di una piena
  const old = (await listCopies()).slice(KEEP_COPIES - 1);
  await run(['copies'], 'readwrite', (s) => { old.forEach((c) => s.delete(c.when)); return s.put({ when: stamp(), works }); });
}
export async function restoreCopy(when) {
  const copy = (await listCopies()).find((c) => c.when === when);
  if (!copy) throw new Error('Copia non trovata');
  await makeCopy(); // prima mette al sicuro com'è adesso
  await run(['works'], 'readwrite', (s) => { copy.works.forEach((w) => s.put({ ...w, updated: Date.now() })); });
}
export async function daily() {
  const limit = Date.now() - KEEP_DELETED;
  const gone = (await all('works')).filter((w) => w.deleted < limit).map((w) => w.id);
  await run(['works', 'photos'], 'readwrite', (works, photos) => {
    gone.forEach((id) => works.delete(id));
    photos.openCursor().onsuccess = (e) => {
      const c = e.target.result;
      if (!c) return;
      if (c.value.deleted < limit || gone.includes(c.value.work)) c.delete();
      c.continue();
    };
  });
  const last = (await listCopies())[0];
  if (last?.when.slice(0, 10) !== stamp().slice(0, 10)) await makeCopy();
}

/* ---------- copia in un file ---------- */
export async function exportWorks() {
  const works = await listWorks(), ids = new Set(works.map((w) => w.id));
  const photos = (await all('photos')).filter((p) => !p.deleted && ids.has(p.work));
  // un pezzo alla volta: con tante foto un testo unico sarebbe troppo grande
  const list = (items) => items.flatMap((x, i) => [i ? ',' : '', JSON.stringify(x)]);
  return new Blob(['{"app":"misure","formato":2,"works":[', ...list(works), '],"photos":[', ...list(photos), ']}'], { type: 'application/json' });
}
// Aggiunge quello che manca. Se un progetto c'è già, resta la versione modificata più di recente.
export async function importWorks(file) {
  const data = JSON.parse(await file.text());
  if (data?.app !== 'misure' || !Array.isArray(data.works) || !data.works.every(readable)) throw new Error('File non valido');
  const parts = data.works.map(split);
  const photos = [...parts.map((p) => p.photo), ...(Array.isArray(data.photos) ? data.photos : [])].filter((p) => p?.id && p.work && isImage(p.data) && isImage(p.thumb));
  await run(['works', 'photos'], 'readwrite', (ws, ps) => {
    parts.forEach(({ work }) => {
      ws.get(work.id).onsuccess = (e) => {
        const here = e.target.result;
        const { deleted, ...best } = here && (here.updated ?? 0) >= (work.updated ?? 0) ? here : work;
        ws.put(best);
      };
    });
    photos.forEach((p) => { ps.get(p.id).onsuccess = (e) => { if (!e.target.result || e.target.result.deleted) { const { deleted, ...clean } = p; ps.put(clean); } }; });
  });
  return parts.length;
}

export function shrinkPhoto(file, max = 1600) {
  return new Promise((ok, ko) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const draw = (side, quality) => {
        const k = Math.min(1, side / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', quality);
      };
      const out = { data: draw(max, 0.82), thumb: draw(360, 0.75) };
      URL.revokeObjectURL(url);
      isImage(out.data) ? ok(out) : ko(new Error('Foto non leggibile'));
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('Foto non leggibile')); };
    img.src = url;
  });
}
