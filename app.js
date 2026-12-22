import { parseNum, garment, pattern } from './calc.js';
import * as store from './store.js';
import { openSurprise, firstTime } from './surprise.js';

const $ = (s, root = document) => root.querySelector(s);
const view = $('#view');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (n) => Number(n).toLocaleString('it-IT');
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n));

const TYPES = { maglione: 'Maglione', cardigan: 'Cardigan', maglietta: 'Maglietta', top: 'Top' };
const FITS = { aderente: 'Aderente', classico: 'Classico', morbido: 'Morbido', oversize: 'Oversize' };
const NOTES = {
  maglione: 'Il capo più semplice da portare: l’agio decide se cade morbido o oversize.',
  cardigan: 'Si porta aperto sopra un altro strato, quindi vuole più agio del maglione.',
  maglietta: 'Meno aderente di un top: lascia spazio per muoversi e per il cotone che non cede.',
  top: 'Il più vicino al corpo. Con un filato elastico funziona anche l’agio negativo.',
};

// Valori inseriti (testo grezzo), ricordati tra un'apertura e l'altra.
let saved = {};
try { saved = JSON.parse(localStorage.getItem('misure.form')) || {}; } catch { /* si riparte da zero */ }
const form = { bust: '', arm: '', type: 'maglione', fit: 'classico', gauge: '22', rows: '30', length: '', patternGauge: '', patternSts: '', multiple: '1', ...saved };
const persist = () => { try { localStorage.setItem('misure.form', JSON.stringify(form)); } catch { /* spazio pieno: resta in memoria */ } };

const input = (key, label, unit, hint = '') => `<label class="input"><span>${label}</span><span class="unit">
  <input class="field" name="${key}" inputmode="decimal" autocomplete="off" placeholder="—" value="${esc(form[key])}"><i>${unit}</i></span>${hint && `<small>${hint}</small>`}</label>`;
const stat = (label, value, unit) => `<div class="stat"><span>${label}</span><b>${fmt(value)}</b><small>${unit}</small></div>`;
const numbers = () => Object.fromEntries(['bust', 'arm', 'gauge', 'rows', 'length', 'patternGauge', 'patternSts', 'multiple'].map((k) => [k, parseNum(form[k])]));
const currentGarment = () => garment({ ...numbers(), type: form.type, fit: form.fit });

const stats = (r) => `<div class="stats">
  ${stat('Da avviare', r.sts, 'maglie')}${stat('Davanti e dietro', r.half, 'maglie a metà')}
  ${stat('Giro manica', r.sleeveCm, 'cm')}${stat('Maglie manica', r.sleeveSts, 'maglie')}
  ${r.rowCount ? stat('In altezza', r.rowCount, 'ferri') : ''}</div>`;

const screens = {
  misure: () => `<section class="card">
    <h2 class="t-title-2 serif">Due numeri e basta</h2>
    <p class="t-secondary">Per maglioni, cardigan, magliette e top servono solo il giro del busto e quello del braccio. Prendili una volta, li ritrovi sempre.</p>
    ${input('bust', 'Giro del busto', 'cm', 'Il giro più pieno, all’altezza del petto, metro morbido e non stretto.')}
    ${input('arm', 'Giro del braccio', 'cm', 'Il bicipite, a metà tra spalla e gomito. Serve per la manica.')}
    <p class="status" id="out" role="status"></p>
    <button class="btn btn--prominent btn--block" data-go="calcola">Calcola un capo</button></section>`,

  calcola: () => `<section class="card">
    <h2 class="t-title-2 serif">Che cosa stai facendo</h2>
    <div class="choices">${Object.entries(TYPES).map(([k, v]) => `<button class="choice" data-type="${k}" aria-pressed="${form.type === k}">${v}</button>`).join('')}</div>
    <p class="hint">${NOTES[form.type]}</p>
    <h3 class="t-headline">Come deve cadere</h3>
    <div class="segmented" role="group" aria-label="Vestibilità">${Object.entries(FITS).map(([k, v]) => `<button data-fit="${k}" aria-pressed="${form.fit === k}">${v}</button>`).join('')}</div>
    ${input('gauge', 'Maglie per 10 cm', 'm', 'Contale al centro del campione lavato e asciutto, senza tirare.')}
    <details ${form.length ? 'open' : ''}><summary>Ferri e lunghezza</summary><div class="pair">
      ${input('rows', 'Ferri per 10 cm', 'ferri')}${input('length', 'Lunghezza del capo', 'cm', 'Dal bordo inferiore alla spalla.')}</div></details>
  </section><div id="out" aria-live="polite"></div>
  <section class="card" id="saveBox" hidden>
    <label class="input"><span>Nome del capo</span><input class="field" id="workName" maxlength="60"></label>
    <button class="btn btn--prominent btn--block" id="save">Salva il capo</button>
    <p class="status" id="saveMsg" role="status"></p></section>`,

  schema: () => `<section class="card">
    <h2 class="t-title-2 serif">Adatta uno schema</h2>
    <p class="t-secondary">Lo schema è scritto per un’altra tensione? Qui trovi quante maglie avviare con la tua, tenendo la stessa larghezza.</p>
    <div class="pair">${input('patternGauge', 'Tensione dello schema', 'm', 'Maglie per 10 cm dello schema.')}
    ${input('patternSts', 'Maglie dello schema', 'm', 'Da avviare, o di un pannello.')}
    ${input('gauge', 'La tua tensione', 'm', 'La stessa del calcolo del capo.')}
    ${input('multiple', 'Multiplo del motivo', 'm', 'Facoltativo: se si ripete ogni 8, scrivi 8.')}</div>
  </section><div id="out" aria-live="polite"></div>`,

  capi: () => `<div id="out"></div>`,
};

// Aggiorna solo i risultati, così la tastiera dell'iPhone non si chiude.
function update() {
  const out = $('#out');
  if (tab === 'misure') out.textContent = parseNum(form.bust) && parseNum(form.arm) ? '✓ Misure salvate' : '';
  if (tab === 'calcola') {
    const r = currentGarment();
    $('#saveBox').hidden = !r;
    $('#workName').placeholder = `${TYPES[form.type]} ${form.fit}`;
    out.innerHTML = r ? `<section class="card result">
      <h3 class="t-headline">Il tuo capo: ${TYPES[form.type].toLowerCase()}</h3>
      <p><span class="big">${fmt(r.circ)}</span> cm di circonferenza</p>
      <p class="t-subhead">${signed(r.ease)} cm di agio sul busto. L’intervallo tipico va da ${signed(r.range[0])} a ${signed(r.range[1])} cm.</p>
      ${stats(r)}<p class="t-footnote">Confronta la circonferenza con la misura finita dello schema, non con quella del tuo corpo.</p></section>`
      : `<section class="card"><p>Per il risultato servono busto, braccio e tensione.</p>${parseNum(form.bust) && parseNum(form.arm) ? '' : '<button class="btn btn--tinted" data-go="misure">Inserisci le misure</button>'}</section>`;
  }
  if (tab === 'schema') {
    const r = pattern(numbers());
    out.innerHTML = r ? `<section class="card result">
      <p><span class="big">${fmt(r.sts)}</span> maglie da avviare</p>
      <div class="stats">${stat('Larghezza schema', r.widthCm, 'cm')}${stat('Senza adattare', r.unadjustedCm, 'cm')}
      ${stat('Scarto tensione', r.diffPct, '%')}${stat('Maglie esatte', r.exact, 'maglie')}</div>
      <p class="t-footnote">Vale per conteggi lineari: maglia rasata, coste, pannelli dritti. Scollature e giromanica vanno rivisti a parte.</p></section>`
      : `<section class="card"><p>Servono tensione dello schema, maglie dello schema e la tua tensione.</p></section>`;
  }
}

let works = [];
async function showWorks() {
  try { works = await store.listWorks(); } catch { $('#out').innerHTML = '<section class="card"><p>Non riesco ad aprire lo storico. Chiudi e riapri l’app.</p></section>'; return; }
  if (tab !== 'capi') return;
  const day = (d) => new Date(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  $('#out').innerHTML = `${works.length ? `<div class="works">${works.map((w) => `<button class="card work" data-open="${esc(w.id)}">
      ${w.photo?.startsWith('data:image/') ? `<img class="thumb" alt="" src="${esc(w.photo)}">` : '<span class="thumb" aria-hidden="true">🧶</span>'}
      <span class="grow"><b>${esc(w.name)}</b><br><small class="t-secondary">${day(w.date)} · ${fmt(w.result.sts)} maglie</small></span>
      <span class="badge ${w.done ? '' : 'doing'}">${w.done ? 'Finito' : 'In corso'}</span></button>`).join('')}</div>`
    : '<section class="card empty"><p class="t-title-2">🧶</p><p>Non hai ancora salvato nessun capo. Calcola il primo e salvalo: lo ritrovi qui.</p><button class="btn btn--prominent" data-go="calcola">Calcola il primo</button></section>'}
    <section class="card"><h3 class="t-headline">Copia di sicurezza</h3><p class="hint">Lo storico vive solo su questo telefono. Salva ogni tanto una copia.</p>
    <div class="pair"><button class="btn btn--tinted" id="export">Esporta</button><label class="btn btn--tinted">Importa<input type="file" id="import" accept=".json,application/json" class="visually-hidden"></label></div>
    <p class="status" id="copyMsg" role="status"></p></section>`;
}

function showWork(w) {
  const i = w.input;
  view.innerHTML = `<button class="btn btn--plain" data-go="capi">‹ Tutti i capi</button>
  <section class="card">
    <h2 class="t-title-2 serif">${esc(w.name)}</h2>
    <p class="t-secondary">${TYPES[i.type] ?? ''} ${esc(i.fit)} · busto ${esc(i.bust)} cm · braccio ${esc(i.arm)} cm · tensione ${esc(i.gauge)}</p>
    ${stats(w.result)}
    ${w.photo?.startsWith('data:image/') ? `<img class="photo" alt="Foto del lavoro" src="${esc(w.photo)}">` : ''}
    <label class="btn btn--tinted btn--block">${w.photo ? 'Cambia foto' : 'Aggiungi foto'}<input type="file" id="photo" accept="image/*" class="visually-hidden"></label>
    <label class="input"><span>Note</span><textarea class="field" id="note" placeholder="Filato, colore, dove sei arrivata…">${esc(w.note)}</textarea></label>
    <div class="segmented" role="group" aria-label="Stato"><button data-done="" aria-pressed="${!w.done}">In corso</button><button data-done="1" aria-pressed="${w.done}">Finito</button></div>
    <p class="status" id="workMsg" role="status"></p>
    <button class="btn btn--plain btn--block" id="delete">Elimina il capo</button>
  </section>`;
  const keep = async () => {
    try { await store.saveWork(w); $('#workMsg').textContent = '✓ Salvato'; return true; }
    catch { $('#workMsg').textContent = 'Non sono riuscita a salvare: forse lo spazio è pieno.'; return false; }
  };
  $('#note').onchange = (e) => { w.note = e.target.value; keep(); };
  $('#photo').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try { w.photo = await store.shrinkPhoto(file); } catch { $('#workMsg').textContent = 'Questa foto non si apre, provane un’altra.'; return; }
    if (await keep()) showWork(w);
  };
  view.querySelectorAll('[data-done]').forEach((b) => b.onclick = async () => { w.done = !!b.dataset.done; if (await keep()) showWork(w); });
  $('#delete').onclick = async () => {
    if (!confirm(`Eliminare "${w.name}"? Non si può annullare.`)) return;
    await store.deleteWork(w.id);
    go('capi');
  };
}

let tab = 'misure';
function render() {
  view.innerHTML = screens[tab]();
  view.style.animation = 'none'; view.offsetHeight; view.style.animation = '';
  document.querySelectorAll('.tab').forEach((b) => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (tab === 'capi') showWorks(); else update();
}
function go(next) { tab = next; render(); window.scrollTo(0, 0); }

view.addEventListener('input', (e) => {
  if (!e.target.name) return;
  form[e.target.name] = e.target.value;
  persist(); update();
});

view.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.go) return go(b.dataset.go);
  if (b.dataset.type) { form.type = b.dataset.type; persist(); return render(); }
  if (b.dataset.fit) { form.fit = b.dataset.fit; persist(); return render(); }
  if (b.dataset.open) return showWork(works.find((w) => w.id === b.dataset.open));
  if (b.id === 'save') {
    const result = currentGarment();
    if (!result) return;
    b.disabled = true;
    const { bust, arm, type, fit, gauge, rows, length } = form;
    try {
      await store.saveWork({ id: crypto.randomUUID(), name: $('#workName').value.trim() || $('#workName').placeholder, date: Date.now(), input: { bust, arm, type, fit, gauge, rows, length }, result, note: '', photo: '', done: false });
      $('#saveMsg').textContent = '✓ Salvato nei tuoi capi';
    } catch { $('#saveMsg').textContent = 'Non sono riuscita a salvare. Riprova.'; }
    b.disabled = false;
  }
  if (b.id === 'export') {
    const file = new File([await store.exportWorks()], 'misure-copia.json', { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
});

view.addEventListener('change', async (e) => {
  if (e.target.id !== 'import' || !e.target.files[0]) return;
  try {
    const n = await store.importWorks(e.target.files[0]);
    await showWorks();
    $('#copyMsg').textContent = `✓ Capi importati: ${n}`;
  } catch { $('#copyMsg').textContent = 'Questo file non è una copia di Misure.'; }
});

document.querySelectorAll('.tab').forEach((b) => b.onclick = () => go(b.dataset.tab));
$('#heart').onclick = openSurprise;
render();
firstTime();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
