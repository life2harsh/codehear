import { NodeAliasConfig } from "../config/types";
import { SemanticCategory } from "../types/semantic";

const HEURISTIC_PATTERNS: Array<{ match: RegExp; category: SemanticCategory }> = [
  { match: /function|lambda|closure/, category: "function" },
  { match: /method|constructor/, category: "method" },
  { match: /class|interface|enum/, category: "class" },
  { match: /call|invoke|new_expression|method_invocation/, category: "call" },
  { match: /for|while|loop|iteration|foreach/, category: "loop" },
  { match: /if|else|switch|case|conditional|match/, category: "conditional" },
  { match: /return/, category: "return" },
  { match: /assign|declar|init|variable/, category: "assignment" },
  { match: /param|argument/, category: "parameter_list" },
  { match: /import|include|using_directive/, category: "import" },
  { match: /block|compound_statement|suite/, category: "block" },
  { match: /program|module|translation_unit/, category: "module" },
  { match: /error|missing/, category: "error" },
];

export const normalizeNodeType = (nodeType: string): string => {
  if (!nodeType) {
    return "";
  }
  return nodeType.replace(/\s+/g, "").trim();
};

export class AliasResolver {
  public constructor(private readonly aliases: NodeAliasConfig) {}

  public resolve(aliasGroup: string, rawNodeType: string): SemanticCategory {
    const normalized = normalizeNodeType(rawNodeType);
    const lower = normalized.toLowerCase();

    const group = this.aliases[aliasGroup] ?? {};
    const direct = group[normalized] ?? group[lower];
    if (direct) {
      return this.normalizeCategory(direct);
    }

    for (const pattern of HEURISTIC_PATTERNS) {
      if (pattern.match.test(lower)) {
        return pattern.category;
      }
    }

    return "unknown";
  }

  private normalizeCategory(value: string): SemanticCategory {
    const normalized = value.toLowerCase() as SemanticCategory;
    if (
      normalized === "module" ||
      normalized === "function" ||
      normalized === "class" ||
      normalized === "method" ||
      normalized === "call" ||
      normalized === "loop" ||
      normalized === "conditional" ||
      normalized === "return" ||
      normalized === "assignment" ||
      normalized === "parameter_list" ||
      normalized === "import" ||
      normalized === "block" ||
      normalized === "error"
    ) {
      return normalized;
    }

    return "unknown";
  }
}
