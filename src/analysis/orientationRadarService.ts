import { Node } from "web-tree-sitter";
import { AliasResolver } from "../semantic/aliasResolver";
import { SemanticCategory } from "../types/semantic";

const truncate = (value: string, max = 48): string => {
  const cleaned = value.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "";
  }

  if (cleaned.length <= max) {
    return cleaned;
  }

  return `${cleaned.slice(0, Math.max(0, max - 3))}...`;
};

const safeName = (category: SemanticCategory): string => {
  if (category === "function" || category === "method" || category === "class") {
    return "anonymous";
  }

  if (category === "module") {
    return "root";
  }

  return "current";
};

export interface OrientationSummary {
  classes: number;
  functions: number;
  loops: number;
  diagnostics: number;
  maxDepth: number;
  currentSection: string;
  topLandmarks: string[];
}

export class OrientationRadarService {
  public constructor(private readonly aliasResolver: AliasResolver) {}

  public buildOrientationSummary(
    root: Node,
    aliasGroup: string,
    currentNode: Node,
    diagnosticsCount: number,
  ): OrientationSummary {
    let classes = 0;
    let functions = 0;
    let loops = 0;
    let maxDepth = 0;

    const stack: Array<{ node: Node; depth: number }> = [{ node: root, depth: 1 }];
    while (stack.length) {
      const current = stack.pop();
      if (!current) {
        continue;
      }

      const category = this.aliasResolver.resolve(aliasGroup, current.node.type);
      if (category === "class") {
        classes += 1;
      } else if (category === "function" || category === "method") {
        functions += 1;
      } else if (category === "loop") {
        loops += 1;
      }

      maxDepth = Math.max(maxDepth, current.depth);

      for (let i = current.node.namedChildCount - 1; i >= 0; i -= 1) {
        const child = current.node.namedChild(i);
        if (child) {
          stack.push({ node: child, depth: current.depth + 1 });
        }
      }
    }

    return {
      classes,
      functions,
      loops,
      diagnostics: diagnosticsCount,
      maxDepth,
      currentSection: this.getCurrentSection(currentNode, aliasGroup),
      topLandmarks: this.getTopLandmarks(root, aliasGroup),
    };
  }

  public formatOrientation(summary: OrientationSummary): string {
    const landmarks = summary.topLandmarks.length
      ? `Top landmarks: ${summary.topLandmarks.join(". ")}.`
      : "No top-level landmarks detected.";

    return [
      `File orientation summary. Classes ${summary.classes}, functions ${summary.functions}, loops ${summary.loops}.`,
      `Diagnostics ${summary.diagnostics}. Current section ${summary.currentSection}.`,
      landmarks,
    ].join(" ");
  }

  public formatRadar(summary: OrientationSummary): string {
    return [
      `Audio radar. Classes ${summary.classes}. Functions ${summary.functions}. Loops ${summary.loops}.`,
      `Diagnostics ${summary.diagnostics}. Max nesting depth ${summary.maxDepth}.`,
      `Current section ${summary.currentSection}.`,
    ].join(" ");
  }

  public buildBreadcrumbPath(node: Node, aliasGroup: string): string {
    const parts: string[] = [];
    let cursor: Node | null = node;

    while (cursor) {
      if (cursor.isNamed) {
        parts.unshift(this.toNodeLabel(cursor, aliasGroup));
      }
      cursor = cursor.parent;
    }

    if (!parts.length) {
      return "No breadcrumb path available.";
    }

    return parts.join(" -> ");
  }

  public findFirstNamedChild(node: Node): Node | undefined {
    for (let i = 0; i < node.namedChildCount; i += 1) {
      const child = node.namedChild(i);
      if (child) {
        return child;
      }
    }

    return undefined;
  }

  public findNextNodeByCategory(
    root: Node,
    currentStartIndex: number,
    aliasGroup: string,
    categories: SemanticCategory[],
    includeSyntaxErrors: boolean,
  ): Node | undefined {
    const candidates: Node[] = [];

    const stack: Node[] = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node) {
        continue;
      }

      const category = this.aliasResolver.resolve(aliasGroup, node.type);
      const isErrorNode = node.type === "ERROR" || node.hasError;
      const categoryMatch = categories.includes(category);

      if ((categoryMatch || (includeSyntaxErrors && isErrorNode)) && node.startIndex > currentStartIndex) {
        candidates.push(node);
      }

      for (let i = node.namedChildCount - 1; i >= 0; i -= 1) {
        const child = node.namedChild(i);
        if (child) {
          stack.push(child);
        }
      }
    }

    if (!candidates.length) {
      return undefined;
    }

    candidates.sort((left, right) => left.startIndex - right.startIndex);
    return candidates[0];
  }

  public nearestValidAncestor(node: Node, aliasGroup: string): Node {
    let cursor: Node | null = node;

    while (cursor) {
      const category = this.aliasResolver.resolve(aliasGroup, cursor.type);
      if (category !== "unknown" && cursor.type !== "ERROR") {
        return cursor;
      }
      cursor = cursor.parent;
    }

    return node;
  }

  private getTopLandmarks(root: Node, aliasGroup: string): string[] {
    const landmarks: string[] = [];

    for (let i = 0; i < root.namedChildCount; i += 1) {
      const child = root.namedChild(i);
      if (!child) {
        continue;
      }

      const category = this.aliasResolver.resolve(aliasGroup, child.type);
      if (category === "class" || category === "function" || category === "method" || category === "import") {
        landmarks.push(this.toNodeLabel(child, aliasGroup));
      }

      if (landmarks.length >= 5) {
        break;
      }
    }

    return landmarks;
  }

  private getCurrentSection(node: Node, aliasGroup: string): string {
    let cursor: Node | null = node;

    while (cursor) {
      const category = this.aliasResolver.resolve(aliasGroup, cursor.type);
      if (
        category === "class" ||
        category === "function" ||
        category === "method" ||
        category === "loop" ||
        category === "conditional"
      ) {
        return this.toNodeLabel(cursor, aliasGroup);
      }
      cursor = cursor.parent;
    }

    return "module root";
  }

  private toNodeLabel(node: Node, aliasGroup: string): string {
    const category = this.aliasResolver.resolve(aliasGroup, node.type);
    const explicitNameNode = node.childForFieldName("name");
    const name = truncate(explicitNameNode?.text ?? safeName(category));

    if (category === "unknown") {
      return truncate(node.type);
    }

    if (category === "module") {
      return "module root";
    }

    return `${category} ${name}`;
  }
}
