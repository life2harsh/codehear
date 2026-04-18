import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { SelectionNarrationPipeline } from "../src/pipeline/selectionNarrationPipeline";
import { NarrationTemplateConfig } from "../src/config/types";
import { Logger } from "../src/diagnostics/logger";
import { createTestSettings } from "./helpers/testSettings";

const templates: NarrationTemplateConfig = {
  templates: {
    function: "Function {{name}}.",
    unknown: "Element {{nodeType}}.",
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

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("SelectionNarrationPipeline coexistence behavior", () => {
  it("suppresses auto narration in push-to-talk mode", async () => {
    const spoken: string[] = [];

    const pipeline = new SelectionNarrationPipeline(
      {
        resolveAtPosition: async () => ({
          parseContext: { status: "ok", languageId: "typescript" },
          context: undefined,
        }),
      } as never,
      {
        narrate: async (request: { fallbackMessage?: string }) => {
          if (request.fallbackMessage) {
            spoken.push(request.fallbackMessage);
          }
          return request.fallbackMessage ?? "";
        },
      } as never,
      templates,
      () => createTestSettings({ debounceMs: 10, quickMoveDebounceMs: 10, pushToTalkMode: true }),
      new Logger(),
    );

    const selection = new vscode.Selection(new vscode.Position(0, 0), new vscode.Position(0, 0));
    pipeline.onSelectionChange({
      textEditor: {
        document: {
          uri: vscode.Uri.parse("file:///tmp/demo.ts"),
        },
      },
      selections: [selection],
    } as never);

    await wait(30);
    pipeline.dispose();

    assert.equal(spoken.length, 0);
  });

  it("suppresses auto narration in strict coexistence mode", async () => {
    let resolveCount = 0;

    const pipeline = new SelectionNarrationPipeline(
      {
        resolveAtPosition: async () => {
          resolveCount += 1;
          return {
            parseContext: { status: "ok", languageId: "typescript" },
            context: undefined,
          };
        },
      } as never,
      {
        narrate: async () => "",
      } as never,
      templates,
      () =>
        createTestSettings({
          debounceMs: 10,
          quickMoveDebounceMs: 10,
          pushToTalkMode: false,
          screenReaderCoexistenceMode: "strict",
        }),
      new Logger(),
    );

    const selection = new vscode.Selection(new vscode.Position(0, 0), new vscode.Position(0, 0));
    pipeline.onSelectionChange({
      textEditor: {
        document: {
          uri: vscode.Uri.parse("file:///tmp/demo.ts"),
        },
      },
      selections: [selection],
    } as never);

    await wait(30);
    pipeline.dispose();

    assert.equal(resolveCount, 0);
  });
});
