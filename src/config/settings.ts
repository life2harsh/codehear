import * as vscode from "vscode";
import { CodeHearSettings } from "./types";

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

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
    verbosityProfile: config.get<CodeHearSettings["verbosityProfile"]>("verbosityProfile", defaults.verbosityProfile),
    enableEarcons: config.get<boolean>("enableEarcons", defaults.enableEarcons),
    includeCursorLocation: config.get<boolean>("includeCursorLocation", defaults.includeCursorLocation),
    includeScopePath: config.get<boolean>("includeScopePath", defaults.includeScopePath),
    syntaxIncompletePhrase: config
      .get<string>("syntaxIncompletePhrase", defaults.syntaxIncompletePhrase)
      .trim() || defaults.syntaxIncompletePhrase,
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
    ollamaEndpoint: config.get<string>("ollamaEndpoint", defaults.ollamaEndpoint),
    ollamaModel: config.get<string>("ollamaModel", defaults.ollamaModel),
    ollamaTimeoutMs: clamp(config.get<number>("ollamaTimeoutMs", defaults.ollamaTimeoutMs), 1000, 120000),
    enableDiagnostics: config.get<boolean>("enableDiagnostics", defaults.enableDiagnostics),
  };
};
