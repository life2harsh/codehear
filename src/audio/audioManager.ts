import * as fs from "node:fs";
import { ChildProcess, spawn } from "node:child_process";
import * as vscode from "vscode";
import { CodeHearSettings } from "../config/types";
import { Logger } from "../diagnostics/logger";
import { NarrationAction } from "../types/semantic";

export type EarconKind = "tick" | "pop" | "swoosh";

interface SpawnSpec {
  command: string;
  args: string[];
  stdinText?: string;
}

interface SpeechPayload {
  text: string;
  action: NarrationAction;
  voiceLocale: string;
  voiceName: string;
  voicePack: CodeHearSettings["voicePack"];
  naturalSpeechPauses: boolean;
  baseRate: number;
  basePitch: number;
  volume: number;
  dynamicStyle: boolean;
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

const actionRateDelta = (action: NarrationAction): number => {
  if (action === "move") {
    return 2;
  }
  if (action === "describe") {
    return 1;
  }
  if (action === "error" || action === "unsupported") {
    return -1;
  }
  return 0;
};

const actionPitchDelta = (action: NarrationAction): number => {
  if (action === "move") {
    return 8;
  }
  if (action === "describe") {
    return 4;
  }
  if (action === "error" || action === "unsupported") {
    return -5;
  }
  return 0;
};

const voicePackRateDelta = (voicePack: CodeHearSettings["voicePack"]): number => {
  if (voicePack === "expressive") {
    return 1;
  }

  if (voicePack === "crisp") {
    return 2;
  }

  if (voicePack === "calm") {
    return -1;
  }

  return 0;
};

const voicePackPitchDelta = (voicePack: CodeHearSettings["voicePack"]): number => {
  if (voicePack === "expressive") {
    return 4;
  }

  if (voicePack === "calm") {
    return -2;
  }

  if (voicePack === "crisp") {
    return 1;
  }

  return 0;
};

const insertNaturalPauses = (text: string, enabled: boolean): string => {
  if (!enabled) {
    return text;
  }

  return text
    .replace(/\s*->\s*/g, " to ")
    .replace(/([,;:])(\s*)/g, "$1 ... ")
    .replace(/([.!?])(\s+)/g, "$1 ... ");
};

const windowsSpeechScript = `
$raw = [Console]::In.ReadToEnd();
if ([string]::IsNullOrWhiteSpace($raw)) { exit 0 }

try {
  $data = $raw | ConvertFrom-Json -ErrorAction Stop
} catch {
  $data = [pscustomobject]@{
    text = $raw
    action = 'cursor'
    voiceLocale = 'en-IN'
    voiceName = ''
    voicePack = 'natural'
    naturalSpeechPauses = $true
    baseRate = 0
    volume = 95
    dynamicStyle = $true
    basePitch = 0
  }
}

$text = [string]$data.text
if ([string]::IsNullOrWhiteSpace($text)) { exit 0 }

Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer

$voiceName = [string]$data.voiceName
$voiceLocale = [string]$data.voiceLocale
$voicePack = [string]$data.voicePack
$naturalPauses = [bool]$data.naturalSpeechPauses
if ([string]::IsNullOrWhiteSpace($voiceLocale)) { $voiceLocale = 'en-IN' }
if ([string]::IsNullOrWhiteSpace($voicePack)) { $voicePack = 'natural' }

if (-not [string]::IsNullOrWhiteSpace($voiceName)) {
  try { $s.SelectVoice($voiceName) } catch { }
}

if ([string]::IsNullOrWhiteSpace($voiceName)) {
  $voices = $s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo }
  $exact = $voices | Where-Object { $_.Culture.Name -eq $voiceLocale } | Select-Object -First 1

  if (-not $exact) {
    $langPrefix = ($voiceLocale -split '-')[0]
    $exact = $voices | Where-Object { $_.Culture.Name -like "$langPrefix*" } | Select-Object -First 1
  }

  if (-not $exact) {
    $exact = $voices | Where-Object { $_.Name -match 'India|Heera|Hemant|Ravi|Asha' } | Select-Object -First 1
  }

  if ($exact) {
    try { $s.SelectVoice($exact.Name) } catch { }
  }
}

$rate = [int]$data.baseRate
$basePitch = [int]$data.basePitch
$volume = [int]$data.volume
$dynamic = [bool]$data.dynamicStyle
$action = [string]$data.action

$packRate = 0
$packPitch = 0
switch ($voicePack) {
  'calm' { $packRate = -1; $packPitch = -2 }
  'expressive' { $packRate = 1; $packPitch = 4 }
  'crisp' { $packRate = 2; $packPitch = 1 }
  default { }
}

$rate += $packRate

if ($dynamic) {
  switch ($action) {
    'move' { $rate += 2 }
    'describe' { $rate += 1 }
    'error' { $rate -= 1 }
    'unsupported' { $rate -= 1 }
    default { }
  }
}

if ($rate -lt -10) { $rate = -10 }
if ($rate -gt 10) { $rate = 10 }
if ($basePitch -lt -40) { $basePitch = -40 }
if ($basePitch -gt 40) { $basePitch = 40 }
if ($volume -lt 0) { $volume = 0 }
if ($volume -gt 100) { $volume = 100 }

$s.Rate = $rate
$s.Volume = $volume

if ($dynamic) {
  $prosodyRate = 'medium'
  $prosodyPitch = '0%'

  switch ($action) {
    'move' { $prosodyRate = 'fast'; $prosodyPitch = '+4%' }
    'describe' { $prosodyRate = 'medium'; $prosodyPitch = '+2%' }
    'select' { $prosodyRate = 'medium'; $prosodyPitch = '+1%' }
    'error' { $prosodyRate = 'slow'; $prosodyPitch = '-3%' }
    'unsupported' { $prosodyRate = 'slow'; $prosodyPitch = '-2%' }
    default { }
  }

  if ($packRate -ge 2) { $prosodyRate = 'fast' }
  if ($packRate -le -1) { $prosodyRate = 'slow' }

  $pitchPercent = 0
  if ($prosodyPitch -match '([+-]?\\d+)') {
    $pitchPercent = [int]$matches[1]
  }
  $pitchPercent += $packPitch
  $pitchPercent += $basePitch
  $prosodyPitch = "\${pitchPercent}%"

  if ($naturalPauses) {
    $text = $text -replace '\\s*->\\s*', ' to '
  }

  $escaped = [System.Security.SecurityElement]::Escape($text)
  if ($naturalPauses) {
    $escaped = $escaped -replace ',', ', <break time="120ms"/>'
    $escaped = $escaped -replace ';', '; <break time="140ms"/>'
    $escaped = $escaped -replace ':', ': <break time="140ms"/>'
    $escaped = $escaped -replace '\\.', '. <break time="180ms"/>'
  }
  $lang = [string]$voiceLocale
  if ([string]::IsNullOrWhiteSpace($lang)) { $lang = 'en-IN' }

  $ssml = "<speak version='1.0' xml:lang='$lang'><prosody rate='$prosodyRate' pitch='$prosodyPitch'>$escaped</prosody></speak>"

  try {
    $s.SpeakSsml($ssml)
  } catch {
    $s.Speak($text)
  }
} else {
  $s.Speak($text)
}
`;

const windowsEarconScript =
  "$path = [Console]::In.ReadToEnd().Trim(); if (-not (Test-Path $path)) { exit 1 }; Add-Type -AssemblyName System; $player = New-Object System.Media.SoundPlayer $path; $player.PlaySync();";

export class AudioManager {
  private currentSpeech?: ChildProcess;
  private currentToken = 0;
  private hungTimer?: NodeJS.Timeout;
  private readonly notifiedBackendFailures = new Set<string>();

  public constructor(private readonly logger: Logger) {}

  public async speak(
    text: string,
    settings: CodeHearSettings,
    action: NarrationAction,
    earcon?: EarconKind,
  ): Promise<void> {
    const phrase = text.trim();
    if (!phrase) {
      return;
    }

    if (settings.speechBackend === "none") {
      this.logger.warn("Speech backend is set to 'none'; skipping speech output.");
      return;
    }

    const token = ++this.currentToken;
    this.stop();

    if (settings.enableEarcons && earcon) {
      await this.playEarcon(earcon, settings);
      if (token !== this.currentToken) {
        return;
      }
    }

    const speechSpec = this.getSpeechSpec(phrase, settings, action);
    if (!speechSpec) {
      this.notifyBackendUnavailable(settings.speechBackend);
      return;
    }

    if (token !== this.currentToken) {
      return;
    }

    await this.spawnInterruptibleSpeech(speechSpec, token, settings.audioTimeoutMs);
  }

  public async playEarconCue(kind: EarconKind, settings: CodeHearSettings): Promise<void> {
    if (!settings.enableEarcons) {
      return;
    }

    await this.playEarcon(kind, settings);
  }

  public stop(): void {
    if (this.currentSpeech && !this.currentSpeech.killed) {
      this.currentSpeech.kill();
    }

    if (this.hungTimer) {
      clearTimeout(this.hungTimer);
      this.hungTimer = undefined;
    }

    this.currentSpeech = undefined;
  }

  public dispose(): void {
    this.stop();
  }

  private async spawnInterruptibleSpeech(spec: SpawnSpec, token: number, timeoutMs: number): Promise<void> {
    await new Promise<void>((resolve) => {
      let settled = false;

      const child = spawn(spec.command, spec.args, {
        stdio: ["pipe", "ignore", "pipe"],
        windowsHide: true,
      });

      this.currentSpeech = child;
      const previewArgs = spec.args.length > 3 ? [...spec.args.slice(0, 3), "..."] : spec.args;
      this.logger.info(`Starting speech process: ${spec.command} ${previewArgs.join(" ")}`);

      child.on("error", (error) => {
        this.logger.error("Speech process failed to start.", error);
        if (!settled) {
          settled = true;
          resolve();
        }
      });

      child.on("exit", () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      });

      if (spec.stdinText && child.stdin) {
        try {
          child.stdin.write(spec.stdinText);
          child.stdin.end();
        } catch (error) {
          this.logger.warn(
            `Speech backend stdin write failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      this.hungTimer = setTimeout(() => {
        if (!child.killed) {
          this.logger.warn("Speech process timeout reached; interrupting potentially hung backend.");
          child.kill();
        }
      }, timeoutMs);

      const finalize = () => {
        if (this.hungTimer) {
          clearTimeout(this.hungTimer);
          this.hungTimer = undefined;
        }

        if (this.currentSpeech?.pid === child.pid) {
          this.currentSpeech = undefined;
        }
      };

      child.once("close", finalize);
      child.once("exit", finalize);

      if (token !== this.currentToken) {
        child.kill();
      }
    });
  }

  private getSpeechSpec(text: string, settings: CodeHearSettings, action: NarrationAction): SpawnSpec | undefined {
    const backend = this.resolveBackend(settings.speechBackend);
    const payload = this.buildSpeechPayload(text, settings, action);
    const spokenText = insertNaturalPauses(text, payload.naturalSpeechPauses);

    if (backend === "powershell-sapi") {
      return {
        command: "powershell.exe",
        args: ["-NoProfile", "-NonInteractive", "-Command", windowsSpeechScript],
        stdinText: JSON.stringify(payload),
      };
    }

    if (backend === "say") {
      const speedWpm = clamp(
        185 + (payload.baseRate + voicePackRateDelta(payload.voicePack) + (payload.dynamicStyle ? actionRateDelta(action) : 0)) * 16,
        120,
        360,
      );
      const args: string[] = ["-r", String(speedWpm)];

      if (payload.voiceName.trim()) {
        args.push("-v", payload.voiceName.trim());
      }

      args.push(spokenText);

      return {
        command: "say",
        args,
      };
    }

    if (backend === "espeak") {
      const baseSpeed =
        170 + (payload.baseRate + voicePackRateDelta(payload.voicePack) + (payload.dynamicStyle ? actionRateDelta(action) : 0)) * 14;
      const pitch = clamp(
        50 + payload.basePitch + voicePackPitchDelta(payload.voicePack) + (payload.dynamicStyle ? actionPitchDelta(action) : 0),
        0,
        99,
      );
      const voice = payload.voiceName.trim() || payload.voiceLocale.replace("_", "-").toLowerCase();

      return {
        command: "espeak",
        args: ["-s", String(clamp(baseSpeed, 100, 320)), "-p", String(pitch), "-v", voice, spokenText],
      };
    }

    return undefined;
  }

  private buildSpeechPayload(text: string, settings: CodeHearSettings, action: NarrationAction): SpeechPayload {
    return {
      text,
      action,
      voiceLocale: settings.voiceLocale,
      voiceName: settings.voiceName,
      voicePack: settings.voicePack,
      naturalSpeechPauses: settings.voice.pausePunctuation,
      baseRate: settings.voice.rate,
      basePitch: settings.voice.pitch,
      volume: settings.voice.volume,
      dynamicStyle: settings.dynamicVoiceStyle,
    };
  }

  private resolveBackend(configured: CodeHearSettings["speechBackend"]): Exclude<CodeHearSettings["speechBackend"], "none" | "auto"> | "none" {
    if (configured !== "auto") {
      return configured;
    }

    if (process.platform === "win32") {
      return "powershell-sapi";
    }

    if (process.platform === "darwin") {
      return "say";
    }

    return "espeak";
  }

  private notifyBackendUnavailable(backend: string): void {
    if (this.notifiedBackendFailures.has(backend)) {
      return;
    }

    this.notifiedBackendFailures.add(backend);
    void vscode.window.showWarningMessage(
      `CodeHear speech backend '${backend}' is unavailable. Check CodeHear troubleshooting for offline audio setup.`,
    );
  }

  private async playEarcon(kind: EarconKind, settings: CodeHearSettings): Promise<void> {
    const earconPath =
      kind === "tick" ? settings.earconTickPath : kind === "pop" ? settings.earconPopPath : settings.earconSwooshPath;

    if (!earconPath || !earconPath.trim()) {
      return;
    }

    if (!fs.existsSync(earconPath)) {
      this.logger.warn(`Earcon path does not exist: ${earconPath}`);
      return;
    }

    const spec = this.getEarconSpec(earconPath);
    if (!spec) {
      return;
    }

    await new Promise<void>((resolve) => {
      const child = spawn(spec.command, spec.args, {
        stdio: ["pipe", "ignore", "ignore"],
        windowsHide: true,
      });
      child.once("error", () => resolve());
      child.once("exit", () => resolve());
      if (spec.stdinText && child.stdin) {
        try {
          child.stdin.write(spec.stdinText);
          child.stdin.end();
        } catch (error) {
          this.logger.warn(
            `Earcon backend stdin write failed: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }
    });
  }

  private getEarconSpec(earconPath: string): SpawnSpec | undefined {
    if (process.platform === "win32") {
      return {
        command: "powershell.exe",
        args: ["-NoProfile", "-NonInteractive", "-Command", windowsEarconScript],
        stdinText: earconPath,
      };
    }

    if (process.platform === "darwin") {
      return {
        command: "afplay",
        args: [earconPath],
      };
    }

    return {
      command: "paplay",
      args: [earconPath],
    };
  }
}
