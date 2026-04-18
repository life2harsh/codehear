import { CodeHearSettings } from "../config/types";
import { IntentState } from "./intentStateEngine";

export interface ContextRescueSignal {
  triggered: boolean;
  confidence: number;
  reasons: string[];
}

export interface ContextRescueSummaryInput {
  fileLabel: string;
  functionLabel: string;
  topicLabel: string;
  landmarks: string[];
  intentState: IntentState;
  confidence: number;
  reasons: string[];
}

interface TimedEntry<T> {
  value: T;
  at: number;
}

const NAVIGATION_COMMAND_PATTERN =
  /codeHear\.(moveParent|moveNextSibling|movePreviousSibling|moveFirstChild|jumpNextFunction|jumpNextClass|jumpNextLoop|jumpNextErrorNode|jumpToNextDiagnostic|jumpToBookmark)/i;

const BACKTRACK_PATTERN = /codeHear\.(moveParent|movePreviousSibling|jumpToBookmark)/i;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export class ContextRescueService {
  private readonly fileSwitchHistory: Array<TimedEntry<string>> = [];
  private readonly navigationHistory: Array<TimedEntry<string>> = [];

  private lastProgressAt = Date.now();
  private lastAutoRescueAt = 0;
  private overrideAutoEnabled?: boolean;

  public setAutoEnabledOverride(enabled: boolean | undefined): void {
    this.overrideAutoEnabled = enabled;
  }

  public isAutoEnabled(settings: CodeHearSettings): boolean {
    if (typeof this.overrideAutoEnabled === "boolean") {
      return this.overrideAutoEnabled;
    }

    return settings.contextRescue?.autoEnabled ?? false;
  }

  public onFileSwitched(filePath: string): void {
    const now = Date.now();
    this.fileSwitchHistory.push({ value: filePath, at: now });
    this.prune(now);
  }

  public onCommandObserved(commandId: string): void {
    const now = Date.now();

    if (NAVIGATION_COMMAND_PATTERN.test(commandId)) {
      this.navigationHistory.push({ value: commandId, at: now });
    }

    if (/codeHear\.(nextMissionStep|missionStatus|reviewChangedFiles|explainCurrentDiagnostic|completeMission)/i.test(commandId)) {
      this.markProgress();
    }

    this.prune(now);
  }

  public markProgress(): void {
    this.lastProgressAt = Date.now();
  }

  public shouldAutoRescue(settings: CodeHearSettings): ContextRescueSignal {
    if (!this.isAutoEnabled(settings)) {
      return {
        triggered: false,
        confidence: 0.5,
        reasons: ["Auto context rescue is disabled."],
      };
    }

    const now = Date.now();
    const cooldownMs = Math.max(1000, settings.contextRescue?.cooldownMs ?? 45000);

    if (now - this.lastAutoRescueAt < cooldownMs) {
      return {
        triggered: false,
        confidence: 0.6,
        reasons: ["Auto rescue cooldown is active."],
      };
    }

    const signal = this.computeSignal(now);
    if (signal.triggered) {
      this.lastAutoRescueAt = now;
    }

    return signal;
  }

  public computeSignal(now = Date.now()): ContextRescueSignal {
    this.prune(now);

    const reasons: string[] = [];
    let confidence = 0.45;

    const recentSwitches = this.fileSwitchHistory.filter((entry) => now - entry.at <= 45000);
    const uniqueFiles = new Set(recentSwitches.map((entry) => entry.value));
    const repeatedSwitching = recentSwitches.length >= 6 && uniqueFiles.size <= 3;

    if (repeatedSwitching) {
      reasons.push("Repeated jumps between a small set of files were detected.");
      confidence += 0.2;
    }

    const backtrackingCount = this.navigationHistory.filter(
      (entry) => now - entry.at <= 45000 && BACKTRACK_PATTERN.test(entry.value),
    ).length;

    if (backtrackingCount >= 4) {
      reasons.push("Frequent parent or backward navigation suggests context drift.");
      confidence += 0.2;
    }

    const stalledForMs = now - this.lastProgressAt;
    if (stalledForMs > 120000 && backtrackingCount >= 2) {
      reasons.push("Long dwell without progress plus backtracking was observed.");
      confidence += 0.2;
    }

    return {
      triggered: reasons.length > 0,
      confidence: clamp01(confidence),
      reasons: reasons.length ? reasons : ["No disorientation signal crossed rescue thresholds."],
    };
  }

  public buildRescueSummary(input: ContextRescueSummaryInput): string {
    const confidencePercent = Math.round(clamp01(input.confidence) * 100);
    const landmarks = input.landmarks.length ? input.landmarks.join("; ") : "none";

    return [
      `Context rescue. You are in ${input.fileLabel}, function or scope ${input.functionLabel}.`,
      `You are currently chasing ${input.topicLabel}.`,
      `Recent landmarks: ${landmarks}.`,
      `Intent state is ${input.intentState}. Confidence ${confidencePercent} percent.`,
      `Why rescue triggered: ${input.reasons.join(" ")}`,
    ].join(" ");
  }

  private prune(now: number): void {
    const cutoff = now - 300000;

    this.trim(this.fileSwitchHistory, cutoff);
    this.trim(this.navigationHistory, cutoff);
  }

  private trim<T>(items: Array<TimedEntry<T>>, cutoff: number): void {
    while (items.length > 0 && items[0].at < cutoff) {
      items.shift();
    }
  }
}
