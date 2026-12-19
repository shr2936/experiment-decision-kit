import { chiSquareSf, quantile, twoSidedP } from './distributions';

export interface Comparison {
  control: number;
  treatment: number;
  /** treatment - control, in the metric's own units */
  diff: number;
  /** unpooled standard error of diff, used for every interval */
  se: number;
  /** Infinity means a normal reference distribution */
  df: number;
  pValue: number;
}

export interface Interval {
  low: number;
  high: number;
}

export function confidenceInterval(c: Comparison, alpha: number): Interval {
  const half = c.se === 0 ? 0 : quantile(1 - alpha / 2, c.df) * c.se;
  return { low: c.diff - half, high: c.diff + half };
}

/** Two-proportion z-test: pooled SE for the test, unpooled (Wald) SE for the interval. */
export function compareProportions(x1: number, n1: number, x2: number, n2: number): Comparison {
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const pooled = (x1 + x2) / (n1 + n2);
  const pooledSe = Math.sqrt(pooled * (1 - pooled) * (1 / n1 + 1 / n2));
  return {
    control: p1,
    treatment: p2,
    diff: p2 - p1,
    se: Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2),
    df: Infinity,
    pValue: pooledSe === 0 ? 1 : twoSidedP((p2 - p1) / pooledSe),
  };
}

export interface MeanSummary {
  n: number;
  mean: number;
  sd: number;
}

/** Welch's unequal-variance t-test from summary statistics. */
export function compareMeans(a: MeanSummary, b: MeanSummary): Comparison {
  const va = a.sd ** 2 / a.n;
  const vb = b.sd ** 2 / b.n;
  const se = Math.sqrt(va + vb);
  const df = se === 0 ? Infinity : (va + vb) ** 2 / (va ** 2 / (a.n - 1) + vb ** 2 / (b.n - 1));
  const diff = b.mean - a.mean;
  return {
    control: a.mean,
    treatment: b.mean,
    diff,
    se,
    df,
    pValue: se === 0 ? (diff === 0 ? 1 : 0) : twoSidedP(diff / se, df),
  };
}

/** Much stricter than 0.05: SRM is a data-quality alarm that runs on every experiment. */
export const SRM_ALPHA = 0.001;

export interface SrmResult {
  chiSquare: number;
  pValue: number;
  observedTreatmentShare: number;
  mismatch: boolean;
}

export function sampleRatioMismatch(
  control: number,
  treatment: number,
  expectedTreatmentShare = 0.5,
): SrmResult {
  const total = control + treatment;
  const expected = [total * (1 - expectedTreatmentShare), total * expectedTreatmentShare];
  const chiSquare = [control, treatment].reduce(
    (sum, observed, i) => sum + (observed - expected[i]) ** 2 / expected[i],
    0,
  );
  const pValue = chiSquareSf(chiSquare, 1);
  return {
    chiSquare,
    pValue,
    observedTreatmentShare: treatment / total,
    mismatch: pValue < SRM_ALPHA,
  };
}

/** Holm step-down adjusted p-values, returned in the input order. */
export function holmAdjust(pValues: number[]): number[] {
  const order = pValues.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]);
  const adjusted = new Array<number>(pValues.length);
  let running = 0;
  order.forEach(([p, i], rank) => {
    running = Math.max(running, Math.min(1, (pValues.length - rank) * p));
    adjusted[i] = running;
  });
  return adjusted;
}
