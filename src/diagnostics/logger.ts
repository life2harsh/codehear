import * as vscode from "vscode";

export class Logger {
  private readonly output: vscode.OutputChannel;
  private enabled = true;

  public constructor() {
    this.output = vscode.window.createOutputChannel("CodeHear Diagnostics");
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public info(message: string): void {
    if (!this.enabled) {
      return;
    }
    this.output.appendLine(`[INFO] ${new Date().toISOString()} ${message}`);
  }

  public warn(message: string): void {
    if (!this.enabled) {
      return;
    }
    this.output.appendLine(`[WARN] ${new Date().toISOString()} ${message}`);
  }

  public error(message: string, error?: unknown): void {
    if (!this.enabled) {
      return;
    }
    const details = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : "";
    this.output.appendLine(`[ERROR] ${new Date().toISOString()} ${message}${details ? `\n${details}` : ""}`);
  }

  public dispose(): void {
    this.output.dispose();
  }
}
