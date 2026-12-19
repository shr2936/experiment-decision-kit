import {
  compareMeans,
  compareProportions,
  confidenceInterval,
  holmAdjust,
  sampleRatioMismatch,
  type Comparison,
  type Interval,
  type SrmResult,
} from '../stats/compare';
import { quantile } from '../stats/distributions';
import type { Experiment, GuardrailMetric, Metric, Pair, PrimaryMetric } from './types';

export type Call = 'SHIP' | 'ITERATE' | 'STOP';
export type GuardrailStatus = 'passed' | 'harmed' | 'inconclusive';

export type MetricResult<M extends Metric = Metric> = Comparison & { metric: M; ci: Interval };

export type GuardrailResult = MetricResult<GuardrailMetric> & {
  status: GuardrailStatus;
  /** one-sided bounds on the change in the bad direction */
  harm: Interval;
};

interface Verdict {
  call: Call;
  reasons: string[];
  nextStep: string;
}

export interface Analysis extends Verdict {
  srm: SrmResult;
  /** true when the planned duration or sample size has not been reached */
  early: boolean;
  primary: MetricResult<PrimaryMetric>;
  guardrails: GuardrailResult[];
  secondary: (MetricResult & { adjustedP: number })[];
  warnings: string[];
}

/** Below this fraction of the planned users the readout counts as early. */
const SAMPLE_TOLERANCE = 0.95;

function compare<M extends Metric>(metric: M, users: Pair<number>, alpha: number): MetricResult<M> {
  const m: Metric = metric;
  const c =
    m.kind === 'proportion'
      ? compareProportions(m.successes.control, users.control, m.successes.treatment, users.treatment)
      : compareMeans(
          { n: users.control, mean: m.mean.control, sd: m.sd.control },
          { n: users.treatment, mean: m.mean.treatment, sd: m.sd.treatment },
        );
  return { ...c, metric, ci: confidenceInterval(c, alpha) };
}

function judgeGuardrail(result: MetricResult<GuardrailMetric>, alpha: number): GuardrailResult {
  const worse = result.metric.higherIsBetter ? -result.diff : result.diff;
  const half = result.se === 0 ? 0 : quantile(1 - alpha, result.df) * result.se;
  const harm = { low: worse - half, high: worse + half };
  const status: GuardrailStatus =
    harm.high < result.metric.margin ? 'passed' : harm.low > 0 ? 'harmed' : 'inconclusive';
  return { ...result, harm, status };
}

/** Human-readable problems with the input; empty means it can be analysed. */
export function validate(e: Experiment): string[] {
  const errors: string[] = [];
  const need = (ok: boolean, message: string) => {
    if (!ok) errors.push(message);
  };
  const arms = ['control', 'treatment'] as const;
  need(e.alpha > 0 && e.alpha < 0.5, 'Alpha must be between 0 and 0.5.');
  need(e.treatmentShare > 0 && e.treatmentShare < 1, 'Treatment share must be between 0 and 1.');
  need(e.plannedPerArm > 0 && e.plannedDays > 0, 'Planned users and days must be positive.');
  need(e.observedDays >= 0, 'Observed days cannot be negative.');
  for (const arm of arms) {
    need(Number.isInteger(e.users[arm]) && e.users[arm] >= 2, `${arm} users must be a whole number of at least 2.`);
  }
  need(e.primary.mde > 0, 'The primary metric needs a minimum effect above 0.');
  for (const g of e.guardrails) need(g.margin > 0, `Guardrail "${g.name}" needs a margin above 0.`);
  const metrics: Metric[] = [e.primary, ...e.guardrails, ...e.secondary];
  for (const m of metrics) {
    for (const arm of arms) {
      if (m.kind === 'proportion') {
        const x = m.successes[arm];
        need(Number.isInteger(x) && x >= 0 && x <= e.users[arm], `"${m.name}": ${arm} count must be a whole number from 0 to the ${arm} users.`);
      } else {
        need(Number.isFinite(m.mean[arm]) && m.sd[arm] >= 0, `"${m.name}": ${arm} needs a mean and a standard deviation of 0 or more.`);
      }
    }
  }
  return errors;
}

export function analyze(e: Experiment): Analysis {
  const errors = validate(e);
  if (errors.length) throw new Error(errors.join(' '));

  const srm = sampleRatioMismatch(e.users.control, e.users.treatment, e.treatmentShare);
  const early =
    e.observedDays < e.plannedDays ||
    e.users.control + e.users.treatment < SAMPLE_TOLERANCE * 2 * e.plannedPerArm;
  const primary = compare(e.primary, e.users, e.alpha);
  const guardrails = e.guardrails.map((g) => judgeGuardrail(compare(g, e.users, e.alpha), e.alpha));
  const exploratory = e.secondary.map((m) => compare(m, e.users, e.alpha));
  const adjusted = holmAdjust(exploratory.map((s) => s.pValue));
  const secondary = exploratory.map((s, i) => ({ ...s, adjustedP: adjusted[i] }));

  const warnings = [
    'Peeking: these p-values and intervals assume ONE look, at the planned end. Checking repeatedly and stopping at the first p < alpha raises the false-positive rate well above alpha.',
  ];
  if (secondary.length) {
    warnings.push(
      `Multiple comparisons: the ${secondary.length} secondary metric p-values are Holm-adjusted (their intervals are not). They are exploratory and never change the decision.`,
    );
  }
  if (guardrails.length > 1) {
    warnings.push(
      'Guardrails are tested one by one without correction. All must pass to ship, but the chance of at least one false "harmed" flag grows with their number.',
    );
  }
  if (e.observedDays % 7 !== 0) {
    warnings.push('The test did not run in whole weeks, so weekdays are unevenly weighted.');
  }

  return { srm, early, primary, guardrails, secondary, warnings, ...decide(e, srm, early, primary, guardrails) };
}

/** The decision rules; the first match wins. Drawn as a flowchart in the README. */
function decide(
  e: Experiment,
  srm: SrmResult,
  early: boolean,
  primary: Analysis['primary'],
  guardrails: GuardrailResult[],
): Verdict {
  const verdict = (call: Call, nextStep: string, ...reasons: string[]): Verdict => ({ call, reasons, nextStep });
  const named = (status: GuardrailStatus) =>
    guardrails.filter((g) => g.status === status).map((g) => g.metric.name);
  const harmed = named('harmed');
  const unclear = named('inconclusive');
  const { name, higherIsBetter, mde } = primary.metric;
  const sign = higherIsBetter ? 1 : -1;
  const significant = primary.pValue < e.alpha;
  const win = significant && sign * primary.diff > 0;

  if (srm.mismatch) {
    return verdict(
      'ITERATE',
      'Find and fix the cause of the imbalance, then rerun from zero. Do not reuse this data.',
      `Sample ratio mismatch: ${(100 * srm.observedTreatmentShare).toFixed(2)}% of users are in treatment, expected ${(100 * e.treatmentShare).toFixed(2)}%.`,
      'The arms are not comparable, so no metric below can be trusted, however good it looks.',
    );
  }
  if (early) {
    return verdict(
      'ITERATE',
      'Keep the test running to the planned size and duration, then read it once.',
      'The planned duration or sample size has not been reached.',
      ...(harmed.length
        ? [`Already showing harm on ${harmed.join(', ')}: review whether to pause to protect users.`]
        : []),
    );
  }
  if (harmed.length) {
    const reason = `Guardrail harmed: ${harmed.join(', ')}.`;
    return win
      ? verdict('ITERATE', 'Change the design to remove the harm, then test again.', reason, `${name} did improve, so the idea is worth another round.`)
      : verdict('STOP', 'Turn the feature off and write up what was learned.', reason, `${name} shows no gain that could justify it.`);
  }
  if (significant && !win) {
    return verdict('STOP', 'Turn the feature off and investigate why it hurt.', `${name} got significantly worse.`);
  }
  if (win) {
    if (unclear.length) {
      return verdict(
        'ITERATE',
        'Resolve the unclear guardrail with a new, pre-planned test sized for it.',
        `${name} improved.`,
        `Cannot rule out unacceptable harm on: ${unclear.join(', ')}.`,
      );
    }
    return verdict(
      'SHIP',
      'Roll out in stages and keep a holdback group to check the effect persists.',
      `${name} improved significantly and every guardrail is within its margin.`,
      ...(sign * primary.diff < mde
        ? ['The measured effect is smaller than the planned minimum: check it still pays for itself.']
        : []),
    );
  }
  const bestPlausible = sign > 0 ? primary.ci.high : -primary.ci.low;
  return bestPlausible < mde
    ? verdict('STOP', 'Drop this design and try a different approach to the problem.', `No significant effect on ${name}, and the interval rules out the minimum effect worth shipping.`)
    : verdict('ITERATE', 'Plan a new, larger test or a stronger version of the feature. Do not just extend this one.', `No significant effect on ${name}, but a worthwhile effect is still possible.`);
}
