import * as vscode from "vscode";

const MISSION_STATE_KEY = "codeHear.mission.state";

export type MissionTemplateId = "bug-fix" | "feature" | "review";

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
];

export interface MissionStepStatus {
  message: string;
  state?: MissionState;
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

    return [
      `Scope review objective: ${goal}`,
      "Narrate changed files in risk order",
      "Validate hotspots and unresolved concerns",
      "Generate collaboration handoff with next steps",
    ];
  }
}
