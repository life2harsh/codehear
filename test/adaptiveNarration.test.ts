import { strict as assert } from "node:assert";
import { AudioManager } from "../src/audio/audioManager";
import { AdaptiveNarrationContext, NarrationService } from "../src/narration/narrationService";
import { TemplateEngine } from "../src/narration/templateEngine";
import { createTestSettings } from "./helpers/testSettings";

describe("NarrationService adaptive behavior", () => {
  it("caps dynamic profile shifts per minute", async () => {
    const capturedProfiles: string[] = [];
    const spoken: string[] = [];

    let context: AdaptiveNarrationContext = {
      intentState: "debug",
      intentConfidence: 0.82,
    };

    const template = {
      render: (_request: unknown, profile: string) => {
        capturedProfiles.push(profile);
        return `profile ${profile}`;
      },
    };

    const audio = {
      speak: async (phrase: string) => {
        spoken.push(phrase);
      },
      stop: () => undefined,
    };

    const service = new NarrationService(
      template as unknown as TemplateEngine,
      audio as unknown as AudioManager,
      () => context,
    );

    const settings = createTestSettings({
      announcementDedup: false,
      dynamicNarration: {
        enabled: true,
        maxShiftPerMinute: 1,
      },
      fatigueGuard: {
        enabled: false,
        checkpointMinutes: 20,
      },
    });

    await service.narrate({ action: "describe", fallbackMessage: "first" }, settings);
    context = {
      intentState: "explore",
      intentConfidence: 0.71,
    };
    await service.narrate({ action: "describe", fallbackMessage: "second" }, settings);

    assert.equal(capturedProfiles[0], "detailed");
    assert.equal(capturedProfiles[1], "detailed");
    assert.equal(spoken.length, 2);
  });

  it("adds fatigue checkpoint summary after long session", async () => {
    const spoken: string[] = [];
    const template = {
      render: () => "steady summary",
    };

    const audio = {
      speak: async (phrase: string) => {
        spoken.push(phrase);
      },
      stop: () => undefined,
    };

    const service = new NarrationService(
      template as unknown as TemplateEngine,
      audio as unknown as AudioManager,
      () => ({ intentState: "verify", intentConfidence: 0.77 }),
    );

    (service as unknown as { sessionStartedAt: number }).sessionStartedAt = Date.now() - 6 * 60 * 1000;
    (service as unknown as { lastFatigueCheckpointAt: number }).lastFatigueCheckpointAt = 0;

    const settings = createTestSettings({
      fatigueGuard: {
        enabled: true,
        checkpointMinutes: 5,
      },
    });

    await service.narrate({ action: "describe", fallbackMessage: "checkpoint" }, settings);

    assert.equal(spoken.length, 1);
    assert.match(spoken[0], /Fatigue checkpoint confidence/);
  });
});
