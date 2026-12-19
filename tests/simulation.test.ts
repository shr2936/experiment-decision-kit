import { describe, expect, it } from 'vitest';
import { aaProportion, aaRevenue, coverage, srmFalseAlarms, type Rate } from '../src/stats/simulate';

/** Within 3.3 Monte Carlo standard errors (about 99.9%) of the nominal rate. */
function expectNear({ rate, runs }: Rate, nominal: number) {
  expect(Math.abs(rate - nominal)).toBeLessThan(3.3 * Math.sqrt((nominal * (1 - nominal)) / runs));
}

describe('simulations with a known truth', () => {
  it('A/A proportion test rejects about 5% of the time', () => {
    expectNear(aaProportion(), 0.05);
  });
  it('A/A Welch test holds up on skewed revenue data', () => {
    expectNear(aaRevenue(), 0.05);
  });
  it('95% intervals cover the true difference about 95% of the time', () => {
    expectNear(coverage(), 0.95);
  });
  it('the SRM alarm fires about 0.1% of the time on a fair split', () => {
    expectNear(srmFalseAlarms(), 0.001);
  });
  it('peeking 14 times inflates false positives far above 5%', () => {
    expect(aaProportion({ looks: 14, perArm: 2800, runs: 10_000 }).rate).toBeGreaterThan(0.15);
  });
});
