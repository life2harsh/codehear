import * as vscode from "vscode";
import { ChangeTracker } from "../change/changeTracker";
import { CodeHearSettings, NarrationTemplateConfig } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { NarrationService } from "../narration/narrationService";
import { buildParseFallbackMessage } from "../narration/fallbackMessageBuilder";
import { SemanticContextService } from "../semantic/semanticContextService";
import { SemanticContext } from "../types/semantic";

export class SelectionNarrationPipeline implements vscode.Disposable {
  private debounceHandle?: NodeJS.Timeout;
  private sequence = 0;
  private lastSelectionEventAt = 0;
  private lastAutoPositionByDocument = new Map<string, vscode.Position>();
  private lastChangedLineAnnouncementByDocument = new Map<string, number>();

  public constructor(
    private readonly semanticService: SemanticContextService,
    private readonly narrationService: NarrationService,
    private readonly templates: NarrationTemplateConfig,
    private readonly settingsProvider: () => CodeHearSettings,
    private readonly logger: Logger,
    private readonly changeTracker?: ChangeTracker,
    private readonly onContextResolved?: (editor: vscode.TextEditor, context: SemanticContext) => void,
  ) {}

  public onSelectionChange(event: vscode.TextEditorSelectionChangeEvent): void {
    if (!event.textEditor || event.selections.length === 0) {
      return;
    }

    const settings = this.settingsProvider();
    const editor = event.textEditor;
    const activePosition = event.selections[0].active;

    if (settings.pushToTalkMode || settings.screenReaderCoexistenceMode === "strict") {
      return;
    }

    const documentKey = editor.document.uri.toString();
    const previousPosition = this.lastAutoPositionByDocument.get(documentKey);
    if (
      settings.screenReaderCoexistenceMode === "balanced" &&
      previousPosition &&
      previousPosition.line === activePosition.line &&
      Math.abs(previousPosition.character - activePosition.character) <= 1
    ) {
      return;
    }

    this.lastAutoPositionByDocument.set(documentKey, activePosition);

    const ticket = ++this.sequence;
    const now = Date.now();
    const elapsedSinceLastSelection = now - this.lastSelectionEventAt;
    this.lastSelectionEventAt = now;
    const isRapidNavigation = elapsedSinceLastSelection > 0 && elapsedSinceLastSelection < settings.debounceMs;
    const debounceMs = isRapidNavigation ? settings.quickMoveDebounceMs : settings.debounceMs;

    if (this.debounceHandle) {
      clearTimeout(this.debounceHandle);
      this.debounceHandle = undefined;
    }

    this.debounceHandle = setTimeout(() => {
      void this.processSelection(editor, activePosition, ticket);
    }, debounceMs);
  }

  public dispose(): void {
    if (this.debounceHandle) {
      clearTimeout(this.debounceHandle);
      this.debounceHandle = undefined;
    }

    this.lastChangedLineAnnouncementByDocument.clear();
    this.lastAutoPositionByDocument.clear();
  }

  public clearChangedLineMemory(documentUri?: vscode.Uri): void {
    if (!documentUri) {
      this.lastChangedLineAnnouncementByDocument.clear();
      return;
    }

    this.lastChangedLineAnnouncementByDocument.delete(documentUri.toString());
  }

  private async processSelection(
    editor: vscode.TextEditor,
    position: vscode.Position,
    ticket: number,
  ): Promise<void> {
    const settings = this.settingsProvider();

    const resolution = await this.semanticService.resolveAtPosition(editor, position, settings);
    if (ticket !== this.sequence) {
      this.logger.info("Skipping stale selection narration task.");
      return;
    }

    if (!resolution.context) {
      const fallback = buildParseFallbackMessage(resolution.parseContext, this.templates);
      await this.narrationService.narrate({ action: "unsupported", fallbackMessage: fallback }, settings);
      return;
    }

    if (settings.autoAnnounceChangedLines && this.changeTracker?.isLineChanged(editor.document.uri, position.line)) {
      const key = editor.document.uri.toString();
      const lastLine = this.lastChangedLineAnnouncementByDocument.get(key);
      if (lastLine !== position.line) {
        this.lastChangedLineAnnouncementByDocument.set(key, position.line);
        await this.narrationService.narrate(
          {
            action: "describe",
            fallbackMessage: `Changed line ${position.line + 1}.`,
            dedupeKey: `changed-line:${key}:${position.line}`,
          },
          settings,
        );
      }
    }

    if (settings.autoAnnounceSyntaxIssues && resolution.context.hasSyntaxError) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `${settings.syntaxIncompletePhrase} near ${resolution.context.nodeType}.`,
          dedupeKey: `syntax:${editor.document.uri.toString()}:${resolution.context.node.id}`,
        },
        settings,
      );
    }

    this.onContextResolved?.(editor, resolution.context);

    await this.narrationService.narrate({ action: "cursor", context: resolution.context }, settings);
  }
}
