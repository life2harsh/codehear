import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { CallPathService } from "../src/callpath/callPathService";

describe("CallPathService", () => {
  it("returns deterministic low-confidence fallback when no references are found", async () => {
    const service = new CallPathService();

    const editor = {
      document: {
        uri: {
          fsPath: "demo.ts",
          toString: () => "file:///demo.ts",
        },
        getWordRangeAtPosition: () => new vscode.Range(new vscode.Position(0, 0), new vscode.Position(0, 4)),
        getText: () => "demo",
      },
    };

    const result = await service.resolveCallPath(editor as never, new vscode.Position(0, 1));

    assert.equal(result.confidence, "low");
    assert.match(result.message, /No caller reference was found/);
  });

  it("uses enclosing symbol selection as reference anchor", async () => {
    const service = new CallPathService();

    const calleeUri = {
      fsPath: "src/callee.ts",
      toString: () => "file:///src/callee.ts",
    };

    const callerUri = {
      fsPath: "src/caller.ts",
      toString: () => "file:///src/caller.ts",
    };

    const calleeDocument = {
      uri: calleeUri,
      getWordRangeAtPosition: () => undefined,
      getText: () => "",
    };

    const callerDocument = {
      uri: callerUri,
      getWordRangeAtPosition: () => undefined,
      getText: () => "",
    };

    const editor = {
      document: calleeDocument,
    };

    const calleeSymbol = {
      name: "validateToken",
      range: new vscode.Range(new vscode.Position(10, 0), new vscode.Position(30, 0)),
      selectionRange: new vscode.Range(new vscode.Position(10, 4), new vscode.Position(10, 17)),
      children: [],
    };

    const callerSymbol = {
      name: "submitLogin",
      range: new vscode.Range(new vscode.Position(1, 0), new vscode.Position(25, 0)),
      selectionRange: new vscode.Range(new vscode.Position(1, 9), new vscode.Position(1, 20)),
      children: [],
    };

    const selfReference = {
      uri: calleeUri,
      range: new vscode.Range(new vscode.Position(10, 4), new vscode.Position(10, 17)),
    };

    const callerReference = {
      uri: callerUri,
      range: new vscode.Range(new vscode.Position(5, 2), new vscode.Position(5, 14)),
    };

    const originalExecuteCommand = vscode.commands.executeCommand;
    const originalOpenTextDocument = (vscode.workspace as unknown as { openTextDocument?: unknown }).openTextDocument;

    let providerPosition: vscode.Position | undefined;

    try {
      (vscode.commands as unknown as { executeCommand: (...args: unknown[]) => Promise<unknown> }).executeCommand = async (
        command: unknown,
        ...args: unknown[]
      ) => {
        if (command === "vscode.executeDocumentSymbolProvider") {
          const uri = args[0] as { toString: () => string };
          if (uri.toString() === calleeUri.toString()) {
            return [calleeSymbol];
          }

          return [callerSymbol];
        }

        if (command === "vscode.executeReferenceProvider") {
          providerPosition = args[1] as vscode.Position;
          if (providerPosition.line === 10 && providerPosition.character === 4) {
            return [selfReference, callerReference];
          }

          return [];
        }

        return undefined;
      };

      (vscode.workspace as unknown as { openTextDocument?: (uri: unknown) => Promise<unknown> }).openTextDocument = async (
        uri: unknown,
      ) => {
        const target = uri as { toString: () => string };
        return target.toString() === callerUri.toString() ? callerDocument : calleeDocument;
      };

      const result = await service.resolveCallPath(editor as never, new vscode.Position(20, 5));

      assert.equal(providerPosition?.line, 10);
      assert.equal(providerPosition?.character, 4);
      assert.equal(result.confidence, "medium");
      assert.match(result.message, /submitLogin/);
      assert.match(result.message, /validateToken/);
    } finally {
      (vscode.commands as unknown as { executeCommand: typeof vscode.commands.executeCommand }).executeCommand =
        originalExecuteCommand;

      if (originalOpenTextDocument) {
        (vscode.workspace as unknown as { openTextDocument?: unknown }).openTextDocument = originalOpenTextDocument;
      } else {
        delete (vscode.workspace as unknown as { openTextDocument?: unknown }).openTextDocument;
      }
    }
  });
});
