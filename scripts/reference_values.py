"""Writes tests/fixtures/reference.json from SciPy and statsmodels, the trusted implementations."""
import json
from pathlib import Path

import numpy as np
from scipy import stats
from statsmodels.stats.multitest import multipletests
from statsmodels.stats.power import NormalIndPower
from statsmodels.stats.proportion import (
    confint_proportions_2indep,
    proportions_ztest,
    samplesize_proportions_2indep_onetail,
)

proportions = []
for x1, n1, x2, n2 in [(80, 1000, 100, 1000), (3365, 42063, 3650, 39889), (5, 40, 12, 38), (500, 10000, 500, 10000), (990, 1000, 960, 1200)]:
    _, p = proportions_ztest([x2, x1], [n2, n1])
    for alpha in (0.05, 0.01):
        low, high = confint_proportions_2indep(x2, n2, x1, n1, method="wald", compare="diff", alpha=alpha)
        proportions.append(dict(x1=x1, n1=n1, x2=x2, n2=n2, alpha=alpha, p=p, low=low, high=high))

means = []
for m1, s1, n1, m2, s2, n2 in [(10, 3, 30, 12, 5, 25), (31.2, 130.0, 41885, 34.4, 135.0, 42115), (5.0, 1.0, 5, 5.2, 2.5, 8), (100, 15, 500, 99, 14, 480)]:
    result = stats.ttest_ind_from_stats(m2, s2, n2, m1, s1, n1, equal_var=False)
    v1, v2 = s1**2 / n1, s2**2 / n2
    df = (v1 + v2) ** 2 / (v1**2 / (n1 - 1) + v2**2 / (n2 - 1))
    for alpha in (0.05, 0.01):
        low, high = stats.t.interval(1 - alpha, df, loc=m2 - m1, scale=np.sqrt(v1 + v2))
        means.append(dict(m1=m1, s1=s1, n1=n1, m2=m2, s2=s2, n2=n2, alpha=alpha, p=result.pvalue, low=low, high=high))

srm = [
    dict(control=c, treatment=t, share=share, p=stats.chisquare([c, t], [(c + t) * (1 - share), (c + t) * share]).pvalue)
    for c, t, share in [(5000, 5000, 0.5), (42063, 39889, 0.5), (10123, 9877, 0.5), (90210, 9790, 0.1)]
]

sizes = []
for base, delta, alpha, power in [(0.08, 0.006, 0.05, 0.8), (0.5, 0.25, 0.05, 0.9), (0.02, 0.004, 0.01, 0.9), (0.3, -0.02, 0.05, 0.8)]:
    n = samplesize_proportions_2indep_onetail(delta, base, power, ratio=1, alpha=alpha, alternative="two-sided")
    sizes.append(dict(baseline=base, delta=delta, alpha=alpha, power=power, n=int(np.ceil(np.squeeze(n)))))

mean_sizes = []
for sd, delta, alpha, power in [(130, 3, 0.05, 0.8), (1, 0.5, 0.05, 0.9), (20, 1, 0.01, 0.8)]:
    solve = NormalIndPower().solve_power
    two = solve(effect_size=delta / sd, alpha=alpha, power=power, ratio=1, alternative="two-sided")
    one = solve(effect_size=delta / sd, alpha=alpha, power=power, ratio=1, alternative="larger")
    mean_sizes.append(dict(sd=sd, delta=delta, alpha=alpha, power=power, twoSided=int(np.ceil(two)), oneSided=int(np.ceil(one))))

zs = [-8, -3.5, -1.96, -0.3, 0, 0.7, 2.5, 5]
ts = [(t, df) for t in (-6, -2.1, -0.4, 1.3, 3) for df in (1, 4.5, 30, 1000, 84000)]
raw_p = [0.01, 0.04, 0.03, 0.005, 0.8]

reference = dict(
    normalCdf=[dict(x=z, value=stats.norm.cdf(z)) for z in zs],
    studentT=[dict(x=t, df=df, value=stats.t.cdf(t, df)) for t, df in ts],
    tQuantile=[dict(p=p, df=df, value=stats.t.ppf(p, df)) for p in (0.025, 0.95, 0.995) for df in (3, 27.4, 5000)],
    chiSquareSf=[dict(x=x, df=df, value=stats.chi2.sf(x, df)) for x in (0.01, 1, 10.83, 60) for df in (1, 3, 10)],
    proportions=proportions,
    means=means,
    srm=srm,
    sizes=sizes,
    meanSizes=mean_sizes,
    holm=dict(input=raw_p, output=multipletests(raw_p, method="holm")[1].tolist()),
)
target = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "reference.json"
target.write_text(json.dumps(reference, indent=1, default=float) + "\n", encoding="utf-8")
print(f"wrote {target}")
