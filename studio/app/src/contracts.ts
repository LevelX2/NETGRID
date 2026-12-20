import type {
  ExecutionConfig,
  ObservedExecution,
  ObservedUsage,
} from "./execution.ts";
import type { SetProjectSnapshot, WorkflowTask } from "./workflow.ts";
import type {
  BasicDesignSession,
  BasicDesignSessionView,
  BasicTask,
  BasicDesignCard,
} from "./basic-design.ts";

/** Shared output bound for SDK schema, project envelopes and author prompts. */
export const MAX_PROPOSAL_BODY_CHARACTERS = 24_000;
/** Whole-set rough concepts remain complete without raising production limits. */
export const MAX_BASIC_DESIGN_BODY_CHARACTERS = 512_000;

export type TaskStatus =
  | "queued"
  | "running"
  | "submitted"
  | "accepted"
  | "changes_requested"
  | "failed"
  | "cancelled"
  | "stale";
export type RunStatus =
  | "ready"
  | "running"
  | "paused"
  | "review_ready"
  | "attention"
  | "cancelled";
export type Verdict = "pass" | "revise" | "blocked" | "not_evaluated";
export type LocaleText = {
  title: string;
  subtitle: string | null;
  rulesText: string;
};
export type Finding = {
  affectedCards?: string;
  comparison?: string;
  options?: string[];
  severity: "critical" | "major" | "minor" | "idea";
  category: string;
  observation: string;
  evidence: string;
  recommendation: string;
};
export type WorkerResult = {
  localizations: { de: LocaleText; en: LocaleText } | null;
  reviewDecisions: {
    taskId: string;
    inputHash: string;
    decision: "accept" | "changes_requested" | "blocked";
    reason: string;
  }[];
  summary: string;
  verdict: Verdict;
  findings: Finding[];
  proposal: { title: string; body: string; rationale: string } | null;
  nextStep: string;
};
/** Identity of the stored result, never a claim that its prose is complete. */
export type StoredResultEvidence = {
  kind: "exact_stored_worker_result";
  taskId: string;
  attempt: number;
  inputHash: string;
  resultHash: string;
  rawResponse:
    | { status: "recorded_and_matches"; hash: string }
    | { status: "not_recorded" };
};
/** Immutable material for an ordinary author correction, never retry authority. */
export type ReturnedPlanSource = {
  kind: "exact_returned_work_plan";
  source: {
    taskId: string;
    attempt: number;
    inputHash: string;
    outputHash: string;
    resultHash: string;
    planHash: string;
    reviewerSessionId: string;
    reviewerTaskId: string;
    reviewerInputHash: string;
  };
  planBody: string;
  historicalLeadReason: string | null;
  authority: "historical_context_only";
};
/** One explicit Studio-lead decision for exactly one subsequent assignment. */
export type LeadRetryDirective = {
  readonly kind: "explicit_lead_retry";
  readonly commandId: string;
  readonly taskId: string;
  readonly authorizedAt: string;
  readonly reason: string;
  readonly from: {
    readonly attempt: number;
    readonly inputHash: string;
    readonly sourceRevision: string;
    readonly roleRevision: string;
    readonly inputCardHash: string | null;
    readonly validSubmissions: number;
  };
  readonly to: {
    readonly attempt: number;
    readonly sourceRevision: string;
    readonly roleRevision: string;
    readonly inputCardHash: string | null;
  };
};
/** Technical resubmissions retain the original task attempt and source binding. */
export type SubmissionRejection = {
  submission: number;
  at: string;
  inputHash: string;
  sessionId: string;
  response: string;
  diagnostic: { code: string; message: string };
  usage: ObservedUsage;
  execution: ObservedExecution | null;
  correctionRequested: boolean;
};
export type SubmissionRepair = {
  correction: number;
  maxCorrections: 2;
  rejection: SubmissionRejection;
};
export type Role = {
  execution?: ExecutionConfig;
  id: string;
  name: string;
  description: string;
  instructions: string;
  skillPath: string;
  revision: string;
  executable: boolean;
};
export type Card = {
  texts: { de: LocaleText | null; en: LocaleText | null };
  id: string;
  title: string;
  side: "corp" | "runner";
  group: "pilot" | "redline-override";
  body: string;
  context: string;
  revision: number;
  hash: string;
  sourcePath: string;
  sourceHash: string;
  sourceLine: number;
  gates: {
    rules: string;
    names: string;
    balance: string;
    implementation: string;
    ai: string;
    art: string;
  };
};
export type Limits = {
  concurrency: number;
  maxTasks: number;
  maxMinutes: number | null;
  tokenBudget: number | null;
};
export type Assessment = {
  edition: string;
  setId: string;
  title: string;
  count: number;
  main: string;
  mode: "main" | "development";
  objective: string;
};
export type Run = {
  assessment?: Assessment;
  id: string;
  name: string;
  status: RunStatus;
  createdAt: string;
  startedAt: string | null;
  activeMs: number;
  limits: Limits;
  usage: { input: number; cached: number; output: number };
  reason: string | null;
};
export type Task = {
  productionWorkerSlot?: number;
  capacityFailures?: number;
  retryAt?: number;
  conflictRetry?: true;
  conflictKeys?: string[];
  checkRepair?: { hint: string; args: string[] };
  basicDesign?: BasicTask;
  supersededSetReview?: {
    kind: "unplanned_macro_review";
    requiredTaskId: string;
    requiredInputHash: string;
    checkpointId: string;
    originalError: { code: string; message: string };
  };
  leadRetry?: LeadRetryDirective;
  submissionBlock?: { taskId: string; code: string; message: string };
  submissionRejections?: number;
  workflow?: WorkflowTask;
  usageEvidence?: Pick<ObservedUsage, "source" | "complete">;
  usageDiagnostic?: { code: string; message: string } | null;
  execution?: {
    requested: ExecutionConfig;
    observed: ObservedExecution | null;
  };
  id: string;
  runId: string;
  roleId: string;
  cardId: string | null;
  objective: string;
  status: TaskStatus;
  dependsOn: string[];
  reviewOf: string[];
  acceptance: {
    reviewerTaskId: string;
    reviewerRoleId: string;
    reviewerSessionId: string;
    decision: "accept" | "changes_requested" | "blocked";
    reason: string;
  } | null;
  attempt: number;
  inputHash: string;
  inputCardHash: string | null;
  roleRevision: string;
  sourceRevision: string;
  attemptToken: string | null;
  leaseUntil: string | null;
  sessionId: string | null;
  createdAt: string;
  startedAt: string | null;
  updatedAt: string;
  lastActivityAt: string | null;
  result: WorkerResult | null;
  error: { code: string; message: string; failedTests?: string[] } | null;
  reviewFeedback: string | null;
  usage: { input: number; cached: number; output: number } | null;
};
export type StudioEvent = {
  id: number;
  at: string;
  type: string;
  taskId: string | null;
  cardId: string | null;
  message: string;
};
export type Snapshot = {
  recommendations?: ReturnType<
    typeof import("./review-recommendations.ts").reviewRecommendations
  >;
  basicDesign: BasicDesignSession | null;
  basicDesignCards: BasicDesignCard[];
  basicDesignOrders: BasicDesignSessionView[];
  basicDesignNeedsReconciliation: boolean;
  sharedProductionOwnerTaskId: string | null;
  productionStall?: string;
  sharedCheckFailures: {
    test: string;
    workers: { taskId: string; slot: number; title: string }[];
  }[];
  productionPaused: boolean;
  productionControlHash: string;
  productionWorkerModels: {
    slot: number;
    observed: ObservedExecution;
    at: string;
  }[];
  setProject: SetProjectSnapshot | null;
  usageCoverage: UsageCoverage;
  previousRuns: Run[];
  revision: number;
  serverTime: string;
  controller: {
    online: boolean;
    pid: number;
    generation: string;
    heartbeatAt: string;
  };
  sourceRepository: string;
  setBrief: { title: string; body: string; hash: string; sourcePath: string };
  roles: Role[];
  cards: Card[];
  run: Run | null;
  tasks: Task[];
  events: StudioEvent[];
  capabilities: {
    id: string;
    name: string;
    available: boolean;
    reason: string;
  }[];
};
export type RunDetail = {
  usageCoverage: UsageCoverage;
  run: Run;
  tasks: Task[];
  setBrief: Snapshot["setBrief"] | null;
};
export type UsageCoverage = {
  complete: boolean;
  activeTasks: number;
  unmeasuredAttempts: number;
  partialAttempts: number;
};
export type CardApprovalUpdate = {
  card: BasicDesignCard;
  orders: BasicDesignSessionView[];
};

export type CommandResult = {
  revision: number;
  cardApproval?: CardApprovalUpdate;
  replayed?: true;
};

/** All writes use POST /api/commands, JSON, same-origin and a server-issued CSRF token.
 * GET /api/state -> Snapshot; GET /api/session -> {csrfToken}; GET /api/events -> SSE 'change'.
 * GET /api/card-implementations -> current normal registrations from sourceRepository,
 * with printed-draft comparison but no test/game claims; refreshed independently of DB revision.
 * A command returns {ok:true, ...CommandResult}; failures {error:{code,message}} and 4xx/5xx.
 */
export type Command = {
  idempotencyKey: string;
  expectedRevision: number;
  command:
    | "start_set_review"
    | "decide_recommendation"
    | "start_basic_design"
    | "import_original_cards"
    | "reconcile_basic_design"
    | "pause_production"
    | "resume_production"
    | "select_basic_design"
    | "add_basic_design_cards"
    | "iterate_basic_design"
    | "complete_basic_design_details"
    | "revise_basic_design_card_text"
    | "approve_basic_design"
    | "approve_basic_design_card"
    | "create_run"
    | "create_project"
    | "start_project"
    | "pause_project"
    | "cancel_project"
    | "set_project_concurrency"
    | "rebind_production_repository"
    | "relocate_studio_storage"
    | "start"
    | "pause"
    | "cancel"
    | "enqueue"
    | "review"
    | "retry"
    | "reconcile_usage"
    | "comment";
  // Project commands use the same revision/CSRF/idempotency contract.
  payload: Record<string, unknown>;
};
// create_run: {name, limits:{concurrency:1..6,maxTasks:1..100,maxMinutes:1..2880,tokenBudget:null|positive integer}}
// start_basic_design for additions: {setId, selection:{kind:'seeds', seeds:[{title,side,cardType,seed}]}, title?, directives?}.
// Or {setId, selection:{kind:'additions', count:1..80, sideCounts:{runner,corp}}, directives:nonempty text}.
// Side counts are nonnegative integers summing to count; card types remain open for design.
// Creates new proposal cards in the existing set; existing cards and approvals keep their bindings.
// start:{}; pause/cancel:{reason?:string}; enqueue:{roleId,cardId:null|string,objective,dependsOn?:string[]}
// review:{taskId,decision:'accept'|'changes_requested',comment}; retry:{taskId,sessionId?:string,leadReason?:string}; comment:{cardId:null|string,text}
// retry with sessionId binds an older basic-design task without changing the active work block.
// start with sessionId queues explicit resumption when another basic work block is active.
// retry also permits a submitted fully-blocked acceptance only while every original target remains identically blocked.
// An accepted targeted expert review with verdict blocked/not_evaluated requires leadReason and unchanged original proofs.
// reconcile_usage:{taskId}; only a stored failed first attempt, counters are read server-side.
// create_project:{macroRunId,title:{de,en},goal,concurrency?:1..6}; creates paused.
// start_project:{}; pause_project/cancel_project:{reason?:string}.
// set_project_concurrency:{concurrency:1..6}; applies to new claims, active work drains.
