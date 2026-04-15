import * as vscode from "vscode";
import type { Node, Tree } from "web-tree-sitter";
import { toPoint } from "../core/positions";
import { Reporter } from "../core/reporter";
import { ParserRegistry } from "./parser-registry";

interface Session {
  version: number;
  tree: Tree;
  languageId: string;
}

export class SessionStore {
  private readonly sessions = new Map<string, Session>();

  public constructor(
    private readonly parser: ParserRegistry,
    private readonly reporter: Reporter
  ) {}

  public async getNode(document: vscode.TextDocument, position: vscode.Position): Promise<Node | null> {
    const session = await this.getSession(document);
    if (!session) {
      return null;
    }
    const point = toPoint(position);
    return session.tree.rootNode.namedDescendantForPosition(point) ?? session.tree.rootNode.descendantForPosition(point);
  }

  public delete(uri: string): void {
    const session = this.sessions.get(uri);
    if (!session) {
      return;
    }
    session.tree.delete();
    this.sessions.delete(uri);
  }

  public dispose(): void {
    for (const session of this.sessions.values()) {
      session.tree.delete();
    }
    this.sessions.clear();
  }

  private async getSession(document: vscode.TextDocument): Promise<Session | null> {
    const key = document.uri.toString();
    const current = this.sessions.get(key);
    if (current && current.version === document.version && current.languageId === document.languageId) {
      return current;
    }
    const parser = await this.parser.getParser(document.languageId);
    if (!parser) {
      this.delete(key);
      return null;
    }
    const tree = parser.parse(document.getText());
    if (!tree) {
      this.reporter.warn(`Parse returned null for ${document.uri.toString()} (${document.languageId})`);
      this.delete(key);
      return null;
    }
    if (current) {
      current.tree.delete();
    }
    const next: Session = {
      version: document.version,
      tree,
      languageId: document.languageId
    };
    this.sessions.set(key, next);
    this.reporter.info(`Parsed ${document.languageId} document version ${document.version}`);
    return next;
  }
}
