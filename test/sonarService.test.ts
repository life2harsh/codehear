import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { SonarService } from "../src/audio/sonarService";
import { createTestSettings } from "./helpers/testSettings";

const createContext = (
  depth: number,
  cursorLine = 8,
): {
  category: string;
  cursorLine: number;
  lineSpan: number;
  node: { parent: unknown };
} => {
  let parent: { isNamed: boolean; parent?: unknown } | undefined;
  for (let index = 0; index < depth; index += 1) {
    parent = {
      isNamed: true,
      parent,
    };
  }

  return {
    category: "function",
    cursorLine,
    lineSpan: 4,
    node: {
      parent,
    },
  };
};

describe("SonarService", () => {
  it("applies stepped depth mapping threshold before emitting depth cues", async () => {
    const cues: string[] = [];

    const sonar = new SonarService({
      playEarconCue: async (kind: string) => {
        cues.push(kind);
      },
    } as never);

    const settings = createTestSettings({
      enableEarcons: true,
      sonar: {
        enabled: true,
        intensity: 3,
        depthMapping: "stepped",
        errorProximityAlerts: false,
      },
    });

    const editor = {
      document: {
        uri: vscode.Uri.parse("file:///tmp/sonar.ts"),
      },
    } as never;

    await sonar.emitForContext(editor, createContext(1) as never, settings);
    (sonar as unknown as { lastPlayedAt: number }).lastPlayedAt = 0;
    await sonar.emitForContext(editor, createContext(2) as never, settings);

    assert.equal(cues.length, 0);

    (sonar as unknown as { lastPlayedAt: number }).lastPlayedAt = 0;
    await sonar.emitForContext(editor, createContext(4) as never, settings);
    assert.ok(cues.includes("tick"));
  });

  it("uses sensitive mapping to trigger wider diagnostic proximity alerts", async () => {
    const cues: string[] = [];

    const sonar = new SonarService({
      playEarconCue: async (kind: string) => {
        cues.push(kind);
      },
    } as never);

    const settings = createTestSettings({
      enableEarcons: true,
      sonar: {
        enabled: true,
        intensity: 3,
        depthMapping: "sensitive",
        errorProximityAlerts: true,
      },
    });

    const uri = vscode.Uri.parse("file:///tmp/proximity.ts");
    const editor = {
      document: {
        uri,
      },
    } as never;

    const originalGetDiagnostics = vscode.languages.getDiagnostics;
    (vscode.languages as unknown as { getDiagnostics: typeof vscode.languages.getDiagnostics }).getDiagnostics = (
      queryUri?: vscode.Uri,
    ) => {
      if (!queryUri || queryUri.toString() !== uri.toString()) {
        return [];
      }

      return [
        {
          range: new vscode.Range(new vscode.Position(12, 0), new vscode.Position(12, 1)),
        },
      ] as never;
    };

    try {
      await sonar.emitForContext(editor, createContext(1, 10) as never, settings);
      (sonar as unknown as { lastPlayedAt: number }).lastPlayedAt = 0;
      await sonar.emitForContext(editor, createContext(2, 10) as never, settings);
    } finally {
      (vscode.languages as unknown as { getDiagnostics: typeof vscode.languages.getDiagnostics }).getDiagnostics =
        originalGetDiagnostics;
    }

    assert.ok(cues.includes("swoosh"));
  });
});
