import { parseNum, pattern, required, steps, compute, summary, tension, needleRange } from './calc.js';
import * as store from './store.js';
import { openSurprise, firstTime } from './surprise.js';
import { disegno } from './disegni.js';

const $ = (s, root = document) => root.querySelector(s);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (n) => Number(n).toLocaleString('it-IT');
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { value ? localStorage.setItem(key, JSON.stringify(value)) : localStorage.removeItem(key); } catch { /* spazio pieno: resta in memoria */ } };

const TYPES = { maglione: 'Maglione', cardigan: 'Cardigan', maglietta: 'Maglietta', top: 'Top' };
const FITS = { aderente: 'Aderente', classico: 'Classico', morbido: 'Morbido', oversize: 'Oversize' };
const TOOLS = { ferri: 'Ferri', uncinetto: 'Uncinetto' };
const YARNS = ['Sottilissimo (lace)', 'Molto sottile (fingering, calze)', 'Sottile (sport)', 'Medio-sottile (DK)', 'Medio (worsted, aran)', 'Grosso (chunky)', 'Molto grosso (super chunky)', 'Gigante (jumbo)'];
const toolOf = (i) => (TOOLS[i.tool] ? i.tool : 'ferri');
// Ogni misura: [domanda, come si prende].
const MIS = {
  bust: ['Quanto misura il giro del busto?', 'Il giro più pieno, all’altezza del petto, metro morbido e non stretto.'],
  arm: ['Quanto misura il giro del braccio?', 'Il bicipite, a metà tra spalla e gomito.'],
  neck: ['Vuoi mettere lo scollo?', 'Larghezza dell’apertura del collo.'],
  shoulders: ['Vuoi mettere le spalle?', 'Da una punta della spalla all’altra, sulla schiena.'],
  length: ['Vuoi mettere la lunghezza?', 'Dalla spalla fino a dove vuoi che arrivi il bordo.'],
  sleeve: ['Vuoi mettere la manica?', 'Dalla punta della spalla al polso, braccio leggermente piegato.'],
  short: ['Vuoi mettere la manica?', 'Dalla punta della spalla a dove vuoi che finisca.'],
};

// form: campi di "Schema". draft: il progetto che si sta creando, ricordato se l'app si chiude a metà.
const form = { gauge: '', patternGauge: '', patternSts: '', multiple: '', ...read('misure.form') };
let draft = read('misure.bozza');
if (draft && !TYPES[draft.type]) draft = null;
if (draft) draft.id ??= crypto.randomUUID();
const keepDraft = () => write('misure.bozza', draft);

let works = [];
let current = null; // il progetto aperto
let tab = 'progetti'; // progetti | schema | dati | nuovo | scheda
const values = () => (tab === 'nuovo' ? draft : form);

const input = (key, label, unit, hint = '') => `<label class="input"><span>${label}</span><span class="unit">
  <input class="field" name="${key}" inputmode="decimal" autocomplete="off" placeholder="—" value="${esc(values()[key])}"><i>${unit}</i></span>${hint && `<small>${hint}</small>`}</label>`;
const day = (d) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const drawing = (i, chosen) => disegno(i.type, Object.fromEntries(Object.keys(MIS).map((k) => [k, parseNum(i[k]) ? fmt(parseNum(i[k])) : ''])), chosen);

const result = (i, r) => `<p class="riassunto">${tension(i).estimated ? 'circa ' : ''}<b>${fmt(r.sts)}</b> maglie da avviare<br><span>${signed(r.ease)} cm rispetto al busto</span></p>
  <dl class="righe">${summary(i, r).map(([label, cm, n, unit]) => `<div><dt>${label}</dt><dd>${fmt(cm)} cm</dd><dd>${n ? `${fmt(n)} ${unit}` : ''}</dd></div>`).join('')}</dl>${tension(i).estimated ? '<p class="hint">È una stima da filo e ' + toolOf(i) + '. Prima di avviare fai un campione: ognuna lavora più stretto o più morbido.</p>' : ''}`;

/* ---------- Schermate ---------- */

const screens = {
  progetti: () => `<button class="btn btn--prominent btn--block nuovo" data-new>Nuovo progetto</button>
    ${draft ? `<button class="riprendi" data-resume><span>Hai lasciato a metà: <b>${esc(draft.name || TYPES[draft.type])}</b></span><b>Riprendi ›</b></button>` : ''}
    <div id="avviso"></div><div id="out"></div>`,

  dati: () => '<div id="out"></div>',

  schema: () => `<section class="card schema">
    <h2 class="t-title-2 serif">Adatta uno schema</h2>
    <p class="t-secondary">Per avere la stessa larghezza con la tua lana.</p>
    ${input('patternGauge', 'Quante maglie in 10 cm dice lo schema?', 'maglie')}
    ${input('patternSts', 'Quante te ne fa avviare?', 'maglie')}
    ${input('gauge', 'Quante ne vengono a te in 10 cm?', 'maglie')}
    <details ${parseNum(form.multiple) > 1 ? 'open' : ''}><summary>Il motivo si ripete?</summary>
      ${input('multiple', 'Ogni quante maglie?', 'maglie')}</details>
    <details><summary>Vedi un esempio</summary>
      <p class="hint">Lo schema dice 20 maglie in 10 cm e ne fa avviare 100. A te in 10 cm ne vengono 22: avviane 110 e la larghezza resta 50 cm.</p></details>
  </section><div id="out" aria-live="polite"></div>`,

  nuovo: () => {
    const all = steps(draft.type), at = all.indexOf(draft.step);
    return `<div class="passi"><button class="btn btn--plain" data-back>‹ Indietro</button>
      <span class="avanzamento" role="img" aria-label="Passo ${at + 1} di ${all.length}"><i style="width:${(at + 1) / all.length * 100}%"></i></span>
      <button class="btn btn--plain" data-go="progetti">Esci</button></div>
      <form id="passo">${(wizard[draft.step] ?? wizard.misura)()}</form><div id="foto"></div>`;
  },
};

const wizard = {
  tipo: () => `<h2 class="t-title-1 serif">Che cosa vogliamo fare?</h2>
    <div class="capi">${Object.entries(TYPES).map(([k, v]) => `<button type="button" data-type="${k}">${disegno(k)}<span>${v}</span></button>`).join('')}</div>`,

  misura: () => {
    const key = draft.step, must = required(draft.type).includes(key), last = parseNum(works[0]?.input[key]);
    return `<h2 class="t-title-2 serif">${MIS[key][0]}</h2>
      ${input(key, '<span class="visually-hidden">Misura in centimetri</span>', 'cm', MIS[key][1])}
      ${last && !draft[key] ? `<button type="button" class="ultima" data-use="${last}">Come l’ultima volta: ${fmt(last)} cm</button>` : ''}
      <div class="azioni">${must ? '' : '<button type="button" class="btn btn--tinted" data-skip>Salta</button>'}<button class="btn btn--prominent" id="next">Avanti</button></div>
      <div id="figurino"></div>
      ${must ? '' : '<button type="button" class="btn btn--plain btn--block" data-calc>Vai subito al calcolo</button>'}`;
  },

  calcolo: () => `<h2 class="t-title-2 serif">Come lo vuoi?</h2>
    <div class="segmented" role="group" aria-label="Vestibilità">${Object.entries(FITS).map(([k, v]) => `<button type="button" data-fit="${k}" aria-pressed="${draft.fit === k}">${v}</button>`).join('')}</div>
    <div class="segmented" role="group" aria-label="Strumento">${Object.entries(TOOLS).map(([k, v]) => `<button type="button" data-tool="${k}" aria-pressed="${toolOf(draft) === k}">${v}</button>`).join('')}</div>
    <label class="input"><span>Spessore del filo</span><select class="field" name="yarn"><option value="">Scegli…</option>${YARNS.map((v, k) => `<option value="${k}"${draft.yarn === String(k) ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
    ${input('needle', '<span id="needleLabel"></span>', 'mm')}
    <p class="hint" id="consiglio"></p>
    <details ${draft.gauge ? 'open' : ''}><summary>Ho già fatto il campione</summary>
      <div class="pair">${input('gauge', 'Maglie in 10 cm', 'maglie')}${input('rows', 'Ferri in 10 cm', 'ferri')}</div>
      <p class="hint">Se lo compili, il conto è preciso e non più stimato.</p></details>
    <div id="out" aria-live="polite"></div>
    <button class="btn btn--prominent btn--block" id="next">Avanti</button>`,

  nome: () => `<h2 class="t-title-2 serif">Come lo chiamiamo?</h2>
    <label class="input"><span class="visually-hidden">Nome del progetto</span><input class="field" name="name" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="${TYPES[draft.type]} ${draft.fit}" value="${esc(draft.name)}"></label>
    <button class="btn btn--prominent btn--block" id="next">Salva il progetto</button>
    <p class="status" id="saveMsg" role="status"></p>
    <div id="figurino"></div><div id="out"></div>`,
};

// Aggiorna solo i risultati, così la tastiera del telefono non si chiude.
function update() {
  const out = $('#out');
  if (tab === 'nuovo' && draft.step !== 'tipo') {
    const r = compute(draft);
    if ($('#consiglio')) {
      const range = draft.yarn && needleRange(toolOf(draft), draft.yarn);
      $('#needleLabel').textContent = `Misura ${toolOf(draft) === 'ferri' ? 'dei ferri' : 'dell’uncinetto'}`;
      $('#consiglio').textContent = range ? `Di solito con questo filo: da ${fmt(range[0])} a ${fmt(range[1])} mm.` : 'Lo spessore è scritto sull’etichetta del gomitolo.';
    }
    if ($('#figurino')) $('#figurino').innerHTML = drawing(draft, draft.step);
    if (out) out.innerHTML = r ? result(draft, r) : '<p class="riassunto"><span>Scegli il filo e scrivi la misura: ti dico quante maglie avviare.</span></p>';
    $('#next').disabled = MIS[draft.step] ? !parseNum(draft[draft.step]) : !r;
  }
  if (tab === 'schema') {
    const r = pattern(Object.fromEntries(['patternGauge', 'patternSts', 'gauge', 'multiple'].map((k) => [k, parseNum(form[k])])));
    out.innerHTML = r ? `<section class="card result schema">
      <p class="riassunto">Avvia <b>${fmt(r.sts)}</b> maglie<br><span>${r.madeCm === r.widthCm ? `Verrà largo ${fmt(r.madeCm)} cm, come nello schema.` : `Verrà largo ${fmt(r.madeCm)} cm. Nello schema ${fmt(r.widthCm)} cm.`}</span></p>
      <details><summary>Buono a sapersi</summary>
        <p class="hint">${r.unadjustedCm === r.widthCm ? '' : `Avviando ${fmt(parseNum(form.patternSts))} maglie verrebbe ${fmt(r.unadjustedCm)} cm. `}Il conto vale per i pezzi dritti: scollo e giromanica si adattano a parte.</p></details></section>` : '';
  }
}

async function showWorks() {
  try { works = await store.listWorks(); } catch { $('#out').innerHTML = '<p>Non riesco ad aprire i progetti. Chiudi e riapri l’app.</p>'; return; }
  if (tab !== 'progetti') return;
  $('#avviso').innerHTML = notice();
  $('#out').innerHTML = `<h2 class="t-title-2 serif">I tuoi progetti</h2>
    ${works.length ? `<div class="works">${works.map((w) => `<button class="work" data-open="${esc(w.id)}">
      ${w.thumb?.startsWith('data:image/') ? `<img class="thumb" alt="" src="${esc(w.thumb)}">` : `<span class="thumb capo" aria-hidden="true">${TYPES[w.input.type] ? disegno(w.input.type) : ''}</span>`}
      <span class="grow"><b>${esc(w.name)}</b><br><small class="t-secondary">${day(w.date)} · ${fmt(w.result.sts)} maglie</small></span>
      <span class="badge ${w.done ? '' : 'doing'}">${w.done ? 'Finito' : 'In corso'}</span></button>`).join('')}</div>`
    : '<p class="t-secondary vuoto">Qui ritrovi i capi che salvi.</p>'}
`;
}

/* ---------- I tuoi dati ---------- */

const lastCopy = () => read('misure.copia') ?? 0;
// Su iPhone la pagina aperta in Safari e l'app nella Home hanno memorie separate, e quella di Safari può essere svuotata.
function notice() {
  if (navigator.standalone === false) return '<p class="avviso">Prima di iniziare aggiungi Misure alla schermata Home (Condividi › Aggiungi alla schermata Home) e usala da lì: in Safari i progetti possono sparire.</p>';
  const last = lastCopy(), changed = works.some((w) => (w.updated ?? w.date) > last);
  if (!works.length || !changed || Date.now() - last < 14 * 864e5) return '';
  return `<button class="riprendi" data-go="dati"><span>${last ? `Ultima copia fuori dal telefono: ${day(last)}` : 'I tuoi progetti sono solo su questo telefono'}</span><b>Salva copia ›</b></button>`;
}

async function showData(message = '') {
  let copies, bin, safe;
  try { [copies, bin, safe] = await Promise.all([store.listCopies(), store.listDeleted(), navigator.storage?.persisted?.() ?? false]); }
  catch { $('#out').innerHTML = '<p>Non riesco ad aprire i dati. Chiudi e riapri l’app.</p>'; return; }
  if (tab !== 'dati') return;
  const row = (icon, title, sub, name, value) => `<div class="work">${icon}<span class="grow"><b>${title}</b><br><small class="t-secondary">${sub}</small></span><button class="ultima" data-${name}="${esc(value)}">Ripristina</button></div>`;
  const left = (d) => { const n = Math.max(1, Math.ceil(30 - (Date.now() - d) / 864e5)); return n === 1 ? 'ancora 1 giorno' : `ancora ${n} giorni`; };
  $('#out').innerHTML = `<h2 class="t-title-1 serif">I tuoi dati</h2>
    <p class="t-secondary">${safe ? '✓ Il telefono sa che non deve cancellarli da solo.' : 'Il telefono non ha ancora garantito di conservarli: tieni sempre una copia fuori.'}</p>
    <h3 class="t-headline">Copia fuori dal telefono</h3>
    <p class="hint">Un file con progetti e foto, da tenere su iCloud, Drive o in chat. È quello che ti salva se il telefono si rompe o si perde. ${lastCopy() ? `Ultima: ${day(lastCopy())}.` : 'Non ne hai ancora fatta una.'}</p>
    <button class="btn btn--prominent btn--block" id="export">Salva una copia</button>
    <label class="btn btn--tinted btn--block">Rimetti i progetti da una copia<input type="file" id="import" class="visually-hidden"></label>
    <p class="status" id="copyMsg" role="status">${message}</p>
    <h3 class="t-headline">Copie automatiche</h3>
    <p class="hint">Una al giorno, sul telefono, senza foto. Servono se cambi qualcosa per sbaglio.</p>
    ${copies.map((c) => row('', `${day(c.when)}, ${c.when.slice(11, 16)}`, c.works.length === 1 ? '1 progetto' : `${c.works.length} progetti`, 'copy', c.when)).join('') || '<p class="t-secondary">La prima arriva domani.</p>'}
    <h3 class="t-headline">Eliminati di recente</h3>
    ${bin.works.map((w) => row('', esc(w.name), left(w.deleted), 'undelete', w.id)).join('')}${bin.photos.map((p) => row(`<img class="thumb" alt="" src="${esc(p.thumb)}">`, 'Foto', left(p.deleted), 'unphoto', p.id)).join('')}
    ${bin.works.length + bin.photos.length ? '' : '<p class="t-secondary">Niente. Quello che elimini resta qui 30 giorni.</p>'}`;
}

let ready = null; // copia già pronta, se il telefono chiede un secondo tocco
async function exportCopy() {
  const msg = $('#copyMsg');
  msg.textContent = 'Preparo la copia…';
  try {
    const now = Date.now();
    ready ??= { now, file: new File([await store.exportWorks()], `misure-${new Date().toLocaleDateString('sv')}.json`, { type: 'application/json' }) };
    const { file } = ready;
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    write('misure.copia', ready.now);
    ready = null;
    showData('✓ Copia creata: controlla di averla messa al sicuro');
  } catch (e) {
    if (e.name === 'NotAllowedError' && ready) { msg.textContent = 'Copia pronta: tocca di nuovo “Salva una copia”.'; return; }
    ready = null;
    msg.textContent = e.name === 'AbortError' ? 'Copia non salvata.' : 'Non sono riuscita a creare la copia. Riprova.';
  }
}

/* ---------- Foto del progetto: in ogni passo e nella scheda ---------- */

let photos = [];
const owner = () => (tab === 'nuovo' ? draft?.id : tab === 'scheda' ? current?.id : null);
async function showPhotos(message = '') {
  const id = owner(), box = $('#foto');
  if (!id || !box) return;
  let list;
  try { list = await store.listPhotos(id); } catch { return; }
  if (owner() !== id || !box.isConnected) return;
  photos = list;
  box.innerHTML = `<h3 class="t-headline">Foto</h3><div class="foto">${photos.map((p) => `<button type="button" data-photo="${esc(p.id)}" aria-label="Foto del ${day(p.date)}"><img alt="" src="${esc(p.thumb)}"></button>`).join('')}
    <label class="aggiungi"><span aria-hidden="true">+</span>Foto<input type="file" id="addPhoto" accept="image/*" multiple class="visually-hidden"></label></div><p class="status" id="photoMsg" role="status">${message}</p>`;
}
// L'ultima foto fa da copertina nell'elenco.
async function cover(work) {
  const last = (await store.listPhotos(work.id)).at(-1);
  work.thumb = last?.thumb ?? '';
  await store.saveWork(work);
}
async function addPhotos(files) {
  const id = owner(), work = tab === 'scheda' ? current : null;
  $('#photoMsg').textContent = 'Salvo…';
  let saved = 0, unreadable = 0, full = false;
  for (const file of files) {
    let picture;
    try { picture = await store.shrinkPhoto(file); } catch { unreadable++; continue; }
    try { await store.savePhoto({ id: crypto.randomUUID(), work: id, date: Date.now(), ...picture }); saved++; } catch { full = true; break; }
  }
  if (saved && !work && draft?.id === id) { draft.photos = true; keepDraft(); }
  if (saved && work) await cover(work).catch(() => { full = true; });
  showPhotos(full ? 'Non tutte salvate: forse la memoria del telefono è piena.' : unreadable ? `${unreadable === 1 ? 'Una foto non si apre' : `${unreadable} foto non si aprono`}, le altre sono salve.` : '✓ Salvato');
}
const viewer = document.body.appendChild(Object.assign(document.createElement('dialog'), { id: 'fotoGrande' }));
function openPhoto(p) {
  viewer.innerHTML = `<img alt="Foto del ${day(p.date)}" src="${esc(p.data)}"><p>${day(p.date)}</p>
    <div class="azioni"><button class="btn btn--tinted" id="removePhoto">Elimina</button><button class="btn btn--prominent" id="closePhoto" autofocus>Chiudi</button></div>`;
  $('#closePhoto').onclick = () => viewer.close();
  $('#removePhoto').onclick = async () => {
    try { await store.deletePhoto(p); if (tab === 'scheda') await cover(current); } catch { return; }
    viewer.close();
    showPhotos(tab === 'scheda' ? 'Foto eliminata. La ritrovi per 30 giorni in Dati.' : 'Foto eliminata.');
  };
  viewer.showModal();
}

/* ---------- Scheda di un progetto ---------- */

function showWork(w, message = '') {
  tab = 'scheda';
  current = w;
  frame();
  const i = w.input;
  view.innerHTML = `<button class="btn btn--plain scheda-indietro" data-go="progetti">‹ Progetti</button>
  <h2 class="t-title-1 serif">${esc(w.name)}</h2>
  <p class="t-secondary">${[TYPES[i.type], i.fit, i.gauge && `${i.gauge} maglie in 10 cm`, YARNS[i.yarn || -1] && `filo ${YARNS[i.yarn].toLowerCase()}`, i.needle && `${toolOf(i)} ${i.needle} mm`].filter(Boolean).map(esc).join(' · ')}</p>
  ${TYPES[i.type] ? `<div id="figurino" class="fermo">${drawing(i)}</div>${result(i, w.result)}
  <button class="btn btn--tinted btn--block" id="edit">Modifica misure e calcolo</button>` : ''}
  <div class="scheda">
    <div id="foto"></div>
    <label class="input"><span>Note</span><textarea class="field" id="note" placeholder="Filato, colore, dove sei arrivata…">${esc(w.note)}</textarea></label>
    <div class="segmented" role="group" aria-label="Stato"><button data-done="" aria-pressed="${!w.done}">In corso</button><button data-done="1" aria-pressed="${w.done}">Finito</button></div>
    <p class="status" id="workMsg" role="status">${message}</p>
    <button class="btn btn--plain btn--block" id="delete">Elimina il progetto</button>
  </div>`;
  const keep = async () => {
    let ok = true;
    try { await store.saveWork(w); } catch { ok = false; }
    const msg = $('#workMsg');
    if (msg && current === w) msg.textContent = ok ? '✓ Salvato' : 'Non sono riuscita a salvare: forse lo spazio è pieno.';
    return ok;
  };
  $('#edit')?.addEventListener('click', () => start({ ...i, id: w.id, name: w.name, step: 'bust' }));
  showPhotos();
  // salva mentre scrive, non solo quando esce dal campo
  let timer;
  $('#note').oninput = (e) => { w.note = e.target.value; clearTimeout(timer); timer = setTimeout(keep, 400); };
  $('#note').onchange = () => { clearTimeout(timer); keep(); };
  view.querySelectorAll('[data-done]').forEach((b) => b.onclick = async () => { w.done = !!b.dataset.done; if (await keep()) showWork(w, '✓ Salvato'); });
  $('#delete').onclick = async () => {
    if (!confirm(`Eliminare "${w.name}"? Lo ritrovi per 30 giorni in Dati.`)) return;
    clearTimeout(timer);
    try { await store.deleteWork(w); } catch { $('#workMsg').textContent = 'Non sono riuscita a eliminarlo. Riprova.'; return; }
    if (draft?.id === w.id) { draft = null; keepDraft(); }
    go('progetti');
  };
}

/* ---------- Nuovo progetto, un passo alla volta ---------- */

function start(from) {
  if (draft) {
    if (!confirm('Hai un progetto lasciato a metà. Butto quello, con le sue foto, e ne apro un altro?')) return;
    if (draft.id !== from?.id) store.dropDraftPhotos(draft.id).catch(() => {});
  }
  draft = { id: crypto.randomUUID(), type: 'maglione', fit: 'classico', step: 'tipo', ...from };
  if (from) keepDraft();
  go('nuovo');
}

let typing = false; // tastiera aperta: la tengo aperta anche nel passo dopo
function toStep(step) {
  draft.step = step;
  keepDraft();
  go('nuovo');
  if (typing && MIS[step]) $('#passo .field').focus({ preventScroll: true });
  if (!MIS[step]) typing = false;
}
function move(by) {
  const all = steps(draft.type), next = all[all.indexOf(draft.step) + by];
  if (next) return toStep(next);
  if (!parseNum(draft.bust) && !draft.photos) { draft = null; keepDraft(); } // scelto solo il capo: niente da riprendere
  go('progetti');
}

async function save() {
  const { id, name, step, photos: _, ...data } = draft;
  let w;
  $('#next').disabled = true;
  try {
    // dal database, non dall'elenco in memoria: può mancare l'ultima nota
    const old = (await store.listWorks()).find((x) => x.id === id);
    w = { note: '', done: false, date: Date.now(), ...old, id, name: name?.trim() || `${TYPES[data.type]} ${data.fit}`, input: data, result: compute(data) };
    await cover(w);
  } catch { $('#saveMsg').textContent = 'Non sono riuscita a salvare. Riprova.'; $('#next').disabled = false; return; }
  navigator.storage?.persist?.();
  draft = null;
  keepDraft();
  window.scrollTo(0, 0);
  showWork(w, '✓ Salvato');
}

/* ---------- Navigazione ---------- */

function frame() {
  document.body.classList.toggle('guida', tab === 'nuovo');
  document.querySelectorAll('.tab').forEach((b) => b.dataset.tab === (tab === 'schema' || tab === 'dati' ? tab : 'progetti') ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  // così il tasto indietro del telefono torna al passo prima invece di chiudere l'app
  if (tab !== 'progetti' && !history.state?.dentro) history.pushState({ dentro: true }, '');
}
function render() {
  frame();
  view.innerHTML = screens[tab]();
  view.style.animation = 'none'; view.offsetHeight; view.style.animation = '';
  if (tab === 'progetti') showWorks(); else if (tab === 'dati') showData(); else update();
  showPhotos();
}
function go(next) { ready = null; tab = next; render(); window.scrollTo(0, 0); }
window.addEventListener('popstate', () => { if (tab === 'nuovo') move(-1); else if (tab !== 'progetti') go('progetti'); });

view.addEventListener('input', (e) => {
  if (!e.target.name) return;
  values()[e.target.name] = e.target.value;
  if (tab === 'nuovo') keepDraft(); else write('misure.form', form);
  update();
});
view.addEventListener('focusin', (e) => { if (e.target.matches('#passo .field')) typing = true; });

view.addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('#next')?.disabled !== false) return;
  if (draft.step === 'nome') save(); else move(1);
});

// Tocco su una misura del disegno: si va a quel passo, dopo le due standard.
function choose(key) {
  if (tab !== 'nuovo' || !steps(draft.type).includes(key)) return;
  const must = required(draft.type);
  toStep(must.includes(key) ? key : must.find((k) => !parseNum(draft[k])) ?? key);
}

view.addEventListener('click', async (e) => {
  const q = e.target.closest('[data-m]');
  if (q) return choose(q.dataset.m);
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.go) return go(d.go);
  if ('new' in d) return start();
  if ('resume' in d) return go('nuovo');
  if ('back' in d) return move(-1);
  if ('skip' in d) { draft[draft.step] = ''; return move(1); }
  if ('calc' in d) return toStep('calcolo');
  if (d.use) { draft[draft.step] = d.use; return move(1); }
  if (d.type) { draft.type = d.type; return move(1); }
  if (d.fit || d.tool) {
    const key = d.fit ? 'fit' : 'tool';
    draft[key] = d[key];
    keepDraft();
    view.querySelectorAll(`[data-${key}]`).forEach((x) => x.setAttribute('aria-pressed', x === b));
    return update();
  }
  if (d.open) { window.scrollTo(0, 0); return showWork(works.find((w) => w.id === d.open)); }
  if (d.photo) return openPhoto(photos.find((p) => p.id === d.photo));
  if (b.id === 'export') return exportCopy();
  try {
    if (d.undelete) { await store.restore('works', d.undelete); showData('✓ Progetto ripristinato'); }
    if (d.unphoto) { await store.restore('photos', d.unphoto); showData('✓ Foto ripristinata'); }
    if (d.copy && confirm('I progetti tornano com’erano in questa copia. Quelli creati dopo restano. Continuo?')) { await store.restoreCopy(d.copy); showData('✓ Copia ripristinata'); }
  } catch { $('#copyMsg').textContent = 'Non sono riuscita a ripristinare. Riprova.'; }
});

view.addEventListener('keydown', (e) => {
  const q = e.target.closest('[data-m]');
  if (q && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(q.dataset.m); }
});

view.addEventListener('change', async (e) => {
  if (e.target.id === 'addPhoto' && e.target.files.length) return addPhotos([...e.target.files]);
  if (e.target.id !== 'import' || !e.target.files[0]) return;
  try {
    const n = await store.importWorks(e.target.files[0]);
    showData(n === 1 ? '✓ 1 progetto riportato' : `✓ ${n} progetti riportati`);
  } catch (err) { $('#copyMsg').textContent = err instanceof SyntaxError || err.message === 'File non valido' ? 'Questo file non è una copia di Misure.' : 'Non sono riuscita a rimettere i progetti. Riprova.'; }
});

document.querySelectorAll('.tab').forEach((b) => b.onclick = () => go(b.dataset.tab));
$('#heart').onclick = openSurprise;
store.daily().catch(() => {}).then(render); // copia del giorno prima di ogni modifica
firstTime();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
