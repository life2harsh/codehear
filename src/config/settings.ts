import * as vscode from "vscode";
import { CodeHearSettings } from "./types";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const modeToPunctuationStyle = (mode: CodeHearSettings["punctuationMode"]): CodeHearSettings["punctuationStyle"] => {
  if (mode === "low") {
    return "none";
  }

  if (mode === "all") {
    return "all";
  }

  return "standard";
};

const punctuationStyleToMode = (style: CodeHearSettings["punctuationStyle"]): CodeHearSettings["punctuationMode"] => {
  if (style === "none") {
    return "low";
  }

  if (style === "all") {
    return "all";
  }

  return "medium";
};

const voiceStyleToPack = (style: CodeHearSettings["voice"]["style"]): CodeHearSettings["voicePack"] => {
  if (style === "concise") {
    return "crisp";
  }

  if (style === "expressive") {
    return "expressive";
  }

  return "natural";
};

const normalizeVerbosity = (value: string, fallback: CodeHearSettings["verbosityProfile"]): CodeHearSettings["verbosityProfile"] => {
  if (
    value === "minimal" ||
    value === "standard" ||
    value === "detailed" ||
    value === "concise" ||
    value === "balanced" ||
    value === "verbose"
  ) {
    return value;
  }

  return fallback;
};

const normalizePunctuationStyle = (
  value: string,
  fallback: CodeHearSettings["punctuationStyle"],
): CodeHearSettings["punctuationStyle"] => {
  if (value === "none" || value === "standard" || value === "all") {
    return value;
  }

  return fallback;
};

const normalizeTaskMode = (value: string, fallback: CodeHearSettings["taskMode"]): CodeHearSettings["taskMode"] => {
  if (value === "read" || value === "debug" || value === "refactor" || value === "pr-review") {
    return value;
  }

  return fallback;
};

const normalizeVoicePack = (
  value: string,
  fallback: CodeHearSettings["voicePack"],
): CodeHearSettings["voicePack"] => {
  if (value === "natural" || value === "calm" || value === "expressive" || value === "crisp") {
    return value;
  }

  return fallback;
};

const normalizeEarconTheme = (
  value: string,
  fallback: CodeHearSettings["earconTheme"],
): CodeHearSettings["earconTheme"] => {
  if (value === "default" || value === "soft" || value === "minimal" || value === "off") {
    return value;
  }

  return fallback;
};

const normalizeCoexistenceMode = (
  value: string,
  fallback: CodeHearSettings["screenReaderCoexistenceMode"],
): CodeHearSettings["screenReaderCoexistenceMode"] => {
  if (value === "off" || value === "balanced" || value === "strict") {
    return value;
  }

  return fallback;
};

const normalizeKeybindingPreset = (
  value: string,
  fallback: CodeHearSettings["keybindingPreset"],
): CodeHearSettings["keybindingPreset"] => {
  if (value === "nvda-friendly" || value === "voiceover-friendly" || value === "custom") {
    return value;
  }

  return fallback;
};

const normalizeProvider = (value: string, fallback: CodeHearSettings["localAI"]["provider"]): "ollama" => {
  if (value === "ollama") {
    return "ollama";
  }

  return fallback;
};

const normalizeEcosystemMode = (
  value: string,
  fallback: CodeHearSettings["modeDefault"],
): CodeHearSettings["modeDefault"] => {
  if (
    value === "ide" ||
    value === "repohear" ||
    value === "debughear" ||
    value === "reviewhear" ||
    value === "testhear" ||
    value === "learnhear" ||
    value === "terminalhear" ||
    value === "githear" ||
    value === "dochear" ||
    value === "securityhear" ||
    value === "perfhear" ||
    value === "collabhear" ||
    value === "focushear"
  ) {
    return value;
  }

  return fallback;
};

const normalizePunctuationMode = (
  value: string,
  fallback: CodeHearSettings["punctuationMode"],
): CodeHearSettings["punctuationMode"] => {
  if (value === "low" || value === "medium" || value === "high" || value === "all") {
    return value;
  }

  return fallback;
};

const normalizeSimpleVerbosity = (
  value: string,
  fallback: CodeHearSettings["verbosity"],
): CodeHearSettings["verbosity"] => {
  if (value === "minimal" || value === "standard" || value === "detailed") {
    return value;
  }

  return fallback;
};

const normalizeVoiceStyle = (
  value: string,
  fallback: CodeHearSettings["voice"]["style"],
): CodeHearSettings["voice"]["style"] => {
  if (value === "concise" || value === "balanced" || value === "expressive") {
    return value;
  }

  return fallback;
};

const normalizeSonarDepthMapping = (
  value: string,
  fallback: NonNullable<CodeHearSettings["sonar"]>["depthMapping"],
): NonNullable<CodeHearSettings["sonar"]>["depthMapping"] => {
  if (value === "linear" || value === "stepped" || value === "sensitive") {
    return value;
  }

  return fallback;
};

export const loadEffectiveSettings = (defaults: CodeHearSettings): CodeHearSettings => {
  const config = vscode.workspace.getConfiguration("codeHear");

  const verbosity = normalizeSimpleVerbosity(
    config.get<string>("verbosity", defaults.verbosity),
    defaults.verbosity,
  );

  const verbosityProfile = normalizeVerbosity(
    config.get<string>("verbosityProfile", verbosity),
    defaults.verbosityProfile,
  );

  const punctuationMode = normalizePunctuationMode(
    config.get<string>("punctuationMode", punctuationStyleToMode(defaults.punctuationStyle)),
    defaults.punctuationMode,
  );

  const punctuationStyle = normalizePunctuationStyle(
    config.get<string>("punctuationStyle", modeToPunctuationStyle(punctuationMode)),
    defaults.punctuationStyle,
  );

  const voiceStyle = normalizeVoiceStyle(
    config.get<string>("voice.style", defaults.voice.style),
    defaults.voice.style,
  );

  const voice = {
    rate: clamp(config.get<number>("voice.rate", defaults.voice.rate), -10, 10),
    pitch: clamp(config.get<number>("voice.pitch", defaults.voice.pitch), -20, 20),
    volume: clamp(config.get<number>("voice.volume", defaults.voice.volume), 0, 100),
    preferredName: config.get<string>("voice.preferredName", defaults.voice.preferredName),
    pausePunctuation: config.get<boolean>("voice.pausePunctuation", defaults.voice.pausePunctuation),
    style: voiceStyle,
  };

  const pushToTalk = config.get<boolean>("pushToTalk", defaults.pushToTalk);
  const coexistenceMode = normalizeCoexistenceMode(
    config.get<string>("coexistenceMode", defaults.coexistenceMode),
    defaults.coexistenceMode,
  );

  const syntaxErrorAutoAnnounce = config.get<boolean>(
    "syntaxErrorAutoAnnounce",
    defaults.syntaxErrorAutoAnnounce,
  );

  const announcementThrottleMs = clamp(
    config.get<number>("announcementThrottleMs", defaults.announcementThrottleMs),
    0,
    10000,
  );

  const modeDefault = normalizeEcosystemMode(
    config.get<string>("mode.default", defaults.modeDefault),
    defaults.modeDefault,
  );

  return {
    debounceMs: clamp(config.get<number>("debounceMs", defaults.debounceMs), 50, 2000),
    quickMoveDebounceMs: clamp(
      config.get<number>("quickMoveDebounceMs", defaults.quickMoveDebounceMs),
      20,
      1000,
    ),
    minRepeatIntervalMs: clamp(
      config.get<number>("minRepeatIntervalMs", defaults.minRepeatIntervalMs),
      0,
      5000,
    ),
    announcementDedup: config.get<boolean>("announcementDedup", defaults.announcementDedup),
    announcementThrottleMs,
    narrationThrottleMs: clamp(
      config.get<number>("narrationThrottleMs", announcementThrottleMs),
      0,
      10000,
    ),
    taskMode: normalizeTaskMode(
      config.get<string>("taskMode", defaults.taskMode),
      defaults.taskMode,
    ),
    taskModeAutoPreset: config.get<boolean>("taskModeAutoPreset", defaults.taskModeAutoPreset),
    modeDefault,
    modePersistPerWorkspace: config.get<boolean>("mode.persistPerWorkspace", defaults.modePersistPerWorkspace),
    verbosityProfile,
    verbosity,
    punctuationStyle,
    punctuationMode,
    voicePack: normalizeVoicePack(
      config.get<string>("voicePack", voiceStyleToPack(voice.style)),
      defaults.voicePack,
    ),
    earconTheme: normalizeEarconTheme(
      config.get<string>("earconTheme", defaults.earconTheme),
      defaults.earconTheme,
    ),
    naturalSpeechPauses: config.get<boolean>("naturalSpeechPauses", voice.pausePunctuation),
    voice,
    enableEarcons: config.get<boolean>("enableEarcons", defaults.enableEarcons),
    includeCursorLocation: config.get<boolean>("includeCursorLocation", defaults.includeCursorLocation),
    includeScopePath: config.get<boolean>("includeScopePath", defaults.includeScopePath),
    syntaxIncompletePhrase: config
      .get<string>("syntaxIncompletePhrase", defaults.syntaxIncompletePhrase)
      .trim() || defaults.syntaxIncompletePhrase,
    autoAnnounceSyntaxIssues: config.get<boolean>("autoAnnounceSyntaxIssues", syntaxErrorAutoAnnounce),
    syntaxErrorAutoAnnounce,
    autoAnnounceChangedLines: config.get<boolean>("autoAnnounceChangedLines", defaults.autoAnnounceChangedLines),
    autoFileOrientationOnOpen: config.get<boolean>("autoFileOrientationOnOpen", defaults.autoFileOrientationOnOpen),
    pushToTalkMode: config.get<boolean>("pushToTalkMode", pushToTalk),
    pushToTalk,
    screenReaderCoexistenceMode: normalizeCoexistenceMode(
      config.get<string>("screenReaderCoexistenceMode", coexistenceMode),
      defaults.screenReaderCoexistenceMode,
    ),
    coexistenceMode,
    keybindingPreset: normalizeKeybindingPreset(
      config.get<string>("keybindingPreset", defaults.keybindingPreset),
      defaults.keybindingPreset,
    ),
    radarEarconPatterns: config.get<boolean>("radarEarconPatterns", defaults.radarEarconPatterns),
    maxFileSizeBytes: clamp(config.get<number>("maxFileSizeBytes", defaults.maxFileSizeBytes), 10000, 50000000),
    speechBackend: config.get<CodeHearSettings["speechBackend"]>("speechBackend", defaults.speechBackend),
    audioTimeoutMs: clamp(config.get<number>("audioTimeoutMs", defaults.audioTimeoutMs), 1000, 60000),
    voiceLocale: config.get<string>("voiceLocale", defaults.voiceLocale),
    voiceName: config.get<string>("voiceName", voice.preferredName || defaults.voiceName),
    dynamicVoiceStyle: config.get<boolean>("dynamicVoiceStyle", defaults.dynamicVoiceStyle),
    baseSpeechRate: clamp(config.get<number>("baseSpeechRate", voice.rate), -10, 10),
    baseSpeechVolume: clamp(config.get<number>("baseSpeechVolume", voice.volume), 0, 100),
    earconTickPath: config.get<string>("earconTickPath", defaults.earconTickPath),
    earconPopPath: config.get<string>("earconPopPath", defaults.earconPopPath),
    earconSwooshPath: config.get<string>("earconSwooshPath", defaults.earconSwooshPath),
    phoneticSpellingEnabled: config.get<boolean>("phoneticSpellingEnabled", defaults.phoneticSpellingEnabled),
    ollamaEndpoint: config.get<string>("ollamaEndpoint", defaults.ollamaEndpoint),
    ollamaModel: config.get<string>("ollamaModel", defaults.ollamaModel),
    ollamaTimeoutMs: clamp(config.get<number>("ollamaTimeoutMs", defaults.ollamaTimeoutMs), 1000, 120000),
    localAI: {
      enabled: config.get<boolean>("localAI.enabled", defaults.localAI.enabled),
      provider: normalizeProvider(
        config.get<string>("localAI.provider", defaults.localAI.provider),
        defaults.localAI.provider,
      ),
      baseUrl: config.get<string>("localAI.baseUrl", defaults.localAI.baseUrl),
      model: config.get<string>("localAI.model", defaults.localAI.model),
      timeoutMs: clamp(config.get<number>("localAI.timeoutMs", defaults.localAI.timeoutMs), 500, 120000),
      maxTokens: clamp(config.get<number>("localAI.maxTokens", defaults.localAI.maxTokens), 32, 4096),
      temperature: clamp(config.get<number>("localAI.temperature", defaults.localAI.temperature), 0, 1),
      spokenNoticeEnabled: config.get<boolean>("localAI.spokenNoticeEnabled", defaults.localAI.spokenNoticeEnabled),
      streamResponses: config.get<boolean>("localAI.streamResponses", defaults.localAI.streamResponses ?? true),
    },
    dynamicNarration: {
      enabled: config.get<boolean>(
        "dynamicNarration.enabled",
        defaults.dynamicNarration?.enabled ?? true,
      ),
      maxShiftPerMinute: clamp(
        config.get<number>(
          "dynamicNarration.maxShiftPerMinute",
          defaults.dynamicNarration?.maxShiftPerMinute ?? 6,
        ),
        1,
        60,
      ),
    },
    fatigueGuard: {
      enabled: config.get<boolean>("fatigueGuard.enabled", defaults.fatigueGuard?.enabled ?? true),
      checkpointMinutes: clamp(
        config.get<number>("fatigueGuard.checkpointMinutes", defaults.fatigueGuard?.checkpointMinutes ?? 20),
        5,
        180,
      ),
    },
    intentEngine: {
      enabled: config.get<boolean>("intentEngine.enabled", defaults.intentEngine?.enabled ?? true),
      transitionDebounceMs: clamp(
        config.get<number>(
          "intentEngine.transitionDebounceMs",
          defaults.intentEngine?.transitionDebounceMs ?? 700,
        ),
        150,
        10000,
      ),
    },
    suggestionEngine: {
      enabled: config.get<boolean>("suggestionEngine.enabled", defaults.suggestionEngine?.enabled ?? true),
      maxQueueSize: clamp(
        config.get<number>("suggestionEngine.maxQueueSize", defaults.suggestionEngine?.maxQueueSize ?? 4),
        1,
        12,
      ),
    },
    riskPulse: {
      enabled: config.get<boolean>("riskPulse.enabled", defaults.riskPulse?.enabled ?? true),
      announceThreshold: clamp(
        config.get<number>("riskPulse.announceThreshold", defaults.riskPulse?.announceThreshold ?? 60),
        1,
        100,
      ),
      highRiskInterruptEnabled: config.get<boolean>(
        "riskPulse.highRiskInterruptEnabled",
        defaults.riskPulse?.highRiskInterruptEnabled ?? true,
      ),
    },
    missionAutopilot: {
      enabled: config.get<boolean>(
        "missionAutopilot.enabled",
        defaults.missionAutopilot?.enabled ?? true,
      ),
    },
    contextRescue: {
      autoEnabled: config.get<boolean>(
        "contextRescue.autoEnabled",
        defaults.contextRescue?.autoEnabled ?? true,
      ),
      cooldownMs: clamp(
        config.get<number>("contextRescue.cooldownMs", defaults.contextRescue?.cooldownMs ?? 45000),
        1000,
        600000,
      ),
    },
    sonar: {
      enabled: config.get<boolean>("sonar.enabled", defaults.sonar?.enabled ?? false),
      intensity: clamp(config.get<number>("sonar.intensity", defaults.sonar?.intensity ?? 3), 1, 5),
      depthMapping: normalizeSonarDepthMapping(
        config.get<string>("sonar.depthMapping", defaults.sonar?.depthMapping ?? "linear"),
        defaults.sonar?.depthMapping ?? "linear",
      ),
      errorProximityAlerts: config.get<boolean>(
        "sonar.errorProximityAlerts",
        defaults.sonar?.errorProximityAlerts ?? true,
      ),
    },
    prediction: {
      enabled: config.get<boolean>("prediction.enabled", defaults.prediction?.enabled ?? true),
      minConfidence: clamp(
        config.get<number>("prediction.minConfidence", defaults.prediction?.minConfidence ?? 0.5),
        0,
        1,
      ),
    },
    handoffReadiness: {
      enabled: config.get<boolean>(
        "handoffReadiness.enabled",
        defaults.handoffReadiness?.enabled ?? true,
      ),
    },
    enableDiagnostics: config.get<boolean>("enableDiagnostics", defaults.enableDiagnostics),
  };
};
