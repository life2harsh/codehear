import { NarrationProfilesConfig, NarrationTemplateConfig, VerbosityProfileName } from "../config/types";
import { NarrationRequest, SemanticContext } from "../types/semantic";

interface RenderOptions {
  includeCursorLocation: boolean;
  includeScopePath: boolean;
}

const replaceTokens = (template: string, values: Record<string, string | number | undefined>): string =>
  template.replace(/{{(.*?)}}/g, (_match, token) => {
    const key = String(token).trim();
    const value = values[key];
    if (value === undefined || value === null || value === "") {
      return "";
    }
    return String(value);
  });

const sanitizeSentence = (text: string): string =>
  text
    .replace(/\s+/g, " ")
    .replace(/\s+\./g, ".")
    .trim();

const normalizeProfileName = (profileName: VerbosityProfileName): "concise" | "balanced" | "verbose" => {
  if (profileName === "minimal" || profileName === "concise") {
    return "concise";
  }

  if (profileName === "standard" || profileName === "balanced") {
    return "balanced";
  }

  return "verbose";
};

export class TemplateEngine {
  public constructor(
    private readonly templates: NarrationTemplateConfig,
    private readonly profiles: NarrationProfilesConfig,
  ) {}

  public render(
    request: NarrationRequest,
    profileName: VerbosityProfileName,
    syntaxIncompletePhrase: string,
    options: RenderOptions,
  ): string {
    if (request.fallbackMessage) {
      return request.fallbackMessage;
    }

    const context = request.context;
    if (!context) {
      return "No structural context available.";
    }

    const primaryTemplate =
      this.templates.templates[context.category] ?? this.templates.templates.unknown ?? "Code element {{nodeType}}.";

    const parts: string[] = [];

    const normalizedProfileName = normalizeProfileName(profileName);
    if (normalizedProfileName === "concise") {
      parts.push(this.renderConciseLocationPrefix(context));
    } else {
      parts.push(this.renderLocationPrefix(context));
    }

    parts.push(this.renderPrimary(primaryTemplate, context, syntaxIncompletePhrase));

    const profile =
      this.profiles.profiles[normalizedProfileName] ??
      this.profiles.profiles.standard ??
      this.profiles.profiles.balanced ??
      this.profiles.profiles.concise ?? {
        includeParent: true,
        includeSibling: false,
        includeRange: false,
      };

    if (profile.includeParent && context.parentCategory) {
      const parentTemplate = this.templates.suffixTemplates.parent;
      if (parentTemplate) {
        parts.push(
          replaceTokens(parentTemplate, {
            parentCategory: context.parentCategory,
            parentName: context.parentName || "current scope",
          }),
        );
      }
    }

    if (profile.includeSibling && context.siblingIndex !== undefined && context.siblingCount !== undefined) {
      const siblingTemplate = this.templates.suffixTemplates.sibling;
      if (siblingTemplate) {
        parts.push(
          replaceTokens(siblingTemplate, {
            siblingIndex: context.siblingIndex,
            siblingCount: context.siblingCount,
          }),
        );
      }
    }

    if (profile.includeRange && context.lineSpan !== undefined) {
      const rangeTemplate = this.templates.suffixTemplates.range;
      if (rangeTemplate) {
        parts.push(replaceTokens(rangeTemplate, { lineSpan: context.lineSpan }));
      }
    }

    if (options.includeScopePath && context.scopePath) {
      const scopeTemplate = this.templates.suffixTemplates.scope ?? "Scope {{scopePath}}.";
      parts.push(replaceTokens(scopeTemplate, { scopePath: context.scopePath }));
    }

    if (context.detail) {
      const detailTemplate = this.templates.suffixTemplates.detail ?? "{{detail}}";
      parts.push(replaceTokens(detailTemplate, { detail: context.detail }));
    }

    if (options.includeCursorLocation && normalizedProfileName !== "concise") {
      const locationTemplate =
        this.templates.suffixTemplates.location ?? "Line {{cursorLine}}, column {{cursorColumn}}.";
      parts.push(
        replaceTokens(locationTemplate, {
          cursorLine: context.cursorLine,
          cursorColumn: context.cursorColumn,
        }),
      );
    }

    if (context.profileAppendix) {
      parts.push(context.profileAppendix);
    }

    return sanitizeSentence(parts.filter(Boolean).join(" "));
  }

  private renderLocationPrefix(context: SemanticContext): string {
    const scope =
      context.scopePath ??
      (context.parentCategory ? `${context.parentCategory} ${context.parentName ?? "current scope"}` : "current scope");

    return sanitizeSentence(`Inside ${scope}, line ${context.cursorLine}, in ${context.category} ${context.name}.`);
  }

  private renderConciseLocationPrefix(context: SemanticContext): string {
    return sanitizeSentence(`Line ${context.cursorLine}, ${context.category} ${context.name}.`);
  }

  private renderPrimary(template: string, context: SemanticContext, syntaxIncompletePhrase: string): string {
    return replaceTokens(template, {
      name: context.name,
      argCount: context.argCount ?? 0,
      nodeType: context.nodeType,
      syntaxIncompletePhrase,
    });
  }
}
