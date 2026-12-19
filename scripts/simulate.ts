// Prints the Monte Carlo results quoted in the README.
import { aaProportion, aaRevenue, coverage, srmFalseAlarms, type Rate } from '../src/stats/simulate';

const report = (label: string, { rate, runs }: Rate) =>
  console.log(`${label.padEnd(52)} ${(100 * rate).toFixed(2).padStart(6)}%  (${runs.toLocaleString('en-US')} runs)`);

report('A/A false positives, proportion z-test (nominal 5%)', aaProportion());
report('A/A false positives, Welch on skewed revenue (5%)', aaRevenue());
report('A/A with 14 peeks, stop at first p < 0.05', aaProportion({ looks: 14, perArm: 2800, runs: 10_000 }));
report('95% interval coverage of a true difference', coverage());
report('SRM alarm on a fair split (nominal 0.1%)', srmFalseAlarms());
