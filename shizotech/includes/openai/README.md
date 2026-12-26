
These are classes & functions which can be used with openai api compatible endpoints (v1)
TESTED WITH VLLM ONLY
## Context compaction (`openai_compact.shio`)

`openai_api` keeps a conversation inside the model's context without cutting it:

* A conversation that is too long is compacted: the model writes a **handoff summary** (task,
  done, facts, in progress, next, avoid) of the old messages, and that summary takes their place.
  * Before a request (`ask()`, `task()`, `get_json()`, a continued conversation): past **half
    the context**, so the model has at least half of it free to answer.
  * Between the rounds of a tool loop inside one `task()`: past **80% of the context**
    (`api.compact_run_threshold = 0.8`), so a long run is not compacted every round.
* Kept verbatim: the system prompt, the current request (the summary goes in front of it, or
  after it when the compacted part is the progress on it) and the tool round in flight (an
  assistant `tool_calls` message and its results are never separated).
* A transcript larger than half the context is summarized in parts (rolling summary).
* Inside a tool loop the size comes from the server's streamed `usage` plus the new tool
  results (no extra request).
* `api.compaction = false` restores the old behaviour (cut the oldest messages to a third);
  cutting is also the fallback when no summary can be produced.
* `api.on_compact = [](info) { ... }` gets `[messages, tokens_before, max_tokens, summary]`;
  `api.compactions` counts them.

Test: `shz openai_compact_selftest.shio` (message surgery + a real `openai_api` against a fake
server with a 2000 token context).

## Token count before a task (`token_estimate`, 2026-12-11)

The miniagent checks before every task whether the history needs compaction. `token_count_prompt` asks the server
(a request with the whole prompt and `max_tokens` 1): on a server without a prefix cache that is a second evaluation
of the whole prompt (measured on a llama.cpp-like server: 71k tokens, 70 s) before the first answer. `token_estimate`
gives an upper bound without a request (the characters of the body and the prompt, two per token); only when that is
past half the context the exact count is asked. A context class without `token_estimate` is counted as before.

## Retries (`openai_api.ask` / `task`)

A pass that brings nothing back (no text, no reasoning, no tool call) is retried with a doubling wait (1 s, 2 s, 4 s
... 30 s). After `max_empty_tries` (8) such passes in a row, or the same server error three times in a row (e.g. a 400
"the request exceeds the available context size", no credit), `ask()` / `task()` give up with `std.error` and return
what they have; `stream.last_error` holds the server's message. `max_empty_tries = 0` retries without end, as before
(2026-12-11: an Orga-Bot with a 10k-context local model sent 1227 refused requests in 20 minutes).
