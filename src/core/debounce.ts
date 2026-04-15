export class Debounce {
  private timer: NodeJS.Timeout | undefined;

  public run(delay: number, task: () => void | Promise<void>): void {
    this.dispose();
    this.timer = setTimeout(() => {
      void task();
    }, delay);
  }

  public dispose(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }
}
