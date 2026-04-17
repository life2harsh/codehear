import * as vscode from "vscode";
import { CodeHearSettings, NarrationTemplateConfig } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { NarrationService } from "../narration/narrationService";
import { buildParseFallbackMessage } from "../narration/fallbackMessageBuilder";
import { SemanticContextService } from "../semantic/semanticContextService";

export class SelectionNarrationPipeline implements vscode.Disposable {
  private debounceHandle?: NodeJS.Timeout;
  private sequence = 0;
  private lastSelectionEventAt = 0;

  public constructor(
    private readonly semanticService: SemanticContextService,
    private readonly narrationService: NarrationService,
    private readonly templates: NarrationTemplateConfig,
    private readonly settingsProvider: () => CodeHearSettings,
    private readonly logger: Logger,
  ) {}

  public onSelectionChange(event: vscode.TextEditorSelectionChangeEvent): void {
    if (!event.textEditor || event.selections.length === 0) {
      return;
    }

    const settings = this.settingsProvider();
    const ticket = ++this.sequence;
    const editor = event.textEditor;
    const activePosition = event.selections[0].active;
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

    await this.narrationService.narrate({ action: "cursor", context: resolution.context }, settings);
  }
}
