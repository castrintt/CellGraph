# Memory Constitution for SegLog Tests

- No test may mock `fs` directly. All file-system operations must go through domain interfaces.
- All `Clock.now()` calls must be injectable; prefer dependency injection or a test-double like `FakeClock`.
- All tests must run under the Vitest `memory` driver with no external side effects.