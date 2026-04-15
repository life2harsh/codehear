import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Language, Parser } from "web-tree-sitter";
import { findLanguageSpec } from "./languages";

export class ParserRegistry {
  private ready = false;
  private readonly parsers = new Map<string, Parser>();
  private readonly languages = new Map<string, Language>();

  public constructor(private readonly context: vscode.ExtensionContext) {}

  public supports(languageId: string): boolean {
    return findLanguageSpec(languageId) !== undefined;
  }

  public async init(): Promise<void> {
    if (this.ready) {
      return;
    }
    const coreWasm = this.context.asAbsolutePath(path.join("node_modules", "web-tree-sitter", "tree-sitter.wasm"));
    await Parser.init({
      locateFile: () => coreWasm
    });
    this.ready = true;
  }

  public async getParser(languageId: string): Promise<Parser | null> {
    const spec = findLanguageSpec(languageId);
    if (!spec) {
      return null;
    }
    await this.init();
    const existing = this.parsers.get(spec.key);
    if (existing) {
      return existing;
    }
    const language = await this.loadLanguage(spec.key, spec.wasmFile);
    if (!language) {
      return null;
    }
    const parser = new Parser();
    parser.setLanguage(language);
    this.parsers.set(spec.key, parser);
    return parser;
  }

  public dispose(): void {
    for (const parser of this.parsers.values()) {
      parser.delete();
    }
    this.parsers.clear();
    this.languages.clear();
  }

  private async loadLanguage(key: string, wasmFile: string): Promise<Language | null> {
    const existing = this.languages.get(key);
    if (existing) {
      return existing;
    }
    const file = this.context.asAbsolutePath(path.join("parsers", wasmFile));
    if (!fs.existsSync(file)) {
      return null;
    }
    const language = await Language.load(file);
    this.languages.set(key, language);
    return language;
  }
}
