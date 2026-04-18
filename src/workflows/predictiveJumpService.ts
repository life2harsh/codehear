import * as vscode from "vscode";

export interface PredictedLocation {
  label: string;
  rationale: string;
  confidence: number;
  uri: vscode.Uri;
  position: vscode.Position;
}

interface PredictionBucket {
  createdAt: number;
  items: PredictedLocation[];
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export class PredictiveJumpService {
  private readonly buckets = new Map<string, PredictionBucket>();

  public store(documentUri: vscode.Uri, predictions: PredictedLocation[]): void {
    this.buckets.set(documentUri.toString(), {
      createdAt: Date.now(),
      items: predictions.slice(0, 3),
    });
  }

  public get(documentUri: vscode.Uri): PredictedLocation[] {
    const bucket = this.buckets.get(documentUri.toString());
    if (!bucket) {
      return [];
    }

    return bucket.items.slice();
  }

  public getAt(documentUri: vscode.Uri, index: number): PredictedLocation | undefined {
    const items = this.get(documentUri);
    return items[index];
  }

  public clear(documentUri: vscode.Uri): void {
    this.buckets.delete(documentUri.toString());
  }

  public shouldJump(prediction: PredictedLocation, minConfidence: number): boolean {
    return clamp01(prediction.confidence) >= clamp01(minConfidence);
  }

  public formatPrediction(prediction: PredictedLocation, index: number): string {
    const confidencePercent = Math.round(clamp01(prediction.confidence) * 100);
    return `Prediction ${index}. ${prediction.label}. Confidence ${confidencePercent} percent. Rationale: ${prediction.rationale}`;
  }
}
