# Decision memo: Price-drop alerts, run 2 (crash fixed) [synthetic data]

## Decision: ITERATE

- Guardrail harmed: Notification opt-out rate.
- Booking conversion (14 days) did improve, so the idea is worth another round.

**Next step:** Change the design to remove the harm, then test again.

## Data checks

- Users: 41,885 control, 42,115 treatment (planned 39,981 per arm).
- Enrolment: 14 of 14 planned days.
- Sample ratio mismatch: passed (p = 0.4274, alarm below 0.001).

## Primary metric

| Metric | Control | Treatment | Change | 95% CI | p-value |
|---|---|---|---|---|---|
| Booking conversion (14 days) | 7.79% | 8.88% | +1.08 pp | +0.71 pp to +1.46 pp | <0.0001 |

Minimum effect worth shipping: +0.60 pp.

## Guardrails

| Metric | Control | Treatment | Change | 95% CI | Verdict (limit) |
|---|---|---|---|---|---|
| Notification opt-out rate | 2.93% | 4.02% | +1.10 pp | +0.85 pp to +1.34 pp | HARMED (+0.30 pp) |
| Booking revenue per user ($) | 29.85 | 34.24 | +4.39 | +2.66 to +6.12 | PASSED (-3.00) |

## Secondary metrics (exploratory)

| Metric | Control | Treatment | Change | 95% CI | Holm-adjusted p |
|---|---|---|---|---|---|
| Returned within 14 days | 29.74% | 33.21% | +3.47 pp | +2.84 pp to +4.10 pp | <0.0001 |
| Searches per user | 2.75 | 2.77 | +0.02 | -0.02 to +0.07 | 0.3406 |

## Read before acting

- Peeking: these p-values and intervals assume ONE look, at the planned end. Checking repeatedly and stopping at the first p < alpha raises the false-positive rate well above alpha.
- Multiple comparisons: the 2 secondary metric p-values are Holm-adjusted (their intervals are not). They are exploratory and never change the decision.
- Guardrails are tested one by one without correction. All must pass to ship, but the chance of at least one false "harmed" flag grows with their number.
