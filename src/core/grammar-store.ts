import * as fs from "fs/promises";
import * as path from "path";
import * as vscode from "vscode";
import { createDefaultGrammar } from "./default-grammar";
import type { GrammarBook } from "./types";

export class GrammarStore {
  private book: GrammarBook = createDefaultGrammar();

  public constructor(private readonly context: vscode.ExtensionContext) {}

  public async load(): Promise<void> {
    const file = this.context.asAbsolutePath(path.join("resources", "grammar.json"));
    try {
      const raw = await fs.readFile(file, "utf8");
      this.book = JSON.parse(raw) as GrammarBook;
    } catch {
      this.book = createDefaultGrammar();
    }
  }

  public get(): GrammarBook {
    return this.book;
  }
}
