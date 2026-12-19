// SYNTHETIC DATA. Every user here is made up by a seeded random generator with effects chosen by
// hand. It demonstrates the tool and says nothing about how real travellers behave.
import type { Experiment } from '../decision/types';
import { duration, sampleSizeNonInferiority, sampleSizeProportions } from '../stats/power';
import { seededRandom, standardNormal } from './random';

export const PLAN = {
  baselineConversion: 0.08,
  mde: 0.006,
  alpha: 0.05,
  power: 0.8,
  eligibleUsersPerDay: 6000,
  trafficShare: 1,
  outcomeWindowDays: 14,
  optOutBaseline: 0.03,
  optOutMargin: 0.003,
};

export const TRUTH = {
  oldAppShare: 0.08,
  oldAppConversion: 0.03,
  newAppConversion: 0.0843,
  conversionLift: 0.008,
  optOutRate: 0.03,
  optOutLift: 0.009,
  /** chance an old-app treatment user crashes before being logged, in the buggy run only */
  crashRate: 0.6,
};

/** Running count, mean and sample standard deviation. */
class Tally {
  n = 0;
  total = 0;
  private squares = 0;
  add(x: number) {
    this.n++;
    this.total += x;
    this.squares += x * x;
  }
  get mean() {
    return this.total / this.n;
  }
  get sd() {
    return Math.sqrt((this.squares - this.total ** 2 / this.n) / (this.n - 1));
  }
}

const newArm = () => ({
  booked: new Tally(),
  optedOut: new Tally(),
  revenue: new Tally(),
  returned: new Tally(),
  searches: new Tally(),
});

export function simulatePriceDrop(seed: number, { crashBug }: { crashBug: boolean }): Experiment {
  const random = seededRandom(seed);
  const { optOutBaseline: rate, optOutMargin, alpha, power } = PLAN;
  // Sized for whichever needs more users: detecting the lift, or clearing the opt-out guardrail.
  const perArm = Math.max(
    sampleSizeProportions(PLAN.baselineConversion, PLAN.mde, alpha, power),
    sampleSizeNonInferiority(Math.sqrt(rate * (1 - rate)), optOutMargin, alpha, power),
  );
  const { enrolmentDays } = duration(perArm, PLAN.eligibleUsersPerDay, PLAN.trafficShare, PLAN.outcomeWindowDays);
  const arms = { control: newArm(), treatment: newArm() };

  for (let i = 0; i < enrolmentDays * PLAN.eligibleUsersPerDay; i++) {
    const treated = random() < 0.5;
    const oldApp = random() < TRUTH.oldAppShare;
    if (crashBug && treated && oldApp && random() < TRUTH.crashRate) continue;

    const conversion =
      (oldApp ? TRUTH.oldAppConversion : TRUTH.newAppConversion) + (treated ? TRUTH.conversionLift : 0);
    const booked = random() < conversion;
    const arm = treated ? arms.treatment : arms.control;
    arm.booked.add(booked ? 1 : 0);
    arm.optedOut.add(random() < TRUTH.optOutRate + (treated ? TRUTH.optOutLift : 0) ? 1 : 0);
    // Log-normal booking value (median $320) for bookers, zero for everyone else.
    arm.revenue.add(booked ? 320 * Math.exp(0.6 * standardNormal(random)) : 0);
    arm.returned.add(random() < (treated ? 0.33 : 0.3) ? 1 : 0);
    arm.searches.add(Math.floor(-Math.log(1 - random()) * (booked ? 6 : 3)));
  }

  const { control: c, treatment: t } = arms;
  const proportion = (name: string, key: keyof typeof c, higherIsBetter: boolean) => ({
    name,
    higherIsBetter,
    kind: 'proportion' as const,
    successes: { control: c[key].total, treatment: t[key].total },
  });
  const mean = (name: string, key: keyof typeof c) => ({
    name,
    higherIsBetter: true,
    kind: 'mean' as const,
    mean: { control: c[key].mean, treatment: t[key].mean },
    sd: { control: c[key].sd, treatment: t[key].sd },
  });

  return {
    name: `Price-drop alerts, ${crashBug ? 'run 1' : 'run 2 (crash fixed)'} [synthetic data]`,
    alpha: PLAN.alpha,
    plannedPerArm: perArm,
    plannedDays: enrolmentDays,
    observedDays: enrolmentDays,
    treatmentShare: 0.5,
    users: { control: c.booked.n, treatment: t.booked.n },
    primary: { ...proportion('Booking conversion (14 days)', 'booked', true), mde: PLAN.mde },
    guardrails: [
      { ...proportion('Notification opt-out rate', 'optedOut', false), margin: PLAN.optOutMargin },
      { ...mean('Booking revenue per user ($)', 'revenue'), margin: 3 },
    ],
    secondary: [
      proportion('Returned within 14 days', 'returned', true),
      mean('Searches per user', 'searches'),
    ],
  };
}

export const EXAMPLE_RUNS = {
  srm: () => simulatePriceDrop(11, { crashBug: true }),
  fixed: () => simulatePriceDrop(12, { crashBug: false }),
};
