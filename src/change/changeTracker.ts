import * as vscode from "vscode";

export interface RangeChangeSummary {
  changedLineCount: number;
  totalChangedLines: number;
  riskySignals: string[];
}

const RISK_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\bif\b|\belse\b|\bswitch\b|\bcase\b/i, label: "control-flow edits" },
  { pattern: /\btry\b|\bcatch\b|\bthrow\b/i, label: "error-handling edits" },
  { pattern: /\bawait\b|\basync\b|\bpromise\b/i, label: "async-flow edits" },
  { pattern: /\breturn\b|\bbreak\b|\bcontinue\b/i, label: "exit-path edits" },
];

export class ChangeTracker implements vscode.Disposable {
  private readonly changedLinesByDocument = new Map<string, Set<number>>();

  public markDocumentChange(event: vscode.TextDocumentChangeEvent): void {
    const key = event.document.uri.toString();
    const changedLines = this.changedLinesByDocument.get(key) ?? new Set<number>();

    for (const change of event.contentChanges) {
      const start = change.range.start.line;
      const end = Math.max(change.range.end.line, change.range.start.line + Math.max(change.text.split(/\r?\n/).length - 1, 0));
      for (let line = start; line <= end; line += 1) {
        changedLines.add(line);
      }
    }

    this.changedLinesByDocument.set(key, changedLines);
  }

  public clearDocument(uri: vscode.Uri): void {
    this.changedLinesByDocument.delete(uri.toString());
  }

  public isLineChanged(uri: vscode.Uri, line: number): boolean {
    const changed = this.changedLinesByDocument.get(uri.toString());
    if (!changed) {
      return false;
    }

    return changed.has(line);
  }

  public getChangedLines(uri: vscode.Uri): number[] {
    const changed = this.changedLinesByDocument.get(uri.toString());
    if (!changed) {
      return [];
    }

    return [...changed].sort((left, right) => left - right);
  }

  public getTrackedDocumentCount(): number {
    return this.changedLinesByDocument.size;
  }

  public summarizeRange(document: vscode.TextDocument, range: vscode.Range): RangeChangeSummary {
    const changedLines = this.getChangedLines(document.uri);
    if (!changedLines.length) {
      return {
        changedLineCount: 0,
        totalChangedLines: 0,
        riskySignals: [],
      };
    }

    const inRange = changedLines.filter((line) => line >= range.start.line && line <= range.end.line);
    const riskySignals = new Set<string>();

    for (const line of inRange) {
      const text = document.lineAt(line).text;
      for (const riskPattern of RISK_PATTERNS) {
        if (riskPattern.pattern.test(text)) {
          riskySignals.add(riskPattern.label);
        }
      }
    }

    return {
      changedLineCount: inRange.length,
      totalChangedLines: changedLines.length,
      riskySignals: [...riskySignals],
    };
  }

  public dispose(): void {
    this.changedLinesByDocument.clear();
  }
}
