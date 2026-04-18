import { CodeHearSettings } from "../../src/config/types";

export const createTestSettings = (overrides: Partial<CodeHearSettings> = {}): CodeHearSettings => {
  const base: CodeHearSettings = {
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
    dynamicNarration: {
      enabled: true,
      maxShiftPerMinute: 6,
    },
    fatigueGuard: {
      enabled: true,
      checkpointMinutes: 20,
    },
    intentEngine: {
      enabled: true,
      transitionDebounceMs: 700,
    },
    suggestionEngine: {
      enabled: true,
      maxQueueSize: 4,
    },
    riskPulse: {
      enabled: true,
      announceThreshold: 60,
      highRiskInterruptEnabled: true,
    },
    missionAutopilot: {
      enabled: true,
    },
    contextRescue: {
      autoEnabled: true,
      cooldownMs: 45000,
    },
    sonar: {
      enabled: false,
      intensity: 3,
      depthMapping: "linear",
      errorProximityAlerts: true,
    },
    prediction: {
      enabled: true,
      minConfidence: 0.5,
    },
    handoffReadiness: {
      enabled: true,
    },
    enableDiagnostics: true,
  };

  return {
    ...base,
    ...overrides,
    voice: {
      ...base.voice,
      ...overrides.voice,
    },
    localAI: {
      ...base.localAI,
      ...overrides.localAI,
    },
    dynamicNarration: {
      enabled: overrides.dynamicNarration?.enabled ?? base.dynamicNarration?.enabled ?? true,
      maxShiftPerMinute:
        overrides.dynamicNarration?.maxShiftPerMinute ??
        base.dynamicNarration?.maxShiftPerMinute ??
        6,
    },
    fatigueGuard: {
      enabled: overrides.fatigueGuard?.enabled ?? base.fatigueGuard?.enabled ?? true,
      checkpointMinutes:
        overrides.fatigueGuard?.checkpointMinutes ?? base.fatigueGuard?.checkpointMinutes ?? 20,
    },
    intentEngine: {
      enabled: overrides.intentEngine?.enabled ?? base.intentEngine?.enabled ?? true,
      transitionDebounceMs:
        overrides.intentEngine?.transitionDebounceMs ??
        base.intentEngine?.transitionDebounceMs ??
        700,
    },
    suggestionEngine: {
      enabled: overrides.suggestionEngine?.enabled ?? base.suggestionEngine?.enabled ?? true,
      maxQueueSize:
        overrides.suggestionEngine?.maxQueueSize ?? base.suggestionEngine?.maxQueueSize ?? 4,
    },
    riskPulse: {
      enabled: overrides.riskPulse?.enabled ?? base.riskPulse?.enabled ?? true,
      announceThreshold:
        overrides.riskPulse?.announceThreshold ?? base.riskPulse?.announceThreshold ?? 60,
      highRiskInterruptEnabled:
        overrides.riskPulse?.highRiskInterruptEnabled ??
        base.riskPulse?.highRiskInterruptEnabled ??
        true,
    },
    missionAutopilot: {
      enabled: overrides.missionAutopilot?.enabled ?? base.missionAutopilot?.enabled ?? true,
    },
    contextRescue: {
      autoEnabled: overrides.contextRescue?.autoEnabled ?? base.contextRescue?.autoEnabled ?? true,
      cooldownMs: overrides.contextRescue?.cooldownMs ?? base.contextRescue?.cooldownMs ?? 45000,
    },
    sonar: {
      enabled: overrides.sonar?.enabled ?? base.sonar?.enabled ?? false,
      intensity: overrides.sonar?.intensity ?? base.sonar?.intensity ?? 3,
      depthMapping: overrides.sonar?.depthMapping ?? base.sonar?.depthMapping ?? "linear",
      errorProximityAlerts:
        overrides.sonar?.errorProximityAlerts ?? base.sonar?.errorProximityAlerts ?? true,
    },
    prediction: {
      enabled: overrides.prediction?.enabled ?? base.prediction?.enabled ?? true,
      minConfidence: overrides.prediction?.minConfidence ?? base.prediction?.minConfidence ?? 0.5,
    },
    handoffReadiness: {
      enabled: overrides.handoffReadiness?.enabled ?? base.handoffReadiness?.enabled ?? true,
    },
  };
};
