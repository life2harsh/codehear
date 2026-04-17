import { strict as assert } from "node:assert";
import { AudioManager } from "../src/audio/audioManager";
import { CodeHearSettings } from "../src/config/types";
import { NarrationService } from "../src/narration/narrationService";
import { TemplateEngine } from "../src/narration/templateEngine";

const createSettings = (overrides?: Partial<CodeHearSettings>): CodeHearSettings => ({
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
    enabled: false,
    provider: "ollama",
    baseUrl: "http://localhost:11434",
    model: "llama3.2:latest",
    timeoutMs: 2500,
    maxTokens: 220,
    temperature: 0.2,
    spokenNoticeEnabled: true,
  },
  enableDiagnostics: true,
  ...overrides,
});

describe("NarrationService", () => {
  it("dedupes rapid duplicate announcements", async () => {
    const spoken: string[] = [];

    const template = {
      render: (request: { fallbackMessage?: string }) => request.fallbackMessage ?? "none",
    };

    const audio = {
      speak: async (text: string) => {
        spoken.push(text);
      },
      stop: () => undefined,
    };

    const service = new NarrationService(template as unknown as TemplateEngine, audio as unknown as AudioManager);
    const settings = createSettings({ announcementDedup: true, announcementThrottleMs: 1000 });

    await service.narrate({ action: "describe", fallbackMessage: "hello" }, settings);
    await service.narrate({ action: "describe", fallbackMessage: "hello" }, settings);

    assert.equal(spoken.length, 1);
  });

  it("allows duplicate announcements when dedupe is disabled", async () => {
    const spoken: string[] = [];

    const template = {
      render: (request: { fallbackMessage?: string }) => request.fallbackMessage ?? "none",
    };

    const audio = {
      speak: async (text: string) => {
        spoken.push(text);
      },
      stop: () => undefined,
    };

    const service = new NarrationService(template as unknown as TemplateEngine, audio as unknown as AudioManager);
    const settings = createSettings({ announcementDedup: false, announcementThrottleMs: 1000 });

    await service.narrate({ action: "describe", fallbackMessage: "hello" }, settings);
    await service.narrate({ action: "describe", fallbackMessage: "hello" }, settings);

    assert.equal(spoken.length, 2);
  });

  it("repeat command bypasses dedupe and speaks last announcement", async () => {
    const spoken: string[] = [];

    const template = {
      render: (request: { fallbackMessage?: string }) => request.fallbackMessage ?? "none",
    };

    const audio = {
      speak: async (text: string) => {
        spoken.push(text);
      },
      stop: () => undefined,
    };

    const service = new NarrationService(template as unknown as TemplateEngine, audio as unknown as AudioManager);
    const settings = createSettings();

    await service.narrate({ action: "describe", fallbackMessage: "repeat me" }, settings);
    const repeated = await service.repeatLastAnnouncement(settings);

    assert.equal(repeated, "repeat me");
    assert.equal(spoken.length, 2);
  });
});
