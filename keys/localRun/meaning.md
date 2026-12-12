Preview the scripted local experiment, list runs and saved judgements, or inspect an operation by id. Read only.

Ask workbench with {} for the plan and history, or {"id":"my-run"} for a schedule, attempts and events. Ask a trial directly with {}. Counts are cases and calls, elapsed times are milliseconds and spend is USD. No external provider is enabled.

Only on explicit instruction, use bin/arc run '{"action":"start","id":"my-run","pauseAfterOne":true}' or await tools.arc_run({input:{action:"start",id:"my-run",pauseAfterOne:true}}). Choose a new unique operation id for a deliberate replicate. Resume, cancel or reconcile with the same id and the corresponding action. Rescore an existing historical answer using {"action":"rescore","id":"my-check","attempt":"<saved attempt id>"}. Rescoring saves a new judgement with zero calls. Inspect the returned arc and its keys. A receipt for reading the result identifies only the inspection.
