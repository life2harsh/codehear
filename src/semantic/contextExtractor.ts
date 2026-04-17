import * as vscode from "vscode";
import { Node } from "web-tree-sitter";
import { LanguageConfig, NarrationProfilesConfig } from "../config/types";
import { toTreeSitterPoint, toVscodeRange } from "./positionMapper";
import { AliasResolver } from "./aliasResolver";
import { ParseContext, SemanticCategory, SemanticContext } from "../types/semantic";

const fallbackName = (category: SemanticCategory): string => {
  if (category === "function" || category === "method" || category === "class") {
    return "anonymous";
  }
  return "current";
};

const cleanText = (value: string): string => value.replace(/\s+/g, " ").trim();

const truncateForSpeech = (value: string, maxLength: number): string => {
  const normalized = cleanText(value);
  if (!normalized) {
    return "";
  }

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, Math.max(0, maxLength - 3))}...`;
};

interface SiblingData {
  index: number;
  count: number;
}

interface ContainerSlot {
  index: number;
  count: number;
  label: string;
}

export class ContextExtractor {
  public constructor(
    private readonly aliasResolver: AliasResolver,
    private readonly profiles: NarrationProfilesConfig,
  ) {}

  public extract(
    parseContext: ParseContext,
    document: vscode.TextDocument,
    cursorPosition: vscode.Position,
    languageConfig: LanguageConfig,
  ): SemanticContext | undefined {
    if (parseContext.status !== "ok" || !parseContext.rootNode) {
      return undefined;
    }

    const point = toTreeSitterPoint(cursorPosition);
    const leaf =
      parseContext.rootNode.namedDescendantForPosition(point, point) ??
      parseContext.rootNode.descendantForPosition(point, point) ??
      parseContext.rootNode;

    const node = this.pickNarrationNode(leaf, languageConfig.aliasGroup);
    if (!node) {
      return undefined;
    }

    const category = this.aliasResolver.resolve(languageConfig.aliasGroup, node.type);
    const name = this.extractName(node, category);
    const argCount = this.extractArgCount(node);
    const parent = node.parent;
    const parentCategory = parent ? this.aliasResolver.resolve(languageConfig.aliasGroup, parent.type) : undefined;
    const parentName = parent ? this.extractName(parent, parentCategory ?? "unknown") : undefined;
    const siblingData = this.computeSiblingData(node, parent);
    const lineSpan = node.endPosition.row - node.startPosition.row + 1;
    const hasSyntaxError = node.type === "ERROR" || node.hasError;
    const overlay = this.profiles.languageOverlays[document.languageId];
    const leafSnippet = this.extractLeafSnippet(leaf);

    return {
      languageId: document.languageId,
      category: hasSyntaxError ? "error" : category,
      nodeType: node.type,
      leafType: leaf.type,
      leafSnippet,
      name: name || fallbackName(category),
      argCount,
      parentCategory,
      parentName,
      scopePath: this.buildScopePath(node, languageConfig.aliasGroup),
      detail: this.buildDynamicDetail(node, leaf, category),
      siblingIndex: siblingData?.index,
      siblingCount: siblingData?.count,
      lineSpan,
      cursorLine: cursorPosition.line + 1,
      cursorColumn: cursorPosition.character + 1,
      range: toVscodeRange(node.startPosition, node.endPosition),
      hasSyntaxError,
      profileAppendix: overlay?.append,
      node,
    };
  }

  private pickNarrationNode(start: Node, aliasGroup: string): Node | undefined {
    let cursor: Node | null = start;

    while (cursor) {
      if (cursor.isNamed) {
        const category = this.aliasResolver.resolve(aliasGroup, cursor.type);
        if (category !== "unknown") {
          return cursor;
        }
      }
      cursor = cursor.parent;
    }

    return start.isNamed ? start : start.parent ?? undefined;
  }

  private extractName(node: Node, category: SemanticCategory): string {
    const explicitNameNode = node.childForFieldName("name");
    if (explicitNameNode) {
      return cleanText(explicitNameNode.text);
    }

    if (category === "call") {
      const callable = node.childForFieldName("function") ?? node.namedChild(0);
      if (callable) {
        return truncateForSpeech(callable.text, 80);
      }
    }

    if (category === "module") {
      return "root";
    }

    return fallbackName(category);
  }

  private extractArgCount(node: Node): number | undefined {
    const argsNode =
      node.childForFieldName("parameters") ??
      node.childForFieldName("arguments") ??
      this.findFirstNamedChildByType(node, [
        "parameters",
        "formal_parameters",
        "parameter_list",
        "argument_list",
        "arguments",
      ]);

    if (!argsNode) {
      return undefined;
    }

    return argsNode.namedChildCount;
  }

  private findFirstNamedChildByType(node: Node, types: string[]): Node | undefined {
    for (let i = 0; i < node.namedChildCount; i += 1) {
      const child = node.namedChild(i);
      if (child && types.includes(child.type)) {
        return child;
      }
    }

    return undefined;
  }

  private computeSiblingData(node: Node, parent: Node | null): SiblingData | undefined {
    if (!parent) {
      return undefined;
    }

    const siblings: Node[] = [];
    for (let i = 0; i < parent.namedChildCount; i += 1) {
      const sibling = parent.namedChild(i);
      if (sibling) {
        siblings.push(sibling);
      }
    }

    if (!siblings.length) {
      return undefined;
    }

    const index = siblings.findIndex((candidate) => candidate.id === node.id);
    if (index < 0) {
      return undefined;
    }

    return {
      index: index + 1,
      count: siblings.length,
    };
  }

  private extractLeafSnippet(leaf: Node): string | undefined {
    const snippet = truncateForSpeech(leaf.text, 42);
    if (!snippet) {
      return undefined;
    }

    return `"${snippet}"`;
  }

  private buildScopePath(node: Node, aliasGroup: string): string | undefined {
    const parts: string[] = [];
    let cursor: Node | null = node.parent;

    while (cursor && parts.length < 4) {
      const category = this.aliasResolver.resolve(aliasGroup, cursor.type);
      if (category !== "unknown" && category !== "block" && category !== "parameter_list") {
        const name = this.extractName(cursor, category);
        const named = name && name !== "current" && name !== "anonymous" ? `${category} ${name}` : category;
        parts.unshift(named);
      }
      cursor = cursor.parent;
    }

    return parts.length ? parts.join(" > ") : undefined;
  }

  private buildDynamicDetail(node: Node, leaf: Node, category: SemanticCategory): string | undefined {
    const details: string[] = [];

    if (leaf.id !== node.id && leaf.isNamed) {
      const snippet = this.extractLeafSnippet(leaf);
      details.push(snippet ? `On ${leaf.type} ${snippet}.` : `On ${leaf.type}.`);
    }

    const containerSlot = this.findContainerSlot(node, leaf);
    if (containerSlot) {
      details.push(`Inside ${containerSlot.label} ${containerSlot.index} of ${containerSlot.count}.`);
    }

    const categoryHint = this.buildCategoryHint(node, category);
    if (categoryHint) {
      details.push(categoryHint);
    }

    return details.length ? details.join(" ") : undefined;
  }

  private findContainerSlot(boundaryNode: Node, leaf: Node): ContainerSlot | undefined {
    let cursor: Node | null = leaf;

    while (cursor && cursor.id !== boundaryNode.id) {
      if (this.isContainerNode(cursor.type)) {
        const slot = this.resolveContainerSlot(cursor, leaf);
        if (slot) {
          return slot;
        }
      }
      cursor = cursor.parent;
    }

    return undefined;
  }

  private isContainerNode(nodeType: string): boolean {
    return /(arguments?|parameter|array|list|tuple)/i.test(nodeType);
  }

  private resolveContainerSlot(container: Node, leaf: Node): ContainerSlot | undefined {
    if (container.namedChildCount === 0) {
      return undefined;
    }

    for (let i = 0; i < container.namedChildCount; i += 1) {
      const child = container.namedChild(i);
      if (!child) {
        continue;
      }

      const containsLeaf = child.startIndex <= leaf.startIndex && child.endIndex >= leaf.endIndex;
      if (containsLeaf) {
        let label = "item";
        if (/argument/i.test(container.type)) {
          label = "argument";
        } else if (/parameter/i.test(container.type)) {
          label = "parameter";
        }

        return {
          index: i + 1,
          count: container.namedChildCount,
          label,
        };
      }
    }

    return undefined;
  }

  private buildCategoryHint(node: Node, category: SemanticCategory): string | undefined {
    if (category === "conditional" || category === "loop") {
      const conditionNode =
        node.childForFieldName("condition") ??
        node.childForFieldName("test") ??
        node.childForFieldName("predicate");

      if (conditionNode) {
        return `Condition ${truncateForSpeech(conditionNode.text, 70)}.`;
      }
    }

    if (category === "assignment") {
      const left = node.childForFieldName("left") ?? node.namedChild(0);
      if (left) {
        return `Target ${truncateForSpeech(left.text, 60)}.`;
      }
    }

    if (category === "import") {
      return `Import ${truncateForSpeech(node.text, 70)}.`;
    }

    return undefined;
  }
}
