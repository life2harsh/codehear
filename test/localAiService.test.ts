import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { LocalAiError, LocalAiService } from "../src/ai/localAiService";
import { LocalIntentCommand } from "../src/ai/localIntentCommand";
import { CodeHearSettings, NarrationTemplateConfig } from "../src/config/types";
import { Logger } from "../src/diagnostics/logger";
import { NarrationService } from "../src/narration/narrationService";
import { SemanticContext } from "../src/types/semantic";

const templates: NarrationTemplateConfig = {
  templates: {
    function: "Function {{name}} taking {{argCount}} arguments.",
    unknown: "Code element {{nodeType}}.",
  },
  suffixTemplates: {
    parent: "Inside {{parentCategory}} {{parentName}}.",
    sibling: "Item {{siblingIndex}} of {{siblingCount}}.",
    range: "Span {{lineSpan}} lines.",
    scope: "Scope {{scopePath}}.",
    detail: "{{detail}}",
    location: "Line {{cursorLine}}, column {{cursorColumn}}.",
    unsupported: "Unsupported {{languageId}}",
    empty: "Document is empty.",
    tooLarge: "Too large.",
  },
};

const baseSettings: CodeHearSettings = {
  debounceMs: 300,
  quickMoveDebounceMs: 120,
  minRepeatIntervalMs: 120,
  announcementDedup: true,
  announcementThrottleMs: 400,
  narrationThrottleMs: 400,
  taskMode: "read",
  taskModeAutoPreset: true,
  modeDefault: "ide",
  modePersistPerWorkspace: true,
  verbosityProfile: "standard",
  verbosity: "standard",
  punctuationStyle: "standard",
  punctuationMode: "medium",
  voicePack: "natural",
  earconTheme: "default",
  naturalSpeechPauses: true,
  voice: {
    rate: 0,
    pitch: 0,
    volume: 95,
    preferredName: "",
    pausePunctuation: true,
    style: "balanced",
  },
  enableEarcons: false,
  includeCursorLocation: true,
  includeScopePath: true,
  syntaxIncompletePhrase: "Syntax incomplete",
  autoAnnounceSyntaxIssues: true,
  syntaxErrorAutoAnnounce: true,
  autoAnnounceChangedLines: true,
  autoFileOrientationOnOpen: false,
  pushToTalkMode: false,
  pushToTalk: false,
  screenReaderCoexistenceMode: "balanced",
  coexistenceMode: "balanced",
  keybindingPreset: "nvda-friendly",
  radarEarconPatterns: false,
  maxFileSizeBytes: 800000,
  speechBackend: "none",
  audioTimeoutMs: 4000,
  voiceLocale: "en-IN",
  voiceName: "",
  dynamicVoiceStyle: true,
  baseSpeechRate: 0,
  baseSpeechVolume: 95,
  earconTickPath: "",
  earconPopPath: "",
  earconSwooshPath: "",
  phoneticSpellingEnabled: true,
  ollamaEndpoint: "http://127.0.0.1:11434",
  ollamaModel: "llama3.2:latest",
  ollamaTimeoutMs: 12000,
  localAI: {
    enabled: true,
    provider: "ollama",
    baseUrl: "http://localhost:11434",
    model: "llama3.2:latest",
    timeoutMs: 60,
    maxTokens: 200,
    temperature: 0.2,
    spokenNoticeEnabled: false,
    streamResponses: true,
  },
  enableDiagnostics: true,
};

const semanticContext: SemanticContext = {
  languageId: "typescript",
  category: "function",
  nodeType: "function_declaration",
  leafType: "identifier",
  leafSnippet: "\"demo\"",
  name: "demo",
  argCount: 1,
  parentCategory: "class",
  parentName: "Service",
  scopePath: "class Service",
  detail: "Inside argument 1 of 1.",
  siblingIndex: 1,
  siblingCount: 1,
  lineSpan: 3,
  cursorLine: 2,
  cursorColumn: 4,
  range: new vscode.Range(new vscode.Position(1, 0), new vscode.Position(3, 1)),
  hasSyntaxError: false,
  node: {
    text: "function demo(input) { return input; }",
    id: 10,
  } as never,
};

describe("LocalAiService", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns health fallback when service is unavailable", async () => {
    globalThis.fetch = (async () => {
      throw new Error("fetch failed");
    }) as never;

    const service = new LocalAiService(new Logger());
    const health = await service.checkHealth(baseSettings);

    assert.equal(health.healthy, false);
    assert.match(health.message.toLowerCase(), /local ai|fetch failed|not running/);
  });

  it("parses model names from tags response", async () => {
    globalThis.fetch = (async () =>
      ({
        ok: true,
        text: async () => JSON.stringify({ models: [{ name: "llama3.2:latest" }, { model: "qwen2.5:latest" }] }),
      }) as Response) as never;

    const service = new LocalAiService(new Logger());
    const models = await service.listModels(baseSettings);

    assert.deepEqual(models, ["llama3.2:latest", "qwen2.5:latest"]);
  });

  it("falls back to legacy local ollama endpoint when localAI.baseUrl is non-local", async () => {
    const calledUrls: string[] = [];
    globalThis.fetch = (async (input: URL | RequestInfo) => {
      calledUrls.push(String(input));
      return {
        ok: true,
        text: async () => JSON.stringify({ models: [{ name: "llama3.2:latest" }] }),
      } as Response;
    }) as never;

    const service = new LocalAiService(new Logger());
    const models = await service.listModels({
      ...baseSettings,
      localAI: {
        ...baseSettings.localAI,
        baseUrl: "https://example.com",
      },
      ollamaEndpoint: "http://127.0.0.1:11434",
    });

    assert.deepEqual(models, ["llama3.2:latest"]);
    assert.match(calledUrls[0], /^http:\/\/127\.0\.0\.1:11434\/api\/tags/);
  });

  it("retries generation with fallback installed model when configured model is missing", async () => {
    const attemptedModels: string[] = [];
    globalThis.fetch = (async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = String(input);

      if (url.includes("/api/tags")) {
        return {
          ok: true,
          text: async () => JSON.stringify({ models: [{ name: "qwen2.5:latest" }] }),
        } as Response;
      }

      if (url.includes("/api/generate")) {
        const body = JSON.parse(String(init?.body ?? "{}")) as { model?: string };
        attemptedModels.push(body.model ?? "unknown");

        if (body.model === "missing-model:latest") {
          return {
            ok: false,
            status: 404,
            text: async () => "model 'missing-model:latest' not found",
          } as Response;
        }

        return {
          ok: true,
          text: async () => JSON.stringify({ response: "fallback-ok" }),
        } as Response;
      }

      return {
        ok: false,
        status: 404,
        text: async () => "unknown route",
      } as Response;
    }) as never;

    const service = new LocalAiService(new Logger());
    const response = await service.generate("hello", {
      ...baseSettings,
      localAI: {
        ...baseSettings.localAI,
        model: "missing-model:latest",
      },
    });

    assert.equal(response, "fallback-ok");
    assert.deepEqual(attemptedModels, ["missing-model:latest", "qwen2.5:latest"]);
  });

  it("maps timeout to deterministic local AI timeout error", async () => {
    globalThis.fetch =
      ((_: URL, init: RequestInit | undefined) =>
        new Promise((_, reject) => {
          const signal = init?.signal;
          if (!signal) {
            return;
          }
          signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
        })) as never;

    const service = new LocalAiService(new Logger());

    await assert.rejects(
      () => service.generate("hello", { ...baseSettings, localAI: { ...baseSettings.localAI, timeoutMs: 20 } }),
      (error: unknown) => {
        assert.ok(error instanceof LocalAiError);
        assert.equal(error.code, "request-timeout");
        return true;
      },
    );
  });

  it("parses streamed json-line response payload when stream mode is enabled", async () => {
    globalThis.fetch = (async () =>
      ({
        ok: true,
        text: async () =>
          `${JSON.stringify({ response: "Hello ", done: false })}\n${JSON.stringify({ response: "world.", done: true })}\n`,
      }) as Response) as never;

    const service = new LocalAiService(new Logger());
    const response = await service.generate("hello", {
      ...baseSettings,
      localAI: {
        ...baseSettings.localAI,
        streamResponses: true,
      },
    });

    assert.equal(response, "Hello world.");
  });

  it("parses non-streamed response payload when stream mode is disabled", async () => {
    globalThis.fetch = (async () =>
      ({
        ok: true,
        text: async () => JSON.stringify({ response: "non-stream-ok" }),
      }) as Response) as never;

    const service = new LocalAiService(new Logger());
    const response = await service.generate("hello", {
      ...baseSettings,
      localAI: {
        ...baseSettings.localAI,
        streamResponses: false,
      },
    });

    assert.equal(response, "non-stream-ok");
  });

  it("fails deterministically when local AI is disabled", async () => {
    const service = new LocalAiService(new Logger());

    await assert.rejects(
      () => service.generate("hello", { ...baseSettings, localAI: { ...baseSettings.localAI, enabled: false } }),
      (error: unknown) => {
        assert.ok(error instanceof LocalAiError);
        assert.equal(error.code, "disabled");
        return true;
      },
    );
  });

  it("gracefully degrades summarizeIntentLocal when local AI fails", async () => {
    const semanticService = {
      resolveAtPosition: async () => ({ parseContext: { status: "ok", languageId: "typescript" }, context: semanticContext }),
    };

    const spoken: string[] = [];
    const narrationService = {
      narrate: async (request: { fallbackMessage?: string }) => {
        if (request.fallbackMessage) {
          spoken.push(request.fallbackMessage);
        }
        return request.fallbackMessage ?? "";
      },
    };

    const localAiService = {
      generate: async () => {
        throw new LocalAiError("service-not-running", "Local AI service is not running.", "Start Ollama locally.");
      },
      getFailureMessage: (error: unknown) =>
        error instanceof LocalAiError
          ? { spoken: error.message, suggestedFix: error.suggestedFix }
          : { spoken: "unknown" },
    };

    (vscode.window as unknown as { activeTextEditor: vscode.TextEditor | undefined }).activeTextEditor = {
      selection: new vscode.Selection(new vscode.Position(0, 0), new vscode.Position(0, 0)),
    } as never;

    const command = new LocalIntentCommand(
      semanticService as never,
      narrationService as unknown as NarrationService,
      localAiService as never,
      templates,
      () => ({ ...baseSettings, localAI: { ...baseSettings.localAI, spokenNoticeEnabled: false } }),
    );

    await (command as unknown as { execute: () => Promise<void> }).execute();

    const combined = spoken.join(" ");
    assert.match(combined, /Local AI summary unavailable/);
    assert.match(combined, /Fallback summary/);
  });
});
