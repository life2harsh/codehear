import * as vscode from "vscode";
import { CodeHearSettings } from "../config/types";
import { SemanticContextService } from "../semantic/semanticContextService";

const VARIABLE_MUTATION_REGEX = /\b([A-Za-z_][A-Za-z0-9_]*)\s*(?:\+\+|--|[+\-*/%]?=)/g;

const compact = (value: string): string => value.replace(/\s+/g, " ").trim();

export class DebugCopilotService {
  public constructor(private readonly semanticService: SemanticContextService) {}

  public async explainCurrentStackFrame(): Promise<string> {
    const stackItem = vscode.debug.activeStackItem as unknown as
      | {
          name?: string;
          source?: { name?: string; path?: string };
          range?: vscode.Range;
          threadId?: number;
        }
      | undefined;

    if (!stackItem?.name) {
      return "No active debug stack frame detected. Start debugging and pause at a breakpoint first.";
    }

    const sourceName = stackItem.source?.name ?? stackItem.source?.path ?? "current source";
    const line = stackItem.range ? stackItem.range.start.line + 1 : undefined;

    return line
      ? `Current stack frame is ${stackItem.name} in ${sourceName} at line ${line}.`
      : `Current stack frame is ${stackItem.name} in ${sourceName}.`;
  }

  public async summarizeVariableChanges(
    editor: vscode.TextEditor,
    position: vscode.Position,
    settings: CodeHearSettings,
  ): Promise<string> {
    const resolution = await this.semanticService.resolveAtPosition(editor, position, settings);
    if (!resolution.context) {
      return "Unable to resolve current function scope for variable change summary.";
    }

    const range = resolution.context.range;
    const counts = new Map<string, number>();
    let totalMutations = 0;

    for (let lineNumber = range.start.line; lineNumber <= range.end.line; lineNumber += 1) {
      const lineText = editor.document.lineAt(lineNumber).text;
      VARIABLE_MUTATION_REGEX.lastIndex = 0;

      let match = VARIABLE_MUTATION_REGEX.exec(lineText);
      while (match) {
        const variable = match[1];
        counts.set(variable, (counts.get(variable) ?? 0) + 1);
        totalMutations += 1;
        match = VARIABLE_MUTATION_REGEX.exec(lineText);
      }
    }

    if (!counts.size) {
      return "No obvious variable mutations were found in the current scope.";
    }

    const top = [...counts.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 5)
      .map(([name, count]) => `${name} x${count}`)
      .join(", ");

    return `Variable change summary: ${totalMutations} mutations in this scope. Most changed: ${top}.`;
  }

  public async suggestNextBreakpoint(
    editor: vscode.TextEditor,
    position: vscode.Position,
    settings: CodeHearSettings,
  ): Promise<string> {
    const resolution = await this.semanticService.resolveAtPosition(editor, position, settings);
    if (!resolution.context) {
      return "Could not resolve nearby structure to suggest a breakpoint.";
    }

    const range = resolution.context.range;
    const startLine = Math.max(position.line + 1, range.start.line);
    const heuristic = /(if\s*\(|catch\b|throw\b|return\b|await\b|switch\s*\(|for\s*\(|while\s*\()/;

    for (let line = startLine; line <= range.end.line; line += 1) {
      const text = editor.document.lineAt(line).text;
      if (heuristic.test(text)) {
        return `Suggested next breakpoint at line ${line + 1}, near ${compact(text).slice(0, 80)}.`;
      }
    }

    return `Suggested next breakpoint at function entry line ${range.start.line + 1} or exit line ${range.end.line + 1}.`;
  }

  public async buildCallStackBreadcrumb(): Promise<string> {
    const stackItem = vscode.debug.activeStackItem as unknown as { threadId?: number } | undefined;
    const session = vscode.debug.activeDebugSession;

    if (!session || !stackItem || typeof stackItem.threadId !== "number") {
      return "No active debug call stack available for breadcrumb narration.";
    }

    try {
      const response = await session.customRequest("stackTrace", {
        threadId: stackItem.threadId,
        startFrame: 0,
        levels: 6,
      });

      const frames = Array.isArray(response?.stackFrames) ? response.stackFrames : [];
      if (!frames.length) {
        return "Call stack breadcrumb is empty at this breakpoint.";
      }

      const names = frames
        .map((frame: unknown) => {
          const candidate = frame as { name?: string };
          return candidate.name?.trim() || "frame";
        })
        .slice(0, 6);

      return `Call stack breadcrumb: ${names.join(" -> ")}.`;
    } catch {
      return "Debug adapter does not expose stack trace details for breadcrumb narration.";
    }
  }
}
