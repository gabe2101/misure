// La sorpresa: un'animazione cifrata (memories.enc.json), che si apre con la parola segreta.
import { unseal } from './vault.js';

const dialog = document.getElementById('surprise');
const YARN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="11" r="8"/><path d="M5 7c6 0 12 4 14 9M4 12c5 0 9 3 10 7M8 4c6 1 11 6 12 10M7 17c1-6 5-11 10-12M10 19c0-5 3-10 9-11M12 19c2 3 5 3 9 2"/></svg>';

const scene = (html) => {
  dialog.innerHTML = `<button class="round close" aria-label="Chiudi">✕</button><div class="scene">${html}</div>`;
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.scrollTop = 0;
};

// Ritocchi alla pagina cifrata, senza doverla sigillare di nuovo.
const TOUCHES = '<style>.finaltext .big{font-size:20px}.finaltext .small{font-size:16px}.continua{background:#b9544c}</style>';

function play(html) {
  dialog.innerHTML = '';
  // isolata: può animarsi, ma non toccare i dati dell'app
  const frame = Object.assign(document.createElement('iframe'), { className: 'regalo', title: 'La tua sorpresa', srcdoc: html + TOUCHES });
  frame.setAttribute('sandbox', 'allow-scripts');
  dialog.append(frame);
  window.onmessage = (e) => {
    if (e.source !== frame.contentWindow) return;
    if (e.data === 'chiudi') dialog.close();
    if (e.data === 'rivedi') play(html);
  };
}
dialog.addEventListener('close', () => { dialog.innerHTML = ''; });

function ask(blob) {
  scene(`<div class="yarn">${YARN}</div>
    <h2 class="t-title-1 serif">La nostra parola segreta</h2>
    <form style="width:100%;display:grid;gap:12px"><input class="field" type="password" aria-label="Parola segreta" autocomplete="off" autocapitalize="none" required>
    <button class="btn btn--prominent btn--block">Apri</button></form><p class="status" role="status"></p>`);
  const form = dialog.querySelector('form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const msg = dialog.querySelector('.status');
    const button = form.querySelector('button');
    button.disabled = true;
    msg.textContent = 'Sto srotolando…';
    try {
      const { html } = await unseal(blob, form.querySelector('input').value);
      if (dialog.open) play(html);
    } catch { msg.textContent = 'Non è questa, riprova ❤'; button.disabled = false; }
  };
}

async function load() {
  try {
    const res = await fetch('memories.enc.json');
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

export async function openSurprise() {
  const blob = await load();
  if (blob) ask(blob);
  else scene(`<div class="yarn">${YARN}</div><h2 class="t-title-1 serif">C’è un filo per te</h2><p class="t-secondary">Non riesco ad aprirlo adesso. Riprova tra poco.</p>`);
  if (!dialog.open) dialog.showModal();
}

// Si apre da sola la prima volta, e solo se la sorpresa c'è davvero.
export async function firstTime() {
  if (navigator.standalone === false) return; // su iPhone parte dall'app nella Home, non da Safari
  try { if (localStorage.getItem('misure.seen')) return; } catch { return; }
  const blob = await load();
  if (!blob) return;
  localStorage.setItem('misure.seen', '1');
  ask(blob);
  dialog.showModal();
}
