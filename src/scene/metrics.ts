export type Run = {
  seconds: number;
  fps: number;
  lowest: number;
  p95: number;
};

// Measure render-loop cadence, not the screen refresh rate. Ignore suspended time.
export class FrameMeter {
  private last = 0;
  private bucketStart = 0;
  private frames = 0;
  private intervals: number[] = [];
  private started = 0;
  private lowest = Infinity;
  running = false;

  start() {
    this.reset();
    this.running = true;
    this.lowest = Infinity;
    this.intervals = [];
  }

  reset() {
    this.running = false;
    this.last = this.bucketStart = this.started = this.frames = 0;
  }

  tick(now: number): { fps: number; run?: Run } | undefined {
    if (!this.last) {
      this.last = this.started = this.bucketStart = now;
      return;
    }
    if (this.running) this.intervals.push(now - this.last);
    this.last = now;
    this.frames++;
    const duration = now - this.bucketStart;
    if (duration < 1000) return;
    const fps = Math.round((this.frames * 1000) / duration);
    this.bucketStart = now;
    this.frames = 0;
    if (!this.running) return { fps };
    this.lowest = Math.min(this.lowest, fps);
    const elapsed = now - this.started;
    if (elapsed >= 60000) this.running = false;
    const samples = [...this.intervals].sort((a, b) => a - b);
    return {
      fps,
      run: {
        seconds: Math.min(60, Math.floor(elapsed / 1000)),
        fps: Math.round((samples.length * 1000) / elapsed),
        lowest: this.lowest,
        p95: samples[Math.ceil(samples.length * 0.95) - 1],
      },
    };
  }
}
