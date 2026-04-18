import * as path from "node:path";
import * as vscode from "vscode";
import { LocalAiService } from "../ai/localAiService";
import { ChangeTracker } from "../change/changeTracker";
import { CodeHearSettings } from "../config/types";
import { DiagnosticInsightService } from "../diagnostics/diagnosticInsightService";
import { Logger } from "../diagnostics/logger";
import { NarrationService } from "../narration/narrationService";
import { toVscodePosition } from "../semantic/positionMapper";
import { SemanticContextService } from "../semantic/semanticContextService";
import { ContextRescueService } from "../workflows/contextRescueService";
import { HandoffReadinessService } from "../workflows/handoffReadinessService";
import { IntentStateEngine } from "../workflows/intentStateEngine";
import { MissionEngineService } from "../workflows/missionEngineService";
import { ModeManagerService } from "../workflows/modeManagerService";
import { PredictiveJumpService, PredictedLocation } from "../workflows/predictiveJumpService";
import { RiskPulseService } from "../workflows/riskPulseService";
import { SessionMemoryService } from "../workflows/sessionMemoryService";
import { SuggestionContext, SuggestionEngine } from "../workflows/suggestionEngine";

export class DynamicCommands {
  private readonly suggestionsOutput = vscode.window.createOutputChannel("CodeHear Suggestions");
  private readonly riskOutput = vscode.window.createOutputChannel("CodeHear Risk Pulse");
  private readonly predictionOutput = vscode.window.createOutputChannel("CodeHear Predictions");
  private readonly handoffOutput = vscode.window.createOutputChannel("CodeHear Handoff Readiness");

  public constructor(
    private readonly narrationService: NarrationService,
    private readonly settingsProvider: () => CodeHearSettings,
    private readonly logger: Logger,
    private readonly modeManager: ModeManagerService,
    private readonly missionEngine: MissionEngineService,
    private readonly semanticService: SemanticContextService,
    private readonly sessionMemoryService: SessionMemoryService,
    private readonly localAiService: LocalAiService,
    private readonly diagnosticInsightService: DiagnosticInsightService,
    private readonly changeTracker: ChangeTracker,
    private readonly intentStateEngine: IntentStateEngine,
    private readonly suggestionEngine: SuggestionEngine,
    private readonly riskPulseService: RiskPulseService,
    private readonly contextRescueService: ContextRescueService,
    private readonly predictiveJumpService: PredictiveJumpService,
    private readonly handoffReadinessService: HandoffReadinessService,
  ) {}

  public register(context: vscode.ExtensionContext): void {
    const registerCommand = (commandId: string, handler: () => Promise<void>): vscode.Disposable =>
      vscode.commands.registerCommand(commandId, async () => {
        this.intentStateEngine.onCommandObserved(commandId);
        this.contextRescueService.onCommandObserved(commandId);
        await handler();
      });

    context.subscriptions.push(
      this.suggestionsOutput,
      this.riskOutput,
      this.predictionOutput,
      this.handoffOutput,
      registerCommand("codeHear.currentIntentState", async () => this.currentIntentState()),
      registerCommand("codeHear.explainWhyCurrentState", async () => this.explainWhyCurrentState()),
      registerCommand("codeHear.suggestNextAction", async () => this.suggestNextAction()),
      registerCommand("codeHear.acceptSuggestedAction", async () => this.acceptSuggestedAction()),
      registerCommand("codeHear.dismissSuggestedAction", async () => this.dismissSuggestedAction()),
      registerCommand("codeHear.readSuggestionQueue", async () => this.readSuggestionQueue()),
      registerCommand("codeHear.currentRiskPulse", async () => this.currentRiskPulse()),
      registerCommand("codeHear.explainRiskPulse", async () => this.explainRiskPulse()),
      registerCommand("codeHear.jumpToTopRiskRegion", async () => this.jumpToTopRiskRegion()),
      registerCommand("codeHear.enableMissionAutopilot", async () => this.enableMissionAutopilot()),
      registerCommand("codeHear.disableMissionAutopilot", async () => this.disableMissionAutopilot()),
      registerCommand("codeHear.contextRescueNow", async () => this.contextRescueNow()),
      registerCommand("codeHear.toggleAutoContextRescue", async () => this.toggleAutoContextRescue()),
      registerCommand("codeHear.predictNextLocations", async () => this.predictNextLocations()),
      registerCommand("codeHear.jumpPredictedLocation1", async () => this.jumpPredictedLocation(0)),
      registerCommand("codeHear.jumpPredictedLocation2", async () => this.jumpPredictedLocation(1)),
      registerCommand("codeHear.jumpPredictedLocation3", async () => this.jumpPredictedLocation(2)),
      registerCommand("codeHear.handoffReadiness", async () => this.handoffReadiness()),
    );
  }

  private async currentIntentState(): Promise<void> {
    const settings = this.settingsProvider();
    if (!settings.intentEngine?.enabled) {
      await this.narrateError("Intent engine is disabled. Enable codeHear.intentEngine.enabled.");
      return;
    }

    const summary = this.intentStateEngine.getSummary();
    await this.narrateDescribe(
      `Current intent state is ${summary.state}. Confidence ${this.toPercent(summary.confidence)} percent.`,
      true,
    );
  }

  private async explainWhyCurrentState(): Promise<void> {
    const settings = this.settingsProvider();
    if (!settings.intentEngine?.enabled) {
      await this.narrateError("Intent engine is disabled. Enable codeHear.intentEngine.enabled.");
      return;
    }

    const summary = this.intentStateEngine.getSummary();
    await this.narrateDescribe(
      `Intent state ${summary.state}. Confidence ${this.toPercent(summary.confidence)} percent. Reasons: ${summary.reasons.join(" ")}`,
      true,
    );
  }

  private async suggestNextAction(): Promise<void> {
    const context = this.buildSuggestionContext();
    const settings = this.settingsProvider();
    const queue = this.suggestionEngine.refresh(context, settings, true);

    if (!queue.length) {
      await this.narrateError("No high-confidence suggestions right now.");
      return;
    }

    const top = queue[0];
    const deterministic = this.suggestionEngine.formatSuggestion(top);
    const spoken = await this.enhanceWithLocalAi(
      [
        "Explain this next-best-action suggestion in one concise accessibility-first sentence.",
        `Suggestion: ${top.title}`,
        `Reason: ${top.reason}`,
        `Confidence: ${this.toPercent(top.confidence)}%`,
      ].join("\n"),
      deterministic,
    );

    await this.narrateDescribe(spoken, true);
  }

  private async acceptSuggestedAction(): Promise<void> {
    const accepted = this.suggestionEngine.acceptTop();
    if (!accepted) {
      await this.narrateError("No queued suggestion to accept.");
      return;
    }

    if (!accepted.commandId) {
      await this.narrateDescribe(
        `${this.suggestionEngine.formatSuggestion(accepted)} ${accepted.fallbackAction ?? "No executable action is attached."}`,
        true,
      );
      return;
    }

    try {
      await vscode.commands.executeCommand(accepted.commandId);
      await this.narrateDescribe(
        `Accepted suggestion. Ran ${accepted.commandId}. Confidence ${this.toPercent(accepted.confidence)} percent.`,
        true,
      );
    } catch (error) {
      this.logger.warn(`Failed to execute accepted suggestion: ${error instanceof Error ? error.message : String(error)}`);
      await this.narrateError(
        `Could not execute suggested action ${accepted.commandId}. Try running it manually from the command palette.`,
      );
    }
  }

  private async dismissSuggestedAction(): Promise<void> {
    const dismissed = this.suggestionEngine.dismissTop();
    if (!dismissed) {
      await this.narrateError("No queued suggestion to dismiss.");
      return;
    }

    await this.narrateDescribe(
      `Dismissed suggestion ${dismissed.title}. Confidence was ${this.toPercent(dismissed.confidence)} percent.`,
      true,
    );
  }

  private async readSuggestionQueue(): Promise<void> {
    const queue = this.suggestionEngine.getQueue();
    if (!queue.length) {
      await this.narrateError("Suggestion queue is empty.");
      return;
    }

    this.suggestionsOutput.clear();
    this.suggestionsOutput.appendLine("CodeHear Suggestion Queue");
    this.suggestionsOutput.appendLine("");
    for (let index = 0; index < queue.length; index += 1) {
      this.suggestionsOutput.appendLine(this.suggestionEngine.formatSuggestion(queue[index], index + 1));
    }
    this.suggestionsOutput.show(true);

    await this.narrateDescribe(
      `Suggestion queue has ${queue.length} items. Top item: ${this.suggestionEngine.formatSuggestion(queue[0])}`,
      true,
    );
  }

  private async currentRiskPulse(): Promise<void> {
    const settings = this.settingsProvider();
    if (!settings.riskPulse?.enabled) {
      await this.narrateError("Risk pulse is disabled. Enable codeHear.riskPulse.enabled.");
      return;
    }

    const pulse = this.riskPulseService.getCurrentPulse();
    await this.narrateDescribe(
      `Current risk pulse is ${pulse.level}. Score ${pulse.score}. Confidence ${this.toPercent(pulse.confidence)} percent.`,
      true,
    );
  }

  private async explainRiskPulse(): Promise<void> {
    const settings = this.settingsProvider();
    if (!settings.riskPulse?.enabled) {
      await this.narrateError("Risk pulse is disabled. Enable codeHear.riskPulse.enabled.");
      return;
    }

    const deterministic = this.riskPulseService.explainCurrentPulse();
    const spoken = await this.enhanceWithLocalAi(
      [
        "Rewrite this risk pulse explanation as two short spoken sentences with confidence and why-risk-increased wording.",
        deterministic,
      ].join("\n"),
      deterministic,
    );

    this.riskOutput.clear();
    this.riskOutput.appendLine(spoken);
    this.riskOutput.show(true);

    await this.narrateDescribe(spoken, true);
  }

  private async jumpToTopRiskRegion(): Promise<void> {
    const settings = this.settingsProvider();
    if (!settings.riskPulse?.enabled) {
      await this.narrateError("Risk pulse is disabled. Enable codeHear.riskPulse.enabled.");
      return;
    }

    const region = this.riskPulseService.getTopRiskRegion();
    if (!region) {
      await this.narrateError("No top-risk region is currently tracked.");
      return;
    }

    const editor = await this.openEditorAtPath(region.filePath, region.line);
    if (!editor) {
      await this.narrateError("Could not open top-risk region in the editor.");
      return;
    }

    await this.narrateDescribe(
      `Jumped to top risk region at line ${region.line + 1}. Reason: ${region.reason}. Confidence ${this.toPercent(this.riskPulseService.getCurrentPulse().confidence)} percent.`,
      true,
    );
  }

  private async enableMissionAutopilot(): Promise<void> {
    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("missionAutopilot.enabled", true, vscode.ConfigurationTarget.Workspace);
    await this.narrateDescribe("Mission autopilot enabled.", true);
  }

  private async disableMissionAutopilot(): Promise<void> {
    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("missionAutopilot.enabled", false, vscode.ConfigurationTarget.Workspace);
    await this.narrateDescribe("Mission autopilot disabled.", true);
  }

  private async contextRescueNow(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const summary = this.intentStateEngine.getSummary();
    const signal = this.contextRescueService.computeSignal();

    if (!editor) {
      await this.narrateError("No active editor for context rescue.");
      return;
    }

    const settings = this.settingsProvider();
    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);

    const fileLabel = path.basename(editor.document.fileName || editor.document.uri.fsPath);
    const functionLabel = resolution.context
      ? `${resolution.context.category} ${resolution.context.name}`
      : "current unknown scope";

    const currentDiagnostic = this.diagnosticInsightService.getCurrentDiagnostic(editor, editor.selection.active);
    const topicLabel = currentDiagnostic
      ? this.diagnosticInsightService.describeDiagnostic(currentDiagnostic.diagnostic)
      : summary.reasons[0] ?? "active code context";

    const landmarks = this.sessionMemoryService
      .getRecentLandmarks()
      .slice(0, 5)
      .map((entry) => `${entry.label} line ${entry.line + 1}`);

    const rescue = this.contextRescueService.buildRescueSummary({
      fileLabel,
      functionLabel,
      topicLabel,
      landmarks,
      intentState: summary.state,
      confidence: signal.confidence,
      reasons: signal.reasons,
    });

    await this.narrateDescribe(rescue, true);
  }

  private async toggleAutoContextRescue(): Promise<void> {
    const settings = this.settingsProvider();
    const current = settings.contextRescue?.autoEnabled ?? false;
    const next = !current;

    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("contextRescue.autoEnabled", next, vscode.ConfigurationTarget.Workspace);
    this.contextRescueService.setAutoEnabledOverride(next);

    await this.narrateDescribe(`Auto context rescue ${next ? "enabled" : "disabled"}.`, true);
  }

  private async predictNextLocations(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      await this.narrateError("No active editor for prediction.");
      return;
    }

    const settings = this.settingsProvider();
    if (!settings.prediction?.enabled) {
      await this.narrateError("Prediction engine is disabled. Enable codeHear.prediction.enabled.");
      return;
    }

    const predictions = await this.computePredictions(editor, settings);
    this.predictiveJumpService.store(editor.document.uri, predictions);

    if (!predictions.length) {
      await this.narrateError("No reliable predicted locations were found.");
      return;
    }

    this.predictionOutput.clear();
    this.predictionOutput.appendLine("CodeHear Predicted Locations");
    this.predictionOutput.appendLine("");

    for (let index = 0; index < predictions.length; index += 1) {
      this.predictionOutput.appendLine(this.predictiveJumpService.formatPrediction(predictions[index], index + 1));
    }

    this.predictionOutput.show(true);
    await this.narrateDescribe(this.predictiveJumpService.formatPrediction(predictions[0], 1), true);
  }

  private async jumpPredictedLocation(index: number): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      await this.narrateError("No active editor for predicted jump.");
      return;
    }

    const settings = this.settingsProvider();
    const minConfidence = settings.prediction?.minConfidence ?? 0.5;

    let prediction = this.predictiveJumpService.getAt(editor.document.uri, index);
    if (!prediction) {
      const recomputed = await this.computePredictions(editor, settings);
      this.predictiveJumpService.store(editor.document.uri, recomputed);
      prediction = this.predictiveJumpService.getAt(editor.document.uri, index);
    }

    if (!prediction) {
      await this.narrateError(`Prediction ${index + 1} is unavailable.`);
      return;
    }

    if (!this.predictiveJumpService.shouldJump(prediction, minConfidence)) {
      await this.narrateDescribe(
        `Prediction ${index + 1} confidence is ${this.toPercent(prediction.confidence)} percent, below threshold ${this.toPercent(minConfidence)} percent.`,
        true,
      );
      return;
    }

    const targetEditor = await this.openEditorAtLocation(prediction.uri, prediction.position);
    if (!targetEditor) {
      await this.narrateError(`Could not open prediction ${index + 1}.`);
      return;
    }

    await this.narrateDescribe(this.predictiveJumpService.formatPrediction(prediction, index + 1), true);
  }

  private async handoffReadiness(): Promise<void> {
    const settings = this.settingsProvider();
    if (!settings.handoffReadiness?.enabled) {
      await this.narrateError("Handoff readiness is disabled. Enable codeHear.handoffReadiness.enabled.");
      return;
    }

    const summary = this.intentStateEngine.getSummary();
    const missionState = this.missionEngine.getState();

    const report = this.handoffReadinessService.evaluate({
      unresolvedDiagnostics: this.countAllDiagnostics(),
      riskScore: this.riskPulseService.getCurrentPulse().score,
      recentTestFailures: this.intentStateEngine.getRecentTestFailureCount(),
      missionActive: Boolean(missionState),
      missionCompleted: missionState?.completed ?? false,
      missionProgressRatio: missionState
        ? (missionState.currentStepIndex + 1) / Math.max(1, missionState.steps.length)
        : 1,
      bookmarkCount: this.sessionMemoryService.getBookmarks().length,
      landmarkCount: this.sessionMemoryService.getRecentLandmarks().length,
      intentState: summary.state,
    });

    const deterministic = this.handoffReadinessService.format(report);
    this.handoffOutput.clear();
    this.handoffOutput.appendLine(deterministic);
    this.handoffOutput.show(true);

    await this.narrateDescribe(deterministic, true);
  }

  private buildSuggestionContext(): SuggestionContext {
    const settings = this.settingsProvider();
    const mode = this.modeManager.getCurrentMode(settings);
    const intentSummary = this.intentStateEngine.getSummary();
    const editor = vscode.window.activeTextEditor;

    const diagnosticsCount = editor ? vscode.languages.getDiagnostics(editor.document.uri).length : 0;
    const changedLineCount = editor ? this.changeTracker.getChangedLines(editor.document.uri).length : 0;
    const missionState = this.missionEngine.getState();

    return {
      mode,
      intentState: intentSummary.state,
      diagnosticsCount,
      changedLineCount,
      riskScore: this.riskPulseService.getCurrentPulse().score,
      recentTestFailures: this.intentStateEngine.getRecentTestFailureCount(),
      missionActive: Boolean(missionState),
      missionCompleted: missionState?.completed ?? false,
    };
  }

  private async computePredictions(
    editor: vscode.TextEditor,
    settings: CodeHearSettings,
  ): Promise<PredictedLocation[]> {
    const summary = this.intentStateEngine.getSummary();
    const predictions: PredictedLocation[] = [];

    const diagnostic = this.diagnosticInsightService.getNextDiagnostic(editor, editor.selection.active);
    if (diagnostic) {
      predictions.push({
        label: `Diagnostic line ${diagnostic.range.start.line + 1}`,
        rationale: "Diagnostics are often the highest-impact next target during troubleshooting.",
        confidence: summary.state === "debug" || summary.state === "stuck" ? 0.88 : 0.8,
        uri: editor.document.uri,
        position: diagnostic.range.start,
      });
    }

    const changedLines = this.changeTracker.getChangedLines(editor.document.uri);
    if (changedLines.length > 0) {
      predictions.push({
        label: `Changed line ${changedLines[0] + 1}`,
        rationale: "Recent edits are likely to contain the next meaningful action area.",
        confidence: 0.74,
        uri: editor.document.uri,
        position: new vscode.Position(changedLines[0], 0),
      });
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (resolution.context?.node.parent) {
      predictions.push({
        label: `Parent scope ${resolution.context.parentName ?? "anchor"}`,
        rationale: "Parent scope gives a stable structural checkpoint for regrouping.",
        confidence: 0.63,
        uri: editor.document.uri,
        position: toVscodePosition(resolution.context.node.parent.startPosition),
      });
    }

    const unique = new Map<string, PredictedLocation>();
    for (const prediction of predictions) {
      const key = `${prediction.uri.toString()}:${prediction.position.line}:${prediction.position.character}`;
      if (!unique.has(key)) {
        unique.set(key, prediction);
      }
    }

    return [...unique.values()]
      .sort((left, right) => right.confidence - left.confidence)
      .slice(0, 3);
  }

  private async openEditorAtPath(filePath: string, line: number): Promise<vscode.TextEditor | undefined> {
    try {
      const uri = vscode.Uri.file(filePath);
      const document = await vscode.workspace.openTextDocument(uri);
      const editor = await vscode.window.showTextDocument(document, { preview: false });
      const safeLine = Math.max(0, Math.min(document.lineCount - 1, line));
      const position = new vscode.Position(safeLine, 0);
      editor.selection = new vscode.Selection(position, position);
      editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
      return editor;
    } catch (error) {
      this.logger.warn(`Failed to open risk region editor: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }

  private async openEditorAtLocation(uri: vscode.Uri, position: vscode.Position): Promise<vscode.TextEditor | undefined> {
    try {
      const document = await vscode.workspace.openTextDocument(uri);
      const editor = await vscode.window.showTextDocument(document, { preview: false });
      const safeLine = Math.max(0, Math.min(document.lineCount - 1, position.line));
      const safeChar = Math.max(0, position.character);
      const target = new vscode.Position(safeLine, safeChar);
      editor.selection = new vscode.Selection(target, target);
      editor.revealRange(new vscode.Range(target, target), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
      return editor;
    } catch (error) {
      this.logger.warn(`Failed to open prediction location: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }

  private countAllDiagnostics(): number {
    return vscode.languages
      .getDiagnostics()
      .reduce((sum, entry) => sum + (Array.isArray(entry[1]) ? entry[1].length : 0), 0);
  }

  private toPercent(value: number): number {
    return Math.round(Math.min(1, Math.max(0, value)) * 100);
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

  private async enhanceWithLocalAi(prompt: string, fallback: string): Promise<string> {
    const settings = this.settingsProvider();

    if (!settings.localAI.enabled) {
      return fallback;
    }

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
}
