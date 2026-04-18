import * as vscode from "vscode";
import { AudioManager } from "./audioManager";
import { CodeHearSettings, SonarDepthMapping } from "../config/types";
import { SemanticContext } from "../types/semantic";

interface SonarSnapshot {
  depth: number;
  category: string;
  line: number;
}

export class SonarService {
  private readonly snapshotByDocument = new Map<string, SonarSnapshot>();
  private lastPlayedAt = 0;

  public constructor(private readonly audioManager: AudioManager) {}

  public async emitForContext(
    editor: vscode.TextEditor,
    context: SemanticContext,
    settings: CodeHearSettings,
  ): Promise<void> {
    if (!settings.sonar?.enabled) {
      return;
    }

    if (!settings.enableEarcons) {
      return;
    }

    const now = Date.now();
    if (now - this.lastPlayedAt < 350) {
      return;
    }

    const key = editor.document.uri.toString();
    const previous = this.snapshotByDocument.get(key);
    const depth = this.computeDepth(context);
    const depthMapping = settings.sonar.depthMapping;

    const intensity = Math.max(1, Math.min(5, settings.sonar.intensity));

    if (previous) {
      const delta = depth - previous.depth;
      const threshold = this.depthThreshold(depthMapping);

      if (delta >= threshold) {
        await this.audioManager.playEarconCue("tick", settings);
      } else if (delta <= -threshold) {
        await this.audioManager.playEarconCue("pop", settings);
      }

      if (depthMapping === "sensitive" && Math.abs(delta) >= 2) {
        await this.audioManager.playEarconCue(delta > 0 ? "tick" : "pop", settings);
      }

      if (
        previous.category !== context.category &&
        (previous.category === "function" || previous.category === "method" || previous.category === "class")
      ) {
        await this.audioManager.playEarconCue("pop", settings);
      }
    }

    if (settings.sonar.errorProximityAlerts) {
      const nearestDiagnosticDistance = this.findNearestDiagnosticDistance(editor.document.uri, context.cursorLine - 1);
      const proximityThreshold =
        depthMapping === "sensitive"
          ? Math.max(3, intensity)
          : depthMapping === "stepped"
            ? Math.max(1, intensity - 2)
            : Math.max(2, intensity - 1);

      if (nearestDiagnosticDistance >= 0 && nearestDiagnosticDistance <= proximityThreshold) {
        await this.audioManager.playEarconCue("swoosh", settings);
      }
    }

    if (intensity >= 4 && (context.lineSpan ?? 0) >= 35) {
      await this.audioManager.playEarconCue("tick", settings);
    }

    this.snapshotByDocument.set(key, {
      depth,
      category: context.category,
      line: context.cursorLine,
    });
    this.lastPlayedAt = now;
  }

  private computeDepth(context: SemanticContext): number {
    let depth = 0;
    let pointer = context.node.parent;

    while (pointer) {
      if (pointer.isNamed) {
        depth += 1;
      }

      pointer = pointer.parent;
    }

    return depth;
  }

  private findNearestDiagnosticDistance(uri: vscode.Uri, line: number): number {
    const diagnostics = vscode.languages.getDiagnostics(uri);
    if (!diagnostics.length) {
      return -1;
    }

    let nearest = Number.MAX_SAFE_INTEGER;
    for (const diagnostic of diagnostics) {
      const distance = Math.abs(diagnostic.range.start.line - line);
      if (distance < nearest) {
        nearest = distance;
      }
    }

    return nearest;
  }

  private depthThreshold(mapping: SonarDepthMapping): number {
    if (mapping === "stepped") {
      return 2;
    }

    return 1;
  }
}
