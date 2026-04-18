import * as fs from "node:fs";
import * as path from "node:path";
import {
  CodeHearSettings,
  LanguageRegistryConfig,
  NarrationProfilesConfig,
  NarrationTemplateConfig,
  NodeAliasConfig,
  RuntimeConfig,
} from "./types";
import { Logger } from "../diagnostics/logger";

const FALLBACK_LANGUAGE_REGISTRY: LanguageRegistryConfig = {
  languages: [
    {
      languageId: "javascript",
      displayName: "JavaScript",
      parser: { packageName: "tree-sitter-javascript", wasmFile: "tree-sitter-javascript.wasm" },
      aliasGroup: "javascript",
      semanticRichness: "full",
    },
    {
      languageId: "javascriptreact",
      displayName: "JavaScript (React)",
      parser: { packageName: "tree-sitter-javascript", wasmFile: "tree-sitter-javascript.wasm" },
      aliasGroup: "javascript",
      semanticRichness: "partial",
    },
    {
      languageId: "typescript",
      displayName: "TypeScript",
      parser: { packageName: "tree-sitter-typescript", wasmFile: "tree-sitter-typescript.wasm" },
      aliasGroup: "typescript",
      semanticRichness: "partial",
    },
    {
      languageId: "typescriptreact",
      displayName: "TypeScript (React)",
      parser: { packageName: "tree-sitter-typescript", wasmFile: "tree-sitter-tsx.wasm" },
      aliasGroup: "typescript",
      semanticRichness: "partial",
    },
    {
      languageId: "python",
      displayName: "Python",
      parser: { packageName: "tree-sitter-python", wasmFile: "tree-sitter-python.wasm" },
      aliasGroup: "python",
      semanticRichness: "full",
    },
    {
      languageId: "java",
      displayName: "Java",
      parser: { packageName: "tree-sitter-java", wasmFile: "tree-sitter-java.wasm" },
      aliasGroup: "java",
      semanticRichness: "partial",
    },
    {
      languageId: "c",
      displayName: "C",
      parser: { packageName: "tree-sitter-c", wasmFile: "tree-sitter-c.wasm" },
      aliasGroup: "c",
      semanticRichness: "partial",
    },
    {
      languageId: "cpp",
      displayName: "C++",
      parser: { packageName: "tree-sitter-cpp", wasmFile: "tree-sitter-cpp.wasm" },
      aliasGroup: "cpp",
      semanticRichness: "partial",
    },
    {
      languageId: "go",
      displayName: "Go",
      parser: { packageName: "tree-sitter-go", wasmFile: "tree-sitter-go.wasm" },
      aliasGroup: "go",
      semanticRichness: "partial",
    },
    {
      languageId: "rust",
      displayName: "Rust",
      parser: { packageName: "tree-sitter-rust", wasmFile: "tree-sitter-rust.wasm" },
      aliasGroup: "rust",
      semanticRichness: "partial",
    },
  ],
};

const FALLBACK_ALIASES: NodeAliasConfig = {
  javascript: {
    function_declaration: "function",
    class_declaration: "class",
    call_expression: "call",
    ERROR: "error",
  },
  typescript: {
    function_declaration: "function",
    class_declaration: "class",
    call_expression: "call",
    ERROR: "error",
  },
  python: {
    function_definition: "function",
    class_definition: "class",
    call: "call",
    ERROR: "error",
  },
  java: {
    method_declaration: "method",
    class_declaration: "class",
    method_invocation: "call",
    ERROR: "error",
  },
  c: {
    function_definition: "function",
    call_expression: "call",
    ERROR: "error",
  },
  cpp: {
    function_definition: "function",
    call_expression: "call",
    ERROR: "error",
  },
  go: {
    function_declaration: "function",
    method_declaration: "method",
    call_expression: "call",
    ERROR: "error",
  },
  rust: {
    function_item: "function",
    call_expression: "call",
    ERROR: "error",
  },
};

const FALLBACK_TEMPLATES: NarrationTemplateConfig = {
  templates: {
    module: "Inside module {{name}}.",
    function: "Function {{name}} taking {{argCount}} arguments.",
    class: "Class {{name}}.",
    method: "Method {{name}} taking {{argCount}} arguments.",
    call: "Call to {{name}} with {{argCount}} arguments.",
    loop: "Loop block.",
    conditional: "Conditional branch.",
    return: "Return statement.",
    assignment: "Assignment in scope.",
    parameter_list: "Parameter list with {{argCount}} items.",
    import: "Import statement.",
    block: "Code block.",
    error: "{{syntaxIncompletePhrase}} near {{nodeType}}.",
    unknown: "Code element {{nodeType}}.",
  },
  suffixTemplates: {
    parent: "Inside {{parentCategory}} {{parentName}}.",
    sibling: "Item {{siblingIndex}} of {{siblingCount}}.",
    range: "Span {{lineSpan}} lines.",
    scope: "Scope {{scopePath}}.",
    detail: "{{detail}}",
    location: "Line {{cursorLine}}, column {{cursorColumn}}.",
    unsupported: "Language {{languageId}} is not supported in CodeHear yet.",
    empty: "Document is empty.",
    tooLarge: "File too large for low-latency narration.",
  },
};

const FALLBACK_SETTINGS: CodeHearSettings = {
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
  speechBackend: "auto",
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
    streamResponses: true,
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

const FALLBACK_PROFILES: NarrationProfilesConfig = {
  profiles: {
    minimal: { includeParent: true, includeSibling: false, includeRange: false },
    standard: { includeParent: true, includeSibling: true, includeRange: false },
    detailed: { includeParent: true, includeSibling: true, includeRange: true },
    concise: { includeParent: true, includeSibling: false, includeRange: false },
    balanced: { includeParent: true, includeSibling: true, includeRange: true },
    verbose: { includeParent: true, includeSibling: true, includeRange: true },
  },
  languageOverlays: {
    python: { append: "Indentation-aware context active." },
  },
};

export class ConfigLoader {
  private cached?: RuntimeConfig;

  public constructor(
    private readonly extensionPath: string,
    private readonly logger: Logger,
  ) {}

  public load(): RuntimeConfig {
    if (this.cached) {
      return this.cached;
    }

    this.cached = {
      languageRegistry: this.loadJson("config/languageRegistry.json", FALLBACK_LANGUAGE_REGISTRY),
      nodeAliases: this.loadJson("config/nodeAliasMappings.json", FALLBACK_ALIASES),
      narrationTemplates: this.loadJson("config/narrationTemplates.json", FALLBACK_TEMPLATES),
      defaultSettings: this.loadJson("config/defaultSettings.json", FALLBACK_SETTINGS),
      profiles: this.loadJson("config/profiles.json", FALLBACK_PROFILES),
    };

    return this.cached;
  }

  private loadJson<T>(relativePath: string, fallback: T): T {
    const fullPath = path.join(this.extensionPath, relativePath);

    try {
      if (!fs.existsSync(fullPath)) {
        this.logger.warn(`Config file missing at ${fullPath}. Falling back to in-memory defaults.`);
        return fallback;
      }

      const raw = fs.readFileSync(fullPath, "utf-8");
      return JSON.parse(raw) as T;
    } catch (error) {
      this.logger.error(`Failed to read or parse ${relativePath}. Using fallback defaults.`, error);
      return fallback;
    }
  }
}
