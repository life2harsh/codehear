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

export type VerbosityProfileName = "concise" | "balanced" | "verbose";

export type SpeechBackend = "auto" | "powershell-sapi" | "say" | "espeak" | "none";

export interface CodeHearSettings {
  debounceMs: number;
  quickMoveDebounceMs: number;
  minRepeatIntervalMs: number;
  verbosityProfile: VerbosityProfileName;
  enableEarcons: boolean;
  includeCursorLocation: boolean;
  includeScopePath: boolean;
  syntaxIncompletePhrase: string;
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
  ollamaEndpoint: string;
  ollamaModel: string;
  ollamaTimeoutMs: number;
  enableDiagnostics: boolean;
}

export interface ProfileSettings {
  includeParent: boolean;
  includeSibling: boolean;
  includeRange: boolean;
}

export interface NarrationProfilesConfig {
  profiles: Record<VerbosityProfileName, ProfileSettings>;
  languageOverlays: Record<string, { append?: string }>;
}

export interface RuntimeConfig {
  languageRegistry: LanguageRegistryConfig;
  nodeAliases: NodeAliasConfig;
  narrationTemplates: NarrationTemplateConfig;
  defaultSettings: CodeHearSettings;
  profiles: NarrationProfilesConfig;
}
