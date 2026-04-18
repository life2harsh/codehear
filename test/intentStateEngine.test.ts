import { strict as assert } from "node:assert";
import { IntentStateEngine } from "../src/workflows/intentStateEngine";
import { createTestSettings } from "./helpers/testSettings";

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

describe("IntentStateEngine", () => {
  it("transitions to debug after stable diagnostics pressure", async () => {
    const engine = new IntentStateEngine();
    const settings = createTestSettings({
      intentEngine: {
        enabled: true,
        transitionDebounceMs: 150,
      },
    });

    engine.onDiagnosticsObserved(4);
    engine.onCommandObserved("codeHear.jumpToNextDiagnostic");

    const first = engine.evaluate(settings, "debughear");
    assert.equal(first, undefined);

    await wait(170);

    const second = engine.evaluate(settings, "debughear");
    assert.ok(second);
    assert.equal(second?.current, "debug");
    assert.equal(second?.previous, "idle");
    assert.equal(engine.getSummary().state, "debug");
  });

  it("tracks recent test failure command pressure", () => {
    const engine = new IntentStateEngine();

    engine.onCommandObserved("codeHear.testFailureExplanationLocal");
    engine.onCommandObserved("codeHear.testFailureExplanationLocal");

    assert.equal(engine.getRecentTestFailureCount(60000), 2);
  });
});
