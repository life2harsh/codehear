import { strict as assert } from "node:assert";
import { CodeHearSettings } from "../src/config/types";
import { ProfileService } from "../src/profile/profileService";

const settings: CodeHearSettings = {
  debounceMs: 300,
  quickMoveDebounceMs: 120,
  minRepeatIntervalMs: 120,
  announcementDedup: true,
  announcementThrottleMs: 400,
  narrationThrottleMs: 400,
  taskMode: "read",
  taskModeAutoPreset: true,
  modeDefault: "focushear",
  modePersistPerWorkspace: true,
  verbosityProfile: "standard",
  verbosity: "detailed",
  punctuationStyle: "standard",
  punctuationMode: "all",
  voicePack: "natural",
  earconTheme: "default",
  naturalSpeechPauses: true,
  voice: {
    rate: 1,
    pitch: 3,
    volume: 88,
    preferredName: "TestVoice",
    pausePunctuation: true,
    style: "expressive",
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
    enabled: true,
    provider: "ollama",
    baseUrl: "http://localhost:11434",
    model: "llama3.2:latest",
    timeoutMs: 2500,
    maxTokens: 220,
    temperature: 0.2,
    spokenNoticeEnabled: true,
  },
  dynamicNarration: {
    enabled: true,
    maxShiftPerMinute: 8,
  },
  fatigueGuard: {
    enabled: true,
    checkpointMinutes: 25,
  },
  intentEngine: {
    enabled: true,
    transitionDebounceMs: 900,
  },
  suggestionEngine: {
    enabled: true,
    maxQueueSize: 6,
  },
  riskPulse: {
    enabled: true,
    announceThreshold: 55,
    highRiskInterruptEnabled: true,
  },
  missionAutopilot: {
    enabled: true,
  },
  contextRescue: {
    autoEnabled: true,
    cooldownMs: 50000,
  },
  sonar: {
    enabled: true,
    intensity: 4,
    depthMapping: "sensitive",
    errorProximityAlerts: true,
  },
  prediction: {
    enabled: true,
    minConfidence: 0.7,
  },
  handoffReadiness: {
    enabled: true,
  },
  enableDiagnostics: true,
};

describe("ProfileService", () => {
  it("serializes new ecosystem and voice settings", () => {
    const service = new ProfileService();
    const serialized = (service as unknown as { serializeSettings: (s: CodeHearSettings) => Record<string, unknown> }).serializeSettings(settings);

    assert.equal(serialized["mode.default"], "focushear");
    assert.equal(serialized["voice.rate"], 1);
    assert.equal(serialized["voice.pitch"], 3);
    assert.equal(serialized["voice.style"], "expressive");
    assert.equal(serialized.syntaxErrorAutoAnnounce, true);
    assert.equal(serialized["dynamicNarration.maxShiftPerMinute"], 8);
    assert.equal(serialized["sonar.depthMapping"], "sensitive");
    assert.equal(serialized["prediction.minConfidence"], 0.7);
  });
});
