import { IntentState } from "./intentStateEngine";

export interface HandoffReadinessInput {
  unresolvedDiagnostics: number;
  riskScore: number;
  recentTestFailures: number;
  missionActive: boolean;
  missionCompleted: boolean;
  missionProgressRatio: number;
  bookmarkCount: number;
  landmarkCount: number;
  intentState: IntentState;
}

export interface HandoffReadinessReport {
  score: number;
  confidence: number;
  readiness: "not-ready" | "needs-attention" | "ready";
  blockers: string[];
  nextActions: string[];
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const clamp01 = (value: number): number => clamp(value, 0, 1);

export class HandoffReadinessService {
  public evaluate(input: HandoffReadinessInput): HandoffReadinessReport {
    let score = 100;
    const blockers: string[] = [];
    const nextActions: string[] = [];

    if (input.unresolvedDiagnostics > 0) {
      const penalty = Math.min(35, input.unresolvedDiagnostics * 5);
      score -= penalty;
      blockers.push(`${input.unresolvedDiagnostics} unresolved diagnostics remain.`);
      nextActions.push("Resolve diagnostics before handoff.");
    }

    if (input.riskScore >= 70) {
      score -= 22;
      blockers.push("High live risk pulse is active.");
      nextActions.push("Review top-risk region and add rationale notes.");
    } else if (input.riskScore >= 45) {
      score -= 12;
      nextActions.push("Re-check medium-risk changes and confirm safeguards.");
    }

    if (input.recentTestFailures > 0) {
      score -= Math.min(20, input.recentTestFailures * 6);
      blockers.push("Recent test failures are unresolved.");
      nextActions.push("Run impacted tests and capture pass/fail status.");
    }

    if (input.missionActive && !input.missionCompleted) {
      const missionPenalty = Math.round((1 - clamp01(input.missionProgressRatio)) * 15);
      score -= missionPenalty;
      blockers.push("Active mission is incomplete.");
      nextActions.push("Advance mission to next checkpoint or complete mission.");
    }

    if (input.bookmarkCount < 1) {
      score -= 6;
      nextActions.push("Add at least one bookmark for handoff anchors.");
    }

    if (input.landmarkCount < 2) {
      score -= 6;
      nextActions.push("Capture recent landmarks for context continuity.");
    }

    if (input.intentState === "stuck") {
      score -= 10;
      blockers.push("Current intent indicates stuck state.");
      nextActions.push("Run context rescue and summarize next deterministic step.");
    }

    score = clamp(score, 0, 100);

    const readiness: HandoffReadinessReport["readiness"] =
      score >= 80 ? "ready" : score >= 55 ? "needs-attention" : "not-ready";

    const confidence = clamp01(
      0.6 + Math.min(0.25, (input.bookmarkCount + input.landmarkCount) * 0.02) + (input.missionActive ? 0.05 : 0),
    );

    return {
      score,
      confidence,
      readiness,
      blockers,
      nextActions: [...new Set(nextActions)].slice(0, 5),
    };
  }

  public format(report: HandoffReadinessReport): string {
    const confidencePercent = Math.round(clamp01(report.confidence) * 100);
    const blockerText = report.blockers.length ? report.blockers.join(" ") : "No blockers detected.";
    const actionText = report.nextActions.length ? report.nextActions.join(" ") : "No immediate action required.";

    return [
      `Handoff readiness is ${report.readiness}.`,
      `Score ${report.score} with confidence ${confidencePercent} percent.`,
      `Blockers: ${blockerText}`,
      `Next actions: ${actionText}`,
    ].join(" ");
  }
}
