import * as vscode from "vscode";
import type { Node, Point } from "web-tree-sitter";

export function toPoint(position: vscode.Position): Point {
  return {
    row: position.line,
    column: position.character
  };
}

export function toPosition(point: Point): vscode.Position {
  return new vscode.Position(point.row, point.column);
}

export function toRange(node: Node): vscode.Range {
  return new vscode.Range(toPosition(node.startPosition), toPosition(node.endPosition));
}
