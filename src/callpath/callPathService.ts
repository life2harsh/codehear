import * as vscode from "vscode";

export interface CallPathResult {
  message: string;
  confidence: "low" | "medium";
}

const flattenSymbols = (symbols: vscode.DocumentSymbol[]): vscode.DocumentSymbol[] => {
  const result: vscode.DocumentSymbol[] = [];
  const stack = [...symbols];

  while (stack.length) {
    const symbol = stack.pop();
    if (!symbol) {
      continue;
    }

    result.push(symbol);
    for (const child of symbol.children) {
      stack.push(child);
    }
  }

  return result;
};

const isDocumentSymbolLike = (entry: unknown): entry is vscode.DocumentSymbol => {
  if (!entry || typeof entry !== "object") {
    return false;
  }

  const candidate = entry as Partial<vscode.DocumentSymbol>;
  return Boolean(candidate.range && candidate.selectionRange && Array.isArray(candidate.children));
};

export class CallPathService {
  public async resolveCallPath(editor: vscode.TextEditor, position: vscode.Position): Promise<CallPathResult> {
    const callee = await this.findEnclosingSymbol(editor.document, position);
    const calleeName = callee?.name ?? this.wordAt(editor.document, position) ?? "current symbol";
    const referenceAnchor = callee?.selectionRange.start ?? position;

    const references = await vscode.commands.executeCommand<vscode.Location[]>(
      "vscode.executeReferenceProvider",
      editor.document.uri,
      referenceAnchor,
    );

    const usableReferences = (references ?? []).filter(
      (reference) =>
        reference.uri.toString() !== editor.document.uri.toString() ||
        (!reference.range.contains(referenceAnchor) && !reference.range.contains(position)),
    );

    if (!usableReferences.length) {
      return {
        confidence: "low",
        message: `No caller reference was found for ${calleeName}. Confidence low.`,
      };
    }

    const reference = usableReferences[0];
    const callerDocument = await vscode.workspace.openTextDocument(reference.uri);
    const callerSymbol = await this.findEnclosingSymbol(callerDocument, reference.range.start);
    const callerName = callerSymbol?.name ?? this.wordAt(callerDocument, reference.range.start) ?? "unknown caller";

    const callerFile = this.shortName(callerDocument.uri);
    const calleeFile = this.shortName(editor.document.uri);

    return {
      confidence: "medium",
      message: `Likely call path: ${callerName} in ${callerFile} to ${calleeName} in ${calleeFile}. Confidence medium.`,
    };
  }

  private async findEnclosingSymbol(
    document: vscode.TextDocument,
    position: vscode.Position,
  ): Promise<vscode.DocumentSymbol | undefined> {
    const symbols = await vscode.commands.executeCommand<(vscode.DocumentSymbol | vscode.SymbolInformation)[]>(
      "vscode.executeDocumentSymbolProvider",
      document.uri,
    );

    if (!symbols || !symbols.length) {
      return undefined;
    }

    const documentSymbols = symbols.filter((entry): entry is vscode.DocumentSymbol => isDocumentSymbolLike(entry));
    if (!documentSymbols.length) {
      return undefined;
    }

    const flat = flattenSymbols(documentSymbols);
    const containing = flat
      .filter((symbol) => symbol.range.contains(position))
      .sort((left, right) => left.range.end.line - left.range.start.line - (right.range.end.line - right.range.start.line));

    return containing[0];
  }

  private wordAt(document: vscode.TextDocument, position: vscode.Position): string | undefined {
    const range = document.getWordRangeAtPosition(position);
    if (!range) {
      return undefined;
    }

    return document.getText(range).trim() || undefined;
  }

  private shortName(uri: vscode.Uri): string {
    const fsPath = uri.fsPath;
    const separators = fsPath.split(/[/\\]/);
    return separators[separators.length - 1] ?? fsPath;
  }
}
