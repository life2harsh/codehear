import * as path from "node:path";
import * as vscode from "vscode";
import { LocalAiService } from "../ai/localAiService";
import { CodeHearSettings } from "../config/types";
import { Logger } from "../diagnostics/logger";

export interface RepoInsightReport {
  architectureMap: string[];
  dataFlowPath: string[];
  riskyHotspots: string[];
  entrypoints: string[];
  narration: string;
}

interface Hotspot {
  path: string;
  score: number;
  reasons: string[];
}

const RELATIVE_JOIN = (workspaceRoot: string, filePath: string): string =>
  path.relative(workspaceRoot, filePath).replace(/\\/g, "/");

const take = <T>(items: T[], count: number): T[] => items.slice(0, count);

export class RepoInsightService {
  public constructor(
    private readonly localAiService: LocalAiService,
    private readonly logger: Logger,
  ) {}

  public async buildReport(settings: CodeHearSettings): Promise<RepoInsightReport> {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
      return {
        architectureMap: [],
        dataFlowPath: [],
        riskyHotspots: [],
        entrypoints: [],
        narration: "No workspace folder is open.",
      };
    }

    const files = await vscode.workspace.findFiles(
      "**/*.{ts,tsx,js,jsx,py,java,c,cpp}",
      "**/{node_modules,.git,out,dist,build}/**",
      450,
    );

    const architectureCounter = new Map<string, number>();
    const entrypoints: string[] = [];
    const dataFlowCandidates: string[] = [];
    const hotspots: Hotspot[] = [];

    for (const file of files) {
      const relativePath = RELATIVE_JOIN(workspaceFolder.uri.fsPath, file.fsPath);
      const segments = relativePath.split("/");
      const module = segments.length > 1 ? segments[0] : "root";
      architectureCounter.set(module, (architectureCounter.get(module) ?? 0) + 1);

      const fileName = path.basename(relativePath).toLowerCase();
      if (/^(main|app|server|index|extension)\./.test(fileName)) {
        entrypoints.push(relativePath);
      }

      if (/(controller|route|api|handler|service|repository|repo|dao|store|db)/i.test(relativePath)) {
        dataFlowCandidates.push(relativePath);
      }

      const hotspot = await this.analyzeHotspot(file, relativePath);
      if (hotspot) {
        hotspots.push(hotspot);
      }
    }

    const architectureMap = [...architectureCounter.entries()]
      .sort((left, right) => right[1] - left[1])
      .map(([name, count]) => `${name} (${count} files)`);

    const dataFlowPath = this.estimateDataFlow(dataFlowCandidates);
    const riskyHotspots = hotspots
      .sort((left, right) => right.score - left.score)
      .slice(0, 6)
      .map((hotspot) => `${hotspot.path}: ${hotspot.reasons.join(", ")}`);

    const deterministicNarration = [
      `Repo overview: ${files.length} code files scanned across ${architectureMap.length} modules.`,
      architectureMap.length ? `Architecture map starts with ${take(architectureMap, 4).join("; ")}.` : "Architecture map unavailable.",
      dataFlowPath.length ? `Likely data flow path: ${dataFlowPath.join(" -> ")}.` : "Data flow path could not be inferred.",
      entrypoints.length ? `Entrypoints include ${take(entrypoints, 4).join(", ")}.` : "No clear entrypoints detected.",
      riskyHotspots.length ? `Top hotspots: ${take(riskyHotspots, 3).join(" | ")}.` : "No obvious risk hotspots detected.",
    ].join(" ");

    const narration = await this.maybeEnhanceNarration(deterministicNarration, settings);

    return {
      architectureMap: take(architectureMap, 8),
      dataFlowPath,
      riskyHotspots,
      entrypoints: take(entrypoints, 8),
      narration,
    };
  }

  private async analyzeHotspot(file: vscode.Uri, relativePath: string): Promise<Hotspot | undefined> {
    try {
      const bytes = await vscode.workspace.fs.readFile(file);
      const text = Buffer.from(bytes).toString("utf-8");
      const lineCount = text.split(/\r?\n/).length;

      let score = 0;
      const reasons: string[] = [];

      if (/\beval\s*\(|innerHTML\s*=|new Function\s*\(/i.test(text)) {
        score += 3;
        reasons.push("security-sensitive APIs");
      }

      if (/\bexec\s*\(|spawn\s*\(|child_process/i.test(text)) {
        score += 2;
        reasons.push("process execution");
      }

      if (/\bTODO\b|\bFIXME\b/i.test(text)) {
        score += 1;
        reasons.push("todo/fixme debt");
      }

      if (/for\s*\([^)]*\)\s*\{[\s\S]{0,220}for\s*\(/.test(text) || /while\s*\([^)]*\)\s*\{[\s\S]{0,220}while\s*\(/.test(text)) {
        score += 2;
        reasons.push("nested loops");
      }

      if (lineCount > 450) {
        score += 1;
        reasons.push("large file");
      }

      if (score <= 0) {
        return undefined;
      }

      return {
        path: relativePath,
        score,
        reasons,
      };
    } catch (error) {
      this.logger.warn(`Failed hotspot scan for ${relativePath}: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }

  private estimateDataFlow(candidates: string[]): string[] {
    const normalized = candidates
      .map((candidate) => candidate.toLowerCase())
      .map((candidate, index) => ({ original: candidates[index], lower: candidate }));

    const api = normalized.find((entry) => /(route|controller|api|handler)/.test(entry.lower))?.original;
    const service = normalized.find((entry) => /(service|usecase|manager)/.test(entry.lower))?.original;
    const storage = normalized.find((entry) => /(repo|repository|dao|store|db)/.test(entry.lower))?.original;

    return [api, service, storage].filter((value): value is string => Boolean(value));
  }

  private async maybeEnhanceNarration(baseNarration: string, settings: CodeHearSettings): Promise<string> {
    if (!settings.localAI.enabled) {
      return baseNarration;
    }

    try {
      return await this.localAiService.generate(
        [
          "Rewrite this repo overview narration into 4 concise spoken sentences for blind developers.",
          "Keep deterministic facts and avoid speculation.",
          "Text:",
          baseNarration,
        ].join("\n"),
        settings,
        {
          maxTokens: 280,
          temperature: 0.15,
        },
      );
    } catch (error) {
      this.logger.warn(`Repo overview AI enhancement unavailable: ${error instanceof Error ? error.message : String(error)}`);
      return baseNarration;
    }
  }
}
