import { CodeHearSettings, EcosystemMode } from "../config/types";
import { IntentState } from "./intentStateEngine";

export interface NextActionSuggestion {
  id: string;
  title: string;
  commandId?: string;
  fallbackAction?: string;
  confidence: number;
  reason: string;
  intentState: IntentState;
  mode: EcosystemMode;
  createdAt: number;
}

export interface SuggestionContext {
  mode: EcosystemMode;
  intentState: IntentState;
  diagnosticsCount: number;
  changedLineCount: number;
  riskScore: number;
  recentTestFailures: number;
  missionActive: boolean;
  missionCompleted: boolean;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const uniqueById = (items: NextActionSuggestion[]): NextActionSuggestion[] => {
  const seen = new Set<string>();
  const output: NextActionSuggestion[] = [];

  for (const item of items) {
    if (seen.has(item.id)) {
      continue;
    }

    seen.add(item.id);
    output.push(item);
  }

  return output;
};

export class SuggestionEngine {
  private queue: NextActionSuggestion[] = [];
  private lastRefreshAt = 0;

  public refresh(context: SuggestionContext, settings: CodeHearSettings, force = false): NextActionSuggestion[] {
    if (!settings.suggestionEngine?.enabled) {
      this.queue = [];
      return this.queue;
    }

    const now = Date.now();
    if (!force && now - this.lastRefreshAt < 5000) {
      return this.queue.slice();
    }

    const candidates: NextActionSuggestion[] = [];

    if (context.diagnosticsCount > 0) {
      candidates.push({
        id: "jump-root-diagnostic",
        title: "Jump to root diagnostic?",
        commandId: "codeHear.jumpToNextDiagnostic",
        confidence: clamp01(0.78 + Math.min(0.17, context.diagnosticsCount * 0.03)),
        reason: `Detected ${context.diagnosticsCount} diagnostics in the active context.`,
        intentState: context.intentState,
        mode: context.mode,
        createdAt: now,
      });
    }

    if (context.intentState === "debug" || context.intentState === "stuck") {
      candidates.push({
        id: "open-likely-caller",
        title: "Open likely caller?",
        commandId: "codeHear.speakCallPath",
        confidence: context.intentState === "stuck" ? 0.74 : 0.69,
        reason: "Call-path narration usually unblocks debugging and disorientation loops.",
        intentState: context.intentState,
        mode: context.mode,
        createdAt: now,
      });
    }

    if (context.changedLineCount > 0 && (context.intentState === "fix" || context.riskScore >= 55)) {
      candidates.push({
        id: "summarize-changed-function",
        title: "Summarize changed function?",
        commandId: "codeHear.summarizeFunctionChangesSinceSave",
        confidence: clamp01(0.64 + Math.min(0.2, context.changedLineCount * 0.02)),
        reason: `There are ${context.changedLineCount} unsaved changed lines needing impact review.`,
        intentState: context.intentState,
        mode: context.mode,
        createdAt: now,
      });
    }

    if (context.mode === "reviewhear" || context.mode === "githear" || context.intentState === "review") {
      candidates.push({
        id: "review-changed-files",
        title: "Prioritize changed files now?",
        commandId: "codeHear.reviewChangedFiles",
        confidence: 0.76,
        reason: "Current mode and intent indicate review-first workflow.",
        intentState: context.intentState,
        mode: context.mode,
        createdAt: now,
      });
    }

    if (context.recentTestFailures > 0) {
      candidates.push({
        id: "run-impacted-tests",
        title: "Run impacted tests?",
        fallbackAction: "Run your focused test command for the affected module, then rerun this suggestion queue.",
        confidence: clamp01(0.68 + Math.min(0.15, context.recentTestFailures * 0.04)),
        reason: `Recent test-failure signals observed (${context.recentTestFailures}).`,
        intentState: context.intentState,
        mode: context.mode,
        createdAt: now,
      });
    }

    if (context.missionActive && !context.missionCompleted) {
      candidates.push({
        id: "advance-mission-step",
        title: "Advance mission to next step?",
        commandId: "codeHear.nextMissionStep",
        confidence: 0.62,
        reason: "An active mission is in progress and can be progressed explicitly.",
        intentState: context.intentState,
        mode: context.mode,
        createdAt: now,
      });
    }

    const maxQueueSize = Math.max(1, settings.suggestionEngine.maxQueueSize);
    this.queue = uniqueById(candidates)
      .sort((left, right) => right.confidence - left.confidence)
      .slice(0, maxQueueSize);

    this.lastRefreshAt = now;
    return this.queue.slice();
  }

  public getQueue(): NextActionSuggestion[] {
    return this.queue.slice();
  }

  public peek(): NextActionSuggestion | undefined {
    return this.queue[0];
  }

  public dismissTop(): NextActionSuggestion | undefined {
    const top = this.queue.shift();
    return top;
  }

  public acceptTop(): NextActionSuggestion | undefined {
    const top = this.queue.shift();
    return top;
  }

  public formatSuggestion(suggestion: NextActionSuggestion, index = 0): string {
    const confidence = Math.round(clamp01(suggestion.confidence) * 100);
    const rank = index > 0 ? `Suggestion ${index}. ` : "";
    return `${rank}${suggestion.title} Confidence ${confidence} percent. Reason: ${suggestion.reason}`;
  }
}
