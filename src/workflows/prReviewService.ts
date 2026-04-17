import { execFileSync } from "node:child_process";
import * as path from "node:path";
import * as vscode from "vscode";
import { Logger } from "../diagnostics/logger";

export interface ChangedFileReview {
  path: string;
  riskLevel: "low" | "medium" | "high";
  reasons: string[];
}

export interface PrReviewReport {
  fileCount: number;
  changedFiles: ChangedFileReview[];
  reviewFirst: string[];
  narration: string;
}

export interface DiffStat {
  added: number;
  deleted: number;
}

const CODE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".py", ".java", ".c", ".cpp"]);

const normalizeGitPath = (value: string): string => {
  const trimmed = value.trim();
  if (!(trimmed.startsWith("\"") && trimmed.endsWith("\""))) {
    return trimmed;
  }

  const inner = trimmed.slice(1, -1);
  return inner.replace(/\\"/g, "\"").replace(/\\\\/g, "\\");
};

export const parseStatusChangedFiles = (output: string): string[] => {
  const files: string[] = [];
  const seen = new Set<string>();

  for (const line of output.split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }

    const payload = line.length > 3 ? line.slice(3) : "";
    const candidate = payload.includes(" -> ") ? payload.split(" -> ").pop() ?? "" : payload;
    const normalized = normalizeGitPath(candidate);

    if (!normalized || seen.has(normalized)) {
      continue;
    }

    seen.add(normalized);
    files.push(normalized);
  }

  return files;
};

export const parseDiffStats = (output: string): Map<string, DiffStat> => {
  const result = new Map<string, DiffStat>();

  for (const line of output.split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }

    const parts = line.split(/\t+/);
    if (parts.length < 3) {
      continue;
    }

    const addedRaw = parts[0];
    const deletedRaw = parts[1];
    const filePathRaw = parts[parts.length - 1];
    const filePath = normalizeGitPath(filePathRaw ?? "");
    if (!filePath) {
      continue;
    }

    result.set(filePath, {
      added: Number.parseInt(addedRaw, 10) || 0,
      deleted: Number.parseInt(deletedRaw, 10) || 0,
    });
  }

  return result;
};

const mergeDiffStats = (target: Map<string, DiffStat>, source: Map<string, DiffStat>): void => {
  for (const [file, stat] of source.entries()) {
    const previous = target.get(file) ?? { added: 0, deleted: 0 };
    target.set(file, {
      added: previous.added + stat.added,
      deleted: previous.deleted + stat.deleted,
    });
  }
};

export class PrReviewService {
  public constructor(private readonly logger: Logger) {}

  public async analyzeCurrentChanges(): Promise<PrReviewReport> {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
      return {
        fileCount: 0,
        changedFiles: [],
        reviewFirst: [],
        narration: "No workspace folder is open.",
      };
    }

    const root = workspaceFolder.uri.fsPath;
    const changedFiles = this.getChangedFiles(root)
      .filter((file) => CODE_EXTENSIONS.has(path.extname(file).toLowerCase()));
    const diffStats = this.getDiffStats(root);

    const reviews: ChangedFileReview[] = [];
    for (const relativePath of changedFiles) {
      const review = await this.reviewFile(workspaceFolder.uri, relativePath, diffStats.get(relativePath));
      if (review) {
        reviews.push(review);
      }
    }

    const sorted = reviews.sort((left, right) => this.riskWeight(right.riskLevel) - this.riskWeight(left.riskLevel));
    const reviewFirst = sorted.slice(0, 5).map((item) => `${item.path} (${item.riskLevel})`);

    const narration = sorted.length
      ? [
          `PR review summary: ${sorted.length} changed code files analyzed.`,
          `Review first: ${reviewFirst.slice(0, 3).join(", ")}.`,
          `High risk files: ${sorted.filter((item) => item.riskLevel === "high").length}.`,
        ].join(" ")
      : "No changed code files detected for review.";

    return {
      fileCount: changedFiles.length,
      changedFiles: sorted,
      reviewFirst,
      narration,
    };
  }

  private getChangedFiles(rootPath: string): string[] {
    try {
      const output = execFileSync("git", ["status", "--porcelain"], {
        cwd: rootPath,
        stdio: ["ignore", "pipe", "ignore"],
        encoding: "utf-8",
      });

      return parseStatusChangedFiles(output);
    } catch (error) {
      this.logger.warn(`Could not query changed files via git: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
  }

  private getDiffStats(rootPath: string): Map<string, DiffStat> {
    const result = new Map<string, DiffStat>();

    const queries: Array<{ args: string[]; label: string }> = [
      {
        args: ["diff", "--numstat", "--"],
        label: "unstaged",
      },
      {
        args: ["diff", "--cached", "--numstat", "--"],
        label: "staged",
      },
    ];

    for (const query of queries) {
      try {
        const output = execFileSync("git", query.args, {
          cwd: rootPath,
          stdio: ["ignore", "pipe", "ignore"],
          encoding: "utf-8",
        });

        mergeDiffStats(result, parseDiffStats(output));
      } catch (error) {
        this.logger.warn(
          `Could not query git numstat (${query.label}): ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    return result;
  }

  private async reviewFile(workspaceUri: vscode.Uri, relativePath: string, diffStat?: DiffStat): Promise<ChangedFileReview | undefined> {
    const targetUri = vscode.Uri.joinPath(workspaceUri, relativePath);

    try {
      const bytes = await vscode.workspace.fs.readFile(targetUri);
      const text = Buffer.from(bytes).toString("utf-8");

      let score = 0;
      const reasons: string[] = [];

      if (/\beval\s*\(|innerHTML\s*=|new Function\s*\(/i.test(text)) {
        score += 3;
        reasons.push("security-sensitive API usage");
      }

      if (/password|secret|token/i.test(text) && /console\.log|print\(/i.test(text)) {
        score += 3;
        reasons.push("possible secret logging");
      }

      if (/for\s*\([^)]*\)\s*\{[\s\S]{0,220}for\s*\(/.test(text)) {
        score += 2;
        reasons.push("possible nested-loop hot path");
      }

      if (/JSON\.parse\(|Array\.from\(|\.map\(|\.filter\(/.test(text) && /for\s*\(/.test(text)) {
        score += 1;
        reasons.push("collection transformations in loops");
      }

      const lineCount = text.split(/\r?\n/).length;
      if (lineCount > 450) {
        score += 1;
        reasons.push("large file complexity");
      }

      const changedLines = (diffStat?.added ?? 0) + (diffStat?.deleted ?? 0);
      if (changedLines > 120) {
        score += 2;
        reasons.push("large diff size");
      } else if (changedLines > 40) {
        score += 1;
        reasons.push("moderate diff size");
      }

      const riskLevel: ChangedFileReview["riskLevel"] = score >= 5 ? "high" : score >= 3 ? "medium" : "low";

      return {
        path: relativePath,
        riskLevel,
        reasons: reasons.length ? reasons : ["no major smells detected"],
      };
    } catch (error) {
      this.logger.warn(`Review skipped for ${relativePath}: ${error instanceof Error ? error.message : String(error)}`);
      return undefined;
    }
  }

  private riskWeight(risk: ChangedFileReview["riskLevel"]): number {
    if (risk === "high") {
      return 3;
    }

    if (risk === "medium") {
      return 2;
    }

    return 1;
  }
}
