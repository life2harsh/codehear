export interface RiskLineInput {
  line: number;
  text: string;
}

export interface RiskPulseInput {
  filePath: string;
  changedLines: RiskLineInput[];
  diagnosticsCount: number;
}

export interface RiskRegion {
  filePath: string;
  line: number;
  reason: string;
  score: number;
}

export interface RiskPulse {
  score: number;
  confidence: number;
  level: "low" | "medium" | "high";
  reasons: string[];
  topRegion?: RiskRegion;
  updatedAt: number;
}

export interface RiskPulseUpdate {
  pulse: RiskPulse;
  crossedThreshold: boolean;
  previousScore: number;
  increaseReasons: string[];
}

const SIGNALS: Array<{ pattern: RegExp; reason: string; weight: number }> = [
  {
    pattern: /\bauth|token|jwt|session|permission|role|acl|validate|saniti[sz]e\b/i,
    reason: "auth or validation edits",
    weight: 22,
  },
  {
    pattern: /\btry|catch|throw|error|exception|finally\b/i,
    reason: "error-handling edits",
    weight: 16,
  },
  {
    pattern: /\bif|else|switch|case|guard|return|break|continue\b/i,
    reason: "control-flow edits",
    weight: 14,
  },
  {
    pattern: /\bretry|timeout|backoff|throttle|circuit|deadline\b/i,
    reason: "retry or timeout logic edits",
    weight: 14,
  },
  {
    pattern: /\bsecret|credential|apikey|api_key|password|encrypt|decrypt|cors\b/i,
    reason: "security-sensitive logic edits",
    weight: 20,
  },
];

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

const toLevel = (score: number): RiskPulse["level"] => {
  if (score >= 70) {
    return "high";
  }

  if (score >= 40) {
    return "medium";
  }

  return "low";
};

const scorePathRisk = (filePath: string): { score: number; reason?: string } => {
  if (/auth|security|permission|config|secret|env|credential|token|policy/i.test(filePath)) {
    return { score: 18, reason: "security-sensitive file edited" };
  }

  if (/package\.json|settings\.json|\.env|docker|compose|pipeline|workflow/i.test(filePath)) {
    return { score: 12, reason: "configuration-surface file edited" };
  }

  return { score: 0 };
};

export class RiskPulseService {
  private readonly pulseByFile = new Map<string, RiskPulse>();
  private currentPulse: RiskPulse = {
    score: 0,
    confidence: 0.5,
    level: "low",
    reasons: ["No active risky edit signals."],
    updatedAt: Date.now(),
  };

  public update(input: RiskPulseInput, announceThreshold: number): RiskPulseUpdate {
    const previous = this.pulseByFile.get(input.filePath);
    const previousScore = previous?.score ?? 0;

    const uniqueReasons = new Set<string>();
    const lineScores = new Map<number, { score: number; reason: string }>();

    let rawScore = 0;

    const pathRisk = scorePathRisk(input.filePath);
    if (pathRisk.score > 0) {
      rawScore += pathRisk.score;
      if (pathRisk.reason) {
        uniqueReasons.add(pathRisk.reason);
      }
    }

    for (const changedLine of input.changedLines) {
      const text = changedLine.text ?? "";
      let thisLineScore = 0;
      let topReason = "general structural edit";

      for (const signal of SIGNALS) {
        if (signal.pattern.test(text)) {
          uniqueReasons.add(signal.reason);
          thisLineScore += signal.weight;
          topReason = signal.reason;
        }
      }

      if (thisLineScore > 0) {
        const existing = lineScores.get(changedLine.line);
        if (!existing || existing.score < thisLineScore) {
          lineScores.set(changedLine.line, {
            score: thisLineScore,
            reason: topReason,
          });
        }
      }
    }

    rawScore += Math.min(45, [...lineScores.values()].reduce((sum, item) => sum + item.score, 0));
    rawScore += Math.min(20, input.diagnosticsCount * 4);

    if (input.diagnosticsCount > 0) {
      uniqueReasons.add("diagnostic pressure near edited code");
    }

    const score = Math.min(100, rawScore);
    const reasons = [...uniqueReasons];

    const topRegionEntry = [...lineScores.entries()].sort((left, right) => right[1].score - left[1].score)[0];
    const topRegion = topRegionEntry
      ? {
          filePath: input.filePath,
          line: topRegionEntry[0],
          reason: topRegionEntry[1].reason,
          score: topRegionEntry[1].score,
        }
      : undefined;

    const confidence = clamp01(
      0.45 + Math.min(0.35, input.changedLines.length * 0.02 + reasons.length * 0.05) + (score >= 70 ? 0.1 : 0),
    );

    const pulse: RiskPulse = {
      score,
      confidence,
      level: toLevel(score),
      reasons: reasons.length ? reasons : ["No active risky edit signals."],
      topRegion,
      updatedAt: Date.now(),
    };

    this.pulseByFile.set(input.filePath, pulse);
    this.currentPulse = this.pickCurrentPulse();

    const threshold = Math.max(1, announceThreshold);
    const crossedThreshold = previousScore < threshold && pulse.score >= threshold;
    const previousReasons = new Set(previous?.reasons ?? []);
    const increaseReasons = pulse.reasons.filter((reason) => !previousReasons.has(reason));

    return {
      pulse,
      crossedThreshold,
      previousScore,
      increaseReasons: increaseReasons.length ? increaseReasons : pulse.reasons.slice(0, 2),
    };
  }

  public clearFile(filePath: string): void {
    this.pulseByFile.delete(filePath);
    this.currentPulse = this.pickCurrentPulse();
  }

  public getCurrentPulse(): RiskPulse {
    return this.currentPulse;
  }

  public getTopRiskRegion(): RiskRegion | undefined {
    return this.currentPulse.topRegion;
  }

  public explainCurrentPulse(): string {
    const confidencePercent = Math.round(this.currentPulse.confidence * 100);
    return [
      `Risk pulse is ${this.currentPulse.level}.`,
      `Score ${this.currentPulse.score} with confidence ${confidencePercent} percent.`,
      `Why: ${this.currentPulse.reasons.join(", ")}.`,
      this.currentPulse.topRegion
        ? `Top risk region is line ${this.currentPulse.topRegion.line + 1} in ${this.currentPulse.topRegion.filePath}.`
        : "No specific top-risk region is currently tracked.",
    ].join(" ");
  }

  private pickCurrentPulse(): RiskPulse {
    const all = [...this.pulseByFile.values()];
    if (!all.length) {
      return {
        score: 0,
        confidence: 0.5,
        level: "low",
        reasons: ["No active risky edit signals."],
        updatedAt: Date.now(),
      };
    }

    return all.sort((left, right) => right.score - left.score)[0];
  }
}
