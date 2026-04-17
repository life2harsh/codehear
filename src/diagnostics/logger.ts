import * as vscode from "vscode";
import * as fs from "node:fs";
import * as path from "node:path";

export class Logger {
  private readonly output: vscode.OutputChannel;
  private enabled = true;
  private persistentLogPath?: string;

  public constructor() {
    this.output = vscode.window.createOutputChannel("CodeHear Diagnostics");
  }

  public attachPersistentLog(logDirectoryPath: string): void {
    try {
      fs.mkdirSync(logDirectoryPath, { recursive: true });
      this.persistentLogPath = path.join(logDirectoryPath, "codehear.log");
      this.writeLine("INFO", `Persistent logging initialized at ${this.persistentLogPath}`);
    } catch (error) {
      this.output.appendLine(
        `[WARN] ${new Date().toISOString()} Could not initialize persistent log path: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public info(message: string): void {
    if (!this.enabled) {
      return;
    }
    this.writeLine("INFO", message);
  }

  public warn(message: string): void {
    if (!this.enabled) {
      return;
    }
    this.writeLine("WARN", message);
  }

  public error(message: string, error?: unknown): void {
    if (!this.enabled) {
      return;
    }
    const details = error instanceof Error ? `${error.message}\n${error.stack ?? ""}` : "";
    this.writeLine("ERROR", `${message}${details ? `\n${details}` : ""}`);
  }

  private writeLine(level: "INFO" | "WARN" | "ERROR", message: string): void {
    const line = `[${level}] ${new Date().toISOString()} ${message}`;
    this.output.appendLine(line);

    if (!this.persistentLogPath) {
      return;
    }

    try {
      fs.appendFileSync(this.persistentLogPath, `${line}\n`, "utf-8");
    } catch {
      // Ignore persistent logging failures to avoid impacting extension flow.
    }
  }

  public dispose(): void {
    this.output.dispose();
  }
}
