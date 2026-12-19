import type { Metric } from './types';

export const fmtP = (p: number) => (p < 0.0001 ? '<0.0001' : p.toFixed(4));

export const fmtCount = (n: number) => n.toLocaleString('en-US');

export const fmtValue = (m: Metric, v: number) =>
  m.kind === 'proportion' ? `${(100 * v).toFixed(2)}%` : v.toFixed(2);

/** Signed absolute change; percentage points for proportions. */
export function fmtDiff(m: Metric, v: number): string {
  const sign = v > 0 ? '+' : '';
  return m.kind === 'proportion' ? `${sign}${(100 * v).toFixed(2)} pp` : `${sign}${v.toFixed(2)}`;
}
