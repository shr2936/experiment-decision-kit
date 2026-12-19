# Decision memo: Price-drop alerts, run 1 [synthetic data]

## Decision: ITERATE

- Sample ratio mismatch: 48.67% of users are in treatment, expected 50.00%.
- The arms are not comparable, so no metric below can be trusted, however good it looks.

**Next step:** Find and fix the cause of the imbalance, then rerun from zero. Do not reuse this data.

## Data checks

- Users: 42,063 control, 39,889 treatment (planned 39,981 per arm).
- Enrolment: 14 of 14 planned days.
- Sample ratio mismatch: FAILED (p < 0.0001, alarm below 0.001).

## Primary metric

_Shown for debugging only. Invalid because of the sample ratio mismatch._

| Metric | Control | Treatment | Change | 95% CI | p-value |
|---|---|---|---|---|---|
| Booking conversion (14 days) | 8.03% | 9.15% | +1.11 pp | +0.73 pp to +1.50 pp | <0.0001 |

Minimum effect worth shipping: +0.60 pp.

## Guardrails

| Metric | Control | Treatment | Change | 95% CI | Verdict (limit) |
|---|---|---|---|---|---|
| Notification opt-out rate | 3.07% | 3.71% | +0.63 pp | +0.38 pp to +0.88 pp | HARMED (+0.30 pp) |
| Booking revenue per user ($) | 30.87 | 34.61 | +3.75 | +1.98 to +5.52 | PASSED (-3.00) |

## Secondary metrics (exploratory)

| Metric | Control | Treatment | Change | 95% CI | Holm-adjusted p |
|---|---|---|---|---|---|
| Returned within 14 days | 29.89% | 32.99% | +3.10 pp | +2.47 pp to +3.74 pp | <0.0001 |
| Searches per user | 2.77 | 2.80 | +0.03 | -0.01 to +0.08 | 0.1532 |

## Read before acting

- Peeking: these p-values and intervals assume ONE look, at the planned end. Checking repeatedly and stopping at the first p < alpha raises the false-positive rate well above alpha.
- Multiple comparisons: the 2 secondary metric p-values are Holm-adjusted (their intervals are not). They are exploratory and never change the decision.
- Guardrails are tested one by one without correction. All must pass to ship, but the chance of at least one false "harmed" flag grows with their number.
