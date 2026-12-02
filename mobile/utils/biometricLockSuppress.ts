/** Ref-counted suppress flag so mic/camera flows don't trigger app lock. */
export class LockSuppressCounter {
  private count = 0;

  isSuppressed(): boolean {
    return this.count > 0;
  }

  acquire(): () => void {
    this.count += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.count = Math.max(0, this.count - 1);
    };
  }
}

/** Only true background should lock — inactive covers permission dialogs & recording. */
export function shouldLockOnAppStateChange(prev: string, next: string): boolean {
  return prev === 'active' && next === 'background';
}
