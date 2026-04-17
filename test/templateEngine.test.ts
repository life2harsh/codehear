import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { TemplateEngine } from "../src/narration/templateEngine";
import { NarrationProfilesConfig, NarrationTemplateConfig } from "../src/config/types";
import { NarrationRequest } from "../src/types/semantic";

const templates: NarrationTemplateConfig = {
  templates: {
    function: "Function {{name}} taking {{argCount}} arguments.",
    unknown: "Code element {{nodeType}}.",
  },
  suffixTemplates: {
    parent: "Inside {{parentCategory}} {{parentName}}.",
    sibling: "Item {{siblingIndex}} of {{siblingCount}}.",
    range: "Span {{lineSpan}} lines.",
    scope: "Scope {{scopePath}}.",
    detail: "{{detail}}",
    location: "Line {{cursorLine}}, column {{cursorColumn}}.",
    unsupported: "Unsupported {{languageId}}",
    empty: "Document is empty.",
    tooLarge: "Too large.",
  },
};

const profiles: NarrationProfilesConfig = {
  profiles: {
    concise: { includeParent: true, includeSibling: false, includeRange: false },
    balanced: { includeParent: true, includeSibling: true, includeRange: true },
    verbose: { includeParent: true, includeSibling: true, includeRange: true },
  },
  languageOverlays: {
    python: { append: "Indentation-aware context active." },
  },
};

describe("TemplateEngine", () => {
  it("renders context with profile suffixes", () => {
    const engine = new TemplateEngine(templates, profiles);

    const request: NarrationRequest = {
      action: "describe",
      context: {
        languageId: "python",
        category: "function",
        nodeType: "function_definition",
        leafType: "identifier",
        leafSnippet: "\"calculate_total\"",
        name: "calculate_total",
        argCount: 2,
        parentCategory: "class",
        parentName: "InvoiceService",
        scopePath: "class InvoiceService",
        detail: "Inside argument 1 of 2.",
        siblingIndex: 2,
        siblingCount: 5,
        lineSpan: 14,
        cursorLine: 8,
        cursorColumn: 17,
        range: new vscode.Range(new vscode.Position(0, 0), new vscode.Position(13, 1)),
        hasSyntaxError: false,
        profileAppendix: "Indentation-aware context active.",
        node: {} as never,
      },
    };

    const spoken = engine.render(request, "balanced", "Syntax incomplete", {
      includeCursorLocation: true,
      includeScopePath: true,
    });

    assert.match(spoken, /Function calculate_total taking 2 arguments/);
    assert.match(spoken, /Inside class InvoiceService/);
    assert.match(spoken, /Item 2 of 5/);
    assert.match(spoken, /Span 14 lines/);
    assert.match(spoken, /Scope class InvoiceService/);
    assert.match(spoken, /Inside argument 1 of 2/);
    assert.match(spoken, /Line 8, column 17/);
    assert.match(spoken, /Indentation-aware context active/);
  });

  it("uses fallback message when provided", () => {
    const engine = new TemplateEngine(templates, profiles);
    const spoken = engine.render({ action: "error", fallbackMessage: "Parser failed." }, "balanced", "Syntax incomplete", {
      includeCursorLocation: true,
      includeScopePath: true,
    });
    assert.equal(spoken, "Parser failed.");
  });
});
