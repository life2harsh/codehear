import * as fs from "fs";
import * as path from "path";
import type { ChildProcess } from "child_process";
import * as vscode from "vscode";
import play = require("play-sound");
import say = require("say");
import type { CueName, SpokenText } from "../core/types";

export class AudioEngine {
  private readonly player = play({});
  private cueProc: ChildProcess | undefined;

  public constructor(private readonly context: vscode.ExtensionContext) {}

  public async announce(message: SpokenText): Promise<void> {
    await this.stop();
    this.playCue(message.cue);
    await this.speak(message.text);
  }

  public async speak(text: string): Promise<void> {
    if (!text.trim()) {
      return;
    }
    const cfg = vscode.workspace.getConfiguration("codeHear");
    const voice = cfg.get<string>("voice", "").trim() || undefined;
    const rate = cfg.get<number>("rate", 1);
    await new Promise<void>((resolve) => {
      try {
        say.speak(text, voice, rate, () => {
          resolve();
        });
      } catch {
        resolve();
      }
    });
  }

  public async stop(): Promise<void> {
    try {
      say.stop();
    } catch {}
    if (this.cueProc) {
      this.cueProc.kill();
      this.cueProc = undefined;
    }
  }

  private playCue(name?: CueName): void {
    const cfg = vscode.workspace.getConfiguration("codeHear");
    if (!name || !cfg.get<boolean>("enableCues", true)) {
      return;
    }
    const file = this.context.asAbsolutePath(path.join("resources", "cues", `${name}.wav`));
    if (!fs.existsSync(file)) {
      return;
    }
    try {
      this.cueProc = this.player.play(file, () => {
        this.cueProc = undefined;
      });
    } catch {
      this.cueProc = undefined;
    }
  }
}
