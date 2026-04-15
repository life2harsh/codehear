import * as vscode from "vscode";
import type { Node } from "web-tree-sitter";
import type { SpokenText } from "../core/types";

export class IntentService {
  public async summarize(editor: vscode.TextEditor, node: Node, base: SpokenText): Promise<SpokenText> {
    const cfg = vscode.workspace.getConfiguration("codeHear");
    const enabled = cfg.get<boolean>("enableIntentSummary", false);
    const lines = Math.max(1, node.endPosition.row - node.startPosition.row + 1);
    if (!enabled) {
      return {
        text: `${base.text}. Intent summaries are scaffolded but not wired yet. Current block spans ${lines} lines.`,
        cue: "tick"
      };
    }
    const range = new vscode.Range(
      new vscode.Position(node.startPosition.row, node.startPosition.column),
      new vscode.Position(node.endPosition.row, node.endPosition.column)
    );
    const text = editor.document.getText(range).replace(/\s+/g, " ").trim().slice(0, 180);
    const snippet = text ? `Snippet: ${text}.` : "No text available for this block.";
    return {
      text: `${base.text}. Local intent model hook is ready. ${lines} lines in focus. ${snippet}`,
      cue: "pop"
    };
  }
}
