import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { DynamicCommands } from "../src/commands/dynamicCommands";
import { LocalAiError } from "../src/ai/localAiService";
import { Logger } from "../src/diagnostics/logger";
import { RiskPulseService } from "../src/workflows/riskPulseService";
import { createTestSettings } from "./helpers/testSettings";

describe("DynamicCommands local AI fallback", () => {
  it("falls back to deterministic risk explanation when local AI fails", async () => {
    const spoken: string[] = [];
    const settings = createTestSettings({
      localAI: {
        enabled: true,
        provider: "ollama",
        baseUrl: "http://localhost:11434",
        model: "llama3.2:latest",
        timeoutMs: 2500,
        maxTokens: 220,
        temperature: 0.2,
        spokenNoticeEnabled: false,
      },
      riskPulse: {
        enabled: true,
        announceThreshold: 60,
        highRiskInterruptEnabled: true,
      },
    });

    const riskPulseService = new RiskPulseService();
    riskPulseService.update(
      {
        filePath: "src/auth.ts",
        changedLines: [{ line: 8, text: "if (!token) throw new Error('invalid token');" }],
        diagnosticsCount: 2,
      },
      60,
    );

    const originalCreateOutputChannel = vscode.window.createOutputChannel;
    (vscode.window as unknown as {
      createOutputChannel: typeof vscode.window.createOutputChannel;
    }).createOutputChannel = () =>
      ({
        appendLine: () => undefined,
        append: () => undefined,
        show: () => undefined,
        clear: () => undefined,
        dispose: () => undefined,
      }) as never;

    try {
      const commands = new DynamicCommands(
        {
          narrate: async (request: { fallbackMessage?: string }) => {
            if (request.fallbackMessage) {
              spoken.push(request.fallbackMessage);
            }
            return request.fallbackMessage ?? "";
          },
        } as never,
        () => settings,
        new Logger(),
        { getCurrentMode: () => "debughear" } as never,
        { getState: () => undefined } as never,
        {} as never,
        { getRecentLandmarks: () => [], getBookmarks: () => [] } as never,
        {
          generate: async () => {
            throw new LocalAiError("service-not-running", "Local AI service is not running.", "Start Ollama locally.");
          },
          getFailureMessage: (error: unknown) =>
            error instanceof LocalAiError
              ? { spoken: error.message, suggestedFix: error.suggestedFix }
              : { spoken: "unknown" },
        } as never,
        {} as never,
        { getChangedLines: () => [] } as never,
        {
          onCommandObserved: () => undefined,
          getSummary: () => ({ state: "debug", confidence: 0.72, reasons: [] }),
          getRecentTestFailureCount: () => 0,
        } as never,
        { refresh: () => [], getQueue: () => [] } as never,
        riskPulseService,
        { onCommandObserved: () => undefined } as never,
        {} as never,
        {} as never,
      );

      await (commands as unknown as { explainRiskPulse: () => Promise<void> }).explainRiskPulse();
    } finally {
      (vscode.window as unknown as {
        createOutputChannel: typeof vscode.window.createOutputChannel;
      }).createOutputChannel = originalCreateOutputChannel;
    }

    const combined = spoken.join(" ");
    assert.match(combined, /Local AI reasoning unavailable/i);
    assert.match(combined, /Risk pulse is/i);
  });
});
