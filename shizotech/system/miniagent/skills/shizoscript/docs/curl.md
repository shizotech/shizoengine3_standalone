# curl

`import curl;` loads the native `shzmodule_curl` package.

## Streaming requests

- `start_stream(method, url, body, headers, timeout_ms)` starts a request on a worker thread.
- `poll_stream()` drains the next queued chunk (or returns none when the transfer has finished).
- `stop_stream()` aborts the active stream.

If `timeout_ms` is 0, `poll_stream()` now has a **60 s idle timeout**: after 60 s with no new chunk it aborts the transfer and returns none. That makes a server which sends headers and then nothing — for example an LLM stream that goes silent — end instead of blocking the caller forever. Every arriving chunk resets the idle timer, so a slow but still producing stream is not cut off by an average-throughput check. An explicit `timeout_ms` is honoured by libcurl and disables the consumer-side idle timeout.

Non-streaming requests keep the 5 minute low-speed limit.

Test: `_testing/curl_stream_stall_907.shio`, with the committed local fixture `_testing/curl_stream_stall_server_907.shio` (fast stream, silent stream, explicit timeout).
