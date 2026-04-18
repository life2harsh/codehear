import * as vscode from "vscode";
import { CodeHearSettings, EcosystemMode } from "../config/types";

const ACTIVE_MODE_STATE_KEY = "codeHear.mode.active";

export interface ModeDefinition {
  id: EcosystemMode;
  label: string;
  entryNarration: string;
  quickContext: string;
  primaryActions: string[];
}

const MODE_DEFINITIONS: ModeDefinition[] = [
  {
    id: "ide",
    label: "IDE",
    entryNarration: "IDE mode active. Deterministic structural navigation is primary.",
    quickContext: "Use parent, sibling, and block navigation for coding flow.",
    primaryActions: ["codeHear.quickContext", "codeHear.moveParent", "codeHear.moveNextSibling"],
  },
  {
    id: "repohear",
    label: "RepoHear",
    entryNarration: "RepoHear active. Repository orientation and reading path are primary.",
    quickContext: "Use repo overview and architecture-first exploration.",
    primaryActions: ["codeHear.understandRepo", "codeHear.intentQuery", "codeHear.speakCallPath"],
  },
  {
    id: "debughear",
    label: "DebugHear",
    entryNarration: "DebugHear active. Diagnostic triage and stack reasoning are primary.",
    quickContext: "Use diagnostic jump, explanation, and debug loop.",
    primaryActions: ["codeHear.jumpToNextDiagnostic", "codeHear.explainCurrentDiagnostic", "codeHear.startDebugCopilotLoop"],
  },
  {
    id: "reviewhear",
    label: "ReviewHear",
    entryNarration: "ReviewHear active. Risk-first change review is primary.",
    quickContext: "Use changed-file risk ordering and call path narration.",
    primaryActions: ["codeHear.reviewChangedFiles", "codeHear.reviewRiskSummaryLocal", "codeHear.speakCallPath"],
  },
  {
    id: "testhear",
    label: "TestHear",
    entryNarration: "TestHear active. Failure isolation and regression clues are primary.",
    quickContext: "Summarize failing test output and jump to likely impact zones.",
    primaryActions: ["codeHear.testFailureExplanationLocal", "codeHear.jumpToNextDiagnostic", "codeHear.intentQuery"],
  },
  {
    id: "learnhear",
    label: "LearnHear",
    entryNarration: "LearnHear active. Beginner-friendly explanations are primary.",
    quickContext: "Use concise context and local intent summaries in plain language.",
    primaryActions: ["codeHear.quickContext", "codeHear.summarizeIntentLocal", "codeHear.speakBreadcrumbPath"],
  },
  {
    id: "terminalhear",
    label: "TerminalHear",
    entryNarration: "TerminalHear active. Terminal output interpretation is primary.",
    quickContext: "Use test-failure explanation and diagnostics to translate terminal output.",
    primaryActions: ["codeHear.testFailureExplanationLocal", "codeHear.jumpToNextDiagnostic", "codeHear.quickContext"],
  },
  {
    id: "githear",
    label: "GitHear",
    entryNarration: "GitHear active. Staged and unstaged change awareness is primary.",
    quickContext: "Use changed-file review and handoff summary for commit confidence.",
    primaryActions: ["codeHear.reviewChangedFiles", "codeHear.reviewRiskSummaryLocal", "codeHear.generateHandoffSummary"],
  },
  {
    id: "dochear",
    label: "DocHear",
    entryNarration: "DocHear active. Structured documentation and usage mapping are primary.",
    quickContext: "Use repo overview and intent query to locate setup and troubleshooting.",
    primaryActions: ["codeHear.repoOverviewLocal", "codeHear.intentQuery", "codeHear.quickContext"],
  },
  {
    id: "securityhear",
    label: "SecurityHear",
    entryNarration: "SecurityHear active. Risky pattern narration and remediation are primary.",
    quickContext: "Use review risk summary and diagnostics for security hotspots.",
    primaryActions: ["codeHear.reviewRiskSummaryLocal", "codeHear.reviewChangedFiles", "codeHear.explainCurrentDiagnostic"],
  },
  {
    id: "perfhear",
    label: "PerfHear",
    entryNarration: "PerfHear active. Hotspot and complexity awareness are primary.",
    quickContext: "Use audio radar and changed-function summary for performance clues.",
    primaryActions: ["codeHear.audioRadar", "codeHear.summarizeFunctionChangesSinceSave", "codeHear.reviewRiskSummaryLocal"],
  },
  {
    id: "collabhear",
    label: "CollabHear",
    entryNarration: "CollabHear active. Collaboration handoff and standup summaries are primary.",
    quickContext: "Use handoff generation and mission status for shared team context.",
    primaryActions: ["codeHear.generateHandoffSummary", "codeHear.missionStatus", "codeHear.showRecentLandmarks"],
  },
  {
    id: "focushear",
    label: "FocusHear",
    entryNarration: "FocusHear active. Low-vision reduced-clutter flow is primary.",
    quickContext: "Concise narration and strong context cues are prioritized.",
    primaryActions: ["codeHear.quickContext", "codeHear.fileOrientationSummary", "codeHear.audioRadar"],
  },
];

const MODE_BY_ID = new Map(MODE_DEFINITIONS.map((mode) => [mode.id, mode]));

const MODE_SYNONYMS: Record<EcosystemMode, string[]> = {
  ide: ["ide", "editor", "code mode", "coding"],
  repohear: ["repohear", "repo hear", "repo here", "repo", "repository"],
  debughear: ["debughear", "debug hear", "debug here", "debug", "debugging"],
  reviewhear: ["reviewhear", "review hear", "review here", "review", "code review", "pr review"],
  testhear: ["testhear", "test hear", "test here", "test", "testing"],
  learnhear: ["learnhear", "learn hear", "learn here", "learn", "learning"],
  terminalhear: ["terminalhear", "terminal hear", "terminal here", "terminal", "console"],
  githear: ["githear", "git hear", "git here", "git", "source control"],
  dochear: ["dochear", "doc hear", "doc here", "docs", "documentation"],
  securityhear: ["securityhear", "security hear", "security here", "security", "secure"],
  perfhear: ["perfhear", "perf hear", "perf here", "performance", "perf"],
  collabhear: ["collabhear", "collab hear", "collab here", "collab", "collaboration", "handoff"],
  focushear: ["focushear", "focus hear", "focus here", "focus", "low vision"],
};

const normalizeVoiceText = (value: string): string =>
  value
    .toLowerCase()
    .replace(/\bgto\b/g, "go to")
    .replace(/\bgoto\b/g, "go to")
    .replace(/\bswtic\b/g, "switch")
    .replace(/\bswich\b/g, "switch")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const normalizeAlias = (value: string): string => value.toLowerCase().trim().replace(/\s+/g, " ");

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface VoiceModeResolution {
  normalizedText: string;
  matches: EcosystemMode[];
}

export class ModeManagerService {
  private transientMode?: EcosystemMode;

  public constructor(private readonly workspaceState: vscode.Memento) {}

  public listModes(): ModeDefinition[] {
    return MODE_DEFINITIONS.slice();
  }

  public normalizeMode(value: string, fallback: EcosystemMode = "ide"): EcosystemMode {
    const lower = value.trim().toLowerCase() as EcosystemMode;
    if (MODE_BY_ID.has(lower)) {
      return lower;
    }

    return fallback;
  }

  public getModeDefinition(mode: EcosystemMode): ModeDefinition {
    return MODE_BY_ID.get(mode) ?? MODE_BY_ID.get("ide")!;
  }

  public getCurrentMode(settings: CodeHearSettings): EcosystemMode {
    if (settings.modePersistPerWorkspace) {
      const saved = this.workspaceState.get<string>(ACTIVE_MODE_STATE_KEY);
      if (saved) {
        return this.normalizeMode(saved, settings.modeDefault);
      }
      return settings.modeDefault;
    }

    return this.transientMode ?? settings.modeDefault;
  }

  public async setCurrentMode(mode: EcosystemMode, settings: CodeHearSettings): Promise<void> {
    if (settings.modePersistPerWorkspace) {
      await this.workspaceState.update(ACTIVE_MODE_STATE_KEY, mode);
    } else {
      this.transientMode = mode;
      await this.workspaceState.update(ACTIVE_MODE_STATE_KEY, undefined);
    }

    await vscode.commands.executeCommand("setContext", "codeHear.activeMode", mode);
  }

  public describeMode(mode: EcosystemMode): string {
    const definition = this.getModeDefinition(mode);
    return `${definition.label} mode. ${definition.quickContext}`;
  }

  public parseVoiceIntent(rawText: string): VoiceModeResolution {
    const normalizedText = normalizeVoiceText(rawText);

    if (!normalizedText) {
      return { normalizedText, matches: [] };
    }

    const condensed = normalizedText.replace(/\s+/g, "");
    const matches: EcosystemMode[] = [];

    for (const mode of MODE_DEFINITIONS) {
      const aliases = MODE_SYNONYMS[mode.id];
      const hit = aliases.some((alias) => {
        const aliasNormalized = normalizeAlias(alias);
        if (!aliasNormalized) {
          return false;
        }

        const boundaryPattern = new RegExp(`(?:^|\\s)${escapeRegex(aliasNormalized)}(?:\\s|$)`);
        if (boundaryPattern.test(normalizedText)) {
          return true;
        }

        if (aliasNormalized.includes(" ")) {
          const aliasCondensed = aliasNormalized.replace(/\s+/g, "");
          return condensed.includes(aliasCondensed);
        }

        return false;
      });

      if (hit) {
        matches.push(mode.id);
      }
    }

    return {
      normalizedText,
      matches: [...new Set(matches)],
    };
  }

  public getModeChoiceItems(): Array<vscode.QuickPickItem & { mode: EcosystemMode }> {
    return MODE_DEFINITIONS.map((mode) => ({
      label: mode.label,
      description: mode.id,
      detail: mode.quickContext,
      mode: mode.id,
    }));
  }
}
