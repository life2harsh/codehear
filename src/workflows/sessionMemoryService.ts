import * as path from "node:path";
import * as vscode from "vscode";
import { SemanticContext } from "../types/semantic";
import { TaskMode } from "../config/types";

const STATE_KEY = "codeHear.sessionMemory.state";
const LANDMARK_LIMIT = 10;

export interface LandmarkEntry {
  label: string;
  uri: string;
  line: number;
  character: number;
  at: string;
}

export interface BookmarkEntry extends LandmarkEntry {
  id: string;
}

export type MacroAction =
  | { type: "command"; commandId: string }
  | { type: "intent"; query: string }
  | { type: "narrate"; message: string };

export interface MacroDefinition {
  name: string;
  description: string;
  actions: MacroAction[];
}

interface SessionMemoryState {
  landmarks: LandmarkEntry[];
  bookmarks: BookmarkEntry[];
  recovery: {
    cleanExit: boolean;
    lastMode: TaskMode;
    lastTaskGoal?: string;
    updatedAt: string;
  };
}

const DEFAULT_STATE: SessionMemoryState = {
  landmarks: [],
  bookmarks: [],
  recovery: {
    cleanExit: true,
    lastMode: "read",
    updatedAt: new Date(0).toISOString(),
  },
};

const BUILT_IN_MACROS: MacroDefinition[] = [
  {
    name: "Go to auth validation path",
    description: "Find likely authentication validation logic and narrate call path",
    actions: [
      { type: "intent", query: "auth token validation login" },
      { type: "command", commandId: "codeHear.speakCallPath" },
    ],
  },
  {
    name: "Trace payment flow",
    description: "Jump to payment logic and speak breadcrumb plus call path",
    actions: [
      { type: "intent", query: "payment flow charge retry" },
      { type: "command", commandId: "codeHear.speakBreadcrumbPath" },
      { type: "command", commandId: "codeHear.speakCallPath" },
    ],
  },
  {
    name: "Review changed risk hotspots",
    description: "Run changed-file review and then summarize function changes",
    actions: [
      { type: "command", commandId: "codeHear.reviewChangedFiles" },
      { type: "command", commandId: "codeHear.summarizeFunctionChangesSinceSave" },
    ],
  },
];

export class SessionMemoryService {
  private state: SessionMemoryState;

  public constructor(private readonly workspaceState: vscode.Memento) {
    this.state = this.load();
  }

  public recordLandmark(editor: vscode.TextEditor, context: SemanticContext): void {
    const entry: LandmarkEntry = {
      label: `${context.category} ${context.name}`,
      uri: editor.document.uri.toString(),
      line: context.range.start.line,
      character: context.range.start.character,
      at: new Date().toISOString(),
    };

    const deduped = this.state.landmarks.filter(
      (item) => item.uri !== entry.uri || item.line !== entry.line || item.label !== entry.label,
    );

    this.state.landmarks = [entry, ...deduped].slice(0, LANDMARK_LIMIT);
    this.persist();
  }

  public getRecentLandmarks(): LandmarkEntry[] {
    return this.state.landmarks.slice();
  }

  public async jumpToLandmark(landmark: LandmarkEntry): Promise<void> {
    const uri = vscode.Uri.parse(landmark.uri);
    const document = await vscode.workspace.openTextDocument(uri);
    const editor = await vscode.window.showTextDocument(document, { preview: false });

    const position = new vscode.Position(landmark.line, landmark.character);
    editor.selection = new vscode.Selection(position, position);
    editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }

  public addBookmark(label: string, editor: vscode.TextEditor, context?: SemanticContext): BookmarkEntry {
    const position = context ? context.range.start : editor.selection.active;

    const bookmark: BookmarkEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      label,
      uri: editor.document.uri.toString(),
      line: position.line,
      character: position.character,
      at: new Date().toISOString(),
    };

    this.state.bookmarks = [bookmark, ...this.state.bookmarks.filter((item) => item.id !== bookmark.id)].slice(0, 60);
    this.persist();

    return bookmark;
  }

  public getBookmarks(): BookmarkEntry[] {
    return this.state.bookmarks.slice();
  }

  public removeBookmark(id: string): void {
    this.state.bookmarks = this.state.bookmarks.filter((bookmark) => bookmark.id !== id);
    this.persist();
  }

  public getMacroDefinitions(): MacroDefinition[] {
    return BUILT_IN_MACROS.slice();
  }

  public markSessionStarted(mode: TaskMode): void {
    const hadUncleanExit = !this.state.recovery.cleanExit;
    this.state.recovery.cleanExit = false;
    this.state.recovery.lastMode = mode;
    this.state.recovery.updatedAt = new Date().toISOString();
    this.persist();

    if (hadUncleanExit) {
      // Keeps updated timestamp fresh after recovery was detected.
      this.state.recovery.updatedAt = new Date().toISOString();
      this.persist();
    }
  }

  public markTaskGoal(goal: string | undefined): void {
    this.state.recovery.lastTaskGoal = goal;
    this.state.recovery.updatedAt = new Date().toISOString();
    this.persist();
  }

  public markHeartbeat(mode: TaskMode): void {
    this.state.recovery.lastMode = mode;
    this.state.recovery.updatedAt = new Date().toISOString();
    this.persist();
  }

  public markCleanExit(): void {
    this.state.recovery.cleanExit = true;
    this.state.recovery.updatedAt = new Date().toISOString();
    this.persist();
  }

  public getRecoveryMessage(): string | undefined {
    if (this.state.recovery.cleanExit) {
      return undefined;
    }

    const lastTask = this.state.recovery.lastTaskGoal ? ` Last task goal was: ${this.state.recovery.lastTaskGoal}.` : "";
    return `Recovered previous CodeHear session in ${this.state.recovery.lastMode} mode.${lastTask}`;
  }

  public formatBookmarkLabel(bookmark: BookmarkEntry): string {
    const fileName = path.basename(vscode.Uri.parse(bookmark.uri).fsPath);
    return `${bookmark.label} (${fileName}:${bookmark.line + 1})`;
  }

  private load(): SessionMemoryState {
    const saved = this.workspaceState.get<SessionMemoryState>(STATE_KEY);
    if (!saved) {
      return { ...DEFAULT_STATE, landmarks: [], bookmarks: [], recovery: { ...DEFAULT_STATE.recovery } };
    }

    return {
      landmarks: Array.isArray(saved.landmarks) ? saved.landmarks.slice(0, LANDMARK_LIMIT) : [],
      bookmarks: Array.isArray(saved.bookmarks) ? saved.bookmarks.slice(0, 60) : [],
      recovery: {
        cleanExit: saved.recovery?.cleanExit ?? true,
        lastMode: saved.recovery?.lastMode ?? "read",
        lastTaskGoal: saved.recovery?.lastTaskGoal,
        updatedAt: saved.recovery?.updatedAt ?? new Date(0).toISOString(),
      },
    };
  }

  private persist(): void {
    void this.workspaceState.update(STATE_KEY, this.state);
  }
}
