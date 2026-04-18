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
      register("codeHear.openActionCenter", async () => this.openActionCenter()),
      register("codeHear.currentMode", async () => this.currentMode()),
      register("codeHear.listModes", async () => this.listModes()),
      register("codeHear.startMission", async () => this.startMission()),
      register("codeHear.nextMissionStep", async () => this.nextMissionStep()),
      register("codeHear.repeatMissionStep", async () => this.repeatMissionStep()),
      register("codeHear.missionStatus", async () => this.missionStatus()),
      register("codeHear.completeMission", async () => this.completeMission()),
      register("codeHear.checkLocalAiStatus", async () => this.checkLocalAiStatus()),
      register("codeHear.pullLocalAiModel", async () => this.pullLocalAiModel()),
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

    await this.narrateDescribe(
      "Voice mode switch ready. Speak or type a target like repo hear, debug hear, or focus hear. If voice input is not captured, an accessible mode picker will open.",
      true,
    );

    const raw = await vscode.window.showInputBox({
      title: "CodeHear Voice Mode Switch",
      prompt: "Speak or type mode command, for example: Switch to DebugHear mode",
      placeHolder: "Switch to RepoHear",
      ignoreFocusOut: false,
    });

    if (!raw || !raw.trim()) {
      const fallbackMode = await this.pickModeWithAccessibleFallback("Voice input was not captured.");
      if (!fallbackMode) {
        return;
      }

      await this.modeManager.setCurrentMode(fallbackMode, settings);
      await this.narrateModeConfirmation(fallbackMode);
      return;
    }

    const resolution = this.modeManager.parseVoiceIntent(raw);
    if (!resolution.matches.length) {
      const fallbackMode = await this.pickModeWithAccessibleFallback(
        `Could not map phrase ${resolution.normalizedText || "unknown"} to a mode.`,
      );
      if (!fallbackMode) {
        return;
      }

      await this.modeManager.setCurrentMode(fallbackMode, settings);
      await this.narrateModeConfirmation(fallbackMode);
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
        const fallbackMode = await this.pickModeWithAccessibleFallback(
          "Voice intent disambiguation was cancelled.",
        );
        if (!fallbackMode) {
          return;
        }

        targetMode = fallbackMode;
      } else {
        targetMode = pick.mode;
      }
    }

    await this.modeManager.setCurrentMode(targetMode, settings);
    await this.narrateModeConfirmation(targetMode);
  }

  private async currentMode(): Promise<void> {
    const settings = this.settingsProvider();
    const mode = this.modeManager.getCurrentMode(settings);
    await this.narrateDescribe(`Current mode is ${modeLabel(mode)}. ${this.modeManager.describeMode(mode)}`, true);
  }

  private async openActionCenter(): Promise<void> {
    const curated: Array<vscode.QuickPickItem & { commandId: string }> = [
      {
        label: "Switch Ecosystem Mode",
        description: "Modes",
        detail: "Pick mode manually.",
        commandId: "codeHear.switchMode",
      },
      {
        label: "Switch Mode By Voice Intent",
        description: "Modes",
        detail: "Voice or typed intent with accessible fallback picker.",
        commandId: "codeHear.switchModeByVoice",
      },
      {
        label: "Current Mode",
        description: "Modes",
        detail: "Speak active ecosystem mode.",
        commandId: "codeHear.currentMode",
      },
      {
        label: "Setup Local AI Guided",
        description: "Local AI",
        detail: "Guided local Ollama setup.",
        commandId: "codeHear.setupLocalAiGuided",
      },
      {
        label: "Check Local AI Status",
        description: "Local AI",
        detail: "Health and installed models snapshot.",
        commandId: "codeHear.checkLocalAiStatus",
      },
      {
        label: "Pull Local AI Model",
        description: "Local AI",
        detail: "Run ollama pull in integrated terminal.",
        commandId: "codeHear.pullLocalAiModel",
      },
      {
        label: "Select Local AI Model",
        description: "Local AI",
        detail: "Switch active model and enable local AI.",
        commandId: "codeHear.selectLocalAiModel",
      },
      {
        label: "Quick Context",
        description: "Core",
        detail: "Fast context narration.",
        commandId: "codeHear.quickContext",
      },
      {
        label: "File Orientation Summary",
        description: "Core",
        detail: "Speak current file orientation.",
        commandId: "codeHear.fileOrientationSummary",
      },
      {
        label: "Jump To Next Diagnostic",
        description: "Debug",
        detail: "Navigate to next problem.",
        commandId: "codeHear.jumpToNextDiagnostic",
      },
      {
        label: "Explain Current Diagnostic",
        description: "Debug",
        detail: "Explain active diagnostic in plain language.",
        commandId: "codeHear.explainCurrentDiagnostic",
      },
      {
        label: "Start Mission",
        description: "Workflow",
        detail: "Start guided bug-fix/review/test-fix mission.",
        commandId: "codeHear.startMission",
      },
      {
        label: "Mission Status",
        description: "Workflow",
        detail: "Speak current mission step.",
        commandId: "codeHear.missionStatus",
      },
      {
        label: "Suggest Next Action",
        description: "Dynamic",
        detail: "Read top recommendation from queue.",
        commandId: "codeHear.suggestNextAction",
      },
      {
        label: "Current Risk Pulse",
        description: "Dynamic",
        detail: "Speak risk level and score.",
        commandId: "codeHear.currentRiskPulse",
      },
      {
        label: "Context Rescue Now",
        description: "Dynamic",
        detail: "Recover context when disoriented.",
        commandId: "codeHear.contextRescueNow",
      },
      {
        label: "Handoff Readiness",
        description: "Dynamic",
        detail: "Score readiness before handoff.",
        commandId: "codeHear.handoffReadiness",
      },
    ];

    const known = new Set(curated.map((item) => item.commandId));
    const allCommandIds = (await vscode.commands.getCommands(true))
      .filter((commandId) => commandId.startsWith("codeHear."))
      .sort((left, right) => left.localeCompare(right));

    const discovered: Array<vscode.QuickPickItem & { commandId: string }> = allCommandIds
      .filter((commandId) => !known.has(commandId))
      .map((commandId) => ({
        label: commandId,
        description: "All CodeHear Actions",
        detail: "Run this command directly.",
        commandId,
      }));

    const actions = [...curated, ...discovered];

    const panel = vscode.window.createWebviewPanel(
      "codeHear.actionCenter",
      "CodeHear Mini Action Center",
      vscode.ViewColumn.Active,
      {
        enableScripts: true,
        retainContextWhenHidden: false,
      },
    );

    panel.webview.html = this.renderActionCenterHtml(actions);

    panel.webview.onDidReceiveMessage(
      async (message: { type?: string; commandId?: string }) => {
        if (message.type !== "run" || !message.commandId) {
          return;
        }

        panel.dispose();
        await this.executeActionCommand(message.commandId);
      },
      undefined,
      [],
    );

    panel.onDidDispose(
      () => {
        void this.narrateDescribe("Action center closed.", true);
      },
      undefined,
      [],
    );

    await this.narrateDescribe(`Action center opened with ${actions.length} actions.`, true);
  }

  private async executeActionCommand(commandId: string): Promise<void> {
    try {
      await vscode.commands.executeCommand(commandId);
    } catch (error) {
      this.logger.warn(`Action center command '${commandId}' failed: ${error instanceof Error ? error.message : String(error)}`);
      await this.narrateError(`Failed to run ${commandId}. Check logs and try the command palette.`);
    }
  }

  private renderActionCenterHtml(actions: Array<vscode.QuickPickItem & { commandId: string }>): string {
    const escaped = actions.map((action) => ({
      label: this.escapeHtml(action.label),
      description: this.escapeHtml(action.description ?? ""),
      detail: this.escapeHtml(action.detail ?? ""),
      commandId: this.escapeHtml(action.commandId),
    }));

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>CodeHear Mini Action Center</title>
  <style>
    :root {
      --bg: #f7f9f3;
      --panel: #ffffff;
      --text: #16302b;
      --muted: #4f635f;
      --accent: #1f7a5a;
      --chip: #e5f1ed;
      --chip-text: #25564a;
      --line: #d7e4df;
      --shadow: 0 8px 22px rgba(14, 44, 35, 0.12);
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      font-family: "Segoe UI", "Calibri", "Trebuchet MS", sans-serif;
      color: var(--text);
      background:
        radial-gradient(circle at 16% 8%, #e8f6ea 0%, transparent 45%),
        linear-gradient(140deg, #edf8f4 0%, var(--bg) 45%, #f8f5eb 100%);
      min-height: 100vh;
    }

    .wrap {
      max-width: 920px;
      margin: 0 auto;
      padding: 18px 14px 16px;
    }

    .head {
      background: var(--panel);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
      border-radius: 14px;
      padding: 12px;
      margin-bottom: 12px;
    }

    .title {
      margin: 0;
      font-size: 18px;
      line-height: 1.2;
      letter-spacing: 0.01em;
    }

    .sub {
      margin: 6px 0 0;
      color: var(--muted);
      font-size: 13px;
    }

    .search {
      width: 100%;
      margin-top: 10px;
      padding: 10px 11px;
      border-radius: 10px;
      border: 1px solid var(--line);
      background: #fcfffd;
      color: var(--text);
      font-size: 14px;
      outline: none;
    }

    .search:focus {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px rgba(31, 122, 90, 0.18);
    }

    .count {
      margin: 8px 1px 0;
      color: var(--muted);
      font-size: 12px;
    }

    .grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 9px;
    }

    @media (min-width: 760px) {
      .grid {
        grid-template-columns: 1fr 1fr;
      }
    }

    .card {
      width: 100%;
      text-align: left;
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 12px;
      box-shadow: var(--shadow);
      padding: 11px;
      cursor: pointer;
      color: inherit;
      transition: transform 0.14s ease, border-color 0.14s ease;
      animation: fadeInUp 0.24s ease both;
    }

    .card:hover,
    .card:focus {
      transform: translateY(-1px);
      border-color: var(--accent);
      outline: none;
    }

    .line1 {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      align-items: baseline;
    }

    .label {
      font-size: 14px;
      font-weight: 600;
      line-height: 1.3;
    }

    .chip {
      font-size: 11px;
      border-radius: 999px;
      padding: 2px 8px;
      background: var(--chip);
      color: var(--chip-text);
      white-space: nowrap;
    }

    .detail {
      margin-top: 6px;
      color: var(--muted);
      font-size: 12px;
      line-height: 1.4;
    }

    .command {
      margin-top: 8px;
      color: #2f5e53;
      font-size: 11px;
      opacity: 0.9;
      word-break: break-word;
    }

    .empty {
      margin-top: 8px;
      background: var(--panel);
      border: 1px dashed var(--line);
      border-radius: 10px;
      color: var(--muted);
      padding: 10px;
      font-size: 13px;
    }

    @keyframes fadeInUp {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
  </style>
</head>
<body>
  <main class="wrap">
    <section class="head" aria-label="Action center header">
      <h1 class="title">CodeHear Mini Action Center</h1>
      <p class="sub">Search and run extension actions quickly. Press Enter on any action to execute.</p>
      <input id="search" class="search" type="text" aria-label="Search actions" placeholder="Search actions by name, category, details, or command id" autofocus />
      <p id="count" class="count">${escaped.length} actions available</p>
    </section>

    <section id="list" class="grid" aria-label="Available actions"></section>
    <div id="empty" class="empty" style="display:none">No actions match your search.</div>
  </main>

  <script>
    const vscode = acquireVsCodeApi();
    const actions = ${JSON.stringify(escaped)};
    const list = document.getElementById("list");
    const search = document.getElementById("search");
    const count = document.getElementById("count");
    const empty = document.getElementById("empty");

    function matches(action, query) {
      if (!query) {
        return true;
      }
      const haystack = [action.label, action.description, action.detail, action.commandId].join(" ").toLowerCase();
      return haystack.includes(query);
    }

    function render(query) {
      const lowered = query.trim().toLowerCase();
      const filtered = actions.filter((action) => matches(action, lowered));
      list.innerHTML = "";

      for (const action of filtered) {
        const button = document.createElement("button");
        button.className = "card";
        button.type = "button";
        button.setAttribute("aria-label", action.label + " " + action.description);
        button.innerHTML =
          '<div class="line1">' +
            '<span class="label">' + action.label + '</span>' +
            '<span class="chip">' + (action.description || "Action") + '</span>' +
          '</div>' +
          '<div class="detail">' + (action.detail || "Run this command directly.") + '</div>' +
          '<div class="command">' + action.commandId + '</div>';

        button.addEventListener("click", () => {
          vscode.postMessage({ type: "run", commandId: action.commandId });
        });
        list.appendChild(button);
      }

      count.textContent = filtered.length + " action" + (filtered.length === 1 ? "" : "s") + " available";
      empty.style.display = filtered.length ? "none" : "block";
    }

    search.addEventListener("input", (event) => {
      render(event.target.value || "");
    });

    render("");
  </script>
</body>
</html>`;
  }

  private escapeHtml(raw: string): string {
    return raw
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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
    this.aiOutput.appendLine(`Endpoint: ${settings.localAI.baseUrl}`);
    this.aiOutput.appendLine(`Current model: ${settings.localAI.model}`);
    this.aiOutput.appendLine(modelText);
    this.aiOutput.show(true);

    const spoken = health.healthy
      ? `Local AI is ${healthText} and currently ${enabledText}. ${modelText}`
      : `Local AI is unavailable. ${health.message}. Install Ollama and run ollama serve.`;

    await this.narrateDescribe(spoken, true);
  }

  private async pullLocalAiModel(): Promise<void> {
    const settings = this.settingsProvider();
    const suggested = settings.localAI.model || "llama3.2:latest";
    const modelNameRaw = await vscode.window.showInputBox({
      title: "CodeHear Pull Local AI Model",
      prompt: "Enter model name to pull with Ollama",
      placeHolder: "llama3.2:latest",
      value: suggested,
      ignoreFocusOut: false,
    });

    const modelName = modelNameRaw?.trim();
    if (!modelName) {
      await this.narrateError("Model pull cancelled.");
      return;
    }

    const terminal = vscode.window.createTerminal({
      name: "CodeHear Ollama",
      cwd: vscode.workspace.workspaceFolders?.[0]?.uri.fsPath,
    });
    terminal.show(true);
    terminal.sendText(`ollama pull ${modelName}`, true);

    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("localAI.provider", "ollama", vscode.ConfigurationTarget.Workspace);
    await config.update("localAI.model", modelName, vscode.ConfigurationTarget.Workspace);
    await config.update("ollamaModel", modelName, vscode.ConfigurationTarget.Workspace);

    await this.narrateDescribe(
      `Started model pull for ${modelName} in terminal. After completion, run Select Local AI Model or Check Local AI Status.`,
      true,
    );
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
    await config.update("localAI.enabled", true, vscode.ConfigurationTarget.Workspace);
    await config.update("localAI.model", pick, vscode.ConfigurationTarget.Workspace);
    await config.update("localAI.provider", "ollama", vscode.ConfigurationTarget.Workspace);
    await config.update("ollamaModel", pick, vscode.ConfigurationTarget.Workspace);

    await this.narrateDescribe(`Local AI enabled. Active model updated to ${pick}.`, true);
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

  private async pickModeWithAccessibleFallback(reason: string): Promise<EcosystemMode | undefined> {
    const pick = await vscode.window.showQuickPick(this.modeManager.getModeChoiceItems(), {
      title: "CodeHear Accessible Mode Picker",
      placeHolder: `${reason} Select ecosystem mode manually.`,
      canPickMany: false,
      ignoreFocusOut: false,
    });

    if (!pick) {
      await this.narrateError(`${reason} Mode switch cancelled.`);
      return undefined;
    }

    return pick.mode;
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
