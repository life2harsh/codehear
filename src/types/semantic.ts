import * as vscode from "vscode";
import { Node, Tree } from "web-tree-sitter";

export type SemanticCategory =
  | "module"
  | "function"
  | "class"
  | "method"
  | "call"
  | "loop"
  | "conditional"
  | "return"
  | "assignment"
  | "parameter_list"
  | "import"
  | "block"
  | "error"
  | "unknown";

export type ParseStatus =
  | "ok"
  | "unsupported-language"
  | "parser-init-failed"
  | "empty-document"
  | "file-too-large"
  | "parser-unavailable";

export interface ParseError {
  code: ParseStatus;
  message: string;
}

export interface ParseContext {
  status: ParseStatus;
  languageId: string;
  tree?: Tree;
  rootNode?: Node;
  error?: ParseError;
}

export interface SemanticContext {
  languageId: string;
  category: SemanticCategory;
  nodeType: string;
  leafType: string;
  leafSnippet?: string;
  name: string;
  argCount?: number;
  parentCategory?: SemanticCategory;
  parentName?: string;
  scopePath?: string;
  detail?: string;
  siblingIndex?: number;
  siblingCount?: number;
  lineSpan?: number;
  cursorLine: number;
  cursorColumn: number;
  range: vscode.Range;
  hasSyntaxError: boolean;
  profileAppendix?: string;
  node: Node;
}

export type NarrationAction = "cursor" | "move" | "select" | "describe" | "error" | "unsupported";

export type EarconOverride = "tick" | "pop" | "swoosh";

export interface NarrationRequest {
  action: NarrationAction;
  context?: SemanticContext;
  fallbackMessage?: string;
  dedupeKey?: string;
  forceSpeak?: boolean;
  earconOverride?: EarconOverride;
}

export interface PositionPoint {
  row: number;
  column: number;
}
