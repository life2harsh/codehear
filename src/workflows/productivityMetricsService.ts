import * as vscode from "vscode";

const STATE_KEY = "codeHear.metrics.state";

interface MetricsState {
  totalCodeHearCommands: number;
  bugLocateSamplesMs: number[];
  keypressToTargetSamples: number[];
  orientationSamplesMs: number[];
  errorTriageSamplesMs: number[];
}

interface ActiveTaskRun {
  goal: string;
  startedAtMs: number;
  commandCount: number;
  isBugTask: boolean;
  targetCaptured: boolean;
}

const DEFAULT_STATE: MetricsState = {
  totalCodeHearCommands: 0,
  bugLocateSamplesMs: [],
  keypressToTargetSamples: [],
  orientationSamplesMs: [],
  errorTriageSamplesMs: [],
};

const average = (values: number[]): number => {
  if (!values.length) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const bar = (normalized: number): string => {
  const filled = Math.round(clamp01(normalized) * 12);
  return `${"#".repeat(filled)}${".".repeat(Math.max(0, 12 - filled))}`;
};

export class ProductivityMetricsService {
  private state: MetricsState;
  private activeTask?: ActiveTaskRun;
  private readonly orientationStartByUri = new Map<string, number>();
  private diagnosticJumpStartedAtMs?: number;

  public constructor(private readonly workspaceState: vscode.Memento) {
    this.state = this.load();
  }

  public onCommandExecuted(commandId: string): void {
    if (!commandId.startsWith("codeHear.")) {
      return;
    }

    this.state.totalCodeHearCommands += 1;

    if (this.activeTask) {
      this.activeTask.commandCount += 1;
    }

    this.persist();
  }

  public onTaskStarted(goal: string): void {
    this.activeTask = {
      goal,
      startedAtMs: Date.now(),
      commandCount: 0,
      isBugTask: /bug|fail|error|crash|exception/i.test(goal),
      targetCaptured: false,
    };
  }

  public onTargetFunctionReached(): void {
    if (!this.activeTask || this.activeTask.targetCaptured) {
      return;
    }

    this.state.keypressToTargetSamples.push(this.activeTask.commandCount);
    this.activeTask.targetCaptured = true;
    this.persist();
  }

  public onBugLocated(): void {
    if (!this.activeTask || !this.activeTask.isBugTask) {
      return;
    }

    this.state.bugLocateSamplesMs.push(Date.now() - this.activeTask.startedAtMs);
    this.persist();
  }

  public onFileActivated(uri: vscode.Uri): void {
    this.orientationStartByUri.set(uri.toString(), Date.now());
  }

  public onOrientationSummarized(uri: vscode.Uri): void {
    const key = uri.toString();
    const startedAtMs = this.orientationStartByUri.get(key);
    if (!startedAtMs) {
      return;
    }

    this.state.orientationSamplesMs.push(Date.now() - startedAtMs);
    this.orientationStartByUri.delete(key);
    this.persist();
  }

  public onDiagnosticJump(): void {
    this.diagnosticJumpStartedAtMs = Date.now();
  }

  public onDiagnosticExplained(): void {
    if (!this.diagnosticJumpStartedAtMs) {
      return;
    }

    this.state.errorTriageSamplesMs.push(Date.now() - this.diagnosticJumpStartedAtMs);
    this.diagnosticJumpStartedAtMs = undefined;
    this.persist();
  }

  public formatSummary(): string {
    const bugSeconds = average(this.state.bugLocateSamplesMs) / 1000;
    const keypressAverage = average(this.state.keypressToTargetSamples);
    const orientationSeconds = average(this.state.orientationSamplesMs) / 1000;
    const triageSeconds = average(this.state.errorTriageSamplesMs) / 1000;

    const bugBar = bar(1 - clamp01(bugSeconds / 120));
    const keyBar = bar(1 - clamp01(keypressAverage / 40));
    const orientationBar = bar(1 - clamp01(orientationSeconds / 40));
    const triageBar = bar(1 - clamp01(triageSeconds / 60));

    return [
      "CodeHear Productivity Metrics",
      `Total CodeHear command invocations: ${this.state.totalCodeHearCommands}`,
      `Time to locate bug (avg): ${bugSeconds.toFixed(1)}s [${bugBar}]`,
      `Keypresses to reach target function (avg): ${keypressAverage.toFixed(1)} [${keyBar}]`,
      `Mean time to understand file structure (avg): ${orientationSeconds.toFixed(1)}s [${orientationBar}]`,
      `Error triage speed (avg): ${triageSeconds.toFixed(1)}s [${triageBar}]`,
      "Lower time and keypress values are better.",
    ].join("\n");
  }

  private load(): MetricsState {
    const saved = this.workspaceState.get<MetricsState>(STATE_KEY);
    if (!saved) {
      return { ...DEFAULT_STATE };
    }

    return {
      totalCodeHearCommands: Number.isFinite(saved.totalCodeHearCommands) ? saved.totalCodeHearCommands : 0,
      bugLocateSamplesMs: Array.isArray(saved.bugLocateSamplesMs) ? saved.bugLocateSamplesMs.slice(-100) : [],
      keypressToTargetSamples: Array.isArray(saved.keypressToTargetSamples) ? saved.keypressToTargetSamples.slice(-100) : [],
      orientationSamplesMs: Array.isArray(saved.orientationSamplesMs) ? saved.orientationSamplesMs.slice(-100) : [],
      errorTriageSamplesMs: Array.isArray(saved.errorTriageSamplesMs) ? saved.errorTriageSamplesMs.slice(-100) : [],
    };
  }

  private persist(): void {
    void this.workspaceState.update(STATE_KEY, this.state);
  }
}
