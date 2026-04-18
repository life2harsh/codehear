import * as path from "node:path";
import * as vscode from "vscode";
import { OrientationRadarService } from "./analysis/orientationRadarService";
import { AudioManager } from "./audio/audioManager";
import { SonarService } from "./audio/sonarService";
import { LocalAiService } from "./ai/localAiService";
import { LocalIntentCommand } from "./ai/localIntentCommand";
import { SetupLocalAiGuidedCommand } from "./ai/setupLocalAiGuidedCommand";
import { CallPathService } from "./callpath/callPathService";
import { ChangeTracker } from "./change/changeTracker";
import { DynamicCommands } from "./commands/dynamicCommands";
import { EcosystemCommands } from "./commands/ecosystemCommands";
import { ConfigLoader } from "./config/configLoader";
import { LanguageRegistry } from "./config/languageRegistry";
import { loadEffectiveSettings } from "./config/settings";
import { CodeHearSettings } from "./config/types";
import { StructuralCommands } from "./commands/structuralCommands";
import { WorkflowCommands } from "./commands/workflowCommands";
import { DiagnosticInsightService } from "./diagnostics/diagnosticInsightService";
import { Logger } from "./diagnostics/logger";
import { IntentQueryService } from "./intent/intentQueryService";
import { NarrationService } from "./narration/narrationService";
import { TemplateEngine } from "./narration/templateEngine";
import { DocumentAstService } from "./parsing/documentAstService";
import { ParserManager } from "./parsing/parserManager";
import { SelectionNarrationPipeline } from "./pipeline/selectionNarrationPipeline";
import { ProfileService } from "./profile/profileService";
import { AliasResolver } from "./semantic/aliasResolver";
import { ContextExtractor } from "./semantic/contextExtractor";
import { SemanticContextService } from "./semantic/semanticContextService";
import { DebugCopilotService } from "./workflows/debugCopilotService";
import { ContextRescueService } from "./workflows/contextRescueService";
import { HandoffReadinessService } from "./workflows/handoffReadinessService";
import { IntentStateEngine } from "./workflows/intentStateEngine";
import { MissionEngineService } from "./workflows/missionEngineService";
import { ModeManagerService } from "./workflows/modeManagerService";
import { PredictiveJumpService } from "./workflows/predictiveJumpService";
import { PrReviewService } from "./workflows/prReviewService";
import { ProductivityMetricsService } from "./workflows/productivityMetricsService";
import { RepoInsightService } from "./workflows/repoInsightService";
import { RiskPulseService, RiskPulseUpdate } from "./workflows/riskPulseService";
import { SessionMemoryService } from "./workflows/sessionMemoryService";
import { SuggestionContext, SuggestionEngine } from "./workflows/suggestionEngine";
import { TaskModeService } from "./workflows/taskModeService";

let currentSettings: CodeHearSettings | undefined;

export const activate = async (context: vscode.ExtensionContext): Promise<void> => {
  const logger = new Logger();
  logger.attachPersistentLog(context.globalStorageUri.fsPath);
  context.subscriptions.push(logger);

  const configLoader = new ConfigLoader(context.extensionPath, logger);
  const runtimeConfig = configLoader.load();
  const modeManager = new ModeManagerService(context.workspaceState);

  const settingsProvider = (): CodeHearSettings => {
    if (!currentSettings) {
      currentSettings = loadEffectiveSettings(runtimeConfig.defaultSettings);
      logger.setEnabled(currentSettings.enableDiagnostics);
      void vscode.commands.executeCommand("setContext", "codeHear.keybindingPreset", currentSettings.keybindingPreset);
      void vscode.commands.executeCommand("setContext", "codeHear.taskMode", currentSettings.taskMode);
      const initialMode = modeManager.getCurrentMode(currentSettings);
      void vscode.commands.executeCommand("setContext", "codeHear.activeMode", initialMode);
    }
    return currentSettings;
  };

  const languageRegistry = new LanguageRegistry(runtimeConfig);
  const parserManager = new ParserManager(logger);
  const parserService = new DocumentAstService(parserManager, languageRegistry, logger);
  const aliasResolver = new AliasResolver(runtimeConfig.nodeAliases);
  const contextExtractor = new ContextExtractor(aliasResolver, runtimeConfig.profiles);
  const semanticService = new SemanticContextService(parserService, languageRegistry, contextExtractor);
  const orientationRadarService = new OrientationRadarService(aliasResolver);
  const diagnosticInsightService = new DiagnosticInsightService();
  const intentQueryService = new IntentQueryService(aliasResolver);
  const changeTracker = new ChangeTracker();
  const callPathService = new CallPathService();
  const profileService = new ProfileService();
  const intentStateEngine = new IntentStateEngine();
  const suggestionEngine = new SuggestionEngine();
  const riskPulseService = new RiskPulseService();
  const contextRescueService = new ContextRescueService();
  const predictiveJumpService = new PredictiveJumpService();
  const handoffReadinessService = new HandoffReadinessService();

  const audioManager = new AudioManager(logger);
  const sonarService = new SonarService(audioManager);
  const templateEngine = new TemplateEngine(runtimeConfig.narrationTemplates, runtimeConfig.profiles);
  const narrationService = new NarrationService(templateEngine, audioManager, () => {
    const summary = intentStateEngine.getSummary();
    return {
      intentState: summary.state,
      intentConfidence: summary.confidence,
    };
  });
  const localAiService = new LocalAiService(logger);
  const taskModeService = new TaskModeService();
  const sessionMemoryService = new SessionMemoryService(context.workspaceState);
  const missionEngine = new MissionEngineService(context.workspaceState);
  const metricsService = new ProductivityMetricsService(context.workspaceState);
  const repoInsightService = new RepoInsightService(localAiService, logger);
  const prReviewService = new PrReviewService(logger);
  const debugCopilotService = new DebugCopilotService(semanticService);
  let missionAutopilotDebounceHandle: NodeJS.Timeout | undefined;
  let autoContextRescueInFlight = false;

  const countAllDiagnostics = (): number =>
    vscode.languages
      .getDiagnostics()
      .reduce((sum, entry) => sum + (Array.isArray(entry[1]) ? entry[1].length : 0), 0);

  const buildSuggestionContext = (): SuggestionContext => {
    const settings = settingsProvider();
    const mode = modeManager.getCurrentMode(settings);
    const summary = intentStateEngine.getSummary();
    const editor = vscode.window.activeTextEditor;
    const diagnosticsCount = editor ? vscode.languages.getDiagnostics(editor.document.uri).length : 0;
    const changedLineCount = editor ? changeTracker.getChangedLines(editor.document.uri).length : 0;
    const missionState = missionEngine.getState();

    return {
      mode,
      intentState: summary.state,
      diagnosticsCount,
      changedLineCount,
      riskScore: riskPulseService.getCurrentPulse().score,
      recentTestFailures: intentStateEngine.getRecentTestFailureCount(),
      missionActive: Boolean(missionState),
      missionCompleted: missionState?.completed ?? false,
    };
  };

  const refreshSuggestions = (force = false): void => {
    suggestionEngine.refresh(buildSuggestionContext(), settingsProvider(), force);
  };

  const announceRiskThresholdCrossing = (update: RiskPulseUpdate, filePath: string): void => {
    const settings = settingsProvider();
    if (!settings.riskPulse?.enabled || !settings.riskPulse.highRiskInterruptEnabled || !update.crossedThreshold) {
      return;
    }

    const label = path.basename(filePath || "current file");
    const message =
      `High risk pulse in ${label}. Score ${update.pulse.score}. Confidence ${Math.round(update.pulse.confidence * 100)} percent.` +
      ` Signals: ${update.increaseReasons.join(", ")}.`;

    void narrationService
      .narrate(
        {
          action: "error",
          fallbackMessage: message,
          forceSpeak: true,
          dedupeKey: `risk-threshold:${label}:${update.pulse.score}`,
        },
        settings,
      )
      .catch((error) => {
        logger.warn(
          `Failed to narrate risk threshold crossing: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  };

  const updateRiskPulseForDocument = (document: vscode.TextDocument): void => {
    const settings = settingsProvider();
    if (!settings.riskPulse?.enabled) {
      return;
    }

    const changedLines = changeTracker.getChangedLines(document.uri).slice(0, 80);
    if (!changedLines.length) {
      return;
    }

    const lineInputs = changedLines.map((line) => {
      const safeLine = Math.max(0, Math.min(document.lineCount - 1, line));
      return {
        line: safeLine,
        text: document.lineAt(safeLine).text,
      };
    });

    const update = riskPulseService.update(
      {
        filePath: document.uri.fsPath,
        changedLines: lineInputs,
        diagnosticsCount: vscode.languages.getDiagnostics(document.uri).length,
      },
      settings.riskPulse.announceThreshold,
    );

    announceRiskThresholdCrossing(update, document.uri.fsPath);
  };

  const runMissionAutopilot = async (): Promise<void> => {
    const settings = settingsProvider();
    if (!settings.missionAutopilot?.enabled) {
      return;
    }

    const summary = intentStateEngine.getSummary();
    const replan = await missionEngine.replanIfNeeded(
      {
        diagnosticsCount: countAllDiagnostics(),
        testFailureCount: intentStateEngine.getRecentTestFailureCount(),
        changedFileCount: changeTracker.getTrackedDocumentCount(),
        intentState: summary.state,
      },
      settings.missionAutopilot.enabled,
    );

    if (!replan?.replanned) {
      return;
    }

    const confidence = Math.round((replan.confidence ?? 0.68) * 100);
    const reasonText = replan.reasons?.length ? ` Reasons: ${replan.reasons.join(" ")}` : "";
    await narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: `Mission autopilot replanned. Confidence ${confidence} percent.${reasonText}`,
        forceSpeak: true,
        dedupeKey: `autopilot:${summary.state}:${changeTracker.getTrackedDocumentCount()}:${countAllDiagnostics()}`,
      },
      settings,
    );
  };

  const scheduleMissionAutopilot = (): void => {
    if (missionAutopilotDebounceHandle) {
      clearTimeout(missionAutopilotDebounceHandle);
      missionAutopilotDebounceHandle = undefined;
    }

    missionAutopilotDebounceHandle = setTimeout(() => {
      void runMissionAutopilot().catch((error) => {
        logger.warn(`Mission autopilot update failed: ${error instanceof Error ? error.message : String(error)}`);
      });
    }, 850);
  };

  const tryAutoContextRescue = async (): Promise<void> => {
    if (autoContextRescueInFlight) {
      return;
    }

    const settings = settingsProvider();
    const signal = contextRescueService.shouldAutoRescue(settings);
    if (!signal.triggered) {
      return;
    }

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }

    autoContextRescueInFlight = true;
    try {
      const summary = intentStateEngine.getSummary();
      const resolution = await semanticService.resolveAtPosition(editor, editor.selection.active, settings);
      const fileLabel = path.basename(editor.document.fileName || editor.document.uri.fsPath);
      const functionLabel = resolution.context
        ? `${resolution.context.category} ${resolution.context.name}`
        : "current unknown scope";

      const currentDiagnostic = diagnosticInsightService.getCurrentDiagnostic(editor, editor.selection.active);
      const topicLabel = currentDiagnostic
        ? diagnosticInsightService.describeDiagnostic(currentDiagnostic.diagnostic)
        : summary.reasons[0] ?? "active code context";

      const landmarks = sessionMemoryService
        .getRecentLandmarks()
        .slice(0, 4)
        .map((entry) => `${entry.label} line ${entry.line + 1}`);

      const rescueSummary = contextRescueService.buildRescueSummary({
        fileLabel,
        functionLabel,
        topicLabel,
        landmarks,
        intentState: summary.state,
        confidence: signal.confidence,
        reasons: signal.reasons,
      });

      await narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: rescueSummary,
          forceSpeak: true,
          dedupeKey: `auto-rescue:${fileLabel}:${Math.round(signal.confidence * 100)}`,
        },
        settings,
      );
    } catch (error) {
      logger.warn(`Auto context rescue failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      autoContextRescueInFlight = false;
    }
  };

  const evaluateIntentState = (): void => {
    const settings = settingsProvider();
    const mode = modeManager.getCurrentMode(settings);
    const transition = intentStateEngine.evaluate(settings, mode);
    if (!transition) {
      return;
    }

    refreshSuggestions(true);
    scheduleMissionAutopilot();
    void tryAutoContextRescue();
  };

  const onCommandSignal = (commandId: string): void => {
    intentStateEngine.onCommandObserved(commandId);
    contextRescueService.onCommandObserved(commandId);
    refreshSuggestions();
    scheduleMissionAutopilot();
    void tryAutoContextRescue();
    evaluateIntentState();
  };

  intentStateEngine.setTransitionHandler((transition) => {
    const settings = settingsProvider();
    const confidence = Math.round(transition.confidence * 100);
    const reasonText = transition.reasons.length ? ` Reasons: ${transition.reasons.join(" ")}` : "";

    void narrationService
      .narrate(
        {
          action: "describe",
          fallbackMessage:
            `Intent transitioned from ${transition.previous} to ${transition.current}. Confidence ${confidence} percent.${reasonText}`,
          forceSpeak: true,
          dedupeKey: `intent-transition:${transition.previous}:${transition.current}`,
        },
        settings,
      )
      .catch((error) => {
        logger.warn(`Intent transition narration failed: ${error instanceof Error ? error.message : String(error)}`);
      });
  });

  const structuralCommands = new StructuralCommands(
    semanticService,
    narrationService,
    runtimeConfig.narrationTemplates,
    settingsProvider,
    logger,
    orientationRadarService,
    diagnosticInsightService,
    intentQueryService,
    changeTracker,
    callPathService,
    localAiService,
    profileService,
    audioManager,
    (commandId) => {
      metricsService.onCommandExecuted(commandId);
      onCommandSignal(commandId);
      if (commandId === "codeHear.fileOrientationSummary") {
        const editor = vscode.window.activeTextEditor;
        if (editor) {
          metricsService.onOrientationSummarized(editor.document.uri);
        }
      }

      if (commandId === "codeHear.jumpToNextDiagnostic") {
        metricsService.onDiagnosticJump();
      }

      if (commandId === "codeHear.explainCurrentDiagnostic") {
        metricsService.onDiagnosticExplained();
      }
    },
    () => modeManager.getCurrentMode(settingsProvider()),
  );
  structuralCommands.register(context);

  const workflowCommands = new WorkflowCommands(
    semanticService,
    intentQueryService,
    narrationService,
    settingsProvider,
    logger,
    localAiService,
    taskModeService,
    sessionMemoryService,
    metricsService,
    repoInsightService,
    prReviewService,
    debugCopilotService,
    onCommandSignal,
  );
  workflowCommands.register(context);

  const ecosystemCommands = new EcosystemCommands(
    narrationService,
    settingsProvider,
    logger,
    localAiService,
    modeManager,
    missionEngine,
    repoInsightService,
    prReviewService,
    sessionMemoryService,
    onCommandSignal,
  );
  ecosystemCommands.register(context);

  const dynamicCommands = new DynamicCommands(
    narrationService,
    settingsProvider,
    logger,
    modeManager,
    missionEngine,
    semanticService,
    sessionMemoryService,
    localAiService,
    diagnosticInsightService,
    changeTracker,
    intentStateEngine,
    suggestionEngine,
    riskPulseService,
    contextRescueService,
    predictiveJumpService,
    handoffReadinessService,
  );
  dynamicCommands.register(context);

  const localIntentCommand = new LocalIntentCommand(
    semanticService,
    narrationService,
    localAiService,
    runtimeConfig.narrationTemplates,
    settingsProvider,
  );
  localIntentCommand.register(context);

  const setupLocalAiGuidedCommand = new SetupLocalAiGuidedCommand(narrationService, localAiService, settingsProvider);
  setupLocalAiGuidedCommand.register(context);

  const selectionPipeline = new SelectionNarrationPipeline(
    semanticService,
    narrationService,
    runtimeConfig.narrationTemplates,
    settingsProvider,
    logger,
    changeTracker,
    (editor, semanticContext) => {
      intentStateEngine.onCursorActivity(
        editor.document.uri.toString(),
        Math.max(0, semanticContext.cursorLine - 1),
        semanticContext.cursorColumn,
      );
      sessionMemoryService.recordLandmark(editor, semanticContext);
      void sonarService.emitForContext(editor, semanticContext, settingsProvider()).catch((error) => {
        logger.warn(`Sonar cue emission failed: ${error instanceof Error ? error.message : String(error)}`);
      });
    },
  );

  const startupSettings = settingsProvider();
  const recoveryMessage = sessionMemoryService.getRecoveryMessage();
  sessionMemoryService.markSessionStarted(startupSettings.taskMode);
  if (recoveryMessage) {
    void narrationService
      .narrate(
      {
        action: "describe",
        fallbackMessage: recoveryMessage,
        forceSpeak: true,
      },
      startupSettings,
    )
      .catch((error) => {
        logger.warn(
          `Failed to speak recovery narration: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  }

  context.subscriptions.push(
    selectionPipeline,
    vscode.window.onDidChangeTextEditorSelection((event) => {
      const active = event.selections[0]?.active;
      if (active) {
        intentStateEngine.onCursorActivity(event.textEditor.document.uri.toString(), active.line, active.character);
      }

      selectionPipeline.onSelectionChange(event);
      refreshSuggestions();
      evaluateIntentState();
    }),
    vscode.workspace.onDidChangeTextDocument((event) => {
      changeTracker.markDocumentChange(event);
      intentStateEngine.onEditObserved();
      contextRescueService.markProgress();

      if (
        event.reason === vscode.TextDocumentChangeReason.Undo ||
        event.reason === vscode.TextDocumentChangeReason.Redo
      ) {
        intentStateEngine.onUndoRedoObserved();
      }

      updateRiskPulseForDocument(event.document);
      intentStateEngine.onDiagnosticsObserved(vscode.languages.getDiagnostics(event.document.uri).length);
      refreshSuggestions();
      evaluateIntentState();
      scheduleMissionAutopilot();
      void tryAutoContextRescue();
    }),
    vscode.languages.onDidChangeDiagnostics((event) => {
      intentStateEngine.onDiagnosticsObserved(countAllDiagnostics());

      for (const uri of event.uris.slice(0, 12)) {
        const document = vscode.workspace.textDocuments.find((item) => item.uri.toString() === uri.toString());
        if (document) {
          updateRiskPulseForDocument(document);
        }
      }

      refreshSuggestions();
      evaluateIntentState();
      scheduleMissionAutopilot();
    }),
    vscode.workspace.onDidSaveTextDocument((document) => {
      changeTracker.clearDocument(document.uri);
      selectionPipeline.clearChangedLineMemory(document.uri);
      riskPulseService.clearFile(document.uri.fsPath);
      predictiveJumpService.clear(document.uri);
      refreshSuggestions(true);
      scheduleMissionAutopilot();
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("codeHear")) {
        currentSettings = loadEffectiveSettings(runtimeConfig.defaultSettings);
        logger.setEnabled(currentSettings.enableDiagnostics);
        void vscode.commands.executeCommand("setContext", "codeHear.keybindingPreset", currentSettings.keybindingPreset);
        void vscode.commands.executeCommand("setContext", "codeHear.taskMode", currentSettings.taskMode);
        const activeMode = modeManager.getCurrentMode(currentSettings);
        void vscode.commands.executeCommand("setContext", "codeHear.activeMode", activeMode);
        sessionMemoryService.markHeartbeat(currentSettings.taskMode);
        contextRescueService.setAutoEnabledOverride(undefined);
        refreshSuggestions(true);
        scheduleMissionAutopilot();
        logger.info("CodeHear settings reloaded from workspace configuration.");
      }
    }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      parserService.clearTreeForDocument(document.uri);
      changeTracker.clearDocument(document.uri);
      selectionPipeline.clearChangedLineMemory(document.uri);
      riskPulseService.clearFile(document.uri.fsPath);
      predictiveJumpService.clear(document.uri);
      refreshSuggestions();
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      const settings = settingsProvider();

      if (!editor) {
        return;
      }

      metricsService.onFileActivated(editor.document.uri);
      intentStateEngine.onFileSwitched(editor.document.uri.toString());
      contextRescueService.onFileSwitched(editor.document.uri.fsPath);
      refreshSuggestions();
      evaluateIntentState();
      scheduleMissionAutopilot();

      if (!settings.autoFileOrientationOnOpen) {
        return;
      }

      void structuralCommands.fileOrientationSummary(editor);
    }),
    {
      dispose: () => {
        if (missionAutopilotDebounceHandle) {
          clearTimeout(missionAutopilotDebounceHandle);
          missionAutopilotDebounceHandle = undefined;
        }
        sessionMemoryService.markCleanExit();
        narrationService.stop();
        parserService.dispose();
        changeTracker.dispose();
        audioManager.dispose();
      },
    },
  );

  logger.info(
    `CodeHear activated. Supported language IDs: ${languageRegistry.listSupportedLanguageIds().join(", ")}`,
  );

  const activeEditor = vscode.window.activeTextEditor;
  if (activeEditor) {
    intentStateEngine.onFileSwitched(activeEditor.document.uri.toString());
    contextRescueService.onFileSwitched(activeEditor.document.uri.fsPath);

    selectionPipeline.onSelectionChange({
      kind: vscode.TextEditorSelectionChangeKind.Command,
      selections: [activeEditor.selection],
      textEditor: activeEditor,
    });

    updateRiskPulseForDocument(activeEditor.document);
  }

  refreshSuggestions(true);
  scheduleMissionAutopilot();
};

export const deactivate = (): void => {
  currentSettings = undefined;
};
