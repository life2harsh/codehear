import { CodeHearSettings } from "../config/types";
import { TemplateEngine } from "./templateEngine";
import { NarrationRequest } from "../types/semantic";
import { AudioManager, EarconKind } from "../audio/audioManager";

type IntentStateForNarration =
  | "idle"
  | "explore"
  | "investigate"
  | "debug"
  | "fix"
  | "verify"
  | "review"
  | "handoff"
  | "stuck";

export interface AdaptiveNarrationContext {
  intentState: IntentStateForNarration;
  intentConfidence: number;
}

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
  private readonly profileShiftWindowMs: number[] = [];
  private lastAdaptiveProfile?: CodeHearSettings["verbosityProfile"];
  private readonly sessionStartedAt = Date.now();
  private lastFatigueCheckpointAt = this.sessionStartedAt;

  public constructor(
    private readonly templateEngine: TemplateEngine,
    private readonly audioManager: AudioManager,
    private readonly adaptiveContextProvider?: () => AdaptiveNarrationContext,
  ) {}

  public async narrate(request: NarrationRequest, settings: CodeHearSettings): Promise<string> {
    const activeProfile = this.resolveNarrationProfile(settings);
    const rawPhrase = this.templateEngine.render(
      request,
      activeProfile,
      settings.syntaxIncompletePhrase,
      {
        includeCursorLocation: settings.includeCursorLocation,
        includeScopePath: settings.includeScopePath,
      },
    );
    const phrase = this.applyFatigueCheckpoint(
      humanizeForSpeech(applyPunctuationStyle(rawPhrase, settings.punctuationStyle)),
      settings,
    );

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

  private resolveNarrationProfile(settings: CodeHearSettings): CodeHearSettings["verbosityProfile"] {
    if (!settings.dynamicNarration?.enabled) {
      this.lastAdaptiveProfile = settings.verbosityProfile;
      return settings.verbosityProfile;
    }

    const context = this.adaptiveContextProvider?.();
    const intentState = context?.intentState;
    let target: CodeHearSettings["verbosityProfile"] = settings.verbosityProfile;

    if (intentState === "explore" || intentState === "investigate") {
      target = "concise";
    } else if (intentState === "debug" || intentState === "stuck") {
      target = "detailed";
    } else if (intentState === "review" || intentState === "handoff" || intentState === "verify") {
      target = "standard";
    }

    const checkpointMinutes = Math.max(5, settings.fatigueGuard?.checkpointMinutes ?? 20);
    const fatigueActive = settings.fatigueGuard?.enabled && Date.now() - this.sessionStartedAt >= checkpointMinutes * 60000;
    if (fatigueActive) {
      target = "concise";
    }

    if (!this.lastAdaptiveProfile) {
      this.lastAdaptiveProfile = settings.verbosityProfile;
    }

    if (target === this.lastAdaptiveProfile) {
      return this.lastAdaptiveProfile;
    }

    const now = Date.now();
    const maxShiftPerMinute = Math.max(1, settings.dynamicNarration.maxShiftPerMinute);
    while (this.profileShiftWindowMs.length > 0 && now - this.profileShiftWindowMs[0] > 60000) {
      this.profileShiftWindowMs.shift();
    }

    if (this.profileShiftWindowMs.length >= maxShiftPerMinute) {
      return this.lastAdaptiveProfile;
    }

    this.profileShiftWindowMs.push(now);
    this.lastAdaptiveProfile = target;
    return target;
  }

  private applyFatigueCheckpoint(phrase: string, settings: CodeHearSettings): string {
    if (!settings.fatigueGuard?.enabled) {
      return phrase;
    }

    const checkpointMinutes = Math.max(5, settings.fatigueGuard.checkpointMinutes);
    const checkpointMs = checkpointMinutes * 60000;
    const now = Date.now();

    if (now - this.sessionStartedAt < checkpointMs) {
      return phrase;
    }

    if (now - this.lastFatigueCheckpointAt < checkpointMs) {
      return phrase;
    }

    this.lastFatigueCheckpointAt = now;
    const confidence = Math.round((this.adaptiveContextProvider?.().intentConfidence ?? 0.68) * 100);
    return `${phrase} Fatigue checkpoint confidence ${confidence} percent. Consider quick context reset if narration feels dense.`;
  }
}
