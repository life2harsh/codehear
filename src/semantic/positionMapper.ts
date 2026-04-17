import * as vscode from "vscode";
import { PositionPoint } from "../types/semantic";

export const toTreeSitterPoint = (position: vscode.Position): PositionPoint => ({
  row: position.line,
  column: position.character,
});

export const toVscodePosition = (point: PositionPoint): vscode.Position =>
  new vscode.Position(point.row, point.column);

export const toVscodeRange = (start: PositionPoint, end: PositionPoint): vscode.Range =>
  new vscode.Range(toVscodePosition(start), toVscodePosition(end));
