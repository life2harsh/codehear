import { strict as assert } from "node:assert";
import { ContextRescueService } from "../src/workflows/contextRescueService";
import { MissionEngineService } from "../src/workflows/missionEngineService";
import { createTestSettings } from "./helpers/testSettings";

class MemoryStore {
  private readonly values = new Map<string, unknown>();

  public get<T>(key: string): T | undefined {
    return this.values.get(key) as T | undefined;
  }

  public async update(key: string, value: unknown): Promise<void> {
    this.values.set(key, value);
  }
}

describe("Mission autopilot", () => {
  it("replans mission when diagnostics and intent shift", async () => {
    const memory = new MemoryStore();
    const mission = new MissionEngineService(memory as never);

    await mission.startMission("test-fix", "stabilize login regression tests");

    const seed = await mission.replanIfNeeded(
      {
        diagnosticsCount: 1,
        testFailureCount: 1,
        changedFileCount: 1,
        intentState: "verify",
      },
      true,
    );

    assert.equal(seed, undefined);

    const replanned = await mission.replanIfNeeded(
      {
        diagnosticsCount: 4,
        testFailureCount: 3,
        changedFileCount: 2,
        intentState: "debug",
      },
      true,
    );

    assert.equal(replanned?.replanned, true);
    assert.ok((replanned?.reasons?.length ?? 0) > 0);
    assert.match(replanned?.message ?? "", /Mission autopilot replanned/i);
  });
});

describe("ContextRescueService", () => {
  it("respects cooldown after auto rescue trigger", () => {
    const service = new ContextRescueService();
    const settings = createTestSettings({
      contextRescue: {
        autoEnabled: true,
        cooldownMs: 10000,
      },
    });

    for (let index = 0; index < 7; index += 1) {
      service.onFileSwitched(index % 2 === 0 ? "a.ts" : "b.ts");
      service.onCommandObserved("codeHear.moveParent");
    }

    const first = service.shouldAutoRescue(settings);
    const second = service.shouldAutoRescue(settings);

    assert.equal(first.triggered, true);
    assert.equal(second.triggered, false);
    assert.match(second.reasons.join(" "), /cooldown/i);
  });
});
