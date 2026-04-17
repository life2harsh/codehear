import * as vscode from "vscode";
import { Tree } from "web-tree-sitter";
import { CodeHearSettings } from "../config/types";
import { LanguageRegistry } from "../config/languageRegistry";
import { Logger } from "../diagnostics/logger";
import { ParseContext } from "../types/semantic";
import { ParserManager } from "./parserManager";

interface TreeCacheEntry {
  version: number;
  languageId: string;
  tree: Tree;
}

export class DocumentAstService {
  private readonly treeCache = new Map<string, TreeCacheEntry>();

  public constructor(
    private readonly parserManager: ParserManager,
    private readonly languageRegistry: LanguageRegistry,
    private readonly logger: Logger,
  ) {}

  public async parseDocument(document: vscode.TextDocument, settings: CodeHearSettings): Promise<ParseContext> {
    const source = document.getText();

    if (!source.trim()) {
      return {
        status: "empty-document",
        languageId: document.languageId,
        error: { code: "empty-document", message: "Document is empty." },
      };
    }

    const byteSize = Buffer.byteLength(source, "utf-8");
    if (byteSize > settings.maxFileSizeBytes) {
      return {
        status: "file-too-large",
        languageId: document.languageId,
        error: {
          code: "file-too-large",
          message: `File is ${byteSize} bytes and exceeds configured max of ${settings.maxFileSizeBytes} bytes.`,
        },
      };
    }

    const languageConfig = this.languageRegistry.find(document.languageId);
    if (!languageConfig) {
      return {
        status: "unsupported-language",
        languageId: document.languageId,
        error: {
          code: "unsupported-language",
          message: `Language ${document.languageId} is not configured in CodeHear.`,
        },
      };
    }

    const cacheKey = document.uri.toString();
    const cacheEntry = this.treeCache.get(cacheKey);
    if (cacheEntry && cacheEntry.version === document.version && cacheEntry.languageId === document.languageId) {
      return {
        status: "ok",
        languageId: document.languageId,
        tree: cacheEntry.tree,
        rootNode: cacheEntry.tree.rootNode,
      };
    }

    try {
      const { parser } = await this.parserManager.getParser(languageConfig);
      const tree = parser.parse(source);

      if (!tree) {
        return {
          status: "parser-unavailable",
          languageId: document.languageId,
          error: {
            code: "parser-unavailable",
            message: "Parser returned no tree for the current document state.",
          },
        };
      }

      if (cacheEntry) {
        cacheEntry.tree.delete();
      }

      this.treeCache.set(cacheKey, {
        version: document.version,
        languageId: document.languageId,
        tree,
      });

      return {
        status: "ok",
        languageId: document.languageId,
        tree,
        rootNode: tree.rootNode,
      };
    } catch (error) {
      this.logger.error(`Failed to parse document for language ${document.languageId}.`, error);
      return {
        status: "parser-init-failed",
        languageId: document.languageId,
        error: {
          code: "parser-init-failed",
          message: error instanceof Error ? error.message : "Parser initialization failed.",
        },
      };
    }
  }

  public clearTreeForDocument(documentUri: vscode.Uri): void {
    const key = documentUri.toString();
    const entry = this.treeCache.get(key);
    if (entry) {
      entry.tree.delete();
      this.treeCache.delete(key);
    }
  }

  public dispose(): void {
    for (const entry of this.treeCache.values()) {
      entry.tree.delete();
    }
    this.treeCache.clear();
  }
}
