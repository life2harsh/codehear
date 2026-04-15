import type { Node } from "web-tree-sitter";
import { GrammarStore } from "./grammar-store";
import type { CueName, GrammarBook, LanguagePack, SpokenText } from "./types";
import { resolveLanguageKey } from "../parser/languages";

export class NodeSpeaker {
  public constructor(private readonly grammar: GrammarStore) {}

  public describe(languageId: string, node: Node): SpokenText {
    const id = resolveLanguageKey(languageId);
    const key = this.resolveKey(id, node);
    const template = this.resolveTemplate(id, node, key);
    const data = this.buildData(node);
    const text = this.fill(template, data) || this.grammar.get().fallbacks.unknown;
    return {
      text,
      cue: this.pickCue(key, node)
    };
  }

  public describeSelection(languageId: string, node: Node): SpokenText {
    const base = this.describe(languageId, node);
    const lines = Math.max(1, node.endPosition.row - node.startPosition.row + 1);
    return {
      text: `Selected ${base.text.toLowerCase()}, ${lines} lines.`,
      cue: "swoosh"
    };
  }

  private resolveKey(languageId: string, node: Node): string {
    if (node.isError || node.type === "ERROR" || node.hasError) {
      return "error";
    }
    const pack = this.getPack(languageId);
    return pack.aliases?.[node.type] ?? node.type;
  }

  private resolveTemplate(languageId: string, node: Node, key: string): string {
    const book = this.grammar.get();
    const pack = this.getPack(languageId);
    if (key === "error") {
      return book.fallbacks.error;
    }
    return pack.templates?.[node.type] ?? pack.templates?.[key] ?? book.shared[key] ?? this.fill(book.fallbacks.default, {
      type: this.humanize(node.type)
    });
  }

  private buildData(node: Node): Record<string, string> {
    const params = node.childForFieldName("parameters") ?? node.childForFieldName("arguments");
    const args = params ? params.namedChildCount : 0;
    const count = node.namedChildCount;
    const lines = Math.max(1, node.endPosition.row - node.startPosition.row + 1);
    return {
      name: this.readName(node),
      args: String(args),
      count: String(count),
      lines: String(lines),
      type: this.humanize(node.type)
    };
  }

  private readName(node: Node): string {
    const direct = node.childForFieldName("name")?.text ?? node.childForFieldName("function")?.text ?? node.childForFieldName("label")?.text;
    if (direct) {
      return this.clean(direct);
    }
    const first = node.firstNamedChild?.text;
    if (first && first !== node.text) {
      return this.clean(first);
    }
    return "anonymous";
  }

  private clean(text: string): string {
    return text.replace(/\s+/g, " ").trim().slice(0, 80);
  }

  private fill(template: string, data: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (_, key: string) => data[key] ?? "");
  }

  private humanize(type: string): string {
    return type.replace(/_/g, " ").trim();
  }

  private pickCue(key: string, node: Node): CueName {
    if (node.isError || key === "error") {
      return "warn";
    }
    if (key === "function" || key === "method" || key === "class") {
      return "pop";
    }
    return "tick";
  }

  private getPack(languageId: string): LanguagePack {
    const book: GrammarBook = this.grammar.get();
    return book.languages[languageId] ?? {};
  }
}
