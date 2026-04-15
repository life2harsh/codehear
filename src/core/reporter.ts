import * as vscode from "vscode";

export class Reporter implements vscode.Disposable {
  private readonly channel = vscode.window.createOutputChannel("CodeHear");

  public info(message: string): void {
    this.write("info", message);
  }

  public warn(message: string): void {
    this.write("warn", message);
  }

  public error(message: string): void {
    this.write("error", message);
  }

  public show(preserveFocus = true): void {
    this.channel.show(preserveFocus);
  }

  public dispose(): void {
    this.channel.dispose();
  }

  private write(level: string, message: string): void {
    const time = new Date().toISOString();
    this.channel.appendLine(`[${time}] [${level}] ${message}`);
  }
}
