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
  return {
    sts: Math.max(1, Math.round(exact / m)) * m,
    exact: Math.round(exact),
    widthCm: round1(width),
    unadjustedCm: round1(patternSts * 10 / gauge),
    diffPct: Math.round((gauge / patternGauge - 1) * 100),
  };
}
