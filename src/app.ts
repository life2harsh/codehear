import * as vscode from "vscode";

export class CodeHearApp {
  public constructor(private readonly context: vscode.ExtensionContext) {}

  public async start(): Promise<void> {
    void this.context;
  }

  public async stop(): Promise<void> {}
}
