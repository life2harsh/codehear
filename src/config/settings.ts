import * as vscode from "vscode";
import { CodeHearSettings } from "./types";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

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

export const loadEffectiveSettings = (defaults: CodeHearSettings): CodeHearSettings => {
  const config = vscode.workspace.getConfiguration("codeHear");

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
    narrationThrottleMs: clamp(
      config.get<number>("narrationThrottleMs", defaults.narrationThrottleMs),
      0,
      10000,
    ),
    taskMode: normalizeTaskMode(
      config.get<string>("taskMode", defaults.taskMode),
      defaults.taskMode,
    ),
    taskModeAutoPreset: config.get<boolean>("taskModeAutoPreset", defaults.taskModeAutoPreset),
    verbosityProfile: normalizeVerbosity(
      config.get<string>("verbosityProfile", defaults.verbosityProfile),
      defaults.verbosityProfile,
    ),
    punctuationStyle: normalizePunctuationStyle(
      config.get<string>("punctuationStyle", defaults.punctuationStyle),
      defaults.punctuationStyle,
    ),
    voicePack: normalizeVoicePack(
      config.get<string>("voicePack", defaults.voicePack),
      defaults.voicePack,
    ),
    earconTheme: normalizeEarconTheme(
      config.get<string>("earconTheme", defaults.earconTheme),
      defaults.earconTheme,
    ),
    naturalSpeechPauses: config.get<boolean>("naturalSpeechPauses", defaults.naturalSpeechPauses),
    enableEarcons: config.get<boolean>("enableEarcons", defaults.enableEarcons),
    includeCursorLocation: config.get<boolean>("includeCursorLocation", defaults.includeCursorLocation),
    includeScopePath: config.get<boolean>("includeScopePath", defaults.includeScopePath),
    syntaxIncompletePhrase: config
      .get<string>("syntaxIncompletePhrase", defaults.syntaxIncompletePhrase)
      .trim() || defaults.syntaxIncompletePhrase,
    autoAnnounceSyntaxIssues: config.get<boolean>("autoAnnounceSyntaxIssues", defaults.autoAnnounceSyntaxIssues),
    autoAnnounceChangedLines: config.get<boolean>("autoAnnounceChangedLines", defaults.autoAnnounceChangedLines),
    autoFileOrientationOnOpen: config.get<boolean>("autoFileOrientationOnOpen", defaults.autoFileOrientationOnOpen),
    pushToTalkMode: config.get<boolean>("pushToTalkMode", defaults.pushToTalkMode),
    screenReaderCoexistenceMode: normalizeCoexistenceMode(
      config.get<string>("screenReaderCoexistenceMode", defaults.screenReaderCoexistenceMode),
      defaults.screenReaderCoexistenceMode,
    ),
    keybindingPreset: normalizeKeybindingPreset(
      config.get<string>("keybindingPreset", defaults.keybindingPreset),
      defaults.keybindingPreset,
    ),
    radarEarconPatterns: config.get<boolean>("radarEarconPatterns", defaults.radarEarconPatterns),
    maxFileSizeBytes: clamp(config.get<number>("maxFileSizeBytes", defaults.maxFileSizeBytes), 10000, 50000000),
    speechBackend: config.get<CodeHearSettings["speechBackend"]>("speechBackend", defaults.speechBackend),
    audioTimeoutMs: clamp(config.get<number>("audioTimeoutMs", defaults.audioTimeoutMs), 1000, 60000),
    voiceLocale: config.get<string>("voiceLocale", defaults.voiceLocale),
    voiceName: config.get<string>("voiceName", defaults.voiceName),
    dynamicVoiceStyle: config.get<boolean>("dynamicVoiceStyle", defaults.dynamicVoiceStyle),
    baseSpeechRate: clamp(config.get<number>("baseSpeechRate", defaults.baseSpeechRate), -10, 10),
    baseSpeechVolume: clamp(config.get<number>("baseSpeechVolume", defaults.baseSpeechVolume), 0, 100),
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
    },
    enableDiagnostics: config.get<boolean>("enableDiagnostics", defaults.enableDiagnostics),
  };
};
