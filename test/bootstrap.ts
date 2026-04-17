import mockRequire = require("mock-require");

class Position {
  public constructor(
    public readonly line: number,
    public readonly character: number,
  ) {}
}

class Range {
  public constructor(
    public readonly start: Position,
    public readonly end: Position,
  ) {}

  public contains(position: Position): boolean {
    const startsBefore =
      position.line > this.start.line ||
      (position.line === this.start.line && position.character >= this.start.character);
    const endsAfter =
      position.line < this.end.line ||
      (position.line === this.end.line && position.character <= this.end.character);

    return startsBefore && endsAfter;
  }
}

class Selection extends Range {
  public readonly anchor: Position;
  public readonly active: Position;

  public constructor(anchor: Position, active: Position) {
    super(anchor, active);
    this.anchor = anchor;
    this.active = active;
  }
}

const vscodeMock = {
  Position,
  Range,
  Selection,
  TextEditorRevealType: {
    InCenterIfOutsideViewport: 0,
  },
  ConfigurationTarget: {
    Global: 1,
    Workspace: 2,
    WorkspaceFolder: 3,
  },
  window: {
    createOutputChannel: () => ({
      appendLine: () => undefined,
      dispose: () => undefined,
    }),
    showWarningMessage: async () => undefined,
    activeTextEditor: undefined,
  },
  workspace: {
    getConfiguration: () => ({
      get: (_key: string, fallback: unknown) => fallback,
      update: async () => undefined,
    }),
  },
  commands: {
    registerCommand: () => ({ dispose: () => undefined }),
    executeCommand: async () => undefined,
  },
};

mockRequire("vscode", vscodeMock);
