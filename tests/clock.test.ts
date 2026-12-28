import { describe, it, expect, beforeEach } from 'vitest';
import { Clock, FakeClock, systemClock } from '../src/clock';

describe('Clock contract / determinism', () => {
  beforeEach(() => {
    // Fresh controllable clock per test so FakeClock state cannot leak.
  });

  it('systemClock().now() returns current hrtime nanoseconds', () => {
    const clock: Clock = systemClock();
    const now = clock.now();
    const expected = Number(process.hrtime.bigint());

    // expect tiny drift tolerance allowed between call and assertion
    expect(typeof now).toBe('number');
    expect(Math.abs(now - expected)).toBeLessThanOrEqual(1_000_000_000);
  });

  it('systemClock().now() is monotonic within a single invocation', () => {
    const clock: Clock = systemClock();
    const first = clock.now();
    const second = clock.now();

    expect(second).toBeGreaterThanOrEqual(first);
  });

  it('FakeClock implements Clock and returns injected starting value', () => {
    const clock: Clock = new FakeClock();

    expect(typeof clock.now).toBe('function');
    expect(clock.now()).toBe(0);
  });

  it('FakeClock.increment() advances now() deterministically', () => {
    const clock: Clock = new FakeClock();

    expect(clock.now()).toBe(0);
    clock.increment();
    expect(clock.now()).toBe(1);
    clock.increment();
    clock.increment();
    expect(clock.now()).toBe(3);
  });

  it('two independent FakeClock instances do not share state', () => {
    const a: Clock = new FakeClock();
    const b: Clock = new FakeClock();

    a.increment();
    a.increment();

    expect(a.now()).toBe(2);
    expect(b.now()).toBe(0);
  });
});
