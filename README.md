# Experiment Decision Kit

Plan an A/B test, check that its data can be trusted, and turn the result into a
ship / iterate / stop memo. It comes with a product case study for a fictional feature.

![Readout of the second synthetic run: conversion up, but the notification opt-out guardrail is harmed, so the decision is ITERATE](docs/images/readout.png)

## The problem

A test can show a "significant win" and still be the wrong thing to ship: the two groups were not
comparable, someone stopped the test on a lucky day, or the win cost something nobody checked. This
kit makes those checks part of the readout, with decision rules fixed in advance.

| Read | For |
|---|---|
| [Case study](docs/CASE_STUDY.md) | Problem, users, assumptions, options, prioritisation, PRD, metric tree, rollout, risks. No code knowledge needed |
| [Worked example](docs/WORKED_EXAMPLE.md) | Two synthetic runs: a sample ratio mismatch, then a harmed guardrail |
| This page | How the tool works and how far to trust it |

The company, feature and all data are made up. Nothing here is evidence about real travellers.

## What the tool does

- **Plan:** users per group, enrolment days (rounded to whole weeks), readout day, detectable effect.
  The plan covers the primary metric and one rate guardrail, whichever needs more users.
- **Check:** sample ratio mismatch (chi-square, alarm at p < 0.001) and early reads.
- **Compare:** two-proportion z-test or Welch t-test, with confidence intervals.
- **Guard:** non-inferiority check of each guardrail against its margin.
- **Decide:** a memo in Markdown, with peeking and multiple-comparison warnings.

![Planner: 39,981 users per arm, 14 days of enrolment, readout on day 28](docs/images/planner.png)

The readout form, filled with the first example run:

![Readout form with users per group and one row per metric](docs/images/form.png)

That run has a sample ratio mismatch, so the tool refuses to call it a win:

![ITERATE verdict: 48.67% of users are in treatment instead of 50%](docs/images/srm-verdict.png)

## Run it locally

Needs Node 20 or 22 LTS (developed on Node 21.7.1, which works but is not LTS). No account, server
or API key. The commands are the same in PowerShell, macOS and Linux.

```bash
git clone https://github.com/shr2936/experiment-decision-kit.git
cd experiment-decision-kit
npm ci
npm run dev        # http://localhost:8160
```

`npm run build` writes a static site to `dist/`; `npm run preview` serves it on port 8161.

In the app, press **Example: run 1** or **run 2**, or type your own counts and press **Analyze**.
**Export JSON** / **Import JSON** save and reload an experiment; see
[`experiment-fixed.json`](docs/examples/experiment-fixed.json) for the shape.

## How to test

```bash
npm test                          # unit and simulation tests
npx playwright install chromium   # first time only
npm run test:e2e                  # builds, serves on port 8162, drives the real page
npm run simulate                  # prints the Monte Carlo table below
npm run example                   # regenerates docs/examples/
```

To regenerate the reference values (optional; they are committed), with Python 3.12:

```powershell
# Windows
python -m venv .venv
.venv\Scripts\pip install -r scripts/requirements.txt
.venv\Scripts\python scripts/reference_values.py
```

```bash
# macOS / Linux
python3 -m venv .venv
.venv/bin/pip install -r scripts/requirements.txt
.venv/bin/python scripts/reference_values.py
```

## Architecture

```mermaid
flowchart LR
  subgraph browser["Browser (static page, no server)"]
    UI["ui/ (forms, chart)"] --> DEC["decision/ (rules, memo)"]
    UI --> POW["stats/power"]
    DEC --> CMP["stats/compare"]
    CMP --> DIST["stats/distributions"]
    POW --> DIST
    GEN["example/ (seeded synthetic data)"] --> UI
  end
  PY["reference_values.py (SciPy, statsmodels)"] --> FIX["reference.json"]
  FIX -. "checked by tests" .-> DIST
```

The statistics are plain functions with no DOM access, so the tests, the scripts and the page call
the same code. `decision/analyze.ts` turns one `Experiment` object into one `Analysis`; the memo,
the verdict banner and the chart are three views of it. Python is only used to produce the expected
values the tests compare against.

```mermaid
sequenceDiagram
  participant U as User
  participant F as Form
  participant A as analyze()
  participant S as stats
  U->>F: counts, means, plan
  F->>A: Experiment
  A->>A: validate input
  A->>S: sample ratio check
  A->>S: compare each metric
  S-->>A: difference, interval, p-value
  A->>A: apply decision rules
  A-->>F: Analysis
  F-->>U: verdict, chart, memo
```

Editing any input clears the results, so a memo never describes numbers that are no longer on screen.

## How the decision is made

The first matching rule wins.

```mermaid
flowchart TD
  S{"Sample ratio mismatch?"} -- yes --> I1["ITERATE: fix and rerun"]
  S -- no --> E{"Before planned size or days?"}
  E -- yes --> I2["ITERATE: keep running"]
  E -- no --> H{"Any guardrail harmed?"}
  H -- "yes, primary won" --> I3["ITERATE: remove the harm"]
  H -- "yes, no win" --> X1["STOP"]
  H -- no --> L{"Primary significantly worse?"}
  L -- yes --> X2["STOP"]
  L -- no --> W{"Primary significantly better?"}
  W -- yes --> U{"All guardrails passed?"}
  U -- yes --> SHIP["SHIP"]
  U -- no --> I4["ITERATE: resolve guardrail"]
  W -- no --> M{"Interval rules out the minimum effect?"}
  M -- yes --> X3["STOP"]
  M -- no --> I5["ITERATE: bigger test or stronger feature"]
```

A guardrail, using one-sided bounds on the change in the bad direction, is **passed** if the upper
bound is inside the margin; otherwise **harmed** if the lower bound is above zero; otherwise
**inconclusive**.

## Design decisions and trade-offs

- **Own statistics, verified externally.** About 100 lines of special functions avoid a JavaScript
  statistics dependency. The cost is that correctness rests on the reference tests.
- **Aggregates, not raw events.** Counts, means and standard deviations are what a warehouse query
  returns, and no user-level data enters the page. It cannot do per-segment analysis, variance
  reduction or ratio metrics.
- **Exactly one primary metric.** Secondary p-values are Holm-adjusted and never affect the call.
- **Fixed horizon, no sequential testing.** Simpler to explain, but the tool can only warn against
  peeking, not make it safe.
- **Test and interval use different standard errors** for proportions (pooled for the p-value,
  unpooled for the interval). This is the common textbook pairing; very near p = alpha the two can
  disagree, and the decision follows the p-value.
- **Guardrail margins are absolute**, not relative, so no extra approximation is needed. The chart's
  relative scale does divide by the control value and treats it as fixed.
- **No framework.** Two forms and a chart did not justify one.

## Measured results

Measured on a Windows 11 laptop with 8 logical CPUs and Node 21.7.1. Data is simulated with a known
truth from a seeded generator, so the numbers reproduce with `npm run simulate`.

| Check | Result | Expected | Runs |
|---|---|---|---|
| A/A false positives, proportion test (2,000 per group, 10% rate) | 5.05% | 5% | 100,000 |
| A/A false positives, Welch test on skewed, mostly-zero revenue | 5.15% | 5% | 10,000 |
| A/A with 14 looks, stopping at the first p < 0.05 | **21.22%** | what peeking costs | 10,000 |
| 95% interval contains the true difference | 95.25% | 95% | 10,000 |
| Sample ratio alarm on a fair split (4,000 users) | 0.07% | 0.1% | 20,000 |

One unflattering detail: with only the first 10,000 runs of that seed, the A/A rate was 5.72%, just
outside the test's 99.9% band around 5%. The exact rejection rate for this design, computed by
summing over all outcomes with SciPy, is 5.00%, and longer runs agree, so the test now uses 100,000.

Against SciPy 1.14.1 and statsmodels 0.14.4, distributions, p-values and interval limits agree to a
relative error of 1e-8 or better, and sample sizes match exactly. Test counts: 31 unit and
simulation tests, 4 browser tests.

## Limitations

- Two groups only. No A/B/n, clusters, or switchback designs.
- Normal approximations. They are poor for very small samples or very rare events, and the Wald
  interval is weak near 0% or 100%.
- Assumes independent users and one row per user. Per-session metrics randomised by user would give
  intervals that are too narrow.
- "Early" is judged on enrolment days and users. The tool does not know whether the last users have
  had their full outcome window; that is on the analyst (day 28 in the example).
- The planner sizes one primary rate and one rate guardrail. Continuous metrics have functions in
  `stats/power.ts` but no form fields.
- Imported JSON is validated for values, not fully for shape.
- `npm audit` reports advisories in the development tooling (Vite 5 and Vitest 2, held back for
  Node 21). Nothing from them ships in the built page; `npm audit --omit=dev` reports none. Upgrade
  on Node 22 before exposing the dev server to a network.
- The CI workflow has not been run yet.

**Next:** sequential testing (so early looks are valid), CUPED variance reduction, relative-lift
intervals, and a CSV import that aggregates per-user rows.

## Project layout

```text
src/stats/       distributions, tests, power, simulations
src/decision/    experiment types, decision rules, memo
src/example/     seeded synthetic price-drop data
src/ui/          forms, forest plot, styles
tests/           reference, decision and simulation tests
e2e/             browser tests
scripts/         reference values, examples, simulations, screenshots
docs/            case study, worked example, images
```

MIT licence.
