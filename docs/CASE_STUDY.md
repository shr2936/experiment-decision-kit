# Case study: price-drop alerts for Larkspur Travel

> Larkspur Travel is a **fictional** company and this feature is **hypothetical**. No user research
> was carried out. Every number about users or the market below is an **assumption**, written down
> so that it can be challenged and tested. The experiment results come from
> [synthetic data](WORKED_EXAMPLE.md).

## 1. Problem

Larkspur is a travel marketplace: people search for flights and stays, and book through the app.
Many people find a trip they like, save it, and leave because the price feels too high or might
fall. Some never come back, even when the price does fall.

**Problem statement:** people who are interested in a trip but not ready to pay have no good way to
find out that it has become worth booking.

## 2. Users

| Segment | What they are trying to do | Why today falls short |
|---|---|---|
| Flexible leisure traveller (main target) | Book a holiday at a price that feels fair | Has to keep checking by hand |
| Fixed-date traveller | Book for a wedding or school holiday without overpaying | Cannot tell whether waiting is wise |
| Frequent booker | Book quickly | Little problem here; alerts may just be noise |

These segments are a working hypothesis, not research findings.

## 3. Assumptions to test

| # | Assumption | Why it matters | How we would check it before building more |
|---|---|---|---|
| A1 | Price is a main reason saved trips are not booked | The whole idea rests on it | One-question survey on abandoned saved trips; 8 to 10 interviews |
| A2 | Saved-trip prices fall by 5% or more often enough to be worth alerting | No drops means no alerts | Query six months of price history |
| A3 | 14-day booking conversion for people who save a trip is about 8% | Drives the sample size | Product analytics |
| A4 | About 6,000 new people a day save a trip | Drives the test duration | Product analytics |
| A5 | An extra 0.6 percentage points of conversion would pay for running the feature | Defines success | Finance model of margin per booking against build and messaging cost |
| A6 | A few extra messages will not push people to switch notifications off | Opt-outs are hard to win back | **Tested by the experiment (guardrail)** |

A1 and A2 are cheap to check and should be checked first. If either fails, stop before building.

## 4. Options considered

| Option | Description | Main drawback |
|---|---|---|
| A. Price-drop alerts | Notify when a saved trip gets at least 5% cheaper | Notification fatigue |
| B. Price history chart | Show how the price has moved on the trip page | Only helps people who already came back |
| C. Price freeze | Pay a fee to hold today's price | Financial risk and pricing work |
| D. Flexible-date calendar | Show cheaper dates around the chosen ones | Does not help fixed-date travellers |
| E. Do nothing | Keep the effort for other work | Problem remains |

## 5. Prioritisation

RICE score = reach x impact x confidence / effort. All inputs are estimates made for this exercise.

| Option | Reach (thousand users a quarter) | Impact (0.25 to 3) | Confidence | Effort (person-weeks) | Score |
|---|---|---|---|---|---|
| B. Price history chart | 1,500 | 0.5 | 50% | 8 | **46.9** |
| A. Price-drop alerts | 540 | 1 | 50% | 10 | **27.0** |
| D. Flexible dates | 900 | 0.5 | 50% | 12 | **18.8** |
| C. Price freeze | 150 | 2 | 30% | 30 | **3.0** |

**Decision: test A first, although B scores higher.** The problem is that people leave and do not
return, and a chart on the trip page cannot reach someone who is not looking at it. The ranking is
also fragile: halving B's impact guess (to 0.25) drops it to 23.4, below A. B remains the natural
next candidate. A score like this informs the choice; it does not make it.

## 6. Product requirements (PRD)

**Goal.** Raise booking conversion among people who save a trip, without making them switch off
notifications or book cheaper trips that reduce revenue.

**Non-goals.** Price prediction ("buy now or wait"), price guarantees, alerts by channels other than
app push, alerts for trips that were not saved.

**User story.** As someone who saved a trip, I want to hear when it gets meaningfully cheaper, so
that I can book without checking every day.

| ID | Requirement | Priority |
|---|---|---|
| R1 | Saving a trip offers "Tell me if the price drops", with one tap to accept or decline | Must |
| R2 | Alert when the total price falls at least 5% below the price when saved | Must |
| R3 | The message shows old price, new price and the time the price was checked | Must |
| R4 | Tapping opens the trip with the current price; if the price has risen again, say so plainly | Must |
| R5 | At most one alert per trip per day, none between 22:00 and 08:00 local time | Must |
| R6 | Turning off price alerts does not require turning off all notifications | Must |
| R7 | Alerts stop when the trip is booked, removed or in the past | Must |
| R8 | User picks their own threshold | Later |

**Acceptance examples.** A saved trip at $400 falling to $379 (5.25% lower) sends one alert. Falling
to $385 (3.75%) sends none. Falling twice in one day sends one.

**Events to log.** Trip saved, experiment exposure (logged by the server at assignment, before the
app renders anything), alert offered, accepted, sent, opened, booking, notification setting changed.

## 7. Metrics

```mermaid
flowchart TD
  NS["North star: completed trips booked per quarter"]
  NS --> P["Primary: booking within 14 days of first save"]
  P --> I1["Input: share of savers who accept alerts"]
  P --> I2["Input: saved trips with a qualifying price drop"]
  P --> I3["Input: alert open rate"]
  P --> I4["Input: booking after opening an alert"]
  NS -.-> G1["Guardrail: notification opt-out rate"]
  NS -.-> G2["Guardrail: booking revenue per user"]
  NS -.-> S["Secondary: return visits, searches per user"]
```

| Metric | Definition (per enrolled user, both groups) | Success or limit |
|---|---|---|
| Booking conversion (primary) | Booked at least once within 14 days of first save | At least +0.6 percentage points is worth it |
| Notification opt-out (guardrail) | Switched app notifications off within 14 days | Rise must stay under 0.3 points |
| Booking revenue per user (guardrail) | Total booking value in 14 days, zero if none | Fall must stay under $3 |
| Return visit, searches (secondary) | Within 14 days | Context only, never decides |

The input metrics exist only in the group that gets alerts, so they help explain a result but cannot
be compared between groups.

## 8. Experiment and rollout

- **Who:** people saving a trip for the first time during enrolment. Split 50/50 by user ID.
- **Size:** 39,981 per group, set by the opt-out guardrail (the primary metric alone needs 33,187).
  At 6,000 a day this is two full weeks of enrolment.
- **Read out once,** on day 28: 14 days of enrolment plus 14 days for the last people to book.
- **Decision rules** are agreed before launch ([flowchart](../README.md#how-the-decision-is-made)).

| Stage | Audience | Move on when |
|---|---|---|
| 0. Internal | Staff accounts | Alerts arrive, prices match, events are logged |
| 1. Canary (3 days, not analysed for impact) | 1% of users, all app versions | No rise in crashes; group sizes match the intended split |
| 2. Experiment | 50/50, new savers | Readout says ship |
| 3. Ramp | 50%, then 95% | Opt-outs and support contacts stay steady |
| 4. Holdback | 5% stay without alerts for a quarter | Effect still visible |

**Rollback:** a server-side flag stops all alerts without an app release.

## 9. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Notification fatigue | High | High | Daily cap, quiet hours, separate setting, guardrail |
| Price has gone back up when the user taps | Medium | High | Show check time and current price; recheck before sending |
| People wait for a drop instead of booking now | Medium | Medium | Revenue guardrail, longer holdback |
| Old app versions crash or lose events | Medium | High | Canary across versions, sample ratio check |
| Lift fades once novelty wears off | Medium | Medium | Holdback group |
| Alerts feel like surveillance | Low | Medium | Explicit opt-in per R1, plain wording |

## 10. What happened

The first run was invalid: an app crash removed part of the alert group. After the fix, conversion
rose but so did notification opt-outs, well past the limit. The decision was **iterate, not ship**.
See the [worked example](WORKED_EXAMPLE.md).
