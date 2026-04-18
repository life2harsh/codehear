import { strict as assert } from "node:assert";
import * as vscode from "vscode";
import { HandoffReadinessService } from "../src/workflows/handoffReadinessService";
import { PredictiveJumpService } from "../src/workflows/predictiveJumpService";

describe("PredictiveJumpService", () => {
  it("enforces confidence threshold before jump", () => {
    const service = new PredictiveJumpService();
    const uri = vscode.Uri.parse("file:///tmp/demo.ts");

    service.store(uri, [
      {
        label: "Diagnostic line 12",
        rationale: "Top issue region",
        confidence: 0.48,
        uri,
        position: new vscode.Position(11, 0),
      },
      {
        label: "Changed line 22",
        rationale: "Recent edits",
        confidence: 0.81,
        uri,
        position: new vscode.Position(21, 0),
      },
    ]);

    const first = service.getAt(uri, 0);
    const second = service.getAt(uri, 1);

    assert.ok(first);
    assert.ok(second);
    assert.equal(service.shouldJump(first!, 0.5), false);
    assert.equal(service.shouldJump(second!, 0.5), true);
  });
});

describe("HandoffReadinessService", () => {
  it("reports not-ready baseline when blockers are high", () => {
    const service = new HandoffReadinessService();

    const report = service.evaluate({
      unresolvedDiagnostics: 5,
      riskScore: 82,
      recentTestFailures: 2,
      missionActive: true,
      missionCompleted: false,
      missionProgressRatio: 0.25,
      bookmarkCount: 0,
      landmarkCount: 0,
      intentState: "stuck",
    });

    assert.equal(report.readiness, "not-ready");
    assert.ok(report.blockers.length >= 3);

    const spoken = service.format(report);
    assert.match(spoken, /Handoff readiness is not-ready/i);
    assert.match(spoken, /confidence/i);
  });
});
