import * as vscode from "vscode";
import type { Node } from "web-tree-sitter";
import { IntentService } from "./ai/intent-service";
import { AudioEngine } from "./audio/audio-engine";
import { Debounce } from "./core/debounce";
import { NodeSpeaker } from "./core/node-speech";
import { GrammarStore } from "./core/grammar-store";
import { Reporter } from "./core/reporter";
import type { SpokenText } from "./core/types";
import { Navigator } from "./navigation/navigator";
import { ParserRegistry } from "./parser/parser-registry";
import { SessionStore } from "./parser/session-store";

type MoveKind = "parent" | "next" | "previous";

export class CodeHearApp {
  private readonly reporter: Reporter;
  private readonly grammar: GrammarStore;
  private readonly parser: ParserRegistry;
  private readonly sessions: SessionStore;
  private readonly audio: AudioEngine;
  private readonly speaker: NodeSpeaker;
  private readonly nav: Navigator;
  private readonly intent: IntentService;
  private readonly debounce = new Debounce();
  private skipSelection = 0;

  public constructor(private readonly context: vscode.ExtensionContext) {
    this.reporter = new Reporter();
    this.grammar = new GrammarStore(context);
    this.parser = new ParserRegistry(context, this.reporter);
    this.sessions = new SessionStore(this.parser, this.reporter);
    this.audio = new AudioEngine(context, this.reporter);
    this.speaker = new NodeSpeaker(this.grammar);
    this.nav = new Navigator();
    this.intent = new IntentService();
  }

  public async start(): Promise<void> {
    this.context.subscriptions.push(this.reporter);
    this.reporter.info("CodeHear starting");
    await this.grammar.load();
    await this.parser.init();
    this.registerEvents();
    this.registerCommands();
    this.reporter.info("CodeHear ready");
  }

  public async stop(): Promise<void> {
    this.debounce.dispose();
    this.sessions.dispose();
    this.parser.dispose();
    await this.audio.stop();
  }

  private registerEvents(): void {
    this.context.subscriptions.push(
      vscode.window.onDidChangeTextEditorSelection((event) => {
        void this.onSelection(event);
      }),
      vscode.workspace.onDidCloseTextDocument((doc) => {
        this.sessions.delete(doc.uri.toString());
      })
    );
  }

  private registerCommands(): void {
    this.context.subscriptions.push(
      vscode.commands.registerCommand("codeHear.describeNode", async () => {
        await this.describeActive(false);
      }),
      vscode.commands.registerCommand("codeHear.moveParent", async () => {
        await this.move("parent");
      }),
      vscode.commands.registerCommand("codeHear.moveNextSibling", async () => {
        await this.move("next");
      }),
      vscode.commands.registerCommand("codeHear.movePreviousSibling", async () => {
        await this.move("previous");
      }),
      vscode.commands.registerCommand("codeHear.selectNode", async () => {
        await this.selectNode();
      }),
      vscode.commands.registerCommand("codeHear.summarizeIntent", async () => {
        await this.summarizeIntent();
      })
    );
  }

  private async onSelection(event: vscode.TextEditorSelectionChangeEvent): Promise<void> {
    if (this.skipSelection > 0) {
      this.skipSelection -= 1;
      return;
    }
    const cfg = vscode.workspace.getConfiguration("codeHear");
    if (!cfg.get<boolean>("speakOnCursorStop", true)) {
      return;
    }
    if (!event.textEditor.selection.isEmpty) {
      return;
    }
    const delay = cfg.get<number>("debounceMs", 300);
    this.debounce.run(delay, async () => {
      await this.describeEditor(event.textEditor, true);
    });
  }

  private async describeActive(silent: boolean): Promise<void> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }
    await this.describeEditor(editor, silent);
  }

  private async describeEditor(editor: vscode.TextEditor, silent: boolean): Promise<void> {
    const node = await this.sessions.getNode(editor.document, editor.selection.active);
    if (!node) {
      if (!silent) {
        this.reporter.warn(`No node resolved for ${editor.document.languageId}`);
        await this.audio.announce(this.unavailable(editor.document.languageId));
      }
      return;
    }
    this.reporter.info(`Describing node ${node.type} in ${editor.document.languageId}`);
    await this.audio.announce(this.speaker.describe(editor.document.languageId, node));
  }

  private async move(kind: MoveKind): Promise<void> {
    const resolved = await this.resolveActiveNode(false);
    if (!resolved) {
      return;
    }
    const next = this.pickTarget(kind, resolved.node);
    if (!next) {
      this.reporter.warn(`No ${kind} node found from ${resolved.node.type}`);
      await this.audio.announce({
        text: `No ${kind} node found from here.`,
        cue: "warn"
      });
      return;
    }
    this.skipSelection += 1;
    this.nav.moveCursor(resolved.editor, next);
    this.reporter.info(`Moved ${kind} to ${next.type}`);
    await this.audio.announce(this.speaker.describe(resolved.editor.document.languageId, next));
  }

  private async selectNode(): Promise<void> {
    const resolved = await this.resolveActiveNode(false);
    if (!resolved) {
      return;
    }
    this.skipSelection += 1;
    this.nav.selectNode(resolved.editor, resolved.node);
    this.reporter.info(`Selected node ${resolved.node.type}`);
    await this.audio.announce(this.speaker.describeSelection(resolved.editor.document.languageId, resolved.node));
  }

  private async summarizeIntent(): Promise<void> {
    const resolved = await this.resolveActiveNode(false);
    if (!resolved) {
      return;
    }
    const base = this.speaker.describe(resolved.editor.document.languageId, resolved.node);
    this.reporter.info(`Summarizing node ${resolved.node.type}`);
    const summary = await this.intent.summarize(resolved.editor, resolved.node, base);
    await this.audio.announce(summary);
  }

  private pickTarget(kind: MoveKind, node: Node): Node | null {
    if (kind === "parent") {
      return this.nav.parent(node);
    }
    if (kind === "next") {
      return this.nav.next(node);
    }
    return this.nav.previous(node);
  }

  private async resolveActiveNode(silent: boolean): Promise<{ editor: vscode.TextEditor; node: Node } | null> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return null;
    }
    const node = await this.sessions.getNode(editor.document, editor.selection.active);
    if (!node) {
      if (!silent) {
        await this.audio.announce(this.unavailable(editor.document.languageId));
      }
      return null;
    }
    return { editor, node };
  }

  private unavailable(languageId: string): SpokenText {
    if (this.parser.supports(languageId)) {
      return {
        text: `CodeHear could not load a parser for ${languageId}.`,
        cue: "warn"
      };
    }
    return {
      text: `CodeHear does not have a configured parser for ${languageId}.`,
      cue: "warn"
    };
  }
}
