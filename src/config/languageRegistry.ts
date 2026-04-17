import { LanguageConfig, RuntimeConfig } from "./types";

export class LanguageRegistry {
  private readonly byLanguageId = new Map<string, LanguageConfig>();

  public constructor(config: RuntimeConfig) {
    for (const entry of config.languageRegistry.languages) {
      this.byLanguageId.set(entry.languageId, entry);
    }
  }

  public find(languageId: string): LanguageConfig | undefined {
    return this.byLanguageId.get(languageId);
  }

  public isSupported(languageId: string): boolean {
    return this.byLanguageId.has(languageId);
  }

  public listSupportedLanguageIds(): string[] {
    return [...this.byLanguageId.keys()].sort();
  }
}
