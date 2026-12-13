---
title: FAQ
description: Short answers about the gate, the score, local runs and CI.
---

# FAQ

**Why did a local run exit 0 while CI exits 1?**
Local runs are advisory by default; CI runs (`CI` or `GITHUB_ACTIONS`) block
on gate-set findings. `--gate error|warning|advisory|none` overrides both.

**Why is a finding not blocking?**
Its rule is not in the committed gate set. Gate membership is measured (E2,
high confidence, <= 10% FP, n >= 10, outside quarantine, complete quad). A
rule can be `error` severity and still be advisory.

**Where is the score?**
`--score`, `--format trust-report`, or `ci release-trend`. It is not the first
screen because the score is a trend, not a verdict.

**What does `--all` do?**
Runs every rule, including experimental, quarantine and retire-candidate
detectors, and lists every finding. It does not make a non-gate finding block.

**Does Mjölnir call the network?**
No. The CLI is local and offline. The field-study script is the only network
tool, it is opt-in, and it stores aggregate counts only.

**How do I ignore a finding?**
Prefer fixing it. A suppression is a recorded decision with an owner and an
expiry; an unowned suppression is itself a finding.

**Why is a rule's FP 0% with n=10 still not "perfect"?**
Zero in ten is not zero. The published Wilson interval shows the uncertainty;
the gate uses the point estimate and the core tier uses the interval.

**Does it support Go?**
The CI rules apply to Go repositories. There is no Go test-source adapter in
v7; that is a stretch item.
