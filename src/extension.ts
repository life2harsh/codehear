import * as vscode from "vscode";
import { OrientationRadarService } from "./analysis/orientationRadarService";
import { AudioManager } from "./audio/audioManager";
import { LocalAiService } from "./ai/localAiService";
import { LocalIntentCommand } from "./ai/localIntentCommand";
import { SetupLocalAiGuidedCommand } from "./ai/setupLocalAiGuidedCommand";
import { CallPathService } from "./callpath/callPathService";
import { ChangeTracker } from "./change/changeTracker";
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
import { MissionEngineService } from "./workflows/missionEngineService";
import { ModeManagerService } from "./workflows/modeManagerService";
import { PrReviewService } from "./workflows/prReviewService";
import { ProductivityMetricsService } from "./workflows/productivityMetricsService";
import { RepoInsightService } from "./workflows/repoInsightService";
import { SessionMemoryService } from "./workflows/sessionMemoryService";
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

  const audioManager = new AudioManager(logger);
  const templateEngine = new TemplateEngine(runtimeConfig.narrationTemplates, runtimeConfig.profiles);
  const narrationService = new NarrationService(templateEngine, audioManager);
  const localAiService = new LocalAiService(logger);
  const taskModeService = new TaskModeService();
  const sessionMemoryService = new SessionMemoryService(context.workspaceState);
  const missionEngine = new MissionEngineService(context.workspaceState);
  const metricsService = new ProductivityMetricsService(context.workspaceState);
  const repoInsightService = new RepoInsightService(localAiService, logger);
  const prReviewService = new PrReviewService(logger);
  const debugCopilotService = new DebugCopilotService(semanticService);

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
  );
  ecosystemCommands.register(context);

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
      sessionMemoryService.recordLandmark(editor, semanticContext);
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
    vscode.window.onDidChangeTextEditorSelection((event) => selectionPipeline.onSelectionChange(event)),
    vscode.workspace.onDidChangeTextDocument((event) => {
      changeTracker.markDocumentChange(event);
    }),
    vscode.workspace.onDidSaveTextDocument((document) => {
      changeTracker.clearDocument(document.uri);
      selectionPipeline.clearChangedLineMemory(document.uri);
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
        logger.info("CodeHear settings reloaded from workspace configuration.");
      }
    }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      parserService.clearTreeForDocument(document.uri);
      changeTracker.clearDocument(document.uri);
      selectionPipeline.clearChangedLineMemory(document.uri);
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      const settings = settingsProvider();
      if (!editor || !settings.autoFileOrientationOnOpen) {
        if (editor) {
          metricsService.onFileActivated(editor.document.uri);
        }
        return;
      }

      metricsService.onFileActivated(editor.document.uri);
      void structuralCommands.fileOrientationSummary(editor);
    }),
    {
      dispose: () => {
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
    selectionPipeline.onSelectionChange({
      kind: vscode.TextEditorSelectionChangeKind.Command,
      selections: [activeEditor.selection],
      textEditor: activeEditor,
    });
  }
};

export const deactivate = (): void => {
  currentSettings = undefined;
};
