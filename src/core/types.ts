export type CueName = "tick" | "pop" | "swoosh" | "warn";

export interface SpokenText {
  text: string;
  cue?: CueName;
}

export interface LanguagePack {
  aliases?: Record<string, string>;
  templates?: Record<string, string>;
}

export interface GrammarBook {
  fallbacks: {
    default: string;
    unknown: string;
    error: string;
    missingParser: string;
  };
  shared: Record<string, string>;
  languages: Record<string, LanguagePack>;
}
