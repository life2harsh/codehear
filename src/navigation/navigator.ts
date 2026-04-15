import * as vscode from "vscode";
import type { Node } from "web-tree-sitter";
import { toPosition, toRange } from "../core/positions";

export class Navigator {
  public parent(node: Node): Node | null {
    return node.parent;
  }

  public next(node: Node): Node | null {
    return node.nextNamedSibling ?? node.nextSibling;
  }

  public previous(node: Node): Node | null {
    return node.previousNamedSibling ?? node.previousSibling;
  }

  public moveCursor(editor: vscode.TextEditor, node: Node): void {
    const pos = toPosition(node.startPosition);
    const range = new vscode.Range(pos, pos);
    editor.selection = new vscode.Selection(pos, pos);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }

  public selectNode(editor: vscode.TextEditor, node: Node): void {
    const range = toRange(node);
    editor.selection = new vscode.Selection(range.start, range.end);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }
}
