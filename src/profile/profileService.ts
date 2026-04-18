import * as fs from "node:fs/promises";
import * as vscode from "vscode";
import { CodeHearSettings } from "../config/types";

interface SerializableProfile {
  version: number;
  exportedAt: string;
  settings: Record<string, unknown>;
}

const PROFILE_VERSION = 1;

const SETTING_KEYS: string[] = [
  "debounceMs",
  "quickMoveDebounceMs",
  "minRepeatIntervalMs",
  "announcementDedup",
  "announcementThrottleMs",
  "narrationThrottleMs",
  "mode.default",
  "mode.persistPerWorkspace",
  "verbosity",
  "verbosityProfile",
  "punctuationMode",
  "punctuationStyle",
  "enableEarcons",
  "includeCursorLocation",
  "includeScopePath",
  "syntaxIncompletePhrase",
  "syntaxErrorAutoAnnounce",
  "autoAnnounceSyntaxIssues",
  "autoAnnounceChangedLines",
  "autoFileOrientationOnOpen",
  "pushToTalk",
  "pushToTalkMode",
  "coexistenceMode",
  "screenReaderCoexistenceMode",
  "keybindingPreset",
  "radarEarconPatterns",
  "maxFileSizeBytes",
  "speechBackend",
  "audioTimeoutMs",
  "voiceLocale",
  "voiceName",
  "voice.rate",
  "voice.pitch",
  "voice.volume",
  "voice.preferredName",
  "voice.pausePunctuation",
  "voice.style",
  "dynamicVoiceStyle",
  "baseSpeechRate",
  "baseSpeechVolume",
  "earconTickPath",
  "earconPopPath",
  "earconSwooshPath",
  "phoneticSpellingEnabled",
  "ollamaEndpoint",
  "ollamaModel",
  "ollamaTimeoutMs",
  "enableDiagnostics",
  "localAI.enabled",
  "localAI.provider",
  "localAI.baseUrl",
  "localAI.model",
  "localAI.timeoutMs",
  "localAI.maxTokens",
  "localAI.temperature",
  "localAI.spokenNoticeEnabled",
  "localAI.streamResponses",
  "dynamicNarration.enabled",
  "dynamicNarration.maxShiftPerMinute",
  "fatigueGuard.enabled",
  "fatigueGuard.checkpointMinutes",
  "intentEngine.enabled",
  "intentEngine.transitionDebounceMs",
  "suggestionEngine.enabled",
  "suggestionEngine.maxQueueSize",
  "riskPulse.enabled",
  "riskPulse.announceThreshold",
  "riskPulse.highRiskInterruptEnabled",
  "missionAutopilot.enabled",
  "contextRescue.autoEnabled",
  "contextRescue.cooldownMs",
  "sonar.enabled",
  "sonar.intensity",
  "sonar.depthMapping",
  "sonar.errorProximityAlerts",
  "prediction.enabled",
  "prediction.minConfidence",
  "handoffReadiness.enabled",
];

export class ProfileService {
  public async exportProfile(settings: CodeHearSettings): Promise<string | undefined> {
    const destination = await vscode.window.showSaveDialog({
      title: "CodeHear: Export Accessibility Profile",
      filters: {
        "JSON Files": ["json"],
      },
      saveLabel: "Export Profile",
      defaultUri: vscode.Uri.file("codehear-profile.json"),
    });

    if (!destination) {
      return undefined;
    }

    const payload: SerializableProfile = {
      version: PROFILE_VERSION,
      exportedAt: new Date().toISOString(),
      settings: this.serializeSettings(settings),
    };

    await fs.writeFile(destination.fsPath, `${JSON.stringify(payload, null, 2)}\n`, "utf-8");
    return destination.fsPath;
  }

  public async importProfile(): Promise<{ imported: number; path: string } | undefined> {
    const picks = await vscode.window.showOpenDialog({
      title: "CodeHear: Import Accessibility Profile",
      canSelectFiles: true,
      canSelectFolders: false,
      canSelectMany: false,
      filters: {
        "JSON Files": ["json"],
      },
    });

    const file = picks?.[0];
    if (!file) {
      return undefined;
    }

    const raw = await fs.readFile(file.fsPath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<SerializableProfile>;
    const settings = parsed.settings ?? {};

    const config = vscode.workspace.getConfiguration("codeHear");
    let imported = 0;

    for (const key of SETTING_KEYS) {
      if (!(key in settings)) {
        continue;
      }
      await config.update(key, settings[key], vscode.ConfigurationTarget.Workspace);
      imported += 1;
    }

    return {
      imported,
      path: file.fsPath,
    };
  }

  private serializeSettings(settings: CodeHearSettings): Record<string, unknown> {
    return {
      debounceMs: settings.debounceMs,
      quickMoveDebounceMs: settings.quickMoveDebounceMs,
      minRepeatIntervalMs: settings.minRepeatIntervalMs,
      announcementDedup: settings.announcementDedup,
      announcementThrottleMs: settings.announcementThrottleMs,
      narrationThrottleMs: settings.narrationThrottleMs,
      "mode.default": settings.modeDefault,
      "mode.persistPerWorkspace": settings.modePersistPerWorkspace,
      verbosity: settings.verbosity,
      verbosityProfile: settings.verbosityProfile,
      punctuationMode: settings.punctuationMode,
      punctuationStyle: settings.punctuationStyle,
      enableEarcons: settings.enableEarcons,
      includeCursorLocation: settings.includeCursorLocation,
      includeScopePath: settings.includeScopePath,
      syntaxIncompletePhrase: settings.syntaxIncompletePhrase,
      syntaxErrorAutoAnnounce: settings.syntaxErrorAutoAnnounce,
      autoAnnounceSyntaxIssues: settings.autoAnnounceSyntaxIssues,
      autoAnnounceChangedLines: settings.autoAnnounceChangedLines,
      autoFileOrientationOnOpen: settings.autoFileOrientationOnOpen,
      pushToTalk: settings.pushToTalk,
      pushToTalkMode: settings.pushToTalkMode,
      coexistenceMode: settings.coexistenceMode,
      screenReaderCoexistenceMode: settings.screenReaderCoexistenceMode,
      keybindingPreset: settings.keybindingPreset,
      radarEarconPatterns: settings.radarEarconPatterns,
      maxFileSizeBytes: settings.maxFileSizeBytes,
      speechBackend: settings.speechBackend,
      audioTimeoutMs: settings.audioTimeoutMs,
      voiceLocale: settings.voiceLocale,
      voiceName: settings.voiceName,
      "voice.rate": settings.voice.rate,
      "voice.pitch": settings.voice.pitch,
      "voice.volume": settings.voice.volume,
      "voice.preferredName": settings.voice.preferredName,
      "voice.pausePunctuation": settings.voice.pausePunctuation,
      "voice.style": settings.voice.style,
      dynamicVoiceStyle: settings.dynamicVoiceStyle,
      baseSpeechRate: settings.baseSpeechRate,
      baseSpeechVolume: settings.baseSpeechVolume,
      earconTickPath: settings.earconTickPath,
      earconPopPath: settings.earconPopPath,
      earconSwooshPath: settings.earconSwooshPath,
      phoneticSpellingEnabled: settings.phoneticSpellingEnabled,
      ollamaEndpoint: settings.ollamaEndpoint,
      ollamaModel: settings.ollamaModel,
      ollamaTimeoutMs: settings.ollamaTimeoutMs,
      enableDiagnostics: settings.enableDiagnostics,
      "localAI.enabled": settings.localAI.enabled,
      "localAI.provider": settings.localAI.provider,
      "localAI.baseUrl": settings.localAI.baseUrl,
      "localAI.model": settings.localAI.model,
      "localAI.timeoutMs": settings.localAI.timeoutMs,
      "localAI.maxTokens": settings.localAI.maxTokens,
      "localAI.temperature": settings.localAI.temperature,
      "localAI.spokenNoticeEnabled": settings.localAI.spokenNoticeEnabled,
      "localAI.streamResponses": settings.localAI.streamResponses ?? true,
      "dynamicNarration.enabled": settings.dynamicNarration?.enabled ?? true,
      "dynamicNarration.maxShiftPerMinute": settings.dynamicNarration?.maxShiftPerMinute ?? 6,
      "fatigueGuard.enabled": settings.fatigueGuard?.enabled ?? true,
      "fatigueGuard.checkpointMinutes": settings.fatigueGuard?.checkpointMinutes ?? 20,
      "intentEngine.enabled": settings.intentEngine?.enabled ?? true,
      "intentEngine.transitionDebounceMs": settings.intentEngine?.transitionDebounceMs ?? 700,
      "suggestionEngine.enabled": settings.suggestionEngine?.enabled ?? true,
      "suggestionEngine.maxQueueSize": settings.suggestionEngine?.maxQueueSize ?? 4,
      "riskPulse.enabled": settings.riskPulse?.enabled ?? true,
      "riskPulse.announceThreshold": settings.riskPulse?.announceThreshold ?? 60,
      "riskPulse.highRiskInterruptEnabled": settings.riskPulse?.highRiskInterruptEnabled ?? true,
      "missionAutopilot.enabled": settings.missionAutopilot?.enabled ?? true,
      "contextRescue.autoEnabled": settings.contextRescue?.autoEnabled ?? true,
      "contextRescue.cooldownMs": settings.contextRescue?.cooldownMs ?? 45000,
      "sonar.enabled": settings.sonar?.enabled ?? false,
      "sonar.intensity": settings.sonar?.intensity ?? 3,
      "sonar.depthMapping": settings.sonar?.depthMapping ?? "linear",
      "sonar.errorProximityAlerts": settings.sonar?.errorProximityAlerts ?? true,
      "prediction.enabled": settings.prediction?.enabled ?? true,
      "prediction.minConfidence": settings.prediction?.minConfidence ?? 0.5,
      "handoffReadiness.enabled": settings.handoffReadiness?.enabled ?? true,
    };
  }
}
