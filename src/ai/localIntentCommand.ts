import * as vscode from "vscode";
import { CodeHearSettings, NarrationTemplateConfig } from "../config/types";
import { buildParseFallbackMessage } from "../narration/fallbackMessageBuilder";
import { NarrationService } from "../narration/narrationService";
import { SemanticContextService } from "../semantic/semanticContextService";
import { SemanticContext } from "../types/semantic";
import { LocalAiService } from "./localAiService";

export class LocalIntentCommand {
  public constructor(
    private readonly semanticService: SemanticContextService,
    private readonly narrationService: NarrationService,
    private readonly localAiService: LocalAiService,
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

      const summary = await this.localAiService.generate(this.buildIntentPrompt(resolution.context), settings);
      await this.narrationService.narrate(
        {
          action: "describe",
          fallbackMessage: `Local intent summary. ${summary}`,
        },
        settings,
      );
    } catch (error) {
      const failure = this.localAiService.getFailureMessage(error);
      const deterministicFallback = this.buildDeterministicFallback(resolution.context);
      const guidance = failure.suggestedFix ? ` ${failure.suggestedFix}` : "";
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: `Local AI summary unavailable: ${failure.spoken}${guidance} Fallback summary: ${deterministicFallback}`,
        },
        settings,
      );
    }
  }

  private buildIntentPrompt(context: SemanticContext): string {
    const codeExcerpt = context.node.text.slice(0, 900);

    return [
      "You are a local code intent assistant for accessibility.",
      "Return exactly 2 short sentences.",
      "Sentence 1: what this code unit does.",
      "Sentence 2: what a developer should watch out for.",
      `Language: ${context.languageId}`,
      `Category: ${context.category}`,
      `Name: ${context.name}`,
      "Code:",
      codeExcerpt,
    ].join("\n");
  }

  private buildDeterministicFallback(context: SemanticContext): string {
    const detail = context.detail ? ` ${context.detail}` : "";
    return `${context.category} ${context.name} in ${context.languageId}.${detail}`.trim();
  }
}
