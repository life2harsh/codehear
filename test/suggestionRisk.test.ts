import { strict as assert } from "node:assert";
import { RiskPulseService } from "../src/workflows/riskPulseService";
import { SuggestionEngine } from "../src/workflows/suggestionEngine";
import { createTestSettings } from "./helpers/testSettings";

describe("SuggestionEngine", () => {
  it("builds queue and supports accept or dismiss operations", () => {
    const settings = createTestSettings({
      suggestionEngine: {
        enabled: true,
        maxQueueSize: 4,
      },
    });

    const service = new SuggestionEngine();

    const queue = service.refresh(
      {
        mode: "debughear",
        intentState: "debug",
        diagnosticsCount: 3,
        changedLineCount: 12,
        riskScore: 66,
        recentTestFailures: 1,
        missionActive: true,
        missionCompleted: false,
      },
      settings,
      true,
    );

    assert.ok(queue.length >= 3);
    assert.equal(service.peek()?.id, queue[0].id);

    const accepted = service.acceptTop();
    assert.ok(accepted);
    assert.equal(service.getQueue().length, queue.length - 1);

    const dismissed = service.dismissTop();
    assert.ok(dismissed);
    assert.equal(service.getQueue().length, queue.length - 2);
  });
});

describe("RiskPulseService", () => {
  it("detects threshold crossings and top-risk region", () => {
    const risk = new RiskPulseService();

    const low = risk.update(
      {
        filePath: "src/demo.ts",
        changedLines: [{ line: 4, text: "const ok = value;" }],
        diagnosticsCount: 0,
      },
      60,
    );

    assert.equal(low.crossedThreshold, false);

    const high = risk.update(
      {
        filePath: "src/auth/security.ts",
        changedLines: [
          { line: 10, text: "if (!token) { throw new Error('invalid token'); }" },
          { line: 11, text: "retry timeout backoff" },
        ],
        diagnosticsCount: 5,
      },
      60,
    );

    assert.equal(high.crossedThreshold, true);
    assert.ok(high.pulse.score >= 60);
    assert.equal(high.pulse.level, "high");
    assert.ok(high.pulse.topRegion);
    assert.match(risk.explainCurrentPulse(), /confidence/i);
  });
});
