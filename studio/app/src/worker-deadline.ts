export interface WorkerDeadlineClock {
  now: () => number;
  schedule: (callback: () => void, delayMs: number) => () => void;
}

const clock: WorkerDeadlineClock = {
  now: () => performance.now(),
  schedule: (callback, delayMs) => {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
  },
};

/** Limits actual task work; waiting for another task's source lock is separate. */
export class WorkerDeadline {
  private remainingMs: number;
  private startedAt = 0;
  private cancel: (() => void) | undefined;
  private waiting = false;
  private closed = false;
  private clock: WorkerDeadlineClock;
  private onExpired: () => void;

  constructor(
    limitMs: number,
    onExpired: () => void,
    taskClock: WorkerDeadlineClock = clock,
  ) {
    if (!Number.isFinite(limitMs) || limitMs <= 0)
      throw new Error("Worker deadline requires a positive finite duration.");
    this.remainingMs = limitMs;
    this.onExpired = onExpired;
    this.clock = taskClock;
    this.arm();
  }

  private expire = (): void => {
    if (this.closed) return;
    this.dispose();
    this.onExpired();
  };

  private arm(): void {
    this.startedAt = this.clock.now();
    this.cancel = this.clock.schedule(this.expire, this.remainingMs);
  }

  waitingForSource = (waiting: boolean): void => {
    if (this.closed) return;
    if (waiting === this.waiting)
      throw new Error("Unbalanced production-source wait lifecycle.");
    this.waiting = waiting;
    if (waiting) {
      this.cancel?.();
      this.cancel = undefined;
      this.remainingMs -= this.clock.now() - this.startedAt;
      if (this.remainingMs <= 0) this.expire();
    } else this.arm();
  };

  dispose(): void {
    this.closed = true;
    this.cancel?.();
    this.cancel = undefined;
  }
}
