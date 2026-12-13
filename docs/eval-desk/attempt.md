# Saved evaluation attempt

[Attempt](../../src/evaluation/attempt.ts) describes one dispatch. Its identity is the
evaluation arc, the SHA-256 revision of the exact definition bytes (hex), and the
scheduled id. The slot names the question, condition and one-based repeat.
A scheduled slot without a dispatch has no attempt.

A condition selects a driver, defaulting to the definition's driver and then
`arc-pi`. The definition's existing `subject` still names the data domain.
The attempt's `subject` records the resolved driver and configuration.
For `arc-pi` that includes the universe name, handle form and initial hold list.
For `model` it includes only optional inline text. `sources` maps each supplied
source name to its SHA-256 hex digest over the bytes used.

`given.prompt` is the complete task text. `given.opening` captures the first
request's visible messages in order, or an empty array before a request.
Record initial holds for Pi and any inline text for a bare model.
`answer.raw` preserves final text verbatim, or null if absent. Include
`answer.parsed` only on successful JSON parsing, including a JSON null.

Keep each provider response's usage unchanged, in order. Derive input by
summing input, cacheRead and cacheWrite across responses. Sum cost.total
in USD. Missing measurements remain unknown. The trace records visible
requests, actions and payload projections. A null trace requires a
`traceMissing` reason.

`started` is a UTC ISO timestamp. Elapsed milliseconds are null when the
end time is unknown. State describes execution. An interrupted dispatch
requires an explicit resume or abandonment event. Keep that decision in the
operation history. Record error text when available, otherwise null.

Persist the attempt before grading. The scorer reads the saved answer and
writes a separate record for the same identity with its scorer revision.
A missing grade leaves points unknown and never authorizes another dispatch.
