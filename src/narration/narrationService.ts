import { CodeHearSettings } from "../config/types";
import { TemplateEngine } from "./templateEngine";
import { NarrationRequest } from "../types/semantic";
import { AudioManager, EarconKind } from "../audio/audioManager";

const pickEarcon = (action: NarrationRequest["action"]): EarconKind | undefined => {
  if (action === "cursor") {
    return "tick";
  }
  if (action === "move" || action === "describe") {
    return "pop";
  }
  if (action === "select") {
    return "swoosh";
  }
  return undefined;
};

export class NarrationService {
  private lastPhrase = "";
  private lastSpokenAt = 0;

  public constructor(
    private readonly templateEngine: TemplateEngine,
    private readonly audioManager: AudioManager,
  ) {}

  public async narrate(request: NarrationRequest, settings: CodeHearSettings): Promise<string> {
    const phrase = this.templateEngine.render(
      request,
      settings.verbosityProfile,
      settings.syntaxIncompletePhrase,
      {
        includeCursorLocation: settings.includeCursorLocation,
        includeScopePath: settings.includeScopePath,
      },
    );

    const now = Date.now();
    const isRapidDuplicate = phrase === this.lastPhrase && now - this.lastSpokenAt < settings.minRepeatIntervalMs;
    if (isRapidDuplicate) {
      return phrase;
    }

    this.lastPhrase = phrase;
    this.lastSpokenAt = now;

    await this.audioManager.speak(phrase, settings, request.action, pickEarcon(request.action));
    return phrase;
  }

  public stop(): void {
    this.audioManager.stop();
  }
}
