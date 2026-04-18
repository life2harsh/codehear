import { CodeHearSettings } from "../config/types";
import { Logger } from "../diagnostics/logger";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

type LocalAiErrorCode =
  | "disabled"
  | "invalid-config"
  | "non-local-endpoint"
  | "service-not-running"
  | "model-missing"
  | "request-timeout"
  | "malformed-response"
  | "http-error";

export class LocalAiError extends Error {
  public constructor(
    public readonly code: LocalAiErrorCode,
    message: string,
    public readonly suggestedFix?: string,
  ) {
    super(message);
  }
}

export interface LocalAiHealth {
  healthy: boolean;
  message: string;
}

export interface LocalAiGenerateOptions {
  model?: string;
  timeoutMs?: number;
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const REDACTION_PATTERNS: RegExp[] = [
  /(api[_-]?key\s*[:=]\s*["']?)[A-Za-z0-9_\-.]{8,}/gi,
  /(token\s*[:=]\s*["']?)[A-Za-z0-9_\-.]{8,}/gi,
  /(secret\s*[:=]\s*["']?)[A-Za-z0-9_\-.]{8,}/gi,
  /(password\s*[:=]\s*["']?)[^\s"']+/gi,
  /(Bearer\s+)[A-Za-z0-9_\-.=]+/gi,
  /(AKIA)[A-Z0-9]{16}/g,
];

const stringifyUnknown = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
};

export class LocalAiService {
  public constructor(private readonly logger: Logger) {}

  public async checkHealth(settings: CodeHearSettings): Promise<LocalAiHealth> {
    try {
      await this.listModels(settings);
      return {
        healthy: true,
        message: "Local AI service is reachable.",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to reach local AI service.";
      return {
        healthy: false,
        message,
      };
    }
  }

  public async listModels(settings: CodeHearSettings): Promise<string[]> {
    this.ensureProvider(settings);

    const endpoint = this.resolveEndpoint(settings);
    const url = new URL("/api/tags", endpoint);
    const timeoutMs = clamp(settings.localAI.timeoutMs, 500, 120000);

    const payloadText = await this.request(url, { method: "GET" }, timeoutMs, settings.localAI.model);

    let payload: { models?: Array<{ name?: string; model?: string }> };
    try {
      payload = JSON.parse(payloadText) as { models?: Array<{ name?: string; model?: string }> };
    } catch {
      throw new LocalAiError("malformed-response", "Local AI returned malformed model list response.");
    }

    const models = (payload.models ?? [])
      .map((entry) => entry.name ?? entry.model)
      .filter((value): value is string => Boolean(value && value.trim()))
      .map((value) => value.trim());

    return [...new Set(models)].sort((left, right) => left.localeCompare(right));
  }

  public async generate(
    prompt: string,
    settings: CodeHearSettings,
    options?: LocalAiGenerateOptions,
  ): Promise<string> {
    this.ensureEnabled(settings);

    const endpoint = this.resolveEndpoint(settings);
    const requestedModel = options?.model?.trim() || settings.localAI.model;
    const timeoutMs = clamp(options?.timeoutMs ?? settings.localAI.timeoutMs, 500, 120000);
    const maxTokens = clamp(options?.maxTokens ?? settings.localAI.maxTokens, 32, 4096);
    const temperature = clamp(options?.temperature ?? settings.localAI.temperature, 0, 1);
    const streamResponses = options?.stream ?? settings.localAI.streamResponses ?? true;

    try {
      return await this.generateWithModel(
        prompt,
        endpoint,
        requestedModel,
        timeoutMs,
        maxTokens,
        temperature,
        streamResponses,
      );
    } catch (error) {
      if (!(error instanceof LocalAiError) || error.code !== "model-missing") {
        throw error;
      }

      const fallbackModel = await this.resolveFallbackModel(requestedModel, settings);
      if (!fallbackModel || fallbackModel === requestedModel) {
        throw error;
      }

      this.logger.warn(`Requested local AI model '${requestedModel}' is unavailable. Falling back to '${fallbackModel}'.`);
      return this.generateWithModel(
        prompt,
        endpoint,
        fallbackModel,
        timeoutMs,
        maxTokens,
        temperature,
        streamResponses,
      );
    }
  }

  public redactSensitiveText(text: string): string {
    let redacted = text;

    for (const pattern of REDACTION_PATTERNS) {
      redacted = redacted.replace(pattern, (_match, prefix: string | undefined) =>
        prefix ? `${prefix}[REDACTED]` : "[REDACTED]",
      );
    }

    return redacted;
  }

  public getFailureMessage(error: unknown): { spoken: string; suggestedFix?: string } {
    if (error instanceof LocalAiError) {
      return {
        spoken: error.message,
        suggestedFix: error.suggestedFix,
      };
    }

    return {
      spoken: `Local AI failed: ${stringifyUnknown(error)}`,
    };
  }

  private ensureEnabled(settings: CodeHearSettings): void {
    if (!settings.localAI.enabled) {
      throw new LocalAiError("disabled", "Local AI is disabled. Enable codeHear.localAI.enabled to use this command.");
    }

    this.ensureProvider(settings);
  }

  private ensureProvider(settings: CodeHearSettings): void {
    if (settings.localAI.provider !== "ollama") {
      throw new LocalAiError("invalid-config", "Only the local Ollama provider is supported.");
    }
  }

  private resolveEndpoint(settings: CodeHearSettings): URL {
    const rawCandidates = [settings.localAI.baseUrl, settings.ollamaEndpoint]
      .map((value) => value?.trim())
      .filter((value): value is string => Boolean(value));

    const candidates = [...new Set(rawCandidates)];
    let sawInvalid = false;

    for (const candidate of candidates) {
      let endpoint: URL;

      try {
        endpoint = new URL(candidate);
      } catch {
        sawInvalid = true;
        continue;
      }

      if (!LOCAL_HOSTS.has(endpoint.hostname)) {
        continue;
      }

      return endpoint;
    }

    if (sawInvalid) {
      throw new LocalAiError(
        "invalid-config",
        "Invalid local AI endpoint configuration. Use a valid localhost URL, for example http://localhost:11434.",
      );
    }

    throw new LocalAiError(
      "non-local-endpoint",
      "CodeHear local AI only supports localhost endpoints. Remote endpoints are blocked.",
    );
  }

  private async generateWithModel(
    prompt: string,
    endpoint: URL,
    model: string,
    timeoutMs: number,
    maxTokens: number,
    temperature: number,
    streamResponses: boolean,
  ): Promise<string> {
    const url = new URL("/api/generate", endpoint);
    const sanitizedPrompt = this.redactSensitiveText(prompt);
    const payload = {
      model,
      stream: streamResponses,
      prompt: sanitizedPrompt,
      options: {
        temperature,
        num_predict: maxTokens,
      },
    };

    if (streamResponses) {
      return this.generateStreaming(url, payload, timeoutMs, model);
    }

    const payloadText = await this.request(
      url,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
      timeoutMs,
      model,
    );

    return this.parseGeneratePayloadText(payloadText);
  }

  private async generateStreaming(
    url: URL,
    payload: {
      model: string;
      stream: boolean;
      prompt: string;
      options: {
        temperature: number;
        num_predict: number;
      };
    },
    timeoutMs: number,
    modelName: string,
  ): Promise<string> {
    const abortController = new AbortController();
    const timeoutHandle = setTimeout(() => abortController.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: abortController.signal,
      });

      if (!response.ok) {
        const payloadText = await response.text();
        throw this.mapHttpError(response.status, payloadText, modelName);
      }

      if (!response.body) {
        const payloadText = await response.text();
        return this.parseGeneratePayloadText(payloadText);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let output = "";

      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) {
          break;
        }

        buffer += decoder.decode(chunk.value, { stream: true });
        const processed = this.consumeJsonLines(buffer, output);
        buffer = processed.buffer;
        output = processed.output;
      }

      buffer += decoder.decode();
      const finalProcessed = this.consumeJsonLines(buffer, output, true);
      const finalOutput = finalProcessed.output.trim();
      if (!finalOutput) {
        throw new LocalAiError("malformed-response", "Local AI returned an empty streamed response.");
      }

      return finalOutput;
    } catch (error) {
      if (error instanceof LocalAiError) {
        throw error;
      }

      if (error instanceof Error && error.name === "AbortError") {
        throw new LocalAiError(
          "request-timeout",
          `Local AI request timed out after ${timeoutMs}ms.`,
          "Increase codeHear.localAI.timeoutMs or use a smaller model.",
        );
      }

      const message = stringifyUnknown(error).toLowerCase();
      if (message.includes("econnrefused") || message.includes("fetch failed")) {
        throw new LocalAiError(
          "service-not-running",
          "Local AI service is not running on the configured port.",
          "Start Ollama locally (for example: ollama serve).",
        );
      }

      this.logger.error("Unexpected local AI stream request failure.", error);
      throw new LocalAiError("http-error", `Local AI stream request failed: ${stringifyUnknown(error)}`);
    } finally {
      clearTimeout(timeoutHandle);
    }
  }

  private parseGeneratePayloadText(payloadText: string): string {
    const trimmed = payloadText.trim();
    if (!trimmed) {
      throw new LocalAiError("malformed-response", "Local AI returned an empty response.");
    }

    if (trimmed.startsWith("{")) {
      try {
        const payload = JSON.parse(trimmed) as { response?: string; error?: string };
        if (payload.error) {
          throw new LocalAiError("http-error", payload.error);
        }

        const response = payload.response?.trim();
        if (response) {
          return response;
        }
      } catch (error) {
        if (error instanceof LocalAiError) {
          throw error;
        }
      }
    }

    const parsed = this.consumeJsonLines(trimmed, "", true).output.trim();
    if (!parsed) {
      throw new LocalAiError("malformed-response", "Local AI returned malformed JSON response.");
    }

    return parsed;
  }

  private consumeJsonLines(
    source: string,
    initialOutput: string,
    flushTail = false,
  ): { buffer: string; output: string } {
    let buffer = source;
    let output = initialOutput;

    const appendFromLine = (line: string): void => {
      const trimmed = line.trim();
      if (!trimmed) {
        return;
      }

      let chunk: { response?: string; error?: string };
      try {
        chunk = JSON.parse(trimmed) as { response?: string; error?: string };
      } catch {
        throw new LocalAiError("malformed-response", "Local AI returned malformed streamed JSON response.");
      }

      if (chunk.error) {
        throw new LocalAiError("http-error", chunk.error);
      }

      if (chunk.response) {
        output += chunk.response;
      }
    };

    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline);
      buffer = buffer.slice(newline + 1);
      appendFromLine(line);
      newline = buffer.indexOf("\n");
    }

    if (flushTail && buffer.trim()) {
      appendFromLine(buffer);
      buffer = "";
    }

    return { buffer, output };
  }

  private async resolveFallbackModel(requestedModel: string, settings: CodeHearSettings): Promise<string | undefined> {
    let models: string[] = [];

    try {
      models = await this.listModels(settings);
    } catch {
      return undefined;
    }

    if (!models.length) {
      return undefined;
    }

    const requestedLower = requestedModel.toLowerCase();
    const exact = models.find((model) => model.toLowerCase() === requestedLower);
    if (exact) {
      return exact;
    }

    const baseName = requestedLower.split(":")[0];
    const sameFamily = models.find((model) => model.toLowerCase().startsWith(`${baseName}:`));
    if (sameFamily) {
      return sameFamily;
    }

    const partial = models.find((model) => model.toLowerCase().includes(baseName));
    if (partial) {
      return partial;
    }

    return models[0];
  }

  private async request(
    url: URL,
    requestInit: RequestInit,
    timeoutMs: number,
    modelName: string,
  ): Promise<string> {
    const abortController = new AbortController();
    const timeoutHandle = setTimeout(() => abortController.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...requestInit,
        signal: abortController.signal,
      });

      const payloadText = await response.text();

      if (!response.ok) {
        throw this.mapHttpError(response.status, payloadText, modelName);
      }

      return payloadText;
    } catch (error) {
      if (error instanceof LocalAiError) {
        throw error;
      }

      if (error instanceof Error && error.name === "AbortError") {
        throw new LocalAiError(
          "request-timeout",
          `Local AI request timed out after ${timeoutMs}ms.`,
          "Increase codeHear.localAI.timeoutMs or use a smaller model.",
        );
      }

      const message = stringifyUnknown(error).toLowerCase();
      if (message.includes("econnrefused") || message.includes("fetch failed")) {
        throw new LocalAiError(
          "service-not-running",
          "Local AI service is not running on the configured port.",
          "Start Ollama locally (for example: ollama serve).",
        );
      }

      this.logger.error("Unexpected local AI request failure.", error);
      throw new LocalAiError("http-error", `Local AI request failed: ${stringifyUnknown(error)}`);
    } finally {
      clearTimeout(timeoutHandle);
    }
  }

  private mapHttpError(status: number, payloadText: string, modelName: string): LocalAiError {
    const lowered = payloadText.toLowerCase();

    if (lowered.includes("model") && lowered.includes("not found")) {
      return new LocalAiError(
        "model-missing",
        `Model '${modelName}' is not installed locally.`,
        `Run: ollama pull ${modelName}`,
      );
    }

    if (status === 404) {
      return new LocalAiError(
        "service-not-running",
        "Local AI endpoint is unavailable.",
        "Check that Ollama is installed and running on localhost:11434.",
      );
    }

    if (status >= 500) {
      return new LocalAiError("http-error", `Local AI server error (${status}).`);
    }

    return new LocalAiError("http-error", `Local AI request failed (${status}): ${payloadText}`);
  }
}
