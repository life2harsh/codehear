import * as vscode from "vscode";
import { OrientationRadarService } from "./analysis/orientationRadarService";
import { AudioManager } from "./audio/audioManager";
import { LocalAiService } from "./ai/localAiService";
import { LocalIntentCommand } from "./ai/localIntentCommand";
import { SetupLocalAiGuidedCommand } from "./ai/setupLocalAiGuidedCommand";
import { CallPathService } from "./callpath/callPathService";
import { ChangeTracker } from "./change/changeTracker";
import { ConfigLoader } from "./config/configLoader";
import { LanguageRegistry } from "./config/languageRegistry";
import { loadEffectiveSettings } from "./config/settings";
import { CodeHearSettings } from "./config/types";
import { StructuralCommands } from "./commands/structuralCommands";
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

let currentSettings: CodeHearSettings | undefined;

export const activate = async (context: vscode.ExtensionContext): Promise<void> => {
  const logger = new Logger();
  context.subscriptions.push(logger);

  const configLoader = new ConfigLoader(context.extensionPath, logger);
  const runtimeConfig = configLoader.load();

  const settingsProvider = (): CodeHearSettings => {
    if (!currentSettings) {
      currentSettings = loadEffectiveSettings(runtimeConfig.defaultSettings);
      logger.setEnabled(currentSettings.enableDiagnostics);
      void vscode.commands.executeCommand("setContext", "codeHear.keybindingPreset", currentSettings.keybindingPreset);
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
  );
  structuralCommands.register(context);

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
  );

  context.subscriptions.push(
    selectionPipeline,
    vscode.window.onDidChangeTextEditorSelection((event) => selectionPipeline.onSelectionChange(event)),
    vscode.workspace.onDidChangeTextDocument((event) => {
      changeTracker.markDocumentChange(event);
    }),
    vscode.workspace.onDidSaveTextDocument((document) => {
      changeTracker.clearDocument(document.uri);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("codeHear")) {
        currentSettings = loadEffectiveSettings(runtimeConfig.defaultSettings);
        logger.setEnabled(currentSettings.enableDiagnostics);
        void vscode.commands.executeCommand("setContext", "codeHear.keybindingPreset", currentSettings.keybindingPreset);
        logger.info("CodeHear settings reloaded from workspace configuration.");
      }
    }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      parserService.clearTreeForDocument(document.uri);
      changeTracker.clearDocument(document.uri);
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      const settings = settingsProvider();
      if (!editor || !settings.autoFileOrientationOnOpen) {
        return;
      }

      void structuralCommands.fileOrientationSummary(editor);
    }),
    {
      dispose: () => {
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
