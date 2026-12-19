export interface Pair<T> {
  control: T;
  treatment: T;
}

export type Metric = { name: string; higherIsBetter: boolean } & (
  | { kind: 'proportion'; successes: Pair<number> }
  | { kind: 'mean'; mean: Pair<number>; sd: Pair<number> }
);

export type PrimaryMetric = Metric & {
  /** smallest absolute effect worth shipping */
  mde: number;
};

export type GuardrailMetric = Metric & {
  /** largest acceptable absolute change in the bad direction */
  margin: number;
};

export interface Experiment {
  name: string;
  alpha: number;
  plannedPerArm: number;
  plannedDays: number;
  observedDays: number;
  treatmentShare: number;
  users: Pair<number>;
  primary: PrimaryMetric;
  guardrails: GuardrailMetric[];
  secondary: Metric[];
}
