export type SemanticRichness = "full" | "partial";

export interface LanguageParserConfig {
  packageName: string;
  wasmFile: string;
}

export interface LanguageConfig {
  languageId: string;
  displayName: string;
  parser: LanguageParserConfig;
  aliasGroup: string;
  semanticRichness: SemanticRichness;
}

export interface LanguageRegistryConfig {
  languages: LanguageConfig[];
}

export interface NodeAliasConfig {
  [aliasGroup: string]: Record<string, string>;
}

export interface NarrationTemplateConfig {
  templates: Record<string, string>;
  suffixTemplates: Record<string, string>;
}

export type VerbosityProfileName =
  | "minimal"
  | "standard"
  | "detailed"
  | "concise"
  | "balanced"
  | "verbose";

export type PunctuationStyle = "none" | "standard" | "all";

export type TaskMode = "read" | "debug" | "refactor" | "pr-review";

export type VoicePack = "natural" | "calm" | "expressive" | "crisp";

export type EarconTheme = "default" | "soft" | "minimal" | "off";

export type ScreenReaderCoexistenceMode = "off" | "balanced" | "strict";

export type KeybindingPreset = "nvda-friendly" | "voiceover-friendly" | "custom";

export type SpeechBackend = "auto" | "powershell-sapi" | "say" | "espeak" | "none";

export interface LocalAISettings {
  enabled: boolean;
  provider: "ollama";
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxTokens: number;
  temperature: number;
  spokenNoticeEnabled: boolean;
}

export interface CodeHearSettings {
  debounceMs: number;
  quickMoveDebounceMs: number;
  minRepeatIntervalMs: number;
  narrationThrottleMs: number;
  taskMode: TaskMode;
  taskModeAutoPreset: boolean;
  verbosityProfile: VerbosityProfileName;
  punctuationStyle: PunctuationStyle;
  voicePack: VoicePack;
  earconTheme: EarconTheme;
  naturalSpeechPauses: boolean;
  enableEarcons: boolean;
  includeCursorLocation: boolean;
  includeScopePath: boolean;
  syntaxIncompletePhrase: string;
  autoAnnounceSyntaxIssues: boolean;
  autoAnnounceChangedLines: boolean;
  autoFileOrientationOnOpen: boolean;
  pushToTalkMode: boolean;
  screenReaderCoexistenceMode: ScreenReaderCoexistenceMode;
  keybindingPreset: KeybindingPreset;
  radarEarconPatterns: boolean;
  maxFileSizeBytes: number;
  speechBackend: SpeechBackend;
  audioTimeoutMs: number;
  voiceLocale: string;
  voiceName: string;
  dynamicVoiceStyle: boolean;
  baseSpeechRate: number;
  baseSpeechVolume: number;
  earconTickPath: string;
  earconPopPath: string;
  earconSwooshPath: string;
  phoneticSpellingEnabled: boolean;
  ollamaEndpoint: string;
  ollamaModel: string;
  ollamaTimeoutMs: number;
  localAI: LocalAISettings;
  enableDiagnostics: boolean;
}

export interface ProfileSettings {
  includeParent: boolean;
  includeSibling: boolean;
  includeRange: boolean;
}

export interface NarrationProfilesConfig {
  profiles: Partial<Record<VerbosityProfileName, ProfileSettings>>;
  languageOverlays: Record<string, { append?: string }>;
}

export interface RuntimeConfig {
  languageRegistry: LanguageRegistryConfig;
  nodeAliases: NodeAliasConfig;
  narrationTemplates: NarrationTemplateConfig;
  defaultSettings: CodeHearSettings;
  profiles: NarrationProfilesConfig;
}
