export interface Clock {
  /**
   * Returns current monotonic time in nanoseconds.
   */
  now(): number;
}

/**
 * System clock using process.hrtime.bigint() for monotonic nanosecond timing.
 */
export function systemClock(): Clock {
  return {
    now: () => Number(process.hrtime.bigint())
  };
}

/**
 * Fake clock for unit testing - controllable time source.
 */
export class FakeClock implements Clock {
  private _value = 0;

  /** Increment time by one nanosecond */
  increment(): void {
    this._value++;
  }

  /** Get current mocked time */
  now(): number {
    return this._value;
  }
}