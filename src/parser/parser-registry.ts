import * as fs from "fs";
import * as path from "path";
import * as vscode from "vscode";
import { Language, Parser } from "web-tree-sitter";
import { Reporter } from "../core/reporter";
import { findLanguageSpec, type LanguageSpec } from "./languages";

export class ParserRegistry {
  private ready = false;
  private readonly parsers = new Map<string, Parser>();
  private readonly languages = new Map<string, Language>();

  public constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly reporter: Reporter
  ) {}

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
    this.reporter.info(`Tree-sitter core initialized from ${coreWasm}`);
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
    const language = await this.loadLanguage(spec);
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

  private async loadLanguage(spec: LanguageSpec): Promise<Language | null> {
    const existing = this.languages.get(spec.key);
    if (existing) {
      return existing;
    }
    const file = this.findWasm(spec);
    if (!file) {
      this.reporter.warn(`Parser file missing for ${spec.key}`);
      return null;
    }
    try {
      const language = await Language.load(file);
      this.languages.set(spec.key, language);
      this.reporter.info(`Loaded parser for ${spec.key} from ${file}`);
      return language;
    } catch (err) {
      this.reporter.error(`Failed to load parser for ${spec.key}: ${String(err)}`);
      return null;
    }
  }

  private findWasm(spec: LanguageSpec): string | null {
    const local = this.context.asAbsolutePath(path.join("parsers", spec.wasmFile));
    if (fs.existsSync(local)) {
      return local;
    }
    if (!spec.packageName) {
      return null;
    }
    try {
      const file = require.resolve(`${spec.packageName}/${spec.wasmFile}`);
      if (fs.existsSync(file)) {
        return file;
      }
      return null;
    } catch (err) {
      this.reporter.warn(`Could not resolve package parser for ${spec.key}: ${String(err)}`);
      return null;
    }
  }
}
