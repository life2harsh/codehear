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

class Uri {
  public readonly fsPath: string;

  private constructor(
    public readonly scheme: string,
    public readonly path: string,
  ) {
    this.fsPath = scheme === "file" ? path : `${scheme}:${path}`;
  }

  public toString(): string {
    if (this.scheme === "file") {
      return `file://${this.path}`;
    }

    return `${this.scheme}:${this.path}`;
  }

  public static parse(value: string): Uri {
    if (value.startsWith("file://")) {
      return new Uri("file", value.replace(/^file:\/\//, ""));
    }

    const separator = value.indexOf(":");
    if (separator > 0) {
      const scheme = value.slice(0, separator);
      const payload = value.slice(separator + 1);
      return new Uri(scheme, payload);
    }

    return new Uri("file", value);
  }

  public static file(filePath: string): Uri {
    const normalized = filePath.replace(/\\/g, "/");
    const withLeadingSlash = normalized.startsWith("/") ? normalized : `/${normalized}`;
    return new Uri("file", withLeadingSlash);
  }
}

const vscodeMock = {
  Position,
  Range,
  Selection,
  Uri,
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
      append: () => undefined,
      appendLine: () => undefined,
      clear: () => undefined,
      show: () => undefined,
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
  languages: {
    getDiagnostics: () => [],
  },
  commands: {
    registerCommand: () => ({ dispose: () => undefined }),
    executeCommand: async () => undefined,
  },
};

mockRequire("vscode", vscodeMock);
