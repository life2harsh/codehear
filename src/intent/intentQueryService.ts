import * as vscode from "vscode";
import { Node } from "web-tree-sitter";
import { AliasResolver } from "../semantic/aliasResolver";
import { SemanticCategory } from "../types/semantic";

const STOPWORDS = new Set([
  "where",
  "is",
  "the",
  "a",
  "an",
  "to",
  "in",
  "for",
  "of",
  "and",
  "or",
  "my",
  "show",
  "find",
  "me",
  "logic",
]);

const normalize = (value: string): string => value.toLowerCase().trim();

const compact = (value: string): string => value.replace(/\s+/g, " ").trim();

const truncate = (value: string, max = 72): string => {
  if (value.length <= max) {
    return value;
  }

  return `${value.slice(0, Math.max(0, max - 3))}...`;
};

export interface IntentQueryResult {
  label: string;
  description: string;
  detail: string;
  range: vscode.Range;
  score: number;
}

export class IntentQueryService {
  public constructor(private readonly aliasResolver: AliasResolver) {}

  public findMatches(
    query: string,
    root: Node,
    aliasGroup: string,
    document: vscode.TextDocument,
  ): IntentQueryResult[] {
    const keywords = this.toKeywords(query);
    if (!keywords.length) {
      return [];
    }

    const categoryHints = this.inferCategoryHints(query);
    const matches: IntentQueryResult[] = [];

    const stack: Node[] = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node) {
        continue;
      }

      if (node.isNamed) {
        const category = this.aliasResolver.resolve(aliasGroup, node.type);
        const source = normalize(node.text.slice(0, 800));
        const matchedTerms = keywords.filter((keyword) => source.includes(keyword));
        const hintBoost = categoryHints.includes(category) ? 2 : 0;
        const score = matchedTerms.length + hintBoost;

        if (score > 0) {
          const range = new vscode.Range(
            new vscode.Position(node.startPosition.row, node.startPosition.column),
            new vscode.Position(node.endPosition.row, node.endPosition.column),
          );
          const nameNode = node.childForFieldName("name");
          const name = nameNode ? truncate(compact(nameNode.text)) : truncate(compact(node.type));

          matches.push({
            label: `${category} ${name}`,
            description: `line ${range.start.line + 1}, score ${score}`,
            detail: truncate(compact(node.text), 140),
            range,
            score,
          });
        }
      }

      for (let i = node.namedChildCount - 1; i >= 0; i -= 1) {
        const child = node.namedChild(i);
        if (child) {
          stack.push(child);
        }
      }
    }

    if (matches.length < 5) {
      this.addLineLevelMatches(matches, keywords, document);
    }

    return matches
      .sort((left, right) => right.score - left.score || left.range.start.line - right.range.start.line)
      .slice(0, 12);
  }

  public buildRankingPrompt(query: string, candidates: IntentQueryResult[]): string {
    const lines = candidates.map((candidate, index) => `${index + 1}. ${candidate.label} | ${candidate.detail}`).join("\n");

    return [
      "You rank code locations for an accessibility navigation query.",
      "Return top 3 candidate numbers in descending order as comma-separated values only.",
      `Query: ${query}`,
      "Candidates:",
      lines,
    ].join("\n");
  }

  private toKeywords(query: string): string[] {
    return [...new Set(normalize(query).split(/[^a-z0-9_]+/).filter((token) => token && !STOPWORDS.has(token)))];
  }

  private inferCategoryHints(query: string): SemanticCategory[] {
    const lower = normalize(query);
    const hints: SemanticCategory[] = [];

    if (lower.includes("class")) {
      hints.push("class");
    }
    if (lower.includes("function") || lower.includes("method") || lower.includes("validate")) {
      hints.push("function", "method");
    }
    if (lower.includes("loop") || lower.includes("retry")) {
      hints.push("loop");
    }
    if (lower.includes("db") || lower.includes("write") || lower.includes("save")) {
      hints.push("call", "assignment");
    }
    if (lower.includes("error") || lower.includes("throw") || lower.includes("catch")) {
      hints.push("conditional", "call");
    }

    return hints;
  }

  private addLineLevelMatches(
    target: IntentQueryResult[],
    keywords: string[],
    document: vscode.TextDocument,
  ): void {
    for (let line = 0; line < document.lineCount; line += 1) {
      const text = document.lineAt(line).text;
      const normalized = normalize(text);
      const score = keywords.reduce((total, keyword) => (normalized.includes(keyword) ? total + 1 : total), 0);
      if (score === 0) {
        continue;
      }

      const range = new vscode.Range(new vscode.Position(line, 0), new vscode.Position(line, text.length));
      target.push({
        label: `line ${line + 1}`,
        description: `text match score ${score}`,
        detail: truncate(compact(text), 140),
        range,
        score,
      });

      if (target.length >= 20) {
        return;
      }
    }
  }
}
