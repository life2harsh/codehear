import * as vscode from "vscode";
import { Node } from "web-tree-sitter";
import { OrientationRadarService } from "../analysis/orientationRadarService";
import { LocalAiService } from "../ai/localAiService";
import { AudioManager } from "../audio/audioManager";
import { ChangeTracker } from "../change/changeTracker";
import { CodeHearSettings, NarrationTemplateConfig } from "../config/types";
import { CallPathService } from "../callpath/callPathService";
import { DiagnosticInsightService } from "../diagnostics/diagnosticInsightService";
import { Logger } from "../diagnostics/logger";
import { IntentQueryService, IntentQueryResult } from "../intent/intentQueryService";
import { buildParseFallbackMessage } from "../narration/fallbackMessageBuilder";
import { NarrationService } from "../narration/narrationService";
import { ProfileService } from "../profile/profileService";
import { toVscodePosition } from "../semantic/positionMapper";
import { SemanticContextService } from "../semantic/semanticContextService";
import { ParseContext, SemanticCategory, SemanticContext } from "../types/semantic";
import { findSibling } from "./navigationHelpers";

const PHONETIC_MAP: Record<string, string> = {
  a: "Alpha",
  b: "Bravo",
  c: "Charlie",
  d: "Delta",
  e: "Echo",
  f: "Foxtrot",
  g: "Golf",
  h: "Hotel",
  i: "India",
  j: "Juliet",
  k: "Kilo",
  l: "Lima",
  m: "Mike",
  n: "November",
  o: "Oscar",
  p: "Papa",
  q: "Quebec",
  r: "Romeo",
  s: "Sierra",
  t: "Tango",
  u: "Uniform",
  v: "Victor",
  w: "Whiskey",
  x: "Xray",
  y: "Yankee",
  z: "Zulu",
  "0": "Zero",
  "1": "One",
  "2": "Two",
  "3": "Three",
  "4": "Four",
  "5": "Five",
  "6": "Six",
  "7": "Seven",
  "8": "Eight",
  "9": "Nine",
};

interface StickyActionPick extends vscode.QuickPickItem {
  command: string;
}

export class StructuralCommands {
  private lastActionCommandId?: string;
  private stickyModeActive = false;

  public constructor(
    private readonly semanticService: SemanticContextService,
    private readonly narrationService: NarrationService,
    private readonly templates: NarrationTemplateConfig,
    private readonly settingsProvider: () => CodeHearSettings,
    private readonly logger: Logger,
    private readonly orientationRadarService: OrientationRadarService,
    private readonly diagnosticInsightService: DiagnosticInsightService,
    private readonly intentQueryService: IntentQueryService,
    private readonly changeTracker: ChangeTracker,
    private readonly callPathService: CallPathService,
    private readonly localAiService: LocalAiService,
    private readonly profileService: ProfileService,
    private readonly audioManager: AudioManager,
    private readonly onCommandExecuted?: (commandId: string) => void,
    private readonly activeModeProvider?: () => string,
  ) {}

  public register(context: vscode.ExtensionContext): void {
    const registerCommand = (
      commandId: string,
      handler: () => Promise<void>,
      rememberAsLastAction = true,
    ): vscode.Disposable =>
      vscode.commands.registerCommand(commandId, async () => {
        this.onCommandExecuted?.(commandId);
        if (rememberAsLastAction) {
          this.lastActionCommandId = commandId;
        }
        await handler();
      });

    context.subscriptions.push(
      registerCommand("codeHear.moveParent", async () => this.moveParent()),
      registerCommand("codeHear.moveNextSibling", async () => this.moveSibling("next")),
      registerCommand("codeHear.movePreviousSibling", async () => this.moveSibling("previous")),
      registerCommand("codeHear.selectCurrentBlock", async () => this.selectCurrentBlock()),
      registerCommand("codeHear.describeCurrentContext", async () => this.describeCurrentContext()),
      registerCommand("codeHear.repeatLastAnnouncement", async () => this.repeatLastAnnouncement()),
      registerCommand("codeHear.spellCurrentToken", async () => this.spellCurrentToken()),
      registerCommand("codeHear.speakBreadcrumbPath", async () => this.speakBreadcrumbPath()),
      registerCommand("codeHear.moveFirstChild", async () => this.moveFirstChild()),
      registerCommand("codeHear.jumpNextFunction", async () => this.jumpNextByCategory(["function", "method"], "function")),
      registerCommand("codeHear.jumpNextClass", async () => this.jumpNextByCategory(["class"], "class")),
      registerCommand("codeHear.jumpNextLoop", async () => this.jumpNextByCategory(["loop"], "loop")),
      registerCommand("codeHear.jumpNextErrorNode", async () => this.jumpNextErrorNode()),
      registerCommand("codeHear.fileOrientationSummary", async () => this.fileOrientationSummary()),
      registerCommand("codeHear.audioRadar", async () => this.audioRadar()),
      registerCommand("codeHear.jumpToNextDiagnostic", async () => this.jumpToNextDiagnostic()),
      registerCommand("codeHear.explainCurrentDiagnostic", async () => this.explainCurrentDiagnostic()),
      registerCommand("codeHear.intentQuery", async () => this.intentQuery()),
      registerCommand("codeHear.summarizeFunctionChangesSinceSave", async () => this.summarizeFunctionChangesSinceSave()),
      registerCommand("codeHear.speakCallPath", async () => this.speakCallPath()),
      registerCommand("codeHear.enterStickyCommandMode", async () => this.enterStickyCommandMode(), false),
      registerCommand("codeHear.exitStickyCommandMode", async () => this.exitStickyCommandMode(), false),
      registerCommand("codeHear.repeatLastAction", async () => this.repeatLastAction(), false),
      registerCommand("codeHear.quickContext", async () => this.quickContext()),
      registerCommand("codeHear.exportProfile", async () => this.exportProfile()),
      registerCommand("codeHear.importProfile", async () => this.importProfile()),
    );
  }

  private async moveParent(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const parent = resolution.context.node.parent;
    if (!parent) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "Already at root node." }, settings);
      return;
    }

    await this.moveToNode(editor, parent, settings);
  }

  private async moveSibling(direction: "next" | "previous"): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const sibling = findSibling(resolution.context.node, direction);
    if (!sibling) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: direction === "next" ? "No next sibling." : "No previous sibling.",
        },
        settings,
      );
      return;
    }

    await this.moveToNode(editor, sibling, settings);
  }

  private async selectCurrentBlock(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const range = resolution.context.range;
    editor.selection = new vscode.Selection(range.start, range.end);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);

    const lines = resolution.context.lineSpan ?? 1;
    const spokenLabel = `Selected entire ${resolution.context.category} block ${resolution.context.name}, ${lines} lines.`;
    await this.narrationService.narrate({ action: "select", fallbackMessage: spokenLabel }, settings);
  }

  private async describeCurrentContext(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    await this.narrationService.narrate({ action: "describe", context: resolution.context }, settings);
  }

  private async repeatLastAnnouncement(): Promise<void> {
    const settings = this.settingsProvider();
    const repeated = await this.narrationService.repeatLastAnnouncement(settings);
    if (!repeated) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "No previous announcement available to repeat.",
          forceSpeak: true,
        },
        settings,
      );
    }
  }

  private async spellCurrentToken(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const token = this.extractCurrentToken(editor) ?? "";
    if (!token.trim()) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No token at cursor." }, settings);
      return;
    }

    const spelled = this.spellText(token, settings.phoneticSpellingEnabled);
    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: `Token ${token}. Spelling: ${spelled}`,
        forceSpeak: true,
      },
      settings,
    );
  }

  private async speakBreadcrumbPath(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const languageConfig = this.semanticService.getLanguageConfig(editor.document.languageId);
    if (!languageConfig) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Language ${editor.document.languageId} is not configured for breadcrumb narration.`,
        },
        settings,
      );
      return;
    }

    const path = this.orientationRadarService.buildBreadcrumbPath(resolution.context.node, languageConfig.aliasGroup);
    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: `Breadcrumb path: ${path}`,
        forceSpeak: true,
      },
      settings,
    );
  }

  private async moveFirstChild(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const firstChild = this.orientationRadarService.findFirstNamedChild(resolution.context.node);
    if (!firstChild) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Current node has no named child.",
        },
        settings,
      );
      return;
    }

    await this.moveToNode(editor, firstChild, settings);
  }

  private async jumpNextByCategory(categories: SemanticCategory[], label: string): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const parseContext = await this.semanticService.getParseContext(editor.document, settings);
    if (parseContext.status !== "ok" || !parseContext.rootNode) {
      await this.narrateParseFallback(parseContext, settings);
      return;
    }

    const current = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!current.context) {
      await this.narrateParseFallback(current.parseContext, settings);
      return;
    }

    const languageConfig = this.semanticService.getLanguageConfig(editor.document.languageId);
    if (!languageConfig) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Language ${editor.document.languageId} is not configured for structural jumps.`,
        },
        settings,
      );
      return;
    }

    const nextNode = this.orientationRadarService.findNextNodeByCategory(
      parseContext.rootNode,
      current.context.node.startIndex,
      languageConfig.aliasGroup,
      categories,
      false,
    );

    if (!nextNode) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `No next ${label} found from current position.`,
        },
        settings,
      );
      return;
    }

    await this.moveToNode(editor, nextNode, settings);
  }

  private async jumpNextErrorNode(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const parseContext = await this.semanticService.getParseContext(editor.document, settings);
    if (parseContext.status !== "ok" || !parseContext.rootNode) {
      await this.narrateParseFallback(parseContext, settings);
      return;
    }

    const current = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!current.context) {
      await this.narrateParseFallback(current.parseContext, settings);
      return;
    }

    const languageConfig = this.semanticService.getLanguageConfig(editor.document.languageId);
    if (!languageConfig) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Language ${editor.document.languageId} is not configured for error-node jumps.`,
        },
        settings,
      );
      return;
    }

    const errorNode = this.orientationRadarService.findNextNodeByCategory(
      parseContext.rootNode,
      current.context.node.startIndex,
      languageConfig.aliasGroup,
      ["error"],
      true,
    );

    if (!errorNode) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "No further syntax error region found in this file.",
        },
        settings,
      );
      return;
    }

    const target = this.orientationRadarService.nearestValidAncestor(errorNode, languageConfig.aliasGroup);
    await this.moveToNode(editor, target, settings);
    await this.narrationService.narrate(
      {
        action: "error",
        fallbackMessage: `${settings.syntaxIncompletePhrase} near ${errorNode.type}.`,
        forceSpeak: true,
      },
      settings,
    );
  }

  public async fileOrientationSummary(editorOverride?: vscode.TextEditor): Promise<void> {
    const editor = editorOverride ?? vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const parseContext = await this.semanticService.getParseContext(editor.document, settings);
    if (parseContext.status !== "ok" || !parseContext.rootNode) {
      await this.narrateParseFallback(parseContext, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const languageConfig = this.semanticService.getLanguageConfig(editor.document.languageId);
    if (!languageConfig) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Language ${editor.document.languageId} is not configured for orientation summary.`,
        },
        settings,
      );
      return;
    }

    const diagnosticsCount = vscode.languages.getDiagnostics(editor.document.uri).length;
    const summary = this.orientationRadarService.buildOrientationSummary(
      parseContext.rootNode,
      languageConfig.aliasGroup,
      resolution.context.node,
      diagnosticsCount,
    );

    let message = this.orientationRadarService.formatOrientation(summary);
    if (settings.taskMode === "debug") {
      message = `Debug mode priority. Diagnostics ${summary.diagnostics}, loops ${summary.loops}. ${message}`;
    } else if (settings.taskMode === "refactor") {
      const changedLines = this.changeTracker.getChangedLines(editor.document.uri).length;
      message = `Refactor mode priority. Unsaved changed lines ${changedLines}. ${message}`;
    } else if (settings.taskMode === "pr-review") {
      const changedLines = this.changeTracker.getChangedLines(editor.document.uri).length;
      message = `PR review mode priority. Changed lines ${changedLines}, diagnostics ${summary.diagnostics}. ${message}`;
    }

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: message,
        forceSpeak: true,
      },
      settings,
    );
  }

  private async audioRadar(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const parseContext = await this.semanticService.getParseContext(editor.document, settings);
    if (parseContext.status !== "ok" || !parseContext.rootNode) {
      await this.narrateParseFallback(parseContext, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const languageConfig = this.semanticService.getLanguageConfig(editor.document.languageId);
    if (!languageConfig) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Language ${editor.document.languageId} is not configured for audio radar.`,
        },
        settings,
      );
      return;
    }

    const diagnosticsCount = vscode.languages.getDiagnostics(editor.document.uri).length;
    const summary = this.orientationRadarService.buildOrientationSummary(
      parseContext.rootNode,
      languageConfig.aliasGroup,
      resolution.context.node,
      diagnosticsCount,
    );

    if (settings.radarEarconPatterns && settings.enableEarcons) {
      if (summary.classes > 0) {
        await this.audioManager.playEarconCue("pop", settings);
      }
      if (summary.functions > 0) {
        await this.audioManager.playEarconCue("tick", settings);
      }
      if (summary.loops > 0 || summary.diagnostics > 0) {
        await this.audioManager.playEarconCue("swoosh", settings);
      }
    }

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: this.orientationRadarService.formatRadar(summary),
        forceSpeak: true,
      },
      settings,
    );
  }

  private async jumpToNextDiagnostic(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const target = this.diagnosticInsightService.getNextDiagnostic(editor, editor.selection.active);
    if (!target) {
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: "No diagnostics found in this file.",
        },
        settings,
      );
      return;
    }

    const start = target.range.start;
    editor.selection = new vscode.Selection(start, start);
    editor.revealRange(target.range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: this.diagnosticInsightService.buildJumpNarration(target),
        forceSpeak: true,
      },
      settings,
    );
  }

  private async explainCurrentDiagnostic(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const target = this.diagnosticInsightService.getCurrentDiagnostic(editor, editor.selection.active);
    if (!target) {
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: "No diagnostic at or after the current cursor position.",
        },
        settings,
      );
      return;
    }

    const deterministic = this.diagnosticInsightService.explainDiagnostic(target.diagnostic);
    let explanation = `Likely cause: ${deterministic.cause}. Suggested fix pattern: ${deterministic.fix}.`;

    if (settings.localAI.enabled) {
      const ai = await this.generateLocalAiExplanation(
        this.buildDiagnosticPrompt(editor.document, target),
        settings,
      );
      if (ai) {
        explanation = ai;
      }
    }

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: `Diagnostic explanation. ${this.diagnosticInsightService.describeDiagnostic(target.diagnostic)} ${explanation}`,
        forceSpeak: true,
      },
      settings,
    );
  }

  private async intentQuery(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const query = await vscode.window.showInputBox({
      title: "CodeHear Intent Query",
      prompt: "Ask where logic lives, for example: where is token validated",
      ignoreFocusOut: false,
      placeHolder: "where is retry logic",
    });

    if (!query || !query.trim()) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Intent query cancelled.",
        },
        settings,
      );
      return;
    }

    const parseContext = await this.semanticService.getParseContext(editor.document, settings);
    if (parseContext.status !== "ok" || !parseContext.rootNode) {
      await this.narrateParseFallback(parseContext, settings);
      return;
    }

    const languageConfig = this.semanticService.getLanguageConfig(editor.document.languageId);
    if (!languageConfig) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Language ${editor.document.languageId} is not configured for intent query.`,
        },
        settings,
      );
      return;
    }

    let matches = this.intentQueryService.findMatches(query, parseContext.rootNode, languageConfig.aliasGroup, editor.document);
    if (!matches.length) {
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: "No matching code locations found for this query.",
        },
        settings,
      );
      return;
    }

    if (settings.localAI.enabled) {
      matches = await this.reRankIntentMatchesWithLocalAi(query, matches, settings);
    }

    const pick = await vscode.window.showQuickPick(
      matches.map((match) => ({
        label: match.label,
        description: match.description,
        detail: match.detail,
        match,
      })),
      {
        title: "CodeHear Intent Query Results",
        canPickMany: false,
        ignoreFocusOut: false,
        placeHolder: "Choose a result",
      },
    );

    if (!pick) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Intent query closed without selection.",
        },
        settings,
      );
      return;
    }

    const followUp = await vscode.window.showQuickPick(
      [
        { label: "Jump to result", value: "jump" },
        { label: "Read summary only", value: "summary" },
      ],
      {
        title: "CodeHear Intent Query Action",
        placeHolder: "Choose next action",
        canPickMany: false,
      },
    );

    if (!followUp || followUp.value === "jump") {
      this.moveEditorToRange(editor, pick.match.range);
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: `Intent result selected: ${pick.match.label}. ${pick.match.detail}`,
          forceSpeak: true,
        },
        settings,
      );
      return;
    }

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: `Intent result summary: ${pick.match.label}. ${pick.match.detail}`,
        forceSpeak: true,
      },
      settings,
    );
  }

  private async summarizeFunctionChangesSinceSave(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const changedLines = this.changeTracker.getChangedLines(editor.document.uri);
    if (!changedLines.length) {
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: "No unsaved changes detected since the last save.",
        },
        settings,
      );
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const summary = this.changeTracker.summarizeRange(editor.document, resolution.context.range);
    if (summary.changedLineCount === 0) {
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: `There are ${summary.totalChangedLines} changed lines in this file, none inside the current ${resolution.context.category}.`,
        },
        settings,
      );
      return;
    }

    let message =
      `Changed lines in current ${resolution.context.category} ${resolution.context.name}: ${summary.changedLineCount}. ` +
      `Total unsaved changed lines in file: ${summary.totalChangedLines}.`;

    if (summary.riskySignals.length) {
      message += ` Risk signals: ${summary.riskySignals.join(", ")}.`;
    }

    if (settings.localAI.enabled) {
      const aiSummary = await this.generateLocalAiExplanation(
        this.buildChangeSummaryPrompt(editor.document, resolution.context, summary),
        settings,
      );

      if (aiSummary) {
        message = `${message} Local AI summary: ${aiSummary}`;
      }
    }

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: message,
        forceSpeak: true,
      },
      settings,
    );
  }

  private async speakCallPath(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    try {
      const result = await this.callPathService.resolveCallPath(editor, editor.selection.active);
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: result.message,
          forceSpeak: true,
        },
        settings,
      );
    } catch (error) {
      this.logger.error("Failed to resolve call path.", error);
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Could not resolve call path for the current symbol.",
        },
        settings,
      );
    }
  }

  private async enterStickyCommandMode(): Promise<void> {
    const settings = this.settingsProvider();

    if (this.stickyModeActive) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Sticky command mode is already active.",
        },
        settings,
      );
      return;
    }

    this.stickyModeActive = true;
    await vscode.commands.executeCommand("setContext", "codeHear.stickyMode", true);

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: "Sticky command mode enabled. Pick actions until you cancel.",
        forceSpeak: true,
      },
      settings,
    );

    const picks: StickyActionPick[] = [
      { label: "Quick Context", description: "Narrate compact current context", command: "codeHear.quickContext" },
      { label: "Move Parent", description: "Jump to parent node", command: "codeHear.moveParent" },
      { label: "Move Next Sibling", description: "Jump to next sibling", command: "codeHear.moveNextSibling" },
      {
        label: "Move Previous Sibling",
        description: "Jump to previous sibling",
        command: "codeHear.movePreviousSibling",
      },
      { label: "Move First Child", description: "Jump to first child", command: "codeHear.moveFirstChild" },
      { label: "Jump Next Function", description: "Find next function", command: "codeHear.jumpNextFunction" },
      { label: "Jump Next Diagnostic", description: "Find next diagnostic", command: "codeHear.jumpToNextDiagnostic" },
      { label: "Repeat Last Announcement", description: "Repeat speech", command: "codeHear.repeatLastAnnouncement" },
      { label: "Exit Sticky Mode", description: "Leave sticky mode", command: "__exit__" },
    ];

    try {
      // Keep prompt-driven command access open until user cancels or exits.
      while (this.stickyModeActive) {
        const pick = await vscode.window.showQuickPick(picks, {
          title: "CodeHear Sticky Command Mode",
          placeHolder: "Choose command",
          canPickMany: false,
          ignoreFocusOut: false,
        });

        if (!pick || pick.command === "__exit__") {
          break;
        }

        await vscode.commands.executeCommand(pick.command);
      }
    } finally {
      this.stickyModeActive = false;
      await vscode.commands.executeCommand("setContext", "codeHear.stickyMode", false);

      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: "Sticky command mode disabled.",
          forceSpeak: true,
        },
        settings,
      );
    }
  }

  private async repeatLastAction(): Promise<void> {
    const settings = this.settingsProvider();

    if (!this.lastActionCommandId) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "No prior action available to repeat.",
        },
        settings,
      );
      return;
    }

    if (this.lastActionCommandId === "codeHear.repeatLastAction") {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Repeat-last-action cannot repeat itself.",
        },
        settings,
      );
      return;
    }

    await vscode.commands.executeCommand(this.lastActionCommandId);
  }

  private async exitStickyCommandMode(): Promise<void> {
    const settings = this.settingsProvider();

    if (!this.stickyModeActive) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Sticky command mode is not active.",
        },
        settings,
      );
      return;
    }

    this.stickyModeActive = false;
    await vscode.commands.executeCommand("setContext", "codeHear.stickyMode", false);

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: "Sticky command mode disabled.",
        forceSpeak: true,
      },
      settings,
    );
  }

  private async quickContext(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrateNoActiveEditor(settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    const context = resolution.context;
    const ecosystemMode = this.activeModeProvider?.() ?? settings.modeDefault;
    const quick = [
      `Quick context.`,
      this.ecosystemModeHint(ecosystemMode),
      this.taskModeHint(settings.taskMode),
      `${context.category} ${context.name}.`,
      `Line ${context.cursorLine}.`,
      context.parentCategory ? `Inside ${context.parentCategory} ${context.parentName ?? "current"}.` : "",
    ]
      .filter(Boolean)
      .join(" ");

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: quick,
        forceSpeak: true,
      },
      settings,
    );
  }

  private async exportProfile(): Promise<void> {
    const settings = this.settingsProvider();

    try {
      const path = await this.profileService.exportProfile(settings);
      if (!path) {
        await this.narrationService.narrate(
          {
            action: "error",
            fallbackMessage: "Profile export cancelled.",
          },
          settings,
        );
        return;
      }

      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: `Accessibility profile exported to ${path}.`,
          forceSpeak: true,
        },
        settings,
      );
    } catch (error) {
      this.logger.error("Failed to export profile.", error);
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Profile export failed.",
        },
        settings,
      );
    }
  }

  private async importProfile(): Promise<void> {
    const settings = this.settingsProvider();

    try {
      const result = await this.profileService.importProfile();
      if (!result) {
        await this.narrationService.narrate(
          {
            action: "error",
            fallbackMessage: "Profile import cancelled.",
          },
          settings,
        );
        return;
      }

      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: `Imported ${result.imported} profile settings from ${result.path}.`,
          forceSpeak: true,
        },
        this.settingsProvider(),
      );
    } catch (error) {
      this.logger.error("Failed to import profile.", error);
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Profile import failed. Ensure the JSON file is valid.",
        },
        settings,
      );
    }
  }

  private async moveToNode(editor: vscode.TextEditor, node: Node, settings: CodeHearSettings): Promise<void> {
    const nextPosition = toVscodePosition(node.startPosition);
    editor.selection = new vscode.Selection(nextPosition, nextPosition);
    editor.revealRange(new vscode.Range(nextPosition, nextPosition), vscode.TextEditorRevealType.InCenterIfOutsideViewport);

    const resolution = await this.semanticService.resolveAtPosition(editor, nextPosition, settings);
    if (resolution.context) {
      await this.narrationService.narrate({ action: "move", context: resolution.context }, settings);
    } else {
      this.logger.warn("Movement completed but semantic context could not be resolved.");
      await this.narrateParseFallback(resolution.parseContext, settings);
      return;
    }

    if (resolution.context.hasSyntaxError) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `${settings.syntaxIncompletePhrase} near ${resolution.context.nodeType}.`,
          dedupeKey: `move-syntax:${editor.document.uri.toString()}:${resolution.context.node.id}`,
        },
        settings,
      );
    }
  }

  private async narrateNoActiveEditor(settings: CodeHearSettings): Promise<void> {
    await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
  }

  private async narrateParseFallback(parseContext: ParseContext, settings: CodeHearSettings): Promise<void> {
    await this.narrationService.narrate(
      {
        action: "error",
        fallbackMessage: buildParseFallbackMessage(parseContext, this.templates),
      },
      settings,
    );
  }

  private extractCurrentToken(editor: vscode.TextEditor): string | undefined {
    const range = editor.document.getWordRangeAtPosition(editor.selection.active);
    if (range) {
      const token = editor.document.getText(range).trim();
      if (token) {
        return token;
      }
    }

    const line = editor.document.lineAt(editor.selection.active.line).text;
    const char = line[editor.selection.active.character];
    return char?.trim() ? char : undefined;
  }

  private spellText(value: string, phonetic: boolean): string {
    const output: string[] = [];

    for (const char of value) {
      if (char.trim() === "") {
        output.push("space");
        continue;
      }

      const lower = char.toLowerCase();
      if (phonetic && PHONETIC_MAP[lower]) {
        output.push(`${char} ${PHONETIC_MAP[lower]}`);
      } else {
        output.push(char);
      }
    }

    return output.join(", ");
  }

  private moveEditorToRange(editor: vscode.TextEditor, range: vscode.Range): void {
    editor.selection = new vscode.Selection(range.start, range.start);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }

  private async generateLocalAiExplanation(prompt: string, settings: CodeHearSettings): Promise<string | undefined> {
    try {
      if (settings.localAI.spokenNoticeEnabled) {
        await this.narrationService.narrate(
          {
            action: "describe",
            fallbackMessage: "Using local AI reasoning.",
            forceSpeak: true,
          },
          settings,
        );
      }

      return await this.localAiService.generate(prompt, settings);
    } catch (error) {
      const failure = this.localAiService.getFailureMessage(error);
      const guidance = failure.suggestedFix ? ` ${failure.suggestedFix}` : "";
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Local AI enhancement unavailable: ${failure.spoken}${guidance}`,
        },
        settings,
      );
      return undefined;
    }
  }

  private buildDiagnosticPrompt(editorDocument: vscode.TextDocument, target: { range: vscode.Range; diagnostic: vscode.Diagnostic }): string {
    const startLine = Math.max(0, target.range.start.line - 2);
    const endLine = Math.min(editorDocument.lineCount - 1, target.range.end.line + 2);

    const snippetLines: string[] = [];
    for (let line = startLine; line <= endLine; line += 1) {
      snippetLines.push(`${line + 1}: ${editorDocument.lineAt(line).text}`);
    }

    return [
      "You explain code diagnostics for accessibility.",
      "Return 2 short sentences: root cause and fix pattern.",
      `Diagnostic: ${target.diagnostic.message}`,
      "Code snippet:",
      snippetLines.join("\n"),
    ].join("\n");
  }

  private buildChangeSummaryPrompt(
    document: vscode.TextDocument,
    context: SemanticContext,
    summary: { changedLineCount: number; totalChangedLines: number; riskySignals: string[] },
  ): string {
    const startLine = Math.max(0, context.range.start.line);
    const endLine = Math.min(document.lineCount - 1, context.range.end.line);
    const snippetLines: string[] = [];

    for (let line = startLine; line <= Math.min(endLine, startLine + 12); line += 1) {
      snippetLines.push(`${line + 1}: ${document.lineAt(line).text}`);
    }

    return [
      "Summarize unsaved function changes for accessibility.",
      "Return 2 concise sentences.",
      `Scope: ${context.category} ${context.name}`,
      `Changed lines in scope: ${summary.changedLineCount}`,
      `File changed lines: ${summary.totalChangedLines}`,
      `Risk signals: ${summary.riskySignals.join(", ") || "none"}`,
      "Snippet:",
      snippetLines.join("\n"),
    ].join("\n");
  }

  private async reRankIntentMatchesWithLocalAi(
    query: string,
    matches: IntentQueryResult[],
    settings: CodeHearSettings,
  ): Promise<IntentQueryResult[]> {
    const topCandidates = matches.slice(0, 8);
    const prompt = this.intentQueryService.buildRankingPrompt(query, topCandidates);
    const ranking = await this.generateLocalAiExplanation(prompt, settings);

    if (!ranking) {
      return matches;
    }

    const indices = (ranking.match(/\d+/g) ?? [])
      .map((token) => Number.parseInt(token, 10) - 1)
      .filter((index) => Number.isInteger(index) && index >= 0 && index < topCandidates.length);

    if (!indices.length) {
      return matches;
    }

    const ranked: IntentQueryResult[] = [];
    const used = new Set<number>();

    for (const index of indices) {
      if (used.has(index)) {
        continue;
      }
      ranked.push(topCandidates[index]);
      used.add(index);
    }

    for (let i = 0; i < topCandidates.length; i += 1) {
      if (!used.has(i)) {
        ranked.push(topCandidates[i]);
      }
    }

    return [...ranked, ...matches.slice(topCandidates.length)];
  }

  private taskModeHint(mode: CodeHearSettings["taskMode"]): string {
    if (mode === "debug") {
      return "Debug mode.";
    }

    if (mode === "refactor") {
      return "Refactor mode.";
    }

    if (mode === "pr-review") {
      return "PR review mode.";
    }

    return "Read mode.";
  }

  private ecosystemModeHint(mode: string): string {
    if (mode === "focushear") {
      return "FocusHear mode.";
    }

    if (mode === "debughear") {
      return "DebugHear mode.";
    }

    if (mode === "reviewhear") {
      return "ReviewHear mode.";
    }

    if (mode === "repohear") {
      return "RepoHear mode.";
    }

    return "IDE mode.";
  }
}
