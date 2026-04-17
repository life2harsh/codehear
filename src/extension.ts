import * as vscode from "vscode";
import { AudioManager } from "./audio/audioManager";
import { LocalIntentCommand } from "./ai/localIntentCommand";
import { OllamaClient } from "./ai/ollamaClient";
import { ConfigLoader } from "./config/configLoader";
import { LanguageRegistry } from "./config/languageRegistry";
import { loadEffectiveSettings } from "./config/settings";
import { CodeHearSettings } from "./config/types";
import { StructuralCommands } from "./commands/structuralCommands";
import { Logger } from "./diagnostics/logger";
import { NarrationService } from "./narration/narrationService";
import { TemplateEngine } from "./narration/templateEngine";
import { DocumentAstService } from "./parsing/documentAstService";
import { ParserManager } from "./parsing/parserManager";
import { SelectionNarrationPipeline } from "./pipeline/selectionNarrationPipeline";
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
    }
    return currentSettings;
  };

  const languageRegistry = new LanguageRegistry(runtimeConfig);
  const parserManager = new ParserManager(logger);
  const parserService = new DocumentAstService(parserManager, languageRegistry, logger);
  const aliasResolver = new AliasResolver(runtimeConfig.nodeAliases);
  const contextExtractor = new ContextExtractor(aliasResolver, runtimeConfig.profiles);
  const semanticService = new SemanticContextService(parserService, languageRegistry, contextExtractor);

  const audioManager = new AudioManager(logger);
  const templateEngine = new TemplateEngine(runtimeConfig.narrationTemplates, runtimeConfig.profiles);
  const narrationService = new NarrationService(templateEngine, audioManager);

  const structuralCommands = new StructuralCommands(
    semanticService,
    narrationService,
    runtimeConfig.narrationTemplates,
    settingsProvider,
    logger,
  );
  structuralCommands.register(context);

  const ollamaClient = new OllamaClient(logger);
  const localIntentCommand = new LocalIntentCommand(
    semanticService,
    narrationService,
    ollamaClient,
    runtimeConfig.narrationTemplates,
    settingsProvider,
  );
  localIntentCommand.register(context);

  const selectionPipeline = new SelectionNarrationPipeline(
    semanticService,
    narrationService,
    runtimeConfig.narrationTemplates,
    settingsProvider,
    logger,
  );

  context.subscriptions.push(
    selectionPipeline,
    vscode.window.onDidChangeTextEditorSelection((event) => selectionPipeline.onSelectionChange(event)),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("codeHear")) {
        currentSettings = loadEffectiveSettings(runtimeConfig.defaultSettings);
        logger.setEnabled(currentSettings.enableDiagnostics);
        logger.info("CodeHear settings reloaded from workspace configuration.");
      }
    }),
    vscode.workspace.onDidCloseTextDocument((document) => {
      parserService.clearTreeForDocument(document.uri);
    }),
    {
      dispose: () => {
        narrationService.stop();
        parserService.dispose();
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
