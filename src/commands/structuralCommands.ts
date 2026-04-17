import * as vscode from "vscode";
import { Node } from "web-tree-sitter";
import { CodeHearSettings, NarrationTemplateConfig } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { buildParseFallbackMessage } from "../narration/fallbackMessageBuilder";
import { NarrationService } from "../narration/narrationService";
import { toVscodePosition } from "../semantic/positionMapper";
import { SemanticContextService } from "../semantic/semanticContextService";
import { findSibling } from "./navigationHelpers";

export class StructuralCommands {
  public constructor(
    private readonly semanticService: SemanticContextService,
    private readonly narrationService: NarrationService,
    private readonly templates: NarrationTemplateConfig,
    private readonly settingsProvider: () => CodeHearSettings,
    private readonly logger: Logger,
  ) {}

  public register(context: vscode.ExtensionContext): void {
    context.subscriptions.push(
      vscode.commands.registerCommand("codeHear.moveParent", async () => this.moveParent()),
      vscode.commands.registerCommand("codeHear.moveNextSibling", async () => this.moveSibling("next")),
      vscode.commands.registerCommand("codeHear.movePreviousSibling", async () => this.moveSibling("previous")),
      vscode.commands.registerCommand("codeHear.selectCurrentBlock", async () => this.selectCurrentBlock()),
      vscode.commands.registerCommand("codeHear.describeCurrentContext", async () => this.describeCurrentContext()),
    );
  }

  private async moveParent(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: buildParseFallbackMessage(resolution.parseContext, this.templates),
        },
        settings,
      );
      return;
    }

    const parent = resolution.context.node.parent;
    if (!parent) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "Already at root node." }, settings);
      return;
    }

    await this.moveToNode(editor, parent, settings);
  }

  private async moveSibling(direction: "next" | "previous"): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: buildParseFallbackMessage(resolution.parseContext, this.templates),
        },
        settings,
      );
      return;
    }

    const sibling = findSibling(resolution.context.node, direction);
    if (!sibling) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: direction === "next" ? "No next sibling." : "No previous sibling.",
        },
        settings,
      );
      return;
    }

    await this.moveToNode(editor, sibling, settings);
  }

  private async selectCurrentBlock(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: buildParseFallbackMessage(resolution.parseContext, this.templates),
        },
        settings,
      );
      return;
    }

    const range = resolution.context.range;
    editor.selection = new vscode.Selection(range.start, range.end);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);

    const lines = resolution.context.lineSpan ?? 1;
    const spokenLabel = `Selected entire ${resolution.context.category} block ${resolution.context.name}, ${lines} lines.`;
    await this.narrationService.narrate({ action: "select", fallbackMessage: spokenLabel }, settings);
  }

  private async describeCurrentContext(): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    const settings = this.settingsProvider();

    if (!editor) {
      await this.narrationService.narrate({ action: "error", fallbackMessage: "No active editor." }, settings);
      return;
    }

    const resolution = await this.semanticService.resolveAtPosition(editor, editor.selection.active, settings);
    if (!resolution.context) {
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: buildParseFallbackMessage(resolution.parseContext, this.templates),
        },
        settings,
      );
      return;
    }

    await this.narrationService.narrate({ action: "describe", context: resolution.context }, settings);
  }

  private async moveToNode(editor: vscode.TextEditor, node: Node, settings: CodeHearSettings): Promise<void> {
    const nextPosition = toVscodePosition(node.startPosition);
    editor.selection = new vscode.Selection(nextPosition, nextPosition);
    editor.revealRange(new vscode.Range(nextPosition, nextPosition), vscode.TextEditorRevealType.InCenterIfOutsideViewport);

    const resolution = await this.semanticService.resolveAtPosition(editor, nextPosition, settings);
    if (resolution.context) {
      await this.narrationService.narrate({ action: "move", context: resolution.context }, settings);
    } else {
      this.logger.warn("Movement completed but semantic context could not be resolved.");
      await this.narrationService.narrate(
        {
          action: "error",
          fallbackMessage: buildParseFallbackMessage(resolution.parseContext, this.templates),
        },
        settings,
      );
    }
  }
}
