# Worked example: two runs, two reasons not to ship

> **All data here is synthetic.** A seeded random generator
> ([`src/example/priceDrop.ts`](../src/example/priceDrop.ts)) invents each user, with effects that we
> chose. It shows that the tool catches problems we planted. It cannot show that price alerts work,
> that these problems are common, or what size the effects would be.

The background is in the [case study](CASE_STUDY.md). Run `npm run example` to regenerate the memos,
or press the example buttons in the app.

## The plan

39,981 people per group, 14 days of enrolment, one readout. Ship only if conversion rises and
neither guardrail is breached.

## Run 1: looks like a winner, is not valid

Full memo: [memo-srm.md](examples/memo-srm.md)

| | Control | Alerts |
|---|---|---|
| People | 42,063 | 39,889 |
| Booked within 14 days | 8.03% | 9.15% (+1.11 points, p < 0.0001) |

Conversion is up by nearly twice the target. But a 50/50 split of 81,952 people should not land
2,174 apart: only 48.67% are in the alert group (**sample ratio mismatch**, p < 0.0001).

**Planted cause:** in the alert group, 60% of people on an old app version (8% of users) crashed
before being counted. People on old versions book less often (3% against 8.43%). Removing them from
one group only makes that group look better even if alerts do nothing.

With the planted rates, this bias alone adds about 0.25 points to the measured lift on average. It
is smaller than the random noise in one run (the interval is about plus or minus 0.4 points), so you
**cannot** spot it from the conversion number. The group sizes are what give it away.

**Decision: ITERATE.** Fix the crash and start again. Filtering out old app versions afterwards is
tempting, but the data cannot tell us who was lost.

## Run 2: valid, and still not shippable

Full memo: [memo-fixed.md](examples/memo-fixed.md). The crash is fixed and a fresh group enrolled.

| Metric | Control | Alerts | Change (95% interval) | Verdict |
|---|---|---|---|---|
| Booking conversion | 7.79% | 8.88% | +1.08 points (+0.71 to +1.46) | Better |
| Notification opt-outs | 2.93% | 4.02% | +1.10 points (+0.85 to +1.34) | **Harmed** (limit +0.30) |
| Revenue per user | $29.85 | $34.24 | +$4.39 (+2.66 to +6.12) | Passed (limit -$3) |

**Decision: ITERATE.** The idea helps bookings, but it costs a permission that is very hard to win
back: about 11 more people in every 1,000 switch notifications off.

The generator's true effects are +0.8 points conversion and +0.9 points opt-out. The measured +1.08
and +1.10 are both higher by chance; both intervals include the true values. One experiment gives an
estimate, not the truth.

**Next experiment (proposed):** cap alerts at one a week, let people choose their threshold, size
the test again before launch, and keep the same opt-out limit.
