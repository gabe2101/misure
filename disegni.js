// Figurini al tratto dei quattro capi, con le quote delle misure.
// Si disegna solo la metà destra (x = 0 al centro) e la si specchia.

const COLLO = 'M0 34 C16 34 29 36 34 42';
const LUNGO = {
  sagoma: `${COLLO} L88 59 C104 64 113 80 118 108 C128 170 141 250 149 310 L147 336 Q135 341 122 340 L120 314 C112 258 100 196 85 146 C81 196 78 262 80 316 L79 341 Q40 345 0 345`,
  cuciture: ['M88 59 C80 86 78 118 85 146', 'M149 310 Q134 317 120 314', 'M80 319 Q40 323 0 323'],
};
const coste = (x0, x1, y0, y1, passo = 4) => Array.from({ length: Math.floor((x1 - x0) / passo) }, (_, i) => `M${x0 + i * passo + 2} ${y0}V${y1}`).join('');
const costeLunghe = coste(0, 78, 324, 343) + 'M124 318L126 338M129 318L131 339M134 319L136 339M139 318L141 338M144 316L145 336';

const CAPI = {
  maglione: {
    ...LUNGO,
    dettagli: ['M34 42 C30 56 18 64 0 64', 'M40 44 C37 63 22 74 0 74'],
    coste: costeLunghe + 'M5 64V74M10 63V73M15 62V71M20 60V69M25 57V66M30 52V60M35 46V52',
  },
  cardigan: {
    ...LUNGO,
    dettagli: ['M34 42 C30 82 18 120 7 152 L7 344', 'M42 45 C38 88 26 126 15 154 L15 344', 'M40 262 L68 264 L68 270 L40 268 Z'],
    coste: costeLunghe,
    centro: [168, 201, 234, 267, 300].map((y) => `<circle cx="0" cy="${y}" r="3.6"/>`).join(''),
  },
  maglietta: {
    sagoma: `${COLLO} L90 59 C106 65 126 94 144 126 L112 146 C104 132 94 126 84 130 C80 168 76 204 77 240 C78 280 82 312 83 340 Q42 345 0 345`,
    cuciture: ['M90 59 C82 80 80 108 84 130'],
    dettagli: ['M34 42 C30 56 18 66 0 66', 'M39 44 C36 62 22 73 0 73'],
    coste: '',
    punti: ['M83 333 Q42 338 0 338', 'M139 118 L108 137'],
  },
  top: {
    sagoma: 'M0 80 C16 79 30 68 34 44 L52 42 C49 88 60 126 84 146 C78 192 68 226 70 258 C72 290 80 310 82 334 Q42 339 0 339',
    cuciture: [],
    dettagli: ['M34 44 C33 82 22 102 0 104', 'M38 44 C38 86 25 108 0 110', 'M48 43 C45 92 57 132 83 152'],
    coste: '',
    punti: ['M81 327 Q42 332 0 332'],
  },
};

// Dove stanno le quote: y spalle, y e mezza larghezza busto, orlo, manica.
const LUNGHE = { spalle: 82, meta: 88, busto: 166, lato: 80, orlo: 343, braccio: [-113, 146, -90, 153], vBraccio: [-152, 136], manica: 'M96 52 C114 58 123 76 128 104 L160 308', vManica: [152, 352] };
const QUOTE = {
  maglione: LUNGHE,
  cardigan: LUNGHE,
  maglietta: { spalle: 86, meta: 90, busto: 156, lato: 79, orlo: 342, braccio: [-124, 94, -101, 122], vBraccio: [-152, 140], manica: 'M97 52 C116 60 134 86 153 121', vManica: [156, 100] },
  top: { spalle: 66, meta: 49, busto: 174, lato: 75, orlo: 336 },
};

const percorsi = (lista, extra = '') => lista.map((d) => `<path d="${d}"${extra}/>`).join('');

// valori: { chiave: testo } — stringa vuota se manca. Senza valori: solo il capo, senza quote.
export function disegno(tipo, valori, scelta) {
  const c = CAPI[tipo], q = QUOTE[tipo];
  const meta = `<path d="${c.sagoma}" fill="#fff" stroke-width="1.5"/>
    <g fill="none">${percorsi(c.cuciture)}${percorsi(c.dettagli)}
    <path d="${c.coste}" stroke-width=".5" opacity=".55"/>${percorsi(c.punti || [], ' stroke-dasharray="2.5 2" stroke-width=".7"')}</g>`;
  const capo = `<g stroke="#2b2226" stroke-linejoin="round" stroke-linecap="round" stroke-width="1">
      <g>${meta}</g><g transform="scale(-1 1)">${meta}</g>
      <g fill="#fff">${c.centro || ''}</g>
    </g>`;
  if (!valori) return `<svg viewBox="-160 25 320 330" aria-hidden="true">${capo}</svg>`;
  const quota = (chiave, nome, linea, x, y, ancora = 'middle') => {
    const v = valori[chiave];
    const sx = ancora === 'start' ? x - 4 : x - 30;
    return `<g class="quota${scelta === chiave ? ' scelta' : ''}" data-m="${chiave}" role="button" tabindex="0" aria-label="${nome}: ${v || 'da inserire'}">
      <path class="filo" d="${linea}"/>
      <rect x="${sx}" y="${y - 18}" width="60" height="40" fill="transparent" stroke="none"/>
      <text x="${x}" y="${y - 3}" text-anchor="${ancora}">${nome}</text>
      <text class="n${v ? '' : ' vuota'}" x="${x}" y="${y + 11}" text-anchor="${ancora}">${v || '+'}</text></g>`;
  };
  const [ax, ay, bx, by] = q.braccio || [];
  const manica = tipo === 'maglietta' ? 'short' : 'sleeve';
  return `<svg viewBox="-180 0 360 380" aria-label="Figurino: ${tipo}">
    ${capo}
    ${quota('neck', 'Scollo', 'M-34 28H34M-34 24v8M34 24v8', 0, 14)}
    ${quota('shoulders', 'Spalle', `M${-q.meta} ${q.spalle}H${q.meta}`, -18, q.spalle + 20)}
    ${quota('bust', 'Busto', `M${-q.lato} ${q.busto}H${q.lato}`, -18, q.busto + 20)}
    ${quota('length', 'Lunghezza', `M44 46V${q.orlo}`, 50, 230, 'start')}
    ${q.manica ? quota(manica, 'Manica', q.manica, ...q.vManica) : ''}
    ${q.braccio ? quota('arm', 'Braccio', `M${ax} ${ay}L${bx} ${by}`, ...q.vBraccio) : ''}
  </svg>`;
}
