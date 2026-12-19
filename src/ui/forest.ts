// One shared axis for every metric: change relative to control. Absolute units differ (pp, $, counts)
// and cannot share an axis. Intervals divide by the control value, treating it as fixed.
import type { Analysis, GuardrailResult, MetricResult } from '../decision/analyze';
import { fmtDiff } from '../decision/format';

const WIDTH = 760;
const LABEL = 250;
const ROW = 40;
const PAD = 16;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** A tick spacing of 1, 2 or 5 times a power of ten giving about four steps per side. */
function niceStep(extent: number): number {
  const raw = extent / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  return power * ([1, 2, 5, 10].find((m) => m * power >= raw) ?? 10);
}

export function forestPlot(a: Analysis): string {
  const rows: { result: MetricResult; role: string; guardrail?: GuardrailResult }[] = [
    { result: a.primary, role: 'primary' },
    ...a.guardrails.map((g) => ({ result: g, role: `guardrail: ${g.status}`, guardrail: g })),
    ...a.secondary.map((s) => ({ result: s, role: 'secondary' })),
  ].filter((r) => r.result.control !== 0);

  // Margin expressed on the plot's signed relative scale (bad direction).
  const limit = (g: GuardrailResult) =>
    ((g.metric.higherIsBetter ? -1 : 1) * g.metric.margin) / Math.abs(g.control);
  const values = rows.flatMap(({ result: r, guardrail }) => [
    r.ci.low / Math.abs(r.control),
    r.ci.high / Math.abs(r.control),
    ...(guardrail ? [limit(guardrail)] : []),
  ]);
  const extent = Math.max(0.01, ...values.map(Math.abs)) * 1.08;
  const x = (v: number) => LABEL + ((v + extent) / (2 * extent)) * (WIDTH - LABEL - PAD);
  const height = rows.length * ROW + 30;
  const step = niceStep(extent);

  let grid = '';
  for (let i = -Math.floor(extent / step); i * step <= extent; i++) {
    const v = i * step;
    grid += `<line class="${i === 0 ? 'zero' : 'grid'}" x1="${x(v)}" x2="${x(v)}" y1="0" y2="${height - 24}"/>
      <text class="tick" x="${x(v)}" y="${height - 8}" text-anchor="middle">${v > 0 ? '+' : ''}${Number((100 * v).toFixed(2))}%</text>`;
  }

  const marks = rows.map(({ result: r, role, guardrail }, i) => {
    const y = i * ROW + ROW / 2;
    const scale = (v: number) => x(v / Math.abs(r.control));
    const state = a.srm.mismatch ? 'invalid' : (guardrail?.status ?? 'plain');
    const tip = `${r.metric.name}: ${fmtDiff(r.metric, r.diff)} (interval ${fmtDiff(r.metric, r.ci.low)} to ${fmtDiff(r.metric, r.ci.high)})`;
    const margin = guardrail
      ? `<line class="margin" x1="${x(limit(guardrail))}" x2="${x(limit(guardrail))}" y1="${y - 13}" y2="${y + 13}"/>`
      : '';
    return `<g class="mark ${state}">
      <title>${escape(tip)}</title>
      <rect x="0" y="${y - ROW / 2}" width="${WIDTH}" height="${ROW}" class="hit"/>
      <text x="0" y="${y - 2}">${escape(r.metric.name)}</text>
      <text x="0" y="${y + 13}" class="role">${role}</text>
      ${margin}
      <line class="ci" x1="${scale(r.ci.low)}" x2="${scale(r.ci.high)}" y1="${y}" y2="${y}"/>
      <circle cx="${scale(r.diff)}" cy="${y}" r="5"/>
    </g>`;
  });

  return `<figure>
    <figcaption>Change relative to control, with confidence intervals. Dashed tick = guardrail limit.${a.srm.mismatch ? ' <strong>Invalid data: sample ratio mismatch.</strong>' : ''}</figcaption>
    <svg viewBox="0 0 ${WIDTH} ${height}" role="img" aria-label="Forest plot of metric changes">${grid}${marks.join('')}</svg>
  </figure>`;
}
