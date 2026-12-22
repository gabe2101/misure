// "Il gomitolo": un filo che passa da una foto all'altra.
import { unseal } from './vault.js';

const DEMO = {
  steps: [1, 2, 3, 4, 5].map((n) => ({ photo: '', text: `Qui ci va la vostra foto numero ${n}, con la sua dedica.` })),
  finale: 'Buon Natale, amore mio.',
};
const dialog = document.getElementById('surprise');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const YARN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="11" r="8"/><path d="M5 7c6 0 12 4 14 9M4 12c5 0 9 3 10 7M8 4c6 1 11 6 12 10M7 17c1-6 5-11 10-12M10 19c0-5 3-10 9-11M12 19c2 3 5 3 9 2"/></svg>';

const scene = (html) => {
  dialog.innerHTML = `<button class="round close" aria-label="Chiudi">✕</button><div class="scene">${html}</div>`;
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.scrollTop = 0;
};
const knots = (i, total) => `<svg class="thread" viewBox="0 0 300 56" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Tappa ${i + 1} di ${total}">
  <path pathLength="1" d="M5 28C50-4 80 60 130 28S230 0 295 28"/>
  ${Array.from({ length: i + 1 }, (_, k) => `<circle cx="${20 + k * (260 / Math.max(1, total - 1))}" cy="28" r="6"/>`).join('')}</svg>`;

function step(memories, i) {
  const { steps, finale } = memories;
  if (i >= steps.length) return ending(memories, finale);
  const { photo, text } = steps[i];
  scene(`${knots(i, steps.length)}
    <figure class="polaroid" style="margin:0">${photo?.startsWith('data:image/') ? `<img alt="La nostra foto ${i + 1}" src="${esc(photo)}">` : '<div class="placeholder" aria-hidden="true">📷</div>'}<p>${esc(text)}</p></figure>
    <button class="btn btn--prominent btn--block" id="next">${i === steps.length - 1 ? 'Arriva in fondo' : 'Segui il filo'}</button>`);
  dialog.querySelector('#next').onclick = () => step(memories, i + 1);
}

function ending(memories, finale) {
  scene(`<div class="yarn" style="cursor:default">${YARN}</div><h2 class="t-large-title serif">${esc(finale)}</h2>
    <button class="btn btn--prominent btn--block" id="done">Apri le tue misure</button>
    <button class="btn btn--plain" id="again">Rivedi dall’inizio</button>`);
  dialog.querySelector('#done').onclick = () => dialog.close();
  dialog.querySelector('#again').onclick = () => step(memories, 0);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let k = 0; k < 40; k++) {
    const c = document.createElement('span');
    c.className = 'confetti';
    c.textContent = ['💗', '❄️', '🧶', '✨'][k % 4];
    c.style.cssText = `left:${Math.random() * 100}vw;animation-duration:${3 + Math.random() * 3}s;animation-delay:${Math.random()}s`;
    c.onanimationend = () => c.remove();
    dialog.append(c);
  }
}

function ask(blob) {
  scene(`<div class="yarn" style="cursor:default">${YARN}</div>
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
    try { step(await unseal(blob, form.querySelector('input').value), 0); }
    catch { msg.textContent = 'Non è questa, riprova ❤'; button.disabled = false; }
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
  scene(`<h2 class="t-title-1 serif">C’è un filo per te</h2>
    <button class="yarn" aria-label="Srotola il gomitolo">${YARN}</button><p class="t-secondary">Tocca il gomitolo.</p>`);
  dialog.querySelector('.yarn').onclick = () => (blob ? ask(blob) : step(DEMO, 0));
  if (!dialog.open) dialog.showModal();
}

export function firstTime() {
  try {
    if (localStorage.getItem('misure.seen')) return;
    localStorage.setItem('misure.seen', '1');
  } catch { return; }
  openSurprise();
}
