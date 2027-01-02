# The held merge train check's cohort

`src/core/orchestrator/settleOwners.heldTrain.bounded.test.ts` runs in the integration cohort with the default budget of 5 s.
Its four cases each start a real `git init` project through the crew harness, at the run's own priority,
and settle a GitLab merge request,
read through `inMergeTrain`,
that the train already held,
that GitLab refused to add for good beside a merge another actor made,
that the app added,
and that the train later removed.
The slowest case measured under 0.3 s in three runs on a quiet Mac, so the rule of five times it, rounded up, gives the 5 s default (`docs/test-cohorts.md`, "Budgets").
