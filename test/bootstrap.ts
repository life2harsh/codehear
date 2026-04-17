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
    }),
  },
  commands: {
    registerCommand: () => ({ dispose: () => undefined }),
  },
};

mockRequire("vscode", vscodeMock);
