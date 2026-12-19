// Monte Carlo checks: run many experiments where the truth is known and count how often each
// procedure raises an alarm. Used by the tests and by `npm run simulate`.
import { seededRandom, standardNormal } from '../example/random';
import { compareMeans, compareProportions, confidenceInterval, sampleRatioMismatch } from './compare';

export interface Rate {
  rate: number;
  runs: number;
}

const share = (hits: number, runs: number): Rate => ({ rate: hits / runs, runs });

function count(random: () => number, n: number, p: number): number {
  let hits = 0;
  for (let i = 0; i < n; i++) if (random() < p) hits++;
  return hits;
}

/**
 * A/A test on a proportion. With `looks` > 1 the data is checked that many times at equal steps and
 * the run counts as a false positive if ANY look has p < alpha, which is what peeking does.
 */
export function aaProportion({ runs = 100_000, perArm = 2000, p = 0.1, alpha = 0.05, looks = 1, seed = 1 } = {}): Rate {
  const random = seededRandom(seed);
  const step = Math.floor(perArm / looks);
  let hits = 0;
  for (let run = 0; run < runs; run++) {
    let a = 0;
    let b = 0;
    let alarm = false;
    for (let look = 1; look <= looks; look++) {
      a += count(random, step, p);
      b += count(random, step, p);
      alarm ||= compareProportions(a, step * look, b, step * look).pValue < alpha;
    }
    if (alarm) hits++;
  }
  return share(hits, runs);
}

/** A/A test on a heavily skewed, mostly zero "revenue per user" metric using Welch's test. */
export function aaRevenue({ runs = 10_000, perArm = 2000, alpha = 0.05, seed = 2 } = {}): Rate {
  const random = seededRandom(seed);
  const arm = () => {
    let sum = 0;
    let squares = 0;
    for (let i = 0; i < perArm; i++) {
      const x = random() < 0.08 ? 320 * Math.exp(0.6 * standardNormal(random)) : 0;
      sum += x;
      squares += x * x;
    }
    return { n: perArm, mean: sum / perArm, sd: Math.sqrt((squares - (sum * sum) / perArm) / (perArm - 1)) };
  };
  let hits = 0;
  for (let run = 0; run < runs; run++) if (compareMeans(arm(), arm()).pValue < alpha) hits++;
  return share(hits, runs);
}

/** How often the confidence interval for a difference in proportions contains the true value. */
export function coverage({ runs = 10_000, perArm = 2000, p1 = 0.08, p2 = 0.1, alpha = 0.05, seed = 3 } = {}): Rate {
  const random = seededRandom(seed);
  let hits = 0;
  for (let run = 0; run < runs; run++) {
    const c = compareProportions(count(random, perArm, p1), perArm, count(random, perArm, p2), perArm);
    const ci = confidenceInterval(c, alpha);
    if (ci.low <= p2 - p1 && p2 - p1 <= ci.high) hits++;
  }
  return share(hits, runs);
}

/** False alarm rate of the SRM check when assignment really is 50/50. */
export function srmFalseAlarms({ runs = 20_000, users = 4000, seed = 4 } = {}): Rate {
  const random = seededRandom(seed);
  let hits = 0;
  for (let run = 0; run < runs; run++) {
    const treatment = count(random, users, 0.5);
    if (sampleRatioMismatch(users - treatment, treatment).mismatch) hits++;
  }
  return share(hits, runs);
}
