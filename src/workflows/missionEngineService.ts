import * as vscode from "vscode";
import type { IntentState } from "./intentStateEngine";

const MISSION_STATE_KEY = "codeHear.mission.state";

export type MissionTemplateId = "bug-fix" | "feature" | "review" | "test-fix";

export interface MissionTemplate {
  id: MissionTemplateId;
  label: string;
  description: string;
}

export interface MissionState {
  template: MissionTemplateId;
  goal: string;
  steps: string[];
  currentStepIndex: number;
  completed: boolean;
  startedAt: string;
  completedAt?: string;
  autopilotSnapshot?: MissionAutopilotSnapshot;
}

export interface MissionAutopilotSnapshot {
  diagnosticsCount: number;
  testFailureCount: number;
  changedFileCount: number;
  intentState: IntentState;
}

const MISSION_TEMPLATES: MissionTemplate[] = [
  {
    id: "bug-fix",
    label: "Bug-Fix Mission",
    description: "Find, explain, patch, and validate a defect.",
  },
  {
    id: "feature",
    label: "Feature Mission",
    description: "Plan, implement, and verify a new capability.",
  },
  {
    id: "review",
    label: "Review Mission",
    description: "Assess changed code risk and produce next actions.",
  },
  {
    id: "test-fix",
    label: "Test-Fix Mission",
    description: "Isolate failing tests, patch root cause, and verify clean pass.",
  },
];

export interface MissionStepStatus {
  message: string;
  state?: MissionState;
  replanned?: boolean;
  confidence?: number;
  reasons?: string[];
}

export class MissionEngineService {
  public constructor(private readonly workspaceState: vscode.Memento) {}

  public listTemplates(): MissionTemplate[] {
    return MISSION_TEMPLATES.slice();
  }

  public getTemplate(id: MissionTemplateId): MissionTemplate {
    return MISSION_TEMPLATES.find((item) => item.id === id) ?? MISSION_TEMPLATES[0];
  }

  public getState(): MissionState | undefined {
    return this.workspaceState.get<MissionState>(MISSION_STATE_KEY);
  }

  public async startMission(template: MissionTemplateId, goal: string): Promise<MissionState> {
    const nextState: MissionState = {
      template,
      goal,
      steps: this.buildSteps(template, goal),
      currentStepIndex: 0,
      completed: false,
      startedAt: new Date().toISOString(),
    };

    await this.workspaceState.update(MISSION_STATE_KEY, nextState);
    return nextState;
  }

  public async nextStep(): Promise<MissionStepStatus> {
    const state = this.getState();
    if (!state) {
      return {
        message: "No mission is active. Start a mission first.",
      };
    }

    if (state.completed) {
      return {
        message: "Mission is already complete.",
        state,
      };
    }

    const nextIndex = state.currentStepIndex + 1;
    if (nextIndex >= state.steps.length) {
      const completed = {
        ...state,
        currentStepIndex: state.steps.length - 1,
        completed: true,
        completedAt: new Date().toISOString(),
      };
      await this.workspaceState.update(MISSION_STATE_KEY, completed);
      return {
        message: `Step ${state.steps.length} of ${state.steps.length}. Mission complete.`,
        state: completed,
      };
    }

    const updated = {
      ...state,
      currentStepIndex: nextIndex,
    };

    await this.workspaceState.update(MISSION_STATE_KEY, updated);

    return {
      message: `Step ${nextIndex + 1} of ${updated.steps.length}: ${updated.steps[nextIndex]}`,
      state: updated,
    };
  }

  public repeatStep(): MissionStepStatus {
    const state = this.getState();
    if (!state) {
      return {
        message: "No mission is active. Start a mission first.",
      };
    }

    return {
      message: `Step ${state.currentStepIndex + 1} of ${state.steps.length}: ${state.steps[state.currentStepIndex]}`,
      state,
    };
  }

  public status(): MissionStepStatus {
    const state = this.getState();
    if (!state) {
      return {
        message: "No mission is active.",
      };
    }

    const template = this.getTemplate(state.template);
    const tail = state.completed ? "Mission complete." : "Mission in progress.";
    return {
      message:
        `${template.label}. Step ${state.currentStepIndex + 1} of ${state.steps.length}. ` +
        `${state.steps[state.currentStepIndex]}. ${tail}`,
      state,
    };
  }

  public async completeMission(): Promise<MissionStepStatus> {
    const state = this.getState();
    if (!state) {
      return {
        message: "No mission is active.",
      };
    }

    const completed = {
      ...state,
      completed: true,
      currentStepIndex: Math.max(0, state.steps.length - 1),
      completedAt: new Date().toISOString(),
    };

    await this.workspaceState.update(MISSION_STATE_KEY, completed);

    return {
      message: `Mission complete. ${completed.steps.length} steps tracked for goal: ${completed.goal}.`,
      state: completed,
    };
  }

  public async replanIfNeeded(
    snapshot: MissionAutopilotSnapshot,
    autopilotEnabled: boolean,
  ): Promise<MissionStepStatus | undefined> {
    if (!autopilotEnabled) {
      return undefined;
    }

    const state = this.getState();
    if (!state || state.completed) {
      return undefined;
    }

    const previous = state.autopilotSnapshot;
    if (!previous) {
      const seeded = {
        ...state,
        autopilotSnapshot: snapshot,
      };
      await this.workspaceState.update(MISSION_STATE_KEY, seeded);
      return undefined;
    }

    const reasons: string[] = [];
    if (snapshot.diagnosticsCount !== previous.diagnosticsCount) {
      reasons.push(
        snapshot.diagnosticsCount > previous.diagnosticsCount
          ? `diagnostics increased to ${snapshot.diagnosticsCount}`
          : `diagnostics dropped to ${snapshot.diagnosticsCount}`,
      );
    }

    if (snapshot.testFailureCount !== previous.testFailureCount) {
      reasons.push(
        snapshot.testFailureCount > previous.testFailureCount
          ? `test failures increased to ${snapshot.testFailureCount}`
          : `test failures dropped to ${snapshot.testFailureCount}`,
      );
    }

    if (snapshot.changedFileCount > previous.changedFileCount) {
      reasons.push(`changed-file scope expanded to ${snapshot.changedFileCount}`);
    }

    if (snapshot.intentState !== previous.intentState) {
      reasons.push(`intent shifted from ${previous.intentState} to ${snapshot.intentState}`);
    }

    if (!reasons.length) {
      return undefined;
    }

    const updatedSteps = this.buildAdaptiveSteps(state.template, state.goal, snapshot);
    const updatedState: MissionState = {
      ...state,
      steps: updatedSteps,
      currentStepIndex: Math.min(state.currentStepIndex, updatedSteps.length - 1),
      autopilotSnapshot: snapshot,
    };

    await this.workspaceState.update(MISSION_STATE_KEY, updatedState);

    const confidence = Math.min(0.95, 0.62 + reasons.length * 0.08);
    return {
      message:
        `Mission autopilot replanned. Step ${updatedState.currentStepIndex + 1} of ${updatedState.steps.length}: ` +
        `${updatedState.steps[updatedState.currentStepIndex]}. Replan reasons: ${reasons.join(", ")}.`,
      state: updatedState,
      replanned: true,
      confidence,
      reasons,
    };
  }

  private buildSteps(template: MissionTemplateId, goal: string): string[] {
    if (template === "bug-fix") {
      return [
        `Reproduce and localize bug: ${goal}`,
        "Narrate likely cause and verify stack/diagnostic context",
        "Patch logic and summarize changed function intent",
        "Validate with tests and share handoff summary",
      ];
    }

    if (template === "feature") {
      return [
        `Clarify feature intent: ${goal}`,
        "Locate target files and integration points",
        "Implement with structural checkpoints",
        "Review risks and produce handoff summary",
      ];
    }

    if (template === "test-fix") {
      return [
        `Capture failing test and scope: ${goal}`,
        "Locate failing assertion path and related call path",
        "Patch root cause with deterministic validation",
        "Re-run focused tests and capture pass confirmation",
      ];
    }

    return [
      `Scope review objective: ${goal}`,
      "Narrate changed files in risk order",
      "Validate hotspots and unresolved concerns",
      "Generate collaboration handoff with next steps",
    ];
  }

  private buildAdaptiveSteps(
    template: MissionTemplateId,
    goal: string,
    snapshot: MissionAutopilotSnapshot,
  ): string[] {
    const base = this.buildSteps(template, goal);
    const adaptiveSignals: string[] = [];

    if (snapshot.diagnosticsCount > 0) {
      adaptiveSignals.push(`Resolve top ${Math.min(snapshot.diagnosticsCount, 3)} diagnostics blocking progress`);
    }

    if (snapshot.testFailureCount > 0) {
      adaptiveSignals.push(`Stabilize ${snapshot.testFailureCount} failing test signal${snapshot.testFailureCount === 1 ? "" : "s"}`);
    }

    if (snapshot.changedFileCount > 0) {
      adaptiveSignals.push(`Re-scope edits across ${snapshot.changedFileCount} changed file${snapshot.changedFileCount === 1 ? "" : "s"}`);
    }

    if (snapshot.intentState === "stuck") {
      adaptiveSignals.push("Run context rescue checkpoint before continuing");
    }

    if (!adaptiveSignals.length) {
      return base;
    }

    return [
      `${base[0]} (autopilot update)`,
      ...adaptiveSignals,
      ...base.slice(1),
    ].slice(0, 6);
  }
}
