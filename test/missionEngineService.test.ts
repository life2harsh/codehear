import { strict as assert } from "node:assert";
import { MissionEngineService } from "../src/workflows/missionEngineService";

class MemoryStore {
  private readonly values = new Map<string, unknown>();

  public get<T>(key: string): T | undefined {
    return this.values.get(key) as T | undefined;
  }

  public async update(key: string, value: unknown): Promise<void> {
    this.values.set(key, value);
  }
}

describe("MissionEngineService", () => {
  it("starts mission with generated steps", async () => {
    const memory = new MemoryStore();
    const service = new MissionEngineService(memory as never);

    const state = await service.startMission("bug-fix", "fix login timeout");

    assert.equal(state.template, "bug-fix");
    assert.equal(state.currentStepIndex, 0);
    assert.equal(state.steps.length >= 4, true);
  });

  it("advances mission steps and completes on final step", async () => {
    const memory = new MemoryStore();
    const service = new MissionEngineService(memory as never);

    await service.startMission("review", "review auth changes");

    let status = await service.nextStep();
    assert.match(status.message, /Step 2 of/);

    status = await service.nextStep();
    status = await service.nextStep();
    status = await service.nextStep();

    assert.match(status.message, /Mission complete/);
  });

  it("repeats current step and reports status", async () => {
    const memory = new MemoryStore();
    const service = new MissionEngineService(memory as never);

    await service.startMission("feature", "add export profile button");
    const repeated = service.repeatStep();
    const status = service.status();

    assert.match(repeated.message, /Step 1 of/);
    assert.match(status.message, /Mission in progress/);
  });
});
