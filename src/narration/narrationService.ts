import { CodeHearSettings } from "../config/types";
import { TemplateEngine } from "./templateEngine";
import { NarrationRequest } from "../types/semantic";
import { AudioManager, EarconKind } from "../audio/audioManager";

const pickEarcon = (
  action: NarrationRequest["action"],
  settings: CodeHearSettings,
  override?: NarrationRequest["earconOverride"],
): EarconKind | undefined => {
  if (settings.earconTheme === "off") {
    return undefined;
  }

  if (override) {
    return override;
  }

  if (settings.earconTheme === "minimal") {
    if (action === "select") {
      return "swoosh";
    }
    if (action === "error" || action === "unsupported") {
      return "pop";
    }
    return undefined;
  }

  if (settings.earconTheme === "soft") {
    if (action === "select") {
      return "pop";
    }
    if (action === "error" || action === "unsupported") {
      return "swoosh";
    }
    return "tick";
  }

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

const sanitizeSpaces = (value: string): string => value.replace(/\s+/g, " ").trim();

const humanizeForSpeech = (value: string): string =>
  sanitizeSpaces(
    value
      .replace(/\s*->\s*/g, " to ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/_/g, " "),
  );

const applyPunctuationStyle = (value: string, style: CodeHearSettings["punctuationStyle"]): string => {
  if (style === "standard") {
    return value;
  }

  if (style === "none") {
    return sanitizeSpaces(value.replace(/[{}()[\];,:<>\\/|`~@#$%^&*_+=-]/g, " "));
  }

  const substitutions: Array<[RegExp, string]> = [
    [/\{/g, " open brace "],
    [/\}/g, " close brace "],
    [/\(/g, " open parenthesis "],
    [/\)/g, " close parenthesis "],
    [/\[/g, " open bracket "],
    [/\]/g, " close bracket "],
    [/\./g, " dot "],
    [/,/g, " comma "],
    [/:/g, " colon "],
    [/;/g, " semicolon "],
  ];

  let spoken = value;
  for (const [pattern, replacement] of substitutions) {
    spoken = spoken.replace(pattern, replacement);
  }

  return sanitizeSpaces(spoken);
};

export class NarrationService {
  private lastPhrase = "";
  private lastDedupeKey = "";
  private lastSpokenAt = 0;

  public constructor(
    private readonly templateEngine: TemplateEngine,
    private readonly audioManager: AudioManager,
  ) {}

  public async narrate(request: NarrationRequest, settings: CodeHearSettings): Promise<string> {
    const rawPhrase = this.templateEngine.render(
      request,
      settings.verbosityProfile,
      settings.syntaxIncompletePhrase,
      {
        includeCursorLocation: settings.includeCursorLocation,
        includeScopePath: settings.includeScopePath,
      },
    );
    const phrase = humanizeForSpeech(applyPunctuationStyle(rawPhrase, settings.punctuationStyle));

    const now = Date.now();
    const dedupeKey =
      request.dedupeKey ??
      (request.context
        ? `${request.action}:${request.context.languageId}:${request.context.node.id}`
        : `fallback:${phrase}`);
    const throttleWindowMs = Math.max(
      settings.minRepeatIntervalMs,
      settings.narrationThrottleMs,
      settings.announcementThrottleMs,
    );
    const isRapidDuplicate =
      settings.announcementDedup &&
      !request.forceSpeak &&
      dedupeKey === this.lastDedupeKey &&
      now - this.lastSpokenAt < throttleWindowMs;

    if (isRapidDuplicate) {
      return phrase;
    }

    this.lastPhrase = phrase;
    this.lastDedupeKey = dedupeKey;
    this.lastSpokenAt = now;

    await this.audioManager.speak(
      phrase,
      settings,
      request.action,
      pickEarcon(request.action, settings, request.earconOverride),
    );
    return phrase;
  }

  public async repeatLastAnnouncement(settings: CodeHearSettings): Promise<string | undefined> {
    if (!this.lastPhrase) {
      return undefined;
    }

    const phrase = humanizeForSpeech(applyPunctuationStyle(this.lastPhrase, settings.punctuationStyle));
    this.lastSpokenAt = Date.now();
    await this.audioManager.speak(phrase, settings, "describe", "pop");
    return phrase;
  }

  public stop(): void {
    this.audioManager.stop();
  }
}
