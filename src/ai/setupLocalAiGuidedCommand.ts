import * as vscode from "vscode";
import { CodeHearSettings } from "../config/types";
import { NarrationService } from "../narration/narrationService";
import { LocalAiService } from "./localAiService";

export class SetupLocalAiGuidedCommand {
  public constructor(
    private readonly narrationService: NarrationService,
    private readonly localAiService: LocalAiService,
    private readonly settingsProvider: () => CodeHearSettings,
  ) {}

  public register(context: vscode.ExtensionContext): void {
    context.subscriptions.push(
      vscode.commands.registerCommand("codeHear.setupLocalAiGuided", async () => this.execute()),
    );
  }

  private async execute(): Promise<void> {
    const settings = this.settingsProvider();

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: "Starting local AI setup. Checking local Ollama service.",
      },
      settings,
    );

    const health = await this.localAiService.checkHealth(settings);
    if (!health.healthy) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage:
            `Local AI setup blocked: ${health.message}. Install from https://ollama.com/download, then run: ollama serve. Windows install via winget: winget install Ollama.Ollama.`,
        },
        settings,
      );
      return;
    }

    let models: string[];
    try {
      models = await this.localAiService.listModels(settings);
    } catch (error) {
      const failure = this.localAiService.getFailureMessage(error);
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: failure.suggestedFix
            ? `Could not list local AI models. ${failure.spoken} ${failure.suggestedFix}`
            : `Could not list local AI models. ${failure.spoken}`,
        },
        settings,
      );
      return;
    }

    if (!models.length) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage:
            "No local models found. Pull one first, for example: ollama pull llama3.2:latest, then rerun setup.",
        },
        settings,
      );
      return;
    }

    const selectedModel = await vscode.window.showQuickPick(models, {
      canPickMany: false,
      title: "CodeHear: Select Local AI Model",
      placeHolder: "Choose an installed local Ollama model",
      ignoreFocusOut: false,
    });

    if (!selectedModel) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: "Local AI setup cancelled. No model selected.",
        },
        settings,
      );
      return;
    }

    const config = vscode.workspace.getConfiguration("codeHear");
    await config.update("localAI.enabled", true, vscode.ConfigurationTarget.Workspace);
    await config.update("localAI.provider", "ollama", vscode.ConfigurationTarget.Workspace);
    await config.update("localAI.baseUrl", settings.localAI.baseUrl, vscode.ConfigurationTarget.Workspace);
    await config.update("ollamaEndpoint", settings.localAI.baseUrl, vscode.ConfigurationTarget.Workspace);
    await config.update("localAI.model", selectedModel, vscode.ConfigurationTarget.Workspace);
    await config.update("ollamaModel", selectedModel, vscode.ConfigurationTarget.Workspace);

    let quickTest = "Quick test unavailable.";
    const updatedSettings: CodeHearSettings = {
      ...settings,
      localAI: {
        ...settings.localAI,
        enabled: true,
        provider: "ollama",
        baseUrl: settings.localAI.baseUrl,
        model: selectedModel,
      },
    };
    try {
      const result = await this.localAiService.generate("Reply with only: local ai ready", updatedSettings, {
        maxTokens: 24,
        temperature: 0,
      });
      quickTest = `Quick test result: ${result.trim()}`;
    } catch {
      quickTest = "Quick test skipped due to service response error.";
    }

    await this.narrationService.narrate(
      {
        action: "describe",
        fallbackMessage: `Local AI setup complete. Selected model ${selectedModel}. ${quickTest}`,
      },
      updatedSettings,
    );
  }
}
