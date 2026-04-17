import * as vscode from "vscode";
import { CodeHearSettings, NarrationTemplateConfig } from "../config/types";
import { buildParseFallbackMessage } from "../narration/fallbackMessageBuilder";
import { NarrationService } from "../narration/narrationService";
import { SemanticContextService } from "../semantic/semanticContextService";
import { OllamaClient } from "./ollamaClient";

export class LocalIntentCommand {
  public constructor(
    private readonly semanticService: SemanticContextService,
    private readonly narrationService: NarrationService,
    private readonly ollamaClient: OllamaClient,
    private readonly templates: NarrationTemplateConfig,
    private readonly settingsProvider: () => CodeHearSettings,
  ) {}

  public register(context: vscode.ExtensionContext): void {
    context.subscriptions.push(
      vscode.commands.registerCommand("codeHear.summarizeIntentLocal", async () => this.execute()),
    );
  }

  private async execute(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);

    if (!resolution.context) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: buildParseFallbackMessage(resolution.parseContext, this.templates),
        },
        settings,
      );
      return;
    }

    try {
      const summary = await this.ollamaClient.summarizeIntent(resolution.context, settings);
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: `Local intent summary: ${summary}`,
        },
        settings,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Local intent summarization failed.";
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Local Ollama summary unavailable: ${message}`,
        },
        settings,
      );
    }
  }
}
