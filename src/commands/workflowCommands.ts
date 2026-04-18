import * as vscode from "vscode";
import { LocalAiService } from "../ai/localAiService";
import { CodeHearSettings, TaskMode } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { IntentQueryService } from "../intent/intentQueryService";
import { NarrationService } from "../narration/narrationService";
import { SemanticContextService } from "../semantic/semanticContextService";
import { DebugCopilotService } from "../workflows/debugCopilotService";
import { PrReviewService } from "../workflows/prReviewService";
import { ProductivityMetricsService } from "../workflows/productivityMetricsService";
import { RepoInsightService } from "../workflows/repoInsightService";
import { MacroAction, SessionMemoryService } from "../workflows/sessionMemoryService";
import { TaskModeService } from "../workflows/taskModeService";

interface TaskStep {
  label: string;
  checkpoint: string;
  execute: () => Promise<void>;
  marksTarget?: boolean;
  marksBugLocated?: boolean;
}

export class WorkflowCommands {
  private readonly repoOutput = vscode.window.createOutputChannel("CodeHear Repo Overview");
  private readonly reviewOutput = vscode.window.createOutputChannel("CodeHear PR Review");
  private readonly metricsOutput = vscode.window.createOutputChannel("CodeHear Metrics");

  public constructor(
    private readonly semanticService: SemanticContextService,
    private readonly intentQueryService: IntentQueryService,
    private readonly narrationService: NarrationService,
    private readonly settingsProvider: () => CodeHearSettings,
    private readonly logger: Logger,
    private readonly localAiService: LocalAiService,
    private readonly taskModeService: TaskModeService,
    private readonly sessionMemoryService: SessionMemoryService,
    private readonly metricsService: ProductivityMetricsService,
    private readonly repoInsightService: RepoInsightService,
    private readonly prReviewService: PrReviewService,
    private readonly debugCopilotService: DebugCopilotService,
    private readonly onCommandExecuted?: (commandId: string) => void,
  ) {}

  public register(context: vscode.ExtensionContext): void {
    const registerCommand = (commandId: string, handler: () => Promise<void>): vscode.Disposable =>
      vscode.commands.registerCommand(commandId, async () => {
        this.metricsService.onCommandExecuted(commandId);
        this.onCommandExecuted?.(commandId);
        await handler();
      });

    context.subscriptions.push(
      this.repoOutput,
      this.reviewOutput,
      this.metricsOutput,
      registerCommand("codeHear.setTaskMode", async () => this.setTaskMode()),
      registerCommand("codeHear.startTask", async () => this.startTask()),
      registerCommand("codeHear.startDebugCopilotLoop", async () => this.startDebugCopilotLoop()),
      registerCommand("codeHear.explainCurrentStackFrame", async () => this.explainCurrentStackFrame()),
      registerCommand("codeHear.summarizeVariableChanges", async () => this.summarizeVariableChanges()),
      registerCommand("codeHear.suggestNextBreakpoint", async () => this.suggestNextBreakpoint()),
      registerCommand("codeHear.speakCallStackBreadcrumb", async () => this.speakCallStackBreadcrumb()),
      registerCommand("codeHear.understandRepo", async () => this.understandRepo()),
      registerCommand("codeHear.reviewChangedFiles", async () => this.reviewChangedFiles()),
      registerCommand("codeHear.showProductivityMetrics", async () => this.showProductivityMetrics()),
      registerCommand("codeHear.showRecentLandmarks", async () => this.showRecentLandmarks()),
      registerCommand("codeHear.addBookmarkWithLabel", async () => this.addBookmarkWithLabel()),
      registerCommand("codeHear.jumpToBookmark", async () => this.jumpToBookmark()),
      registerCommand("codeHear.runMacro", async () => this.runMacro()),
      registerCommand("codeHear.selectVoicePackTheme", async () => this.selectVoicePackTheme()),
    );
  }

  private async setTaskMode(): Promise<void> {
    const settings = this.settingsProvider();
    const options: Array<vscode.QuickPickItem & { mode: TaskMode }> = [
      { label: "Read mode", description: "Architecture and scope first", mode: "read" },
      { label: "Debug mode", description: "Diagnostics, stack, and breakpoints", mode: "debug" },
      { label: "Refactor mode", description: "Changed lines and impact focus", mode: "refactor" },
      { label: "PR review mode", description: "Risk hotspots and review ordering", mode: "pr-review" },
    ];

    const picked = await vscode.window.showQuickPick(options, {
      title: "CodeHear Task Mode",
      placeHolder: "Select task mode",
      canPickMany: false,
      ignoreFocusOut: false,
    });

    if (!picked) {
      await this.narrate("Task mode change cancelled.", "error");
      return;
    }

    await this.taskModeService.applyMode(picked.mode, settings.taskModeAutoPreset);
    await vscode.commands.executeCommand("setContext", "codeHear.taskMode", picked.mode);
    this.sessionMemoryService.markHeartbeat(picked.mode);

    await this.narrate(`Task mode set to ${picked.mode}. ${this.taskModeService.describeMode(picked.mode)}`, "describe", true);
  }

  private async startTask(): Promise<void> {
    const settings = this.settingsProvider();

    const goal = await vscode.window.showInputBox({
      title: "CodeHear Start Task",
      prompt: "Describe your engineering goal",
      placeHolder: "Find why login fails",
      ignoreFocusOut: false,
    });

    if (!goal || !goal.trim()) {
      await this.narrate("Task start cancelled.", "error");
      return;
    }

    const normalizedGoal = goal.trim();
    const suggestedMode = this.taskModeService.suggestModeFromGoal(normalizedGoal);
    if (settings.taskMode !== suggestedMode) {
      const switchPick = await vscode.window.showQuickPick(
        [
          { label: `Switch to ${suggestedMode} mode`, value: "switch" },
          { label: "Keep current mode", value: "keep" },
        ],
        {
          title: "CodeHear Task Mode Recommendation",
          placeHolder: `${suggestedMode} mode is recommended for this goal`,
          canPickMany: false,
        },
      );

      if (switchPick?.value === "switch") {
        await this.taskModeService.applyMode(suggestedMode, settings.taskModeAutoPreset);
        await vscode.commands.executeCommand("setContext", "codeHear.taskMode", suggestedMode);
      }
    }

    const steps = this.buildTaskSteps(normalizedGoal);
    this.metricsService.onTaskStarted(normalizedGoal);
    this.sessionMemoryService.markTaskGoal(normalizedGoal);

    await this.narrate(
      `Task started: ${normalizedGoal}. ${steps.length} steps prepared. ${steps.map((step, index) => `${index + 1}. ${step.label}`).join(" ")}`,
      "describe",
      true,
    );

    for (let index = 0; index < steps.length; index += 1) {
      const step = steps[index];
      try {
        await this.narrate(`Step ${index + 1} of ${steps.length}: ${step.label}.`, "describe", true);
        await step.execute();

        if (step.marksTarget) {
          this.metricsService.onTargetFunctionReached();
        }

        if (step.marksBugLocated) {
          this.metricsService.onBugLocated();
        }

        await this.narrate(`Checkpoint ${index + 1}: ${step.checkpoint}.`, "describe", true);
      } catch (error) {
        this.logger.warn(`Start task step failed: ${error instanceof Error ? error.message : String(error)}`);
        await this.narrate(`Step ${index + 1} failed. Continuing task flow.`, "error", true);
      }
    }

    await this.narrate("Task flow complete.", "describe", true);
  }

  private async startDebugCopilotLoop(): Promise<void> {
    const steps: Array<{ label: string; run: () => Promise<void> }> = [
      { label: "Jumping to next diagnostic", run: async () => vscode.commands.executeCommand("codeHear.jumpToNextDiagnostic") },
      { label: "Explaining diagnostic", run: async () => vscode.commands.executeCommand("codeHear.explainCurrentDiagnostic") },
      { label: "Explaining current stack frame", run: async () => this.explainCurrentStackFrame() },
      { label: "Summarizing variable changes", run: async () => this.summarizeVariableChanges() },
      { label: "Suggesting next breakpoint", run: async () => this.suggestNextBreakpoint() },
      { label: "Narrating call stack breadcrumb", run: async () => this.speakCallStackBreadcrumb() },
    ];

    await this.narrate("Debug Copilot loop started.", "describe", true);

    for (let index = 0; index < steps.length; index += 1) {
      const step = steps[index];
      await this.narrate(`Debug step ${index + 1}: ${step.label}.`, "describe", true);
      await step.run();
    }

    await this.narrate("Debug Copilot loop finished.", "describe", true);
  }

  private async explainCurrentStackFrame(): Promise<void> {
    const message = await this.debugCopilotService.explainCurrentStackFrame();
    await this.narrate(message, "describe", true);
  }

  private async summarizeVariableChanges(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      await this.narrate("No active editor for variable change summary.", "error");
      return;
    }

    const summary = await this.debugCopilotService.summarizeVariableChanges(
      editor,
      editor.selection.active,
      this.settingsProvider(),
    );
    await this.narrate(summary, "describe", true);
  }

  private async suggestNextBreakpoint(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      await this.narrate("No active editor for breakpoint suggestion.", "error");
      return;
    }

    const suggestion = await this.debugCopilotService.suggestNextBreakpoint(
      editor,
      editor.selection.active,
      this.settingsProvider(),
    );
    await this.narrate(suggestion, "describe", true);
  }

  private async speakCallStackBreadcrumb(): Promise<void> {
    const breadcrumb = await this.debugCopilotService.buildCallStackBreadcrumb();
    await this.narrate(breadcrumb, "describe", true);
  }

  private async understandRepo(): Promise<void> {
    const settings = this.settingsProvider();
    if (settings.localAI.enabled && settings.localAI.spokenNoticeEnabled) {
      await this.narrate("Using local AI reasoning.", "describe", true);
    }

    const report = await this.repoInsightService.buildReport(settings);

    this.repoOutput.clear();
    this.repoOutput.appendLine("CodeHear Repo Onboarding (60s)");
    this.repoOutput.appendLine("");
    this.repoOutput.appendLine("Architecture map:");
    for (const line of report.architectureMap) {
      this.repoOutput.appendLine(`- ${line}`);
    }
    this.repoOutput.appendLine("");
    this.repoOutput.appendLine("Data flow path:");
    for (const line of report.dataFlowPath) {
      this.repoOutput.appendLine(`- ${line}`);
    }
    this.repoOutput.appendLine("");
    this.repoOutput.appendLine("Risk hotspots:");
    for (const line of report.riskyHotspots) {
      this.repoOutput.appendLine(`- ${line}`);
    }
    this.repoOutput.appendLine("");
    this.repoOutput.appendLine("Entrypoints:");
    for (const line of report.entrypoints) {
      this.repoOutput.appendLine(`- ${line}`);
    }
    this.repoOutput.show(true);

    await this.narrate(report.narration, "describe", true);
  }

  private async reviewChangedFiles(): Promise<void> {
    const report = await this.prReviewService.analyzeCurrentChanges();

    this.reviewOutput.clear();
    this.reviewOutput.appendLine("CodeHear PR/Code Review Summary");
    this.reviewOutput.appendLine("");
    this.reviewOutput.appendLine(`Changed code files: ${report.fileCount}`);
    this.reviewOutput.appendLine("Review first:");
    for (const item of report.reviewFirst) {
      this.reviewOutput.appendLine(`- ${item}`);
    }
    this.reviewOutput.appendLine("");
    this.reviewOutput.appendLine("Per-file risk analysis:");
    for (const file of report.changedFiles) {
      this.reviewOutput.appendLine(`- ${file.path} (${file.riskLevel}): ${file.reasons.join(", ")}`);
    }
    this.reviewOutput.show(true);

    await this.narrate(report.narration, "describe", true);
  }

  private async showProductivityMetrics(): Promise<void> {
    const summary = this.metricsService.formatSummary();
    this.metricsOutput.clear();
    this.metricsOutput.appendLine(summary);
    this.metricsOutput.show(true);

    await this.narrate("Productivity metrics generated and opened in output panel.", "describe", true);
  }

  private async showRecentLandmarks(): Promise<void> {
    const landmarks = this.sessionMemoryService.getRecentLandmarks();
    if (!landmarks.length) {
      await this.narrate("No recent landmarks found for this session.", "error");
      return;
    }

    const pick = await vscode.window.showQuickPick(
      landmarks.map((landmark) => ({
        label: landmark.label,
        description: `${this.formatUriTail(landmark.uri)}:${landmark.line + 1}`,
        detail: `Visited ${new Date(landmark.at).toLocaleTimeString()}`,
        landmark,
      })),
      {
        title: "CodeHear Recent Landmarks",
        placeHolder: "Select a landmark to jump",
        canPickMany: false,
      },
    );

    if (!pick) {
      await this.narrate("Landmark navigation cancelled.", "error");
      return;
    }

    await this.sessionMemoryService.jumpToLandmark(pick.landmark);
    await this.narrate(`Jumped to landmark ${pick.landmark.label}.`, "describe", true);
  }

  private async addBookmarkWithLabel(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      await this.narrate("No active editor to bookmark.", "error");
      return;
    }

    const settings = this.settingsProvider();
    const resolved = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    const suggestedLabel = resolved.context ? `${resolved.context.category} ${resolved.context.name}` : "Bookmark";

    const label = await vscode.window.showInputBox({
      title: "CodeHear Bookmark",
      prompt: "Give this bookmark a spoken label",
      value: suggestedLabel,
      ignoreFocusOut: false,
    });

    if (!label || !label.trim()) {
      await this.narrate("Bookmark creation cancelled.", "error");
      return;
    }

    const bookmark = this.sessionMemoryService.addBookmark(label.trim(), editor, resolved.context);
    await this.narrate(`Bookmark saved: ${bookmark.label}.`, "describe", true);
  }

  private async jumpToBookmark(): Promise<void> {
    const bookmarks = this.sessionMemoryService.getBookmarks();
    if (!bookmarks.length) {
      await this.narrate("No bookmarks available.", "error");
      return;
    }

    const pick = await vscode.window.showQuickPick(
      bookmarks.map((bookmark) => ({
        label: this.sessionMemoryService.formatBookmarkLabel(bookmark),
        description: this.formatUriTail(bookmark.uri),
        bookmark,
      })),
      {
        title: "CodeHear Bookmarks",
        placeHolder: "Choose bookmark to jump",
        canPickMany: false,
      },
    );

    if (!pick) {
      await this.narrate("Bookmark jump cancelled.", "error");
      return;
    }

    await this.sessionMemoryService.jumpToLandmark(pick.bookmark);
    await this.narrate(`Jumped to bookmark ${pick.bookmark.label}.`, "describe", true);
  }

  private async runMacro(): Promise<void> {
    const macros = this.sessionMemoryService.getMacroDefinitions();
    const pick = await vscode.window.showQuickPick(
      macros.map((macro) => ({
        label: macro.name,
        description: macro.description,
        macro,
      })),
      {
        title: "CodeHear Macro Commands",
        placeHolder: "Select macro",
        canPickMany: false,
      },
    );

    if (!pick) {
      await this.narrate("Macro run cancelled.", "error");
      return;
    }

    await this.narrate(`Running macro: ${pick.macro.name}.`, "describe", true);
    for (const action of pick.macro.actions) {
      await this.runMacroAction(action);
    }
    await this.narrate(`Macro complete: ${pick.macro.name}.`, "describe", true);
  }

  private async selectVoicePackTheme(): Promise<void> {
    const voicePackPick = await vscode.window.showQuickPick(
      [
        { label: "natural", description: "Balanced and conversational" },
        { label: "calm", description: "Softer and slower" },
        { label: "expressive", description: "Livelier speech style" },
        { label: "crisp", description: "Faster and compact" },
      ],
      {
        title: "CodeHear Voice Pack",
        placeHolder: "Select voice pack",
        canPickMany: false,
      },
    );

    if (!voicePackPick) {
      await this.narrate("Voice pack selection cancelled.", "error");
      return;
    }

    const earconThemePick = await vscode.window.showQuickPick(
      [
        { label: "default", description: "Current earcon mapping" },
        { label: "soft", description: "Lighter cue mapping" },
        { label: "minimal", description: "Only major earcons" },
        { label: "off", description: "Disable earcon cues" },
      ],
      {
        title: "CodeHear Earcon Theme",
        placeHolder: "Select earcon theme",
        canPickMany: false,
      },
    );

    if (!earconThemePick) {
      await this.narrate("Earcon theme selection cancelled.", "error");
      return;
    }

    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("voicePack", voicePackPick.label, vscode.ConfigurationTarget.Workspace);
    await config.update("earconTheme", earconThemePick.label, vscode.ConfigurationTarget.Workspace);

    await this.narrate(
      `Voice profile updated. Voice pack ${voicePackPick.label}, earcon theme ${earconThemePick.label}.`,
      "describe",
      true,
    );
  }

  private buildTaskSteps(goal: string): TaskStep[] {
    const lower = goal.toLowerCase();

    if (/(login|bug|fail|error|exception|crash)/.test(lower)) {
      return [
        {
          label: "Jump to next diagnostic",
          checkpoint: "error location reached",
          execute: async () => vscode.commands.executeCommand("codeHear.jumpToNextDiagnostic"),
        },
        {
          label: "Explain diagnostic",
          checkpoint: "root cause explained",
          execute: async () => vscode.commands.executeCommand("codeHear.explainCurrentDiagnostic"),
          marksBugLocated: true,
        },
        {
          label: "Find likely implementation location",
          checkpoint: "target function identified",
          execute: async () => this.runIntentAuto(goal),
          marksTarget: true,
        },
        {
          label: "Narrate call path",
          checkpoint: "local call path spoken",
          execute: async () => vscode.commands.executeCommand("codeHear.speakCallPath"),
        },
      ];
    }

    if (/(trace|flow|payment|pipeline)/.test(lower)) {
      return [
        {
          label: "Orient file structure",
          checkpoint: "orientation complete",
          execute: async () => vscode.commands.executeCommand("codeHear.fileOrientationSummary"),
        },
        {
          label: "Find likely flow entry",
          checkpoint: "flow entry located",
          execute: async () => this.runIntentAuto(goal),
          marksTarget: true,
        },
        {
          label: "Narrate call path",
          checkpoint: "flow path narrated",
          execute: async () => vscode.commands.executeCommand("codeHear.speakCallPath"),
        },
      ];
    }

    if (/(retry|backoff|refactor|review)/.test(lower)) {
      return [
        {
          label: "Find relevant location",
          checkpoint: "candidate located",
          execute: async () => this.runIntentAuto(goal),
          marksTarget: true,
        },
        {
          label: "Jump to next loop",
          checkpoint: "loop region checked",
          execute: async () => vscode.commands.executeCommand("codeHear.jumpNextLoop"),
        },
        {
          label: "Summarize current changes",
          checkpoint: "change risk summary narrated",
          execute: async () => vscode.commands.executeCommand("codeHear.summarizeFunctionChangesSinceSave"),
        },
      ];
    }

    return [
      {
        label: "Quick orientation",
        checkpoint: "file orientation complete",
        execute: async () => vscode.commands.executeCommand("codeHear.fileOrientationSummary"),
      },
      {
        label: "Find likely target",
        checkpoint: "target location found",
        execute: async () => this.runIntentAuto(goal),
        marksTarget: true,
      },
      {
        label: "Read compact context",
        checkpoint: "context summary complete",
        execute: async () => vscode.commands.executeCommand("codeHear.quickContext"),
      },
    ];
  }

  private async runIntentAuto(query: string): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      await this.narrate("No active editor for intent targeting.", "error");
      return;
    }

    const settings = this.settingsProvider();
    const parseContext = await this.semanticService.getParseContext(editor.document, settings);
    if (parseContext.status !== "ok" || !parseContext.rootNode) {
      await this.narrate("Intent auto-target unavailable because parse context could not be resolved.", "error");
      return;
    }

    const languageConfig = this.semanticService.getLanguageConfig(editor.document.languageId);
    if (!languageConfig) {
      await this.narrate(`Language ${editor.document.languageId} is not configured for intent targeting.`, "error");
      return;
    }

    let matches = this.intentQueryService.findMatches(query, parseContext.rootNode, languageConfig.aliasGroup, editor.document);
    if (!matches.length) {
      await this.narrate("No intent match found for this task step.", "error");
      return;
    }

    if (settings.localAI.enabled) {
      matches = await this.reRankIntentWithLocalAi(query, matches, settings);
    }

    const best = matches[0];
    editor.selection = new vscode.Selection(best.range.start, best.range.start);
    editor.revealRange(best.range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    await this.narrate(`Auto-targeted ${best.label}. ${best.detail}`, "describe", true);
  }

  private async reRankIntentWithLocalAi(
    query: string,
    matches: ReturnType<IntentQueryService["findMatches"]>,
    settings: CodeHearSettings,
  ): Promise<ReturnType<IntentQueryService["findMatches"]>> {
    const top = matches.slice(0, 8);

    try {
      if (settings.localAI.spokenNoticeEnabled) {
        await this.narrate("Using local AI reasoning.", "describe", true);
      }

      const rankingText = await this.localAiService.generate(
        this.intentQueryService.buildRankingPrompt(query, top),
        settings,
      );
      const indices = (rankingText.match(/\d+/g) ?? [])
        .map((token) => Number.parseInt(token, 10) - 1)
        .filter((index) => Number.isInteger(index) && index >= 0 && index < top.length);

      if (!indices.length) {
        return matches;
      }

      const seen = new Set<number>();
      const reranked: typeof top = [];

      for (const index of indices) {
        if (seen.has(index)) {
          continue;
        }
        reranked.push(top[index]);
        seen.add(index);
      }

      for (let index = 0; index < top.length; index += 1) {
        if (!seen.has(index)) {
          reranked.push(top[index]);
        }
      }

      return [...reranked, ...matches.slice(top.length)];
    } catch (error) {
      this.logger.warn(`Intent AI rerank unavailable: ${error instanceof Error ? error.message : String(error)}`);
      return matches;
    }
  }

  private async runMacroAction(action: MacroAction): Promise<void> {
    if (action.type === "command") {
      await vscode.commands.executeCommand(action.commandId);
      return;
    }

    if (action.type === "intent") {
      await this.runIntentAuto(action.query);
      this.metricsService.onTargetFunctionReached();
      return;
    }

    await this.narrate(action.message, "describe", true);
  }

  private formatUriTail(uriString: string): string {
    const uri = vscode.Uri.parse(uriString);
    const normalized = uri.path.replace(/\\/g, "/");
    const parts = normalized.split("/").filter(Boolean);
    return parts.slice(Math.max(0, parts.length - 3)).join("/");
  }

  private async narrate(message: string, action: "describe" | "error", forceSpeak = false): Promise<void> {
    await this.narrationService.narrate(
      {
        action,
        fallbackMessage: message,
        forceSpeak,
      },
      this.settingsProvider(),
    );
  }
}
