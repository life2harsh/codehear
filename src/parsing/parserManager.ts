import * as fs from "node:fs";
import * as path from "node:path";
import { Language, Parser } from "web-tree-sitter";
import { LanguageConfig } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { initializeTreeSitterRuntime } from "./treeSitterBootstrap";

interface CachedParser {
  parser: Parser;
  language: Language;
}

const resolvePackageRootFromEntry = (entryPath: string): string => {
  let current = path.dirname(entryPath);

  while (current !== path.dirname(current)) {
    const packageJsonPath = path.join(current, "package.json");
    if (fs.existsSync(packageJsonPath)) {
      return current;
    }

    current = path.dirname(current);
  }

  const rootPackageJsonPath = path.join(current, "package.json");
  if (fs.existsSync(rootPackageJsonPath)) {
    return current;
  }

  throw new Error(`Unable to resolve package root from entry path: ${entryPath}`);
};

export class ParserManager {
  private readonly parserCache = new Map<string, Promise<CachedParser>>();

  public constructor(private readonly logger: Logger) {}

  public async getParser(languageConfig: LanguageConfig): Promise<CachedParser> {
    const cacheKey = `${languageConfig.languageId}:${languageConfig.parser.packageName}:${languageConfig.parser.wasmFile}`;

    const cached = this.parserCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const builderPromise = this.buildParser(languageConfig);
    this.parserCache.set(cacheKey, builderPromise);

    try {
      return await builderPromise;
    } catch (error) {
      this.parserCache.delete(cacheKey);
      throw error;
    }
  }

  private async buildParser(languageConfig: LanguageConfig): Promise<CachedParser> {
    await initializeTreeSitterRuntime(this.logger);

    const wasmPath = this.resolveLanguageWasmPath(languageConfig.parser.packageName, languageConfig.parser.wasmFile);
    this.logger.info(`Loading parser wasm for ${languageConfig.languageId} from ${wasmPath}`);

    const language = await Language.load(wasmPath);
    const parser = new Parser();
    parser.setLanguage(language);

    return { parser, language };
  }

  private resolveLanguageWasmPath(packageName: string, wasmFile: string): string {
    const packageEntry = require.resolve(packageName);
    const packageRoot = resolvePackageRootFromEntry(packageEntry);
    const direct = path.join(packageRoot, wasmFile);
    const nested = path.join(packageRoot, "dist", wasmFile);

    if (fs.existsSync(direct)) {
      return direct;
    }

    if (fs.existsSync(nested)) {
      return nested;
    }

    throw new Error(`Unable to locate wasm file ${wasmFile} for package ${packageName}.`);
  }
}
