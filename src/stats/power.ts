import { normalCdf, quantile } from './distributions';

// All sizes are users PER ARM, for a 50/50 split, using normal approximations.

/** Null and alternative standard-deviation terms shared by the proportion formulas. */
function proportionSds(baseline: number, delta: number) {
  const p2 = baseline + delta;
  const pooled = (baseline + p2) / 2;
  return {
    nullSd: Math.sqrt(2 * pooled * (1 - pooled)),
    altSd: Math.sqrt(baseline * (1 - baseline) + p2 * (1 - p2)),
  };
}

/** Two-sided two-proportion test; same formula as R's power.prop.test. `delta` is absolute. */
export function sampleSizeProportions(
  baseline: number,
  delta: number,
  alpha: number,
  power: number,
): number {
  const { nullSd, altSd } = proportionSds(baseline, delta);
  return Math.ceil(((quantile(1 - alpha / 2) * nullSd + quantile(power) * altSd) / delta) ** 2);
}

export function sampleSizeMeans(sd: number, delta: number, alpha: number, power: number): number {
  return Math.ceil(2 * ((sd * (quantile(1 - alpha / 2) + quantile(power))) / delta) ** 2);
}

/**
 * Users needed for a guardrail to pass when the feature truly has no effect on it.
 * One-sided non-inferiority test; `sd` is sqrt(p(1-p)) for a proportion.
 */
export function sampleSizeNonInferiority(
  sd: number,
  margin: number,
  alpha: number,
  power: number,
): number {
  return Math.ceil(2 * ((sd * (quantile(1 - alpha) + quantile(power))) / margin) ** 2);
}

export function powerProportions(
  baseline: number,
  delta: number,
  perArm: number,
  alpha: number,
): number {
  const { nullSd, altSd } = proportionSds(baseline, delta);
  return normalCdf(
    (Math.abs(delta) * Math.sqrt(perArm) - quantile(1 - alpha / 2) * nullSd) / altSd,
  );
}

/** Smallest absolute lift detectable with the given users, by bisection. */
export function minimumDetectableEffect(
  baseline: number,
  perArm: number,
  alpha: number,
  power: number,
): number {
  let lo = 0;
  let hi = 1 - baseline;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (powerProportions(baseline, mid, perArm, alpha) < power) lo = mid;
    else hi = mid;
  }
  return hi;
}

export interface Duration {
  enrolmentDays: number;
  /** enrolment plus the wait for the last user's outcome window */
  readoutDay: number;
}

/** Rounds up to whole weeks so weekday and weekend travellers are both represented. */
export function duration(
  perArm: number,
  eligibleUsersPerDay: number,
  trafficShare: number,
  outcomeWindowDays: number,
): Duration {
  const days = Math.ceil((2 * perArm) / (eligibleUsersPerDay * trafficShare));
  const enrolmentDays = Math.ceil(days / 7) * 7;
  return { enrolmentDays, readoutDay: enrolmentDays + outcomeWindowDays };
}
