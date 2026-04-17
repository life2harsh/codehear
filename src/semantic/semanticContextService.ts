import * as vscode from "vscode";
import { CodeHearSettings } from "../config/types";
import { LanguageRegistry } from "../config/languageRegistry";
import { DocumentAstService } from "../parsing/documentAstService";
import { ParseContext, SemanticContext } from "../types/semantic";
import { ContextExtractor } from "./contextExtractor";

export interface SemanticResolution {
  parseContext: ParseContext;
  context?: SemanticContext;
  fallbackMessage?: string;
}

export class SemanticContextService {
  public constructor(
    private readonly parserService: DocumentAstService,
    private readonly languageRegistry: LanguageRegistry,
    private readonly contextExtractor: ContextExtractor,
  ) {}

  public async getParseContext(
    document: vscode.TextDocument,
    settings: CodeHearSettings,
  ): Promise<ParseContext> {
    return this.parserService.parseDocument(document, settings);
  }

  public getLanguageConfig(languageId: string) {
    return this.languageRegistry.find(languageId);
  }

  public async resolveAtPosition(
    editor: vscode.TextEditor,
    position: vscode.Position,
    settings: CodeHearSettings,
  ): Promise<SemanticResolution> {
    const parseContext = await this.parserService.parseDocument(editor.document, settings);

    if (parseContext.status !== "ok") {
      return {
        parseContext,
      };
    }

    const languageConfig = this.languageRegistry.find(editor.document.languageId);
    if (!languageConfig) {
      return {
        parseContext: {
          status: "unsupported-language",
          languageId: editor.document.languageId,
          error: {
            code: "unsupported-language",
            message: `Language ${editor.document.languageId} is not configured in CodeHear.`,
          },
        },
      };
    }

    const context = this.contextExtractor.extract(parseContext, editor.document, position, languageConfig);

    return {
      parseContext,
      context,
    };
  }
}
