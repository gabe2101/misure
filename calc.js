// Formule ricavate dall'app originale. Agio: [usato, minimo, massimo] in cm.
export const EASE = {
  maglione: { aderente: [0, -2, 2], classico: [8, 5, 10], morbido: [12, 10, 15], oversize: [22, 15, 30] },
  cardigan: { aderente: [2, 0, 4], classico: [8, 5, 10], morbido: [14, 10, 18], oversize: [24, 18, 30] },
  maglietta: { aderente: [0, -2, 2], classico: [4, 2, 6], morbido: [10, 8, 12], oversize: [16, 14, 20] },
  top: { aderente: [-4, -8, 0], classico: [2, 0, 5], morbido: [8, 5, 12], oversize: [14, 12, 20] },
};
const ARM_EASE = { aderente: 0, classico: 2, morbido: 4, oversize: 6 };

export function parseNum(text) {
  const n = Number(String(text ?? '').trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function garment({ bust, arm, type, fit, gauge, rows, length }) {
  if (!bust || !arm || !gauge) return null;
  const [ease, min, max] = EASE[type][fit];
  const circ = bust + ease;
  const sts = Math.round(circ * gauge / 10);
  const sleeveCm = arm + ARM_EASE[fit];
  return {
    circ, ease, range: [min, max], sts,
    half: 2 * Math.round(sts / 4), // metà, sul numero pari più vicino
    sleeveCm, sleeveSts: Math.round(sleeveCm * gauge / 10),
    rowCount: length && rows ? Math.round(length * rows / 10) : null,
  };
}

export function pattern({ patternGauge, patternSts, gauge, multiple }) {
  if (!patternGauge || !patternSts || !gauge) return null;
  const m = Math.max(1, Math.round(multiple || 1));
  const width = patternSts * 10 / patternGauge;
  const exact = width * gauge / 10;
  const round1 = (n) => Math.round(n * 10) / 10;
  const sts = Math.max(1, Math.round(exact / m)) * m;
  return {
    sts,
    madeCm: round1(sts * 10 / gauge), // quanto viene davvero, dopo l'arrotondamento
    exact: Math.round(exact),
    widthCm: round1(width),
    unadjustedCm: round1(patternSts * 10 / gauge),
    diffPct: Math.round((gauge / patternGauge - 1) * 100),
  };
}

const LONG = { maglione: 'sleeve', cardigan: 'sleeve', maglietta: 'short', top: null };

// Percorso di un nuovo progetto: prima le due misure standard, poi quelle facoltative.
export const required = (type) => (type === 'top' ? ['bust'] : ['bust', 'arm']);
export const optional = (type) => ['neck', 'shoulders', 'length', LONG[type]].filter(Boolean);
export const steps = (type) => ['tipo', ...required(type), ...optional(type), 'calcolo', 'nome'];

// Tabella del Craft Yarn Council, per spessore del filo (0-7): [maglie in 10 cm min, max, mm min, max].
const YARN = {
  ferri: [[33, 40, 1.5, 2.25], [27, 32, 2.25, 3.25], [23, 26, 3.25, 3.75], [21, 24, 3.75, 4.5], [16, 20, 4.5, 5.5], [12, 15, 5.5, 8], [7, 11, 8, 12.75], [5, 6, 12, 15]],
  uncinetto: [[32, 42, 1.4, 2.25], [21, 32, 2.25, 3.25], [16, 20, 3.5, 4.5], [12, 17, 4.5, 5.5], [11, 14, 5.5, 6.5], [8, 11, 6.5, 9], [7, 9, 9, 15], [4, 6, 15, 16]],
};
const ROWS = { ferri: 1.35, uncinetto: 1.15 }; // giri per maglia: rapporto tipico a maglia rasata e maglia bassa

export const needleRange = (tool, yarn) => YARN[tool]?.[yarn]?.slice(2);

// Il campione, se c'è, vince sempre. Altrimenti si stima da filo e ferri: più grossi i ferri, meno maglie.
export function tension(input) {
  const gauge = parseNum(input.gauge), rows = parseNum(input.rows);
  if (gauge) return { gauge, rows, estimated: false };
  const tool = YARN[input.tool] ? input.tool : 'ferri', size = parseNum(input.needle), row = input.yarn && YARN[tool][input.yarn];
  if (!size || !row) return { gauge: null, rows, estimated: false };
  const [min, max, thin, thick] = row;
  const k = Math.min(1, Math.max(0, (size - thin) / (thick - thin)));
  const sts = max - k * (max - min);
  return { gauge: sts, rows: rows || sts * ROWS[tool], estimated: true };
}

// Dal testo inserito al risultato. Il top non ha maniche: il giro braccio non serve.
export function compute(input) {
  const n = Object.fromEntries(['bust', 'arm', 'length'].map((k) => [k, parseNum(input[k])]));
  if (input.type === 'top') n.arm ||= 1;
  return garment({ ...n, ...tension(input), type: input.type, fit: input.fit });
}

// Righe del riepilogo: [nome, cm, quanti, unità]. Spalle, scollo e manica sono conversioni dirette dai cm.
export function summary(input, r) {
  const { gauge, rows } = tension(input);
  const line = (label, key, per, unit) => {
    const cm = parseNum(input[key]);
    return cm && [label, cm, per ? Math.round(cm * per / 10) : null, unit];
  };
  return [
    ['Busto finito', r.circ, r.sts, 'maglie'],
    input.type !== 'top' && ['Giro manica', r.sleeveCm, r.sleeveSts, 'maglie'],
    line('Scollo', 'neck', gauge, 'maglie'),
    line('Spalle', 'shoulders', gauge, 'maglie'),
    line('Lunghezza', 'length', rows, input.tool === 'uncinetto' ? 'righe' : 'ferri'),
    LONG[input.type] && line('Manica', LONG[input.type], rows, input.tool === 'uncinetto' ? 'righe' : 'ferri'),
  ].filter(Boolean);
}
