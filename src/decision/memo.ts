import { SRM_ALPHA } from '../stats/compare';
import type { Analysis, MetricResult } from './analyze';
import { fmtCount, fmtDiff, fmtP, fmtValue } from './format';
import type { Experiment } from './types';

const row = (r: MetricResult, last: string) =>
  `| ${[
    r.metric.name,
    fmtValue(r.metric, r.control),
    fmtValue(r.metric, r.treatment),
    fmtDiff(r.metric, r.diff),
    `${fmtDiff(r.metric, r.ci.low)} to ${fmtDiff(r.metric, r.ci.high)}`,
    last,
  ].join(' | ')} |`;

/** The readout as Markdown, ready to paste into a ticket or doc. */
export function decisionMemo(e: Experiment, a: Analysis): string {
  const level = Math.round(100 * (1 - e.alpha));
  const header = (last: string) =>
    `| Metric | Control | Treatment | Change | ${level}% CI | ${last} |\n|---|---|---|---|---|---|`;
  const lines = [
    `# Decision memo: ${e.name}`,
    '',
    `## Decision: ${a.call}`,
    '',
    ...a.reasons.map((r) => `- ${r}`),
    '',
    `**Next step:** ${a.nextStep}`,
    '',
    '## Data checks',
    '',
    `- Users: ${fmtCount(e.users.control)} control, ${fmtCount(e.users.treatment)} treatment (planned ${fmtCount(e.plannedPerArm)} per arm).`,
    `- Enrolment: ${e.observedDays} of ${e.plannedDays} planned days.`,
    `- Sample ratio mismatch: ${a.srm.mismatch ? 'FAILED' : 'passed'} (p ${a.srm.pValue < 0.0001 ? '< 0.0001' : `= ${fmtP(a.srm.pValue)}`}, alarm below ${SRM_ALPHA}).`,
    '',
    '## Primary metric',
    '',
    ...(a.srm.mismatch ? ['_Shown for debugging only. Invalid because of the sample ratio mismatch._', ''] : []),
    header('p-value'),
    row(a.primary, fmtP(a.primary.pValue)),
    '',
    `Minimum effect worth shipping: ${fmtDiff(e.primary, e.primary.higherIsBetter ? e.primary.mde : -e.primary.mde)}.`,
  ];
  if (a.guardrails.length) {
    lines.push('', '## Guardrails', '', header('Verdict (limit)'));
    for (const g of a.guardrails) {
      const limit = fmtDiff(g.metric, g.metric.higherIsBetter ? -g.metric.margin : g.metric.margin);
      lines.push(row(g, `${g.status.toUpperCase()} (${limit})`));
    }
  }
  if (a.secondary.length) {
    lines.push('', '## Secondary metrics (exploratory)', '', header('Holm-adjusted p'));
    for (const s of a.secondary) lines.push(row(s, fmtP(s.adjustedP)));
  }
  lines.push('', '## Read before acting', '', ...a.warnings.map((w) => `- ${w}`), '');
  return lines.join('\n');
}
