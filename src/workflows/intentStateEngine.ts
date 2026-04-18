import { CodeHearSettings, EcosystemMode } from "../config/types";

export type IntentState =
  | "idle"
  | "explore"
  | "investigate"
  | "debug"
  | "fix"
  | "verify"
  | "review"
  | "handoff"
  | "stuck";

export interface IntentTransition {
  previous: IntentState;
  current: IntentState;
  confidence: number;
  reasons: string[];
  at: number;
}

export interface IntentStateSummary {
  state: IntentState;
  confidence: number;
  reasons: string[];
  lastTransitionAt: number;
}

interface CursorSample {
  uri: string;
  line: number;
  character: number;
  at: number;
}

interface TimedCommand {
  commandId: string;
  at: number;
}

interface TimedCount {
  count: number;
  at: number;
}

interface CandidateState {
  state: IntentState;
  confidence: number;
  reasons: string[];
}

const NAV_COMMAND_PATTERN =
  /codeHear\.(moveParent|moveNextSibling|movePreviousSibling|moveFirstChild|jumpNextFunction|jumpNextClass|jumpNextLoop|jumpNextErrorNode)/i;

const REVIEW_COMMAND_PATTERN = /codeHear\.(reviewChangedFiles|reviewRiskSummaryLocal)/i;
const HANDOFF_COMMAND_PATTERN = /codeHear\.(generateHandoffSummary|handoffReadiness)/i;
const TEST_FAILURE_PATTERN = /codeHear\.(testFailureExplanationLocal)/i;
const DIAGNOSTIC_PATTERN = /codeHear\.(jumpToNextDiagnostic|explainCurrentDiagnostic)/i;
const EDITING_PATTERN = /codeHear\.(summarizeFunctionChangesSinceSave|startTask|startMission|nextMissionStep)/i;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const average = (values: number[]): number => {
  if (!values.length) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

export class IntentStateEngine {
  private currentState: IntentState = "idle";
  private currentConfidence = 0.5;
  private currentReasons: string[] = ["No strong behavior signals yet."];
  private lastTransitionAt = Date.now();

  private pendingTransition?: {
    state: IntentState;
    confidence: number;
    reasons: string[];
    since: number;
  };

  private readonly cursorSamples: CursorSample[] = [];
  private readonly fileSwitches: Array<{ uri: string; at: number }> = [];
  private readonly commands: TimedCommand[] = [];
  private readonly diagnostics: TimedCount[] = [];
  private readonly undoRedoBursts: number[] = [];
  private readonly testFailures: number[] = [];
  private readonly edits: number[] = [];

  private lastActivityAt = Date.now();
  private transitionHandler?: (transition: IntentTransition) => void;

  public setTransitionHandler(handler: ((transition: IntentTransition) => void) | undefined): void {
    this.transitionHandler = handler;
  }

  public onCursorActivity(uri: string, line: number, character: number): void {
    const now = Date.now();
    this.cursorSamples.push({ uri, line, character, at: now });
    this.lastActivityAt = now;
    this.prune(now);
  }

  public onFileSwitched(uri: string): void {
    const now = Date.now();
    this.fileSwitches.push({ uri, at: now });
    this.lastActivityAt = now;
    this.prune(now);
  }

  public onCommandObserved(commandId: string): void {
    const now = Date.now();
    this.commands.push({ commandId, at: now });
    this.lastActivityAt = now;

    if (TEST_FAILURE_PATTERN.test(commandId)) {
      this.testFailures.push(now);
    }

    if (DIAGNOSTIC_PATTERN.test(commandId)) {
      this.diagnostics.push({ count: 1, at: now });
    }

    if (EDITING_PATTERN.test(commandId)) {
      this.edits.push(now);
    }

    this.prune(now);
  }

  public onDiagnosticsObserved(count: number): void {
    const now = Date.now();
    this.diagnostics.push({ count: Math.max(0, count), at: now });
    this.lastActivityAt = now;
    this.prune(now);
  }

  public onUndoRedoObserved(): void {
    const now = Date.now();
    this.undoRedoBursts.push(now);
    this.lastActivityAt = now;
    this.prune(now);
  }

  public onEditObserved(): void {
    const now = Date.now();
    this.edits.push(now);
    this.lastActivityAt = now;
    this.prune(now);
  }

  public evaluate(settings: CodeHearSettings, mode: EcosystemMode): IntentTransition | undefined {
    if (!settings.intentEngine?.enabled) {
      return undefined;
    }

    const now = Date.now();
    this.prune(now);

    const candidate = this.computeCandidate(now, mode);
    if (candidate.state === this.currentState) {
      this.pendingTransition = undefined;
      this.currentConfidence = candidate.confidence;
      this.currentReasons = candidate.reasons;
      return undefined;
    }

    if (candidate.confidence < 0.55) {
      return undefined;
    }

    const debounceMs = Math.max(150, settings.intentEngine.transitionDebounceMs);
    if (!this.pendingTransition || this.pendingTransition.state !== candidate.state) {
      this.pendingTransition = {
        state: candidate.state,
        confidence: candidate.confidence,
        reasons: candidate.reasons,
        since: now,
      };
      return undefined;
    }

    this.pendingTransition.confidence = candidate.confidence;
    this.pendingTransition.reasons = candidate.reasons;

    if (now - this.pendingTransition.since < debounceMs) {
      return undefined;
    }

    const transition: IntentTransition = {
      previous: this.currentState,
      current: candidate.state,
      confidence: candidate.confidence,
      reasons: candidate.reasons,
      at: now,
    };

    this.currentState = candidate.state;
    this.currentConfidence = candidate.confidence;
    this.currentReasons = candidate.reasons;
    this.lastTransitionAt = now;
    this.pendingTransition = undefined;

    this.transitionHandler?.(transition);
    return transition;
  }

  public getSummary(): IntentStateSummary {
    return {
      state: this.currentState,
      confidence: this.currentConfidence,
      reasons: this.currentReasons.slice(),
      lastTransitionAt: this.lastTransitionAt,
    };
  }

  public getRecentTestFailureCount(windowMs = 120000): number {
    const now = Date.now();
    this.prune(now);
    return this.testFailures.filter((item) => now - item <= windowMs).length;
  }

  private computeCandidate(now: number, mode: EcosystemMode): CandidateState {
    const inactiveForMs = now - this.lastActivityAt;
    const diagnosticsPressure = this.sumCounts(this.diagnostics, now, 45000);
    const testFailurePressure = this.countInWindow(this.testFailures, now, 90000);
    const undoBurstCount = this.countInWindow(this.undoRedoBursts, now, 25000);
    const recentEdits = this.countInWindow(this.edits, now, 45000);
    const rapidSwitches = this.countRapidFileSwitches(now, 25000);
    const navigationLoopScore = this.computeNavigationLoopScore(now, 60000);
    const backtrackingCount = this.computeBacktrackingCount(now, 45000);
    const fastScanning = this.computeFastScanning(now);

    const recentCommands = this.commands.filter((item) => now - item.at <= 60000);
    const sawReviewCommand = recentCommands.some((item) => REVIEW_COMMAND_PATTERN.test(item.commandId));
    const sawHandoffCommand = recentCommands.some((item) => HANDOFF_COMMAND_PATTERN.test(item.commandId));
    const longPauseWithBacktracking = inactiveForMs > 40000 && backtrackingCount >= 3;

    if (navigationLoopScore >= 3 || longPauseWithBacktracking) {
      return {
        state: "stuck",
        confidence: clamp01(0.82 + Math.min(0.12, navigationLoopScore * 0.03)),
        reasons: [
          "Repeated navigation loops were detected.",
          longPauseWithBacktracking
            ? "Long pause followed by repeated backtracking suggests disorientation."
            : "Backtracking command density is high.",
        ],
      };
    }

    if (sawHandoffCommand || mode === "collabhear") {
      return {
        state: "handoff",
        confidence: 0.8,
        reasons: ["Handoff-oriented command activity was observed."],
      };
    }

    if (sawReviewCommand || mode === "reviewhear" || mode === "githear" || mode === "securityhear") {
      return {
        state: "review",
        confidence: 0.79,
        reasons: ["Review-mode behavior and risk-review commands are active."],
      };
    }

    if (diagnosticsPressure >= 3 || mode === "debughear" || undoBurstCount >= 3) {
      return {
        state: "debug",
        confidence: clamp01(0.7 + Math.min(0.2, diagnosticsPressure * 0.03 + undoBurstCount * 0.03)),
        reasons: [
          diagnosticsPressure > 0
            ? `Diagnostic pressure is elevated (${diagnosticsPressure} recent signal${diagnosticsPressure === 1 ? "" : "s"}).`
            : "Diagnostic-focused mode is active.",
          undoBurstCount >= 3 ? "Undo/redo burst suggests active debugging or triage." : "",
        ].filter(Boolean),
      };
    }

    if (testFailurePressure >= 2 || mode === "testhear") {
      return {
        state: "verify",
        confidence: clamp01(0.72 + Math.min(0.18, testFailurePressure * 0.05)),
        reasons: [
          `Recent test-failure activity detected (${testFailurePressure}).`,
          "Verification workflow appears active.",
        ],
      };
    }

    if (recentEdits >= 4 && (diagnosticsPressure > 0 || mode === "ide" || mode === "perfhear")) {
      return {
        state: "fix",
        confidence: clamp01(0.66 + Math.min(0.2, recentEdits * 0.04)),
        reasons: [
          `Frequent edits observed (${recentEdits} in recent window).`,
          diagnosticsPressure > 0 ? "Edits are occurring alongside diagnostics." : "Edits suggest active implementation work.",
        ],
      };
    }

    if (rapidSwitches >= 4) {
      return {
        state: "investigate",
        confidence: clamp01(0.64 + Math.min(0.2, rapidSwitches * 0.03)),
        reasons: ["Rapid file switching suggests investigation across files."],
      };
    }

    if (fastScanning) {
      return {
        state: "explore",
        confidence: 0.68,
        reasons: ["Cursor movement speed and distance indicate exploratory scanning."],
      };
    }

    if (inactiveForMs > 90000) {
      return {
        state: "idle",
        confidence: 0.74,
        reasons: ["No strong recent activity signal was observed."],
      };
    }

    return {
      state: this.currentState,
      confidence: 0.56,
      reasons: ["State held because no stronger transition signal was stable enough."],
    };
  }

  private computeFastScanning(now: number): boolean {
    const samples = this.cursorSamples.filter((item) => now - item.at <= 12000);
    if (samples.length < 7) {
      return false;
    }

    const distances: number[] = [];
    for (let index = 1; index < samples.length; index += 1) {
      const previous = samples[index - 1];
      const current = samples[index];
      const lineDelta = Math.abs(current.line - previous.line);
      const charDelta = Math.abs(current.character - previous.character) / 80;
      distances.push(lineDelta + charDelta);
    }

    return average(distances) >= 4.5;
  }

  private computeNavigationLoopScore(now: number, windowMs: number): number {
    const navigationCommands = this.commands
      .filter((item) => now - item.at <= windowMs && NAV_COMMAND_PATTERN.test(item.commandId))
      .map((item) => item.commandId);

    if (navigationCommands.length < 6) {
      return 0;
    }

    let score = 0;
    for (let index = 2; index < navigationCommands.length; index += 1) {
      const a = navigationCommands[index - 2];
      const b = navigationCommands[index - 1];
      const c = navigationCommands[index];
      if (a === c && a !== b) {
        score += 1;
      }
    }

    return score;
  }

  private computeBacktrackingCount(now: number, windowMs: number): number {
    return this.commands.filter((item) => {
      if (now - item.at > windowMs) {
        return false;
      }

      return /codeHear\.(moveParent|movePreviousSibling)/i.test(item.commandId);
    }).length;
  }

  private countRapidFileSwitches(now: number, windowMs: number): number {
    const recent = this.fileSwitches.filter((item) => now - item.at <= windowMs);
    if (recent.length < 4) {
      return recent.length;
    }

    let switches = 0;
    for (let index = 1; index < recent.length; index += 1) {
      if (recent[index].uri !== recent[index - 1].uri) {
        switches += 1;
      }
    }

    return switches;
  }

  private sumCounts(entries: TimedCount[], now: number, windowMs: number): number {
    return entries
      .filter((entry) => now - entry.at <= windowMs)
      .reduce((sum, entry) => sum + Math.max(0, entry.count), 0);
  }

  private countInWindow(entries: number[], now: number, windowMs: number): number {
    return entries.filter((entry) => now - entry <= windowMs).length;
  }

  private prune(now: number): void {
    const cutoff = now - 300000;

    this.trimArray(this.cursorSamples, cutoff, (item) => item.at);
    this.trimArray(this.fileSwitches, cutoff, (item) => item.at);
    this.trimArray(this.commands, cutoff, (item) => item.at);
    this.trimArray(this.diagnostics, cutoff, (item) => item.at);
    this.trimArray(this.undoRedoBursts, cutoff, (item) => item);
    this.trimArray(this.testFailures, cutoff, (item) => item);
    this.trimArray(this.edits, cutoff, (item) => item);
  }

  private trimArray<T>(values: T[], cutoff: number, atSelector: (item: T) => number): void {
    while (values.length > 0 && atSelector(values[0]) < cutoff) {
      values.shift();
    }
  }
}
