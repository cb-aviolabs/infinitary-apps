# The held merge train check's cohort

`src/core/orchestrator/settleOwners.heldTrain.bounded.test.ts` runs in the integration cohort with a budget of 15 s.
Its three cases each start a real `git init` project through the crew harness, at the run's own priority,
and settle a GitLab merge request that the train already held, that the app added, and that the train later removed.
