import * as path from "node:path";
import * as vscode from "vscode";
import { LocalAiService } from "../ai/localAiService";
import { CodeHearSettings, EcosystemMode } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { NarrationService } from "../narration/narrationService";
import { MissionEngineService, MissionTemplateId } from "../workflows/missionEngineService";
import { ModeManagerService } from "../workflows/modeManagerService";
import { PrReviewService } from "../workflows/prReviewService";
import { RepoInsightService } from "../workflows/repoInsightService";
import { SessionMemoryService } from "../workflows/sessionMemoryService";

const encoder = new TextEncoder();

const modeLabel = (mode: EcosystemMode): string => {
  if (mode === "ide") {
    return "IDE";
  }

  if (mode === "repohear") {
    return "RepoHear";
  }

  if (mode === "debughear") {
    return "DebugHear";
  }

  if (mode === "reviewhear") {
    return "ReviewHear";
  }

  if (mode === "testhear") {
    return "TestHear";
  }

  if (mode === "learnhear") {
    return "LearnHear";
  }

  if (mode === "terminalhear") {
    return "TerminalHear";
  }

  if (mode === "githear") {
    return "GitHear";
  }

  if (mode === "dochear") {
    return "DocHear";
  }

  if (mode === "securityhear") {
    return "SecurityHear";
  }

  if (mode === "perfhear") {
    return "PerfHear";
  }

  if (mode === "collabhear") {
    return "CollabHear";
  }

  return "FocusHear";
};

const formatLandmark = (landmark: ReturnType<SessionMemoryService["getRecentLandmarks"]>[number]): string => {
  const uri = vscode.Uri.parse(landmark.uri);
  const name = path.basename(uri.fsPath);
  return `${landmark.label} (${name}:${landmark.line + 1})`;
};

export class EcosystemCommands {
  private readonly modeOutput = vscode.window.createOutputChannel("CodeHear Modes");
  private readonly aiOutput = vscode.window.createOutputChannel("CodeHear Local AI");
  private readonly handoffOutput = vscode.window.createOutputChannel("CodeHear Handoff");

  public constructor(
    private readonly narrationService: NarrationService,
    private readonly settingsProvider: () => CodeHearSettings,
    private readonly logger: Logger,
    private readonly localAiService: LocalAiService,
    private readonly modeManager: ModeManagerService,
    private readonly missionEngine: MissionEngineService,
    private readonly repoInsightService: RepoInsightService,
    private readonly prReviewService: PrReviewService,
    private readonly sessionMemoryService: SessionMemoryService,
    private readonly onCommandExecuted?: (commandId: string) => void,
  ) {}

  public register(context: vscode.ExtensionContext): void {
    const register = (commandId: string, handler: () => Promise<void>): vscode.Disposable =>
      vscode.commands.registerCommand(commandId, async () => {
        this.onCommandExecuted?.(commandId);
        await handler();
      });

    context.subscriptions.push(
      this.modeOutput,
      this.aiOutput,
      this.handoffOutput,
      register("codeHear.switchMode", async () => this.switchMode()),
      register("codeHear.switchModeByVoice", async () => this.switchModeByVoice()),
      register("codeHear.currentMode", async () => this.currentMode()),
      register("codeHear.listModes", async () => this.listModes()),
      register("codeHear.startMission", async () => this.startMission()),
      register("codeHear.nextMissionStep", async () => this.nextMissionStep()),
      register("codeHear.repeatMissionStep", async () => this.repeatMissionStep()),
      register("codeHear.missionStatus", async () => this.missionStatus()),
      register("codeHear.completeMission", async () => this.completeMission()),
      register("codeHear.checkLocalAiStatus", async () => this.checkLocalAiStatus()),
      register("codeHear.selectLocalAiModel", async () => this.selectLocalAiModel()),
      register("codeHear.repoOverviewLocal", async () => this.repoOverviewLocal()),
      register("codeHear.reviewRiskSummaryLocal", async () => this.reviewRiskSummaryLocal()),
      register("codeHear.testFailureExplanationLocal", async () => this.testFailureExplanationLocal()),
      register("codeHear.generateHandoffSummary", async () => this.generateHandoffSummary()),
    );
  }

  private async switchMode(): Promise<void> {
    const settings = this.settingsProvider();
    const pick = await vscode.window.showQuickPick(this.modeManager.getModeChoiceItems(), {
      title: "CodeHear Switch Mode",
      placeHolder: "Choose ecosystem mode",
      canPickMany: false,
      ignoreFocusOut: false,
    });

    if (!pick) {
      await this.narrateError("Mode switch cancelled.");
      return;
    }

    await this.modeManager.setCurrentMode(pick.mode, settings);
    await this.narrateModeConfirmation(pick.mode);
  }

  private async switchModeByVoice(): Promise<void> {
    const settings = this.settingsProvider();
    const raw = await vscode.window.showInputBox({
      title: "CodeHear Voice Mode Switch",
      prompt: "Speak or type mode command, for example: Switch to DebugHear mode",
      placeHolder: "Switch to RepoHear",
      ignoreFocusOut: false,
    });

    if (!raw || !raw.trim()) {
      await this.narrateError("Voice mode switch cancelled.");
      return;
    }

    const resolution = this.modeManager.parseVoiceIntent(raw);
    if (!resolution.matches.length) {
      const modeNames = this.modeManager.listModes().map((mode) => mode.label).join(", ");
      await this.narrateError(`Could not map voice intent to a mode. Available modes are: ${modeNames}.`);
      return;
    }

    let targetMode = resolution.matches[0];

    if (resolution.matches.length > 1) {
      const pick = await vscode.window.showQuickPick(
        resolution.matches.map((match) => {
          const definition = this.modeManager.getModeDefinition(match);
          return {
            label: definition.label,
            description: match,
            detail: definition.quickContext,
            mode: match,
          };
        }),
        {
          title: "CodeHear Voice Intent Was Ambiguous",
          placeHolder: "Select intended mode",
          canPickMany: false,
          ignoreFocusOut: false,
        },
      );

      if (!pick) {
        await this.narrateError("Voice mode switch cancelled during disambiguation.");
        return;
      }

      targetMode = pick.mode;
    }

    await this.modeManager.setCurrentMode(targetMode, settings);
    await this.narrateModeConfirmation(targetMode);
  }

  private async currentMode(): Promise<void> {
    const settings = this.settingsProvider();
    const mode = this.modeManager.getCurrentMode(settings);
    await this.narrateDescribe(`Current mode is ${modeLabel(mode)}. ${this.modeManager.describeMode(mode)}`, true);
  }

  private async listModes(): Promise<void> {
    const settings = this.settingsProvider();
    const modes = this.modeManager.listModes();

    this.modeOutput.clear();
    this.modeOutput.appendLine("CodeHear Ecosystem Modes");
    this.modeOutput.appendLine("");

    for (const mode of modes) {
      this.modeOutput.appendLine(`${mode.label} (${mode.id})`);
      this.modeOutput.appendLine(`  Entry: ${mode.entryNarration}`);
      this.modeOutput.appendLine(`  Quick context: ${mode.quickContext}`);
      this.modeOutput.appendLine(`  Primary actions: ${mode.primaryActions.join(", ")}`);
      this.modeOutput.appendLine("");
    }

    this.modeOutput.show(true);

    const current = this.modeManager.getCurrentMode(settings);
    await this.narrateDescribe(
      `Mode list opened. Current mode is ${modeLabel(current)}. ${modes.length} modes available.`,
      true,
    );
  }

  private async startMission(): Promise<void> {
    const settings = this.settingsProvider();
    const pick = await vscode.window.showQuickPick(
      this.missionEngine.listTemplates().map((template) => ({
        label: template.label,
        description: template.id,
        detail: template.description,
        template: template.id,
      })),
      {
        title: "CodeHear Start Mission",
        placeHolder: "Choose mission template",
        canPickMany: false,
        ignoreFocusOut: false,
      },
    );

    if (!pick) {
      await this.narrateError("Mission start cancelled.");
      return;
    }

    const goal = await vscode.window.showInputBox({
      title: "Mission Goal",
      prompt: "Describe mission objective",
      placeHolder: "Fix token validation bug in login flow",
      ignoreFocusOut: false,
    });

    if (!goal || !goal.trim()) {
      await this.narrateError("Mission start cancelled. No goal provided.");
      return;
    }

    const state = await this.missionEngine.startMission(pick.template as MissionTemplateId, goal.trim());
    await this.applySuggestedModeForMission(state.template, settings);

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: `Mission started. Step 1 of ${state.steps.length}: ${state.steps[0]}`,
        forceSpeak: true,
        earconOverride: "pop",
      },
      settings,
    );
  }

  private async nextMissionStep(): Promise<void> {
    const settings = this.settingsProvider();
    const result = await this.missionEngine.nextStep();

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: result.message,
        forceSpeak: true,
        earconOverride: "pop",
      },
      settings,
    );
  }

  private async repeatMissionStep(): Promise<void> {
    const result = this.missionEngine.repeatStep();
    await this.narrateDescribe(result.message, true);
  }

  private async missionStatus(): Promise<void> {
    const result = this.missionEngine.status();
    await this.narrateDescribe(result.message, true);
  }

  private async completeMission(): Promise<void> {
    const settings = this.settingsProvider();
    const result = await this.missionEngine.completeMission();
    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: result.message,
        forceSpeak: true,
        earconOverride: "swoosh",
      },
      settings,
    );
  }

  private async checkLocalAiStatus(): Promise<void> {
    const settings = this.settingsProvider();
    const health = await this.localAiService.checkHealth(settings);
    let models: string[] = [];

    try {
      models = await this.localAiService.listModels(settings);
    } catch (error) {
      this.logger.warn(`Model listing failed while checking local AI status: ${error instanceof Error ? error.message : String(error)}`);
    }

    const enabledText = settings.localAI.enabled ? "enabled" : "disabled";
    const healthText = health.healthy ? "healthy" : "unavailable";
    const modelText = models.length ? `Installed models: ${models.slice(0, 8).join(", ")}.` : "No models detected.";

    this.aiOutput.clear();
    this.aiOutput.appendLine("CodeHear Local AI Status");
    this.aiOutput.appendLine("");
    this.aiOutput.appendLine(`Feature toggle: ${enabledText}`);
    this.aiOutput.appendLine(`Service status: ${healthText}`);
    this.aiOutput.appendLine(`Current model: ${settings.localAI.model}`);
    this.aiOutput.appendLine(modelText);
    this.aiOutput.show(true);

    const spoken = health.healthy
      ? `Local AI is ${healthText} and currently ${enabledText}. ${modelText}`
      : `Local AI is unavailable. ${health.message}. Install Ollama and run ollama serve.`;

    await this.narrateDescribe(spoken, true);
  }

  private async selectLocalAiModel(): Promise<void> {
    const settings = this.settingsProvider();
    let models: string[] = [];

    try {
      models = await this.localAiService.listModels(settings);
    } catch (error) {
      const failure = this.localAiService.getFailureMessage(error);
      const guidance = failure.suggestedFix ? ` ${failure.suggestedFix}` : "";
      await this.narrateError(`Could not list local models. ${failure.spoken}${guidance}`);
      return;
    }

    if (!models.length) {
      await this.narrateError("No local models found. Run ollama pull <model>, then retry.");
      return;
    }

    const pick = await vscode.window.showQuickPick(models, {
      title: "CodeHear Select Local AI Model",
      placeHolder: "Choose installed Ollama model",
      canPickMany: false,
      ignoreFocusOut: false,
    });

    if (!pick) {
      await this.narrateError("Model selection cancelled.");
      return;
    }

    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("localAI.model", pick, vscode.ConfigurationTarget.Workspace);
    await config.update("localAI.provider", "ollama", vscode.ConfigurationTarget.Workspace);

    await this.narrateDescribe(`Local AI model updated to ${pick}.`, true);
  }

  private async repoOverviewLocal(): Promise<void> {
    const settings = this.settingsProvider();

    if (settings.localAI.enabled && settings.localAI.spokenNoticeEnabled) {
      await this.narrateDescribe("Using local AI reasoning.", true);
    }

    const report = await this.repoInsightService.buildReport(settings);
    await this.narrateDescribe(report.narration, true);
  }

  private async reviewRiskSummaryLocal(): Promise<void> {
    const settings = this.settingsProvider();
    const report = await this.prReviewService.analyzeCurrentChanges();

    let summary = report.narration;
    if (settings.localAI.enabled) {
      summary = await this.tryLocalReasoning(
        [
          "Summarize code review risk for accessibility narration in 3 short sentences.",
          "Prioritize high risk first and include one immediate next action.",
          `Changed files: ${report.fileCount}`,
          `Review-first list: ${report.reviewFirst.join(" | ")}`,
          `Per-file notes: ${report.changedFiles
            .slice(0, 10)
            .map((file) => `${file.path} (${file.riskLevel}) ${file.reasons.join(", ")}`)
            .join(" || ")}`,
        ].join("\n"),
        summary,
      );
    }

    await this.narrateDescribe(summary, true);
  }

  private async testFailureExplanationLocal(): Promise<void> {
    const settings = this.settingsProvider();
    const failureText = await vscode.window.showInputBox({
      title: "CodeHear Test Failure Explanation",
      prompt: "Paste failing test message or stack excerpt",
      placeHolder: "AssertionError: expected 401 to equal 200",
      ignoreFocusOut: false,
    });

    if (!failureText || !failureText.trim()) {
      await this.narrateError("Test failure explanation cancelled.");
      return;
    }

    const deterministic = this.buildDeterministicTestFailureFallback(failureText);
    const summary = settings.localAI.enabled
      ? await this.tryLocalReasoning(
          [
            "Explain a test failure for an accessibility-first coding assistant.",
            "Return 3 concise sentences: likely cause, high-confidence fix direction, and verification step.",
            "Failure text:",
            failureText,
          ].join("\n"),
          deterministic,
        )
      : deterministic;

    await this.narrateDescribe(summary, true);
  }

  private async generateHandoffSummary(): Promise<void> {
    const settings = this.settingsProvider();
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];

    if (!workspaceFolder) {
      await this.narrateError("No workspace folder is open for handoff generation.");
      return;
    }

    const currentMode = this.modeManager.getCurrentMode(settings);
    const landmarks = this.sessionMemoryService.getRecentLandmarks().slice(0, 8);
    const review = await this.prReviewService.analyzeCurrentChanges();
    const missionStatus = this.missionEngine.status().message;

    const deterministicSummary = [
      `Current mode: ${modeLabel(currentMode)}.`,
      `Changed code files: ${review.fileCount}.`,
      review.reviewFirst.length ? `Review-first: ${review.reviewFirst.slice(0, 4).join(", ")}.` : "No prioritized review queue.",
      missionStatus,
      landmarks.length
        ? `Recent landmarks: ${landmarks.map((landmark) => formatLandmark(landmark)).join("; ")}.`
        : "No recent landmarks recorded.",
      "Next step: Validate highest-risk changes and run focused tests before merge.",
    ].join(" ");

    const spokenSummary = settings.localAI.enabled
      ? await this.tryLocalReasoning(
          [
            "Create a collaboration handoff summary for blind and sighted developers.",
            "Format as 4 short spoken sentences with what changed, what blocked, and next step.",
            deterministicSummary,
          ].join("\n"),
          deterministicSummary,
        )
      : deterministicSummary;

    const outputDir = vscode.Uri.joinPath(workspaceFolder.uri, ".codehear");
    await vscode.workspace.fs.createDirectory(outputDir);

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const outputFile = vscode.Uri.joinPath(outputDir, `handoff-summary-${timestamp}.md`);

    const text = [
      "# CodeHear Accessibility Handoff",
      "",
      `Generated: ${new Date().toISOString()}`,
      `Mode: ${modeLabel(currentMode)} (${currentMode})`,
      "",
      "## Spoken Summary",
      spokenSummary,
      "",
      "## Key Landmarks",
      ...(landmarks.length ? landmarks.map((landmark) => `- ${formatLandmark(landmark)}`) : ["- none"]),
      "",
      "## Review Snapshot",
      `- Changed files: ${review.fileCount}`,
      ...(review.reviewFirst.length ? review.reviewFirst.map((item) => `- ${item}`) : ["- no changes detected"]),
      "",
      "## Mission",
      `- ${missionStatus}`,
      "",
    ].join("\n");

    await vscode.workspace.fs.writeFile(outputFile, encoder.encode(text));

    this.handoffOutput.clear();
    this.handoffOutput.appendLine(text);
    this.handoffOutput.appendLine(`Saved to: ${outputFile.fsPath}`);
    this.handoffOutput.show(true);

    await this.narrateDescribe(`Handoff summary generated. Saved to ${outputFile.fsPath}. ${spokenSummary}`, true);
  }

  private async narrateModeConfirmation(mode: EcosystemMode): Promise<void> {
    const label = modeLabel(mode);
    await this.narrateDescribe(`Switched to ${label}. Current mode is ${label}.`, true);
    const definition = this.modeManager.getModeDefinition(mode);
    await this.narrateDescribe(definition.entryNarration, true);
  }

  private async applySuggestedModeForMission(template: MissionTemplateId, settings: CodeHearSettings): Promise<void> {
    const suggestedMode: EcosystemMode =
      template === "bug-fix"
        ? "debughear"
        : template === "review"
          ? "reviewhear"
          : template === "test-fix"
            ? "testhear"
            : "ide";

    await this.modeManager.setCurrentMode(suggestedMode, settings);
  }

  private async narrateDescribe(message: string, forceSpeak = false): Promise<void> {
    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: message,
        forceSpeak,
      },
      this.settingsProvider(),
    );
  }

  private async narrateError(message: string): Promise<void> {
    await this.narrationService.narrate(
      {
        action: "error",
        fallbackMessage: message,
        forceSpeak: true,
      },
      this.settingsProvider(),
    );
  }

  private async tryLocalReasoning(prompt: string, fallback: string): Promise<string> {
    const settings = this.settingsProvider();

    try {
      if (settings.localAI.spokenNoticeEnabled) {
        await this.narrateDescribe("Using local AI reasoning.", true);
      }
      return await this.localAiService.generate(prompt, settings);
    } catch (error) {
      const failure = this.localAiService.getFailureMessage(error);
      const guidance = failure.suggestedFix ? ` ${failure.suggestedFix}` : "";
      await this.narrateError(`Local AI reasoning unavailable: ${failure.spoken}${guidance}`);
      return fallback;
    }
  }

  private buildDeterministicTestFailureFallback(rawFailure: string): string {
    const failure = rawFailure.toLowerCase();

    if (failure.includes("assert") || failure.includes("expected")) {
      return "Test assertion mismatch detected. Compare expected versus actual values, then inspect recent changes around the assertion path.";
    }

    if (failure.includes("timeout") || failure.includes("timed out")) {
      return "Test timeout detected. Check blocking calls, unresolved async operations, and retry loops in the failing path.";
    }

    if (failure.includes("typeerror") || failure.includes("undefined") || failure.includes("null")) {
      return "Runtime null or type failure detected. Validate inputs and guard clauses before property access in the failing scope.";
    }

    return "Failure captured. Start with stack top location, verify recent edits in that function, and rerun a focused test to confirm the fix.";
  }
}
