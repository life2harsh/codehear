import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { CodeHearSettings } from "../src/config/types";
import { ModeManagerService } from "../src/workflows/modeManagerService";

class MemoryStore {
  private readonly values = new Map<string, unknown>();

  public get<T>(key: string): T | undefined {
    return this.values.get(key) as T | undefined;
  }

  public async update(key: string, value: unknown): Promise<void> {
    this.values.set(key, value);
  }
}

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
  audioTimeoutMs: 9000,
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

describe("ModeManagerService", () => {
  it("maps direct voice intent to a single mode", () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);

    const resolution = service.parseVoiceIntent("Switch to DebugHear mode");

    assert.deepEqual(resolution.matches, ["debughear"]);
  });

  it("accepts here and hear variants for RepoHear", () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);

    const resolution = service.parseVoiceIntent("switch to repo here mode");

    assert.deepEqual(resolution.matches, ["repohear"]);
  });

  it("normalizes common speech command typos", () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);

    const resolution = service.parseVoiceIntent("swtic to debug here");

    assert.deepEqual(resolution.matches, ["debughear"]);
  });

  it("returns multiple matches for ambiguous voice intent", () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);

    const resolution = service.parseVoiceIntent("switch to review or debug mode");

    assert.equal(resolution.matches.includes("reviewhear"), true);
    assert.equal(resolution.matches.includes("debughear"), true);
  });

  it("avoids substring false positives in voice intent parsing", () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);

    const resolution = service.parseVoiceIntent("switch to report mode");

    assert.equal(resolution.matches.includes("repohear"), false);
  });

  it("persists current mode when workspace persistence is enabled", async () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);
    const settings = createSettings({ modePersistPerWorkspace: true, modeDefault: "ide" });

    await service.setCurrentMode("focushear", settings);
    const current = service.getCurrentMode(settings);

    assert.equal(current, "focushear");
  });

  it("uses transient mode when persistence is disabled", async () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);
    const settings = createSettings({ modePersistPerWorkspace: false, modeDefault: "repohear" });

    await service.setCurrentMode("collabhear", settings);
    const current = service.getCurrentMode(settings);

    assert.equal(current, "collabhear");
  });

  it("does not mutate workspace configuration when switching mode", async () => {
    const memory = new MemoryStore();
    const service = new ModeManagerService(memory as never);
    const settings = createSettings({ modePersistPerWorkspace: false, modeDefault: "ide" });

    const workspaceMock = vscode.workspace as unknown as {
      getConfiguration: () => {
        get: (key: string, fallback: unknown) => unknown;
        update: (key: string, value: unknown, target: unknown) => Promise<void>;
      };
    };

    const originalGetConfiguration = workspaceMock.getConfiguration;
    const updatedKeys: string[] = [];

    workspaceMock.getConfiguration = () => ({
      get: (_key: string, fallback: unknown) => fallback,
      update: async (key: string) => {
        updatedKeys.push(key);
      },
    });

    try {
      await service.setCurrentMode("focushear", settings);
      assert.deepEqual(updatedKeys, []);
    } finally {
      workspaceMock.getConfiguration = originalGetConfiguration;
    }
  });
});
