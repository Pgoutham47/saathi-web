import type { Text } from "./api";

/** Phase 7: the readiness score, its public method, and the admin reports (shapes the API returns). */

export type ReadinessBand = "ready" | "getting_there" | "needs_work";

export interface ScorePart {
  id: string;
  weight: number;
  points: number;
  measured: boolean;
  reason: Text;
  tip: Text | null;
}

export interface ReadinessScore {
  version: string;
  calibrated: false;
  score: number;
  band: ReadinessBand;
  parts: ScorePart[];
  label: Text;
  notADecision: Text;
  /** Applicant view only: true once the file was sent (the score is then fixed). */
  sent?: boolean;
}

export interface PublicGroup {
  group: string;
  suppressed: boolean;
  files?: number;
  approvalRate?: number | null;
  readyShare?: number | null;
  medianScore?: number;
}

export interface ScoreMethod {
  method: {
    version: string;
    publishedOn: string;
    calibrated: boolean;
    label: Text;
    notADecision: Text;
    bandCuts: { ready: number; gettingThere: number };
    inputs: { id: string; weight: number; name: Text; measures: Text; bands: Text }[];
  };
  calibration:
    | { status: "not_enough_outcomes"; outcomes: number; needed: number }
    | { status: "ready"; outcomes: number; ordered: boolean | null; bands: { band: ReadinessBand; loans: number; onTimeRate: number | null }[] };
  fairness: { month: string; files: number; minGroup: number; gender: PublicGroup[]; area: PublicGroup[]; flagged: number; proxyCheckPassed: boolean };
}

export interface FunnelStep {
  step: "interview" | "results" | "documents" | "review" | "sent" | "decision";
  reached: number;
  stoppedHere: number;
}

export interface OverviewSection {
  started: number;
  sent: number;
  finished: number;
  approved: number;
  rejected: number;
  funnel: FunnelStep[];
  savings: { files: number; filesWithSaving: number; totalYearly: number; averagePerFile: number | null; medianWhereSaving: number | null };
  followingTheMoney: { files: number; decided: number; averageRounds: number | null; filesWithNoRounds: number; averageDaysToDecision: number | null; medianDaysToDecision: number | null };
}

export type Segment = "person_self" | "person_helper" | "group_self" | "group_helper";

export interface OverviewReport {
  period: string;
  all: OverviewSection;
  segments: Record<Segment, OverviewSection>;
}

export interface FairnessGroup {
  group: string;
  suppressed: boolean;
  files?: number;
  decided?: number;
  approvalRate?: number | null;
  readyShare?: number | null;
  score?: { mean: number; median: number; q1: number; q3: number };
  bands?: Record<ReadinessBand, number>;
  averageDaysToDecision?: number | null;
  readyRepaidOnTimeRate?: number | null;
}

export interface FairnessReport {
  month: string;
  version: string;
  files: number;
  minGroup: number;
  dimensions: Record<"gender" | "area" | "district" | "social_category" | "applicant", FairnessGroup[]>;
  gaps: { dimension: string; metric: string; highest: { group: string; value: number }; lowest: { group: string; value: number }; points: number; flagged: boolean }[];
  flagged: number;
  proxyCheck: { rows: number; passed: boolean; compared: number; findings: { input: string; dimension: string; group: string; n: number; smd: number; level: string }[]; largest: { input: string; dimension: string; group: string; smd: number } | null };
}

export type CalibrationReport = ScoreMethod["calibration"] & { version?: string; byCheckpoint?: { months: number; loans: number; onTimeRate: number | null }[] };
