// Every expected value here comes from SciPy / statsmodels (tests/fixtures/reference.json, written
// by scripts/reference_values.py) or from the published documentation of R.
import { describe, expect, it } from 'vitest';
import { compareMeans, compareProportions, confidenceInterval, holmAdjust, sampleRatioMismatch } from '../src/stats/compare';
import { chiSquareSf, normalCdf, quantile, studentTCdf } from '../src/stats/distributions';
import {
  duration,
  minimumDetectableEffect,
  powerProportions,
  sampleSizeMeans,
  sampleSizeNonInferiority,
  sampleSizeProportions,
} from '../src/stats/power';
import reference from './fixtures/reference.json';

/** Relative closeness, so that a p-value of 1e-20 is held to the same standard as 0.4. */
function close(actual: number, expected: number, tolerance = 1e-8) {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance * Math.abs(expected) + 1e-300);
}

describe('distributions match SciPy', () => {
  it('normal CDF, including the far tail', () => {
    for (const r of reference.normalCdf) close(normalCdf(r.x), r.value);
  });
  it('Student t CDF across degrees of freedom', () => {
    for (const r of reference.studentT) close(studentTCdf(r.x, r.df), r.value);
  });
  it('t quantiles', () => {
    for (const r of reference.tQuantile) close(quantile(r.p, r.df), r.value);
  });
  it('chi-square survival function', () => {
    for (const r of reference.chiSquareSf) close(chiSquareSf(r.x, r.df), r.value);
  });
});

describe('tests and intervals match statsmodels and SciPy', () => {
  it('two-proportion z-test with Wald interval', () => {
    for (const r of reference.proportions) {
      const c = compareProportions(r.x1, r.n1, r.x2, r.n2);
      const ci = confidenceInterval(c, r.alpha);
      close(c.pValue, r.p);
      close(ci.low, r.low);
      close(ci.high, r.high);
    }
  });
  it('Welch t-test with interval', () => {
    for (const r of reference.means) {
      const c = compareMeans({ n: r.n1, mean: r.m1, sd: r.s1 }, { n: r.n2, mean: r.m2, sd: r.s2 });
      const ci = confidenceInterval(c, r.alpha);
      close(c.pValue, r.p);
      close(ci.low, r.low);
      close(ci.high, r.high);
    }
  });
  it('sample ratio mismatch chi-square', () => {
    for (const r of reference.srm) close(sampleRatioMismatch(r.control, r.treatment, r.share).pValue, r.p);
    expect(sampleRatioMismatch(42063, 39889).mismatch).toBe(true);
    expect(sampleRatioMismatch(10123, 9877).mismatch).toBe(false);
  });
  it('Holm adjustment', () => {
    holmAdjust(reference.holm.input).forEach((p, i) => close(p, reference.holm.output[i]));
  });
  it('degenerate inputs do not produce NaN', () => {
    expect(compareProportions(0, 100, 0, 100).pValue).toBe(1);
    expect(compareMeans({ n: 10, mean: 2, sd: 0 }, { n: 10, mean: 2, sd: 0 }).pValue).toBe(1);
  });
});

describe('planning', () => {
  it('proportion sample size matches statsmodels', () => {
    for (const r of reference.sizes) expect(sampleSizeProportions(r.baseline, r.delta, r.alpha, r.power)).toBe(r.n);
  });
  it('matches the published R example: power.prop.test(p1=.50, p2=.75, power=.90) gives n = 76.7', () => {
    expect(sampleSizeProportions(0.5, 0.25, 0.05, 0.9)).toBe(77);
  });
  it('continuous and non-inferiority sizes match statsmodels', () => {
    for (const r of reference.meanSizes) {
      expect(sampleSizeMeans(r.sd, r.delta, r.alpha, r.power)).toBe(r.twoSided);
      expect(sampleSizeNonInferiority(r.sd, r.delta, r.alpha, r.power)).toBe(r.oneSided);
    }
  });
  it('power and minimum detectable effect invert the sample size', () => {
    const n = sampleSizeProportions(0.08, 0.006, 0.05, 0.8);
    expect(powerProportions(0.08, 0.006, n, 0.05)).toBeCloseTo(0.8, 3);
    expect(minimumDetectableEffect(0.08, n, 0.05, 0.8)).toBeCloseTo(0.006, 4);
  });
  it('duration rounds up to whole weeks and adds the outcome window', () => {
    expect(duration(33_187, 6000, 1, 14)).toEqual({ enrolmentDays: 14, readoutDay: 28 });
    expect(duration(21_000, 6000, 1, 0).enrolmentDays).toBe(7);
  });
});
