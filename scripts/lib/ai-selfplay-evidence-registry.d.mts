import type { DatabaseSync, SQLOutputValue } from "node:sqlite";

/** Native SQLite implementation; declaration only, without runtime wrappers. */
export const REGISTRY_SCHEMA_VERSION: 1;

export type RegistryJob = {
  jobId: string;
  worktreePath?: string | null;
  branchName?: string | null;
  status?: "active" | "completed" | "abandoned";
  timestamp?: string;
  startedAt?: string;
  completedAt?: string | null;
};

export type JobPerformanceAudit = {
  expected: number;
  confirmed: number;
  problems: Array<{
    pairing: string;
    game?: string;
    reason: "games_missing" | "missing" | "inconsistent";
  }>;
};

export type RegistryDeck = {
  name?: string | null;
  size?: number | null;
  snapshotId?: string | null;
  snapshotHash?: string | null;
  sourceText?: string;
};

export type RegistryPairing = {
  id: string;
  title: string;
  jobId?: string | null;
  worktreePath?: string | null;
  branchName?: string | null;
  jobStatus?: RegistryJob["status"];
  status?: string;
  reviewDate?: string | null;
  statusText?: string | null;
  selectionSeed?: string | null;
  sourceCommit?: string | null;
  rulesProfile?: string | null;
  aiMode?: string | null;
  runner?: RegistryDeck | null;
  corp?: RegistryDeck | null;
  winnerAnalysis?: string | null;
  loserAnalysis?: string | null;
  metaAnalysis?: string | null;
  reproduction?: Record<string, unknown>;
  fullReviewMarkdown?: string | null;
  legacySourcePath?: string | null;
};

export type RegistryGame = {
  key?: string;
  ordinal?: number;
  phase?: string;
  matchId?: string | null;
  seed?: string | null;
  stateHash?: string | null;
  winner?: "Runner" | "Corp" | "Draw" | "Aborted" | null;
  runnerMatchPoints?: number | null;
  corpMatchPoints?: number | null;
  runnerAgendaPoints?: number | null;
  corpAgendaPoints?: number | null;
  terminalReason?: string | null;
  decisionCount?: number | null;
  flagsCount?: number | null;
  resultText?: string | null;
  beforeAfterText?: string | null;
  metadata?: Record<string, unknown>;
};

export type RegistryCluster = {
  id: string;
  capability: string;
  caseCount?: number;
  suspicionCount?: number;
  confirmedCount?: number;
  fixedCount?: number;
  nextProof?: string | null;
};

export type RegistryCase = {
  id: string;
  clusterId: string;
  grade: string;
  symptom: string;
  side?: string | null;
  matchContext?: string | null;
  ownerPath?: string | null;
  detailsMarkdown?: string | null;
  pairingIds?: readonly string[];
};

export type RegistryFix = {
  id: string;
  caseId?: string | null;
  title: string;
  description?: string | null;
  commitSha?: string | null;
  ownerPath?: string | null;
  tests?: readonly string[];
  beforeAfter?: Record<string, unknown>;
};

export type PairingBundle = {
  schemaVersion: 1;
  pairing: RegistryPairing;
  games?: readonly RegistryGame[];
  clusters?: readonly RegistryCluster[];
  cases?: readonly RegistryCase[];
  fixes?: readonly RegistryFix[];
  reportingSeriesId?: string;
};

export type ReportingSeries = {
  id: string;
  recipient: string;
  interval: number;
  unreportedPairingIds: string[];
  lastReportedPairingId: string | null;
  lastSentAt: string | null;
  pendingReport: unknown;
};

export type RegistryReport = {
  reportId: string;
  status: "generated" | "pending" | "sent" | "failed" | "legacy";
  htmlBody: string;
  coveredPairingIds?: readonly string[];
  seriesId?: string | null;
  series?: Pick<ReportingSeries, "id" | "recipient" | "interval"> &
    Partial<Omit<ReportingSeries, "id" | "recipient" | "interval">>;
  recipient?: string | null;
  subject?: string | null;
  outputPath?: string | null;
  sentAt?: string | null;
  createdAt?: string;
};

export type CasePairingSnapshot = {
  case_id: string;
  cluster_id: string;
  grade: string;
  side: string | null;
  match_context: string | null;
  symptom: string;
  owner_path: string | null;
  details_markdown: string | null;
  updated_at: string;
  pairing_ids: readonly string[];
};

export type CasePairingCorrection = {
  jobId: string;
  caseId: string;
  pairingId: string;
  expectedCaseFingerprint: string;
  reason: string;
};

export type RegistryRow = Record<string, SQLOutputValue>;
export type EvidenceSnapshot = {
  schemaVersion: 1;
  generatedAt: string;
  pairings: Array<Record<string, unknown>>;
  games: Array<Record<string, unknown>>;
  clusters: RegistryRow[];
  cases: Array<Record<string, unknown> & { pairing_ids: string[] }>;
  fixes: Array<Record<string, unknown>>;
};

export function resolveDefaultEvidenceDatabasePath(cwd?: string): string;
export function openEvidenceRegistry(databasePath: string): {
  db: DatabaseSync;
  databasePath: string;
};
export function backupEvidenceRegistry(
  db: DatabaseSync,
  outputPath?: string,
  options?: {
    additional?: boolean;
    verify?: (copy: DatabaseSync, path: string) => void | Promise<void>;
  },
): Promise<string>;
export function applySchema(db: DatabaseSync): void;
export function withImmediateTransaction<T>(db: DatabaseSync, work: () => T): T;
export function registerJob(db: DatabaseSync, input: RegistryJob): void;
export function jobPerformanceAudit(
  db: DatabaseSync,
  jobId: string,
): JobPerformanceAudit;
export function completeJob(
  db: DatabaseSync,
  input: {
    jobId: string;
    status?: "completed" | "abandoned";
    timestamp?: string;
  },
): JobPerformanceAudit;
export function getReportingSeries(
  db: DatabaseSync,
  seriesId: string,
): ReportingSeries;
export function registerReportingSeries(
  db: DatabaseSync,
  input: Pick<ReportingSeries, "id" | "recipient" | "interval">,
): ReportingSeries;
export function recordReport(db: DatabaseSync, input: RegistryReport): string;
export function listRegistryIdAllocations(
  db: DatabaseSync,
  kind: "pairing" | "case",
  jobId: string,
): Array<{ id: string; allocatedAt: string; consumedAt: string | null }>;
export function allocateRegistryId(
  db: DatabaseSync,
  kind: "pairing" | "case",
  jobId?: string | null,
): string;
export function importPairingBundle(
  db: DatabaseSync,
  bundle: PairingBundle,
): string;
export function casePairingCorrectionFingerprint(
  evidenceCase: CasePairingSnapshot,
): string;
export function correctCasePairing(
  db: DatabaseSync,
  input: CasePairingCorrection,
): Omit<CasePairingCorrection, "expectedCaseFingerprint"> & {
  removedLinks: 1;
  remainingPairingIds: string[];
  beforeFingerprint: string;
  afterFingerprint: string;
};
export function parseLegacyReview(
  reviewPath: string,
  markdown: string,
): PairingBundle;
export function parseLegacyMatrix(markdown: string): {
  clusters: RegistryCluster[];
  cases: RegistryCase[];
};
export function importLegacyArtifacts(
  db: DatabaseSync,
  input: {
    reviewsDir: string;
    matrixPath: string;
    reportingStatePath?: string;
    reportsDir?: string;
  },
): { pairings: number; clusters: number; cases: number; reports: number };
export function registryStatus(db: DatabaseSync): {
  schemaVersion: number;
  pairings: number;
  games: number;
  clusters: number;
  cases: number;
  openCases: number;
  fixes: number;
  reports: number;
  jobs: number;
  lastPairingId: string | null;
};
export function registryCheck(
  db: DatabaseSync,
  options?: { verifyLegacySources?: boolean },
): {
  ok: boolean;
  integrity: SQLOutputValue[];
  foreignKeyIssues: RegistryRow[];
  activeJobs: RegistryRow[];
  pendingReports: RegistryRow[];
  openReportingSeries: RegistryRow[];
  legacySourcesChecked: number;
  legacySourceIssues: Array<{
    sourceKey: string;
    sourcePath: string;
    exists: boolean;
    matches: boolean;
  }>;
};
export function getStoredReport(
  db: DatabaseSync,
  reportId: string,
): {
  report_id: string;
  series_id: string | null;
  covered_pairing_ids_json: string[];
  recipient: string | null;
  subject: string | null;
  status: RegistryReport["status"];
  html_body: string;
  output_path: string | null;
  sent_at: string | null;
  created_at: string;
};
export function exportEvidenceSnapshot(
  db: DatabaseSync,
  pairingIds?: readonly string[],
): EvidenceSnapshot;
export function writeEvidenceSnapshot(
  db: DatabaseSync,
  pairingIds: readonly string[],
  write: (chunk: string) => void,
): void;
