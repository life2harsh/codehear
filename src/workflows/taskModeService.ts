import * as vscode from "vscode";
import { CodeHearSettings, TaskMode } from "../config/types";

interface TaskModePreset {
  verbosityProfile: CodeHearSettings["verbosityProfile"];
  autoAnnounceSyntaxIssues: boolean;
  autoAnnounceChangedLines: boolean;
  includeScopePath: boolean;
}

const TASK_MODE_PRESETS: Record<TaskMode, TaskModePreset> = {
  read: {
    verbosityProfile: "standard",
    autoAnnounceSyntaxIssues: false,
    autoAnnounceChangedLines: false,
    includeScopePath: true,
  },
  debug: {
    verbosityProfile: "detailed",
    autoAnnounceSyntaxIssues: true,
    autoAnnounceChangedLines: true,
    includeScopePath: true,
  },
  refactor: {
    verbosityProfile: "detailed",
    autoAnnounceSyntaxIssues: false,
    autoAnnounceChangedLines: true,
    includeScopePath: true,
  },
  "pr-review": {
    verbosityProfile: "standard",
    autoAnnounceSyntaxIssues: true,
    autoAnnounceChangedLines: true,
    includeScopePath: false,
  },
};

export class TaskModeService {
  public normalize(mode: string): TaskMode {
    if (mode === "read" || mode === "debug" || mode === "refactor" || mode === "pr-review") {
      return mode;
    }

    return "read";
  }

  public suggestModeFromGoal(goal: string): TaskMode {
    const lower = goal.toLowerCase();

    if (/(debug|bug|fail|error|stack|trace)/.test(lower)) {
      return "debug";
    }

    if (/(review|pr|pull request|smell|security|performance)/.test(lower)) {
      return "pr-review";
    }

    if (/(refactor|cleanup|rename|extract|simplify)/.test(lower)) {
      return "refactor";
    }

    return "read";
  }

  public describeMode(mode: TaskMode): string {
    if (mode === "debug") {
      return "Debug mode prioritizes diagnostics, stack frames, and breakpoint guidance.";
    }

    if (mode === "refactor") {
      return "Refactor mode prioritizes changed lines, structure, and impact awareness.";
    }

    if (mode === "pr-review") {
      return "PR review mode prioritizes risk hotspots and what to review first.";
    }

    return "Read mode prioritizes architecture orientation and scope understanding.";
  }

  public async applyMode(mode: TaskMode, applyPreset: boolean): Promise<void> {
    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("taskMode", mode, vscode.ConfigurationTarget.Workspace);

    if (!applyPreset) {
      return;
    }

    const preset = TASK_MODE_PRESETS[mode];
    await config.update("verbosityProfile", preset.verbosityProfile, vscode.ConfigurationTarget.Workspace);
    await config.update("autoAnnounceSyntaxIssues", preset.autoAnnounceSyntaxIssues, vscode.ConfigurationTarget.Workspace);
    await config.update("autoAnnounceChangedLines", preset.autoAnnounceChangedLines, vscode.ConfigurationTarget.Workspace);
    await config.update("includeScopePath", preset.includeScopePath, vscode.ConfigurationTarget.Workspace);
  }
}
