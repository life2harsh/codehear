import { CodeHearSettings } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { SemanticContext } from "../types/semantic";

const allowedHosts = new Set(["127.0.0.1", "localhost", "::1"]);

export class OllamaClient {
  public constructor(private readonly logger: Logger) {}

  public async summarizeIntent(context: SemanticContext, settings: CodeHearSettings): Promise<string> {
    const endpoint = this.validateEndpoint(settings.ollamaEndpoint);

    const prompt = this.buildPrompt(context);
    const url = new URL("/api/generate", endpoint);

    const abortController = new AbortController();
    const timeoutHandle = setTimeout(() => abortController.abort(), settings.ollamaTimeoutMs);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: settings.ollamaModel,
          prompt,
          stream: false,
          options: {
            temperature: 0.2,
          },
        }),
        signal: abortController.signal,
      });

      const payloadText = await response.text();
      if (!response.ok) {
        throw new Error(this.mapHttpError(response.status, payloadText, settings.ollamaModel));
      }

      const payload = JSON.parse(payloadText) as { response?: string; error?: string };
      if (payload.error) {
        throw new Error(payload.error);
      }

      const summary = payload.response?.trim();
      if (!summary) {
        throw new Error("Ollama returned an empty summary.");
      }

      return summary;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error(`Ollama request timed out after ${settings.ollamaTimeoutMs}ms.`);
      }

      this.logger.error("Local Ollama summarization failed.", error);
      throw error;
    } finally {
      clearTimeout(timeoutHandle);
    }
  }

  private validateEndpoint(rawEndpoint: string): URL {
    let endpoint: URL;

    try {
      endpoint = new URL(rawEndpoint);
    } catch {
      throw new Error(`Invalid Ollama endpoint '${rawEndpoint}'.`);
    }

    if (!allowedHosts.has(endpoint.hostname)) {
      throw new Error(
        "CodeHear only allows local Ollama endpoints on localhost, 127.0.0.1, or ::1. Remote endpoints are blocked.",
      );
    }

    return endpoint;
  }

  private mapHttpError(status: number, payload: string, model: string): string {
    const lowered = payload.toLowerCase();
    if (lowered.includes("model") && lowered.includes("not found")) {
      return `Ollama model '${model}' is missing locally. Pull it first with: ollama pull ${model}`;
    }

    if (status === 404) {
      return "Ollama endpoint not found. Ensure Ollama is running locally on the configured port.";
    }

    if (status >= 500) {
      return `Ollama server error (${status}). Verify local Ollama service health.`;
    }

    return `Ollama request failed (${status}): ${payload}`;
  }

  private buildPrompt(context: SemanticContext): string {
    const excerpt = context.node.text.slice(0, 1200);

    return [
      "You are a local code intent summarizer for blind developers.",
      "Summarize the intent of this code node in 1 concise sentence.",
      "Mention purpose and effect, not punctuation details.",
      `Language: ${context.languageId}`,
      `Category: ${context.category}`,
      `Name: ${context.name}`,
      "Code excerpt:",
      excerpt,
    ].join("\n");
  }
}
