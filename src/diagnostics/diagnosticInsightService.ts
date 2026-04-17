import * as vscode from "vscode";

export interface DiagnosticCursorTarget {
  diagnostic: vscode.Diagnostic;
  range: vscode.Range;
  index: number;
  total: number;
}

const clean = (value: string): string => value.replace(/\s+/g, " ").trim();

export class DiagnosticInsightService {
  public getNextDiagnostic(editor: vscode.TextEditor, position: vscode.Position): DiagnosticCursorTarget | undefined {
    const diagnostics = this.getSortedDiagnostics(editor.document.uri);
    if (!diagnostics.length) {
      return undefined;
    }

    const currentOffset = editor.document.offsetAt(position);
    const nextIndex = diagnostics.findIndex((entry) => editor.document.offsetAt(entry.range.start) > currentOffset);
    const resolvedIndex = nextIndex >= 0 ? nextIndex : 0;

    return {
      diagnostic: diagnostics[resolvedIndex],
      range: diagnostics[resolvedIndex].range,
      index: resolvedIndex + 1,
      total: diagnostics.length,
    };
  }

  public getCurrentDiagnostic(editor: vscode.TextEditor, position: vscode.Position): DiagnosticCursorTarget | undefined {
    const diagnostics = this.getSortedDiagnostics(editor.document.uri);
    if (!diagnostics.length) {
      return undefined;
    }

    const containing = diagnostics.find((entry) => entry.range.contains(position));
    if (containing) {
      const index = diagnostics.findIndex((entry) => entry === containing);
      return {
        diagnostic: containing,
        range: containing.range,
        index: index + 1,
        total: diagnostics.length,
      };
    }

    return this.getNextDiagnostic(editor, position);
  }

  public buildJumpNarration(target: DiagnosticCursorTarget): string {
    const base = this.describeDiagnostic(target.diagnostic);
    const explanation = this.inferRootCauseAndFix(target.diagnostic.message);

    return [
      `Diagnostic ${target.index} of ${target.total}. ${base}`,
      `Likely cause: ${explanation.cause}. Suggested fix pattern: ${explanation.fix}.`,
    ].join(" ");
  }

  public describeDiagnostic(diagnostic: vscode.Diagnostic): string {
    const severity = this.severityLabel(diagnostic.severity);
    return `${severity}. ${clean(diagnostic.message)}`;
  }

  public explainDiagnostic(diagnostic: vscode.Diagnostic): { cause: string; fix: string } {
    return this.inferRootCauseAndFix(diagnostic.message);
  }

  private getSortedDiagnostics(uri: vscode.Uri): vscode.Diagnostic[] {
    return vscode.languages
      .getDiagnostics(uri)
      .slice()
      .sort((left, right) => left.range.start.line - right.range.start.line || left.range.start.character - right.range.start.character);
  }

  private severityLabel(severity: vscode.DiagnosticSeverity): string {
    if (severity === vscode.DiagnosticSeverity.Error) {
      return "Error";
    }
    if (severity === vscode.DiagnosticSeverity.Warning) {
      return "Warning";
    }
    if (severity === vscode.DiagnosticSeverity.Information) {
      return "Info";
    }

    return "Hint";
  }

  private inferRootCauseAndFix(message: string): { cause: string; fix: string } {
    const lower = message.toLowerCase();

    if (lower.includes("cannot find name") || lower.includes("is not defined") || lower.includes("undefined")) {
      return {
        cause: "A symbol is referenced before declaration or import",
        fix: "Declare, import, or rename the symbol consistently",
      };
    }

    if (lower.includes("type") && (lower.includes("assignable") || lower.includes("mismatch"))) {
      return {
        cause: "Value shape does not match expected type",
        fix: "Align variable or return types, or convert the value before assignment",
      };
    }

    if (lower.includes("expected") && (lower.includes(";") || lower.includes("token"))) {
      return {
        cause: "Syntax is incomplete near the parser boundary",
        fix: "Complete the statement delimiters and brackets around this line",
      };
    }

    if (lower.includes("indent") || lower.includes("unexpected indent")) {
      return {
        cause: "Block indentation is inconsistent",
        fix: "Normalize indentation for this block and keep one indentation style",
      };
    }

    if (lower.includes("unreachable")) {
      return {
        cause: "Control flow exits before this statement",
        fix: "Move code before return/throw or remove unreachable branch",
      };
    }

    return {
      cause: "Compiler or linter rule detected an issue",
      fix: "Review nearby declarations and syntax, then apply the suggested rule fix",
    };
  }
}
