import * as vscode from "vscode";
import { CodeHearApp } from "./app";

let app: CodeHearApp | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<void> {
  app = new CodeHearApp(context);
  await app.start();
}

export async function deactivate(): Promise<void> {
  await app?.stop();
}
