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

export type EcosystemMode =
  | "ide"
  | "repohear"
  | "debughear"
  | "reviewhear"
  | "testhear"
  | "learnhear"
  | "terminalhear"
  | "githear"
  | "dochear"
  | "securityhear"
  | "perfhear"
  | "collabhear"
  | "focushear";

export type VoiceStyle = "concise" | "balanced" | "expressive";

export type PunctuationMode = "low" | "medium" | "high" | "all";

export type VoicePack = "natural" | "calm" | "expressive" | "crisp";

export type EarconTheme = "default" | "soft" | "minimal" | "off";

export type ScreenReaderCoexistenceMode = "off" | "balanced" | "strict";

export type KeybindingPreset = "nvda-friendly" | "voiceover-friendly" | "custom";

export type SpeechBackend = "auto" | "powershell-sapi" | "say" | "espeak" | "none";

export type SonarDepthMapping = "linear" | "stepped" | "sensitive";

export interface LocalAISettings {
  enabled: boolean;
  provider: "ollama";
  baseUrl: string;
  model: string;
  timeoutMs: number;
  maxTokens: number;
  temperature: number;
  spokenNoticeEnabled: boolean;
  streamResponses?: boolean;
}

export interface VoiceSettings {
  rate: number;
  pitch: number;
  volume: number;
  preferredName: string;
  pausePunctuation: boolean;
  style: VoiceStyle;
}

export interface DynamicNarrationSettings {
  enabled: boolean;
  maxShiftPerMinute: number;
}

export interface FatigueGuardSettings {
  enabled: boolean;
  checkpointMinutes: number;
}

export interface IntentEngineSettings {
  enabled: boolean;
  transitionDebounceMs: number;
}

export interface SuggestionEngineSettings {
  enabled: boolean;
  maxQueueSize: number;
}

export interface RiskPulseSettings {
  enabled: boolean;
  announceThreshold: number;
  highRiskInterruptEnabled: boolean;
}

export interface MissionAutopilotSettings {
  enabled: boolean;
}

export interface ContextRescueSettings {
  autoEnabled: boolean;
  cooldownMs: number;
}

export interface SonarSettings {
  enabled: boolean;
  intensity: number;
  depthMapping: SonarDepthMapping;
  errorProximityAlerts: boolean;
}

export interface PredictionSettings {
  enabled: boolean;
  minConfidence: number;
}

export interface HandoffReadinessSettings {
  enabled: boolean;
}

export interface CodeHearSettings {
  debounceMs: number;
  quickMoveDebounceMs: number;
  minRepeatIntervalMs: number;
  narrationThrottleMs: number;
  announcementDedup: boolean;
  announcementThrottleMs: number;
  taskMode: TaskMode;
  taskModeAutoPreset: boolean;
  modeDefault: EcosystemMode;
  modePersistPerWorkspace: boolean;
  verbosityProfile: VerbosityProfileName;
  verbosity: "minimal" | "standard" | "detailed";
  punctuationStyle: PunctuationStyle;
  punctuationMode: PunctuationMode;
  voicePack: VoicePack;
  earconTheme: EarconTheme;
  naturalSpeechPauses: boolean;
  voice: VoiceSettings;
  enableEarcons: boolean;
  includeCursorLocation: boolean;
  includeScopePath: boolean;
  syntaxIncompletePhrase: string;
  autoAnnounceSyntaxIssues: boolean;
  syntaxErrorAutoAnnounce: boolean;
  autoAnnounceChangedLines: boolean;
  autoFileOrientationOnOpen: boolean;
  pushToTalkMode: boolean;
  pushToTalk: boolean;
  screenReaderCoexistenceMode: ScreenReaderCoexistenceMode;
  coexistenceMode: ScreenReaderCoexistenceMode;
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
  dynamicNarration?: DynamicNarrationSettings;
  fatigueGuard?: FatigueGuardSettings;
  intentEngine?: IntentEngineSettings;
  suggestionEngine?: SuggestionEngineSettings;
  riskPulse?: RiskPulseSettings;
  missionAutopilot?: MissionAutopilotSettings;
  contextRescue?: ContextRescueSettings;
  sonar?: SonarSettings;
  prediction?: PredictionSettings;
  handoffReadiness?: HandoffReadinessSettings;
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
