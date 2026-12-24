import { createHash, createPrivateKey, randomUUID, sign } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { createRuntimeCardPool } from "@netgrid/catalog";
import {
  TEST_CARD_SET_ID,
  testCardsEnabledFromEnvironment,
  type ApiIssueArea,
  type ApiMatchMode,
  type Phase,
  type Side,
} from "@netgrid/shared";
import { isAiFailureSite } from "./ai-failure-site";
import { SERVER_BUILD_INFO } from "./server-build-info";

const repo = "LevelX2/NETGRID";
const day = 86400000;
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
const failures = [
  "ai_decision_failed",
  "ai_decision_action_not_legal",
  "action_exception",
  "ai_exception",
  "ai_engine_action_rejected",
] as const;
type Failure = (typeof failures)[number];
export type PublicIssueErrorClass = Failure | "process_exception";

export type IssueReference = string & {
  readonly __issueReference: unique symbol;
};

export function isIssueReference(value: unknown): value is IssueReference {
  return (
    typeof value === "string" &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      value,
    )
  );
}

export function createIssueReference(): IssueReference {
  return randomUUID() as IssueReference;
}

const privateReportStatuses = [
  "not_requested",
  "awaiting_consent",
  "queued",
  "stored",
  "transport_failed",
  "unavailable",
] as const;
export type PrivateIssueReportStatus = (typeof privateReportStatuses)[number];

/** Only verified, already public facts (never values copied from the POST body). */
export type PublicIssueFacts = Readonly<{
  occurredAt?: string;
  area?: ApiIssueArea;
  webBuild?: string;
  engineBuild?: string;
  catalogBuild?: string;
  mode?: ApiMatchMode;
  side?: Side;
  turn?: number;
  phase?: Phase;
  stateVersion?: number;
  matchVersion?: number;
  lastPublicAction?: string;
  errorClass?: PublicIssueErrorClass;
}>;

/** Callers may reuse the same server-issued reference for the same incident. */
export type IssueContext = Readonly<{
  /** Server-side participant binding or the match of a failed AI step. */
  matchId?: string;
  reference?: IssueReference;
  privateReportStatus?: PrivateIssueReportStatus;
  /** Neutral hash of the failing code position; separates different causes. */
  failureSite?: string;
  facts?: PublicIssueFacts;
}>;

const publicActions = [
  "mandatory_draw",
  "gain_credit",
  "draw_card",
  "install_card",
  "play_event",
  "play_operation",
  "advance_card",
  "score_agenda",
  "start_run",
  "jack_out",
  "rez_ice",
  "rez_card",
  "decline_rez",
  "pump_breaker",
  "break_subroutine",
  "continue_run",
  "access_card",
  "steal_agenda",
  "trash_accessed_card",
  "trash_resource",
  "decline_trash",
  "remove_tag",
  "purge_virus_counters",
  "purge_runner_virus_counters",
  "forgo_action",
  "end_turn",
] as const;
const publicModes = [
  "human_vs_human",
  "human_runner_vs_corp_ai",
  "human_corp_vs_runner_ai",
  "ai_vs_ai",
] as const satisfies readonly ApiMatchMode[];
const publicPhases = [
  "setup",
  "corp_draw_phase",
  "corp_action_phase",
  "corp_discard_phase",
  "runner_action_phase",
  "runner_discard_phase",
  "run",
  "game_over",
] as const satisfies readonly Phase[];
const publicSides = ["corp", "runner"] as const satisfies readonly Side[];
const publicErrorClasses = [...failures, "process_exception"] as const;

function allowed<T extends string>(
  values: readonly T[],
  value: unknown,
): value is T {
  return typeof value === "string" && values.some((entry) => entry === value);
}

function buildNumber(value: unknown): value is string {
  return typeof value === "string" && /^\d{1,12}$/.test(value);
}
function catalogRevision(value: unknown): value is string {
  return typeof value === "string" && /^fnv1a:[a-f0-9]{8}$/.test(value);
}
function version(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
function utcTime(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
  )
    return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString() === value;
}

type Draft = { title: string; body: string };
type Publish = (draft: Draft) => Promise<number>;
export type IssueResult =
  | { status: "published" | "duplicate"; number: number }
  | { status: "limit" | "unconfirmed" | "invalid" };

const issueAreas: Record<ApiIssueArea, string> = {
  play: "Spielvorbereitung",
  lobby: "Lobby",
  game: "Aktives Spiel",
  games: "Öffentliche Spiele",
  catalog: "Kartenkatalog",
  decks: "Deck-Editor",
  recent: "Meine Spiele",
  options: "Optionen",
  account: "Profil",
};

function isIssueArea(value: unknown): value is ApiIssueArea {
  return typeof value === "string" && Object.hasOwn(issueAreas, value);
}

type ManualPublicMetadata = {
  area: ApiIssueArea;
  webBuild?: string;
  clientMatch?: { matchVersion: number; stateVersion: number };
};

function publicDetails(
  context: IssueContext | undefined,
  defaultArea?: ApiIssueArea,
  fromClient?: ManualPublicMetadata,
): string[] {
  const values: string[] = [];
  const facts = context?.facts;
  const area = isIssueArea(facts?.area) ? facts.area : defaultArea;
  if (area) values.push("Bereich · " + issueAreas[area]);
  if (buildNumber(facts?.webBuild)) values.push("Web build " + facts.webBuild);
  else if (fromClient?.webBuild)
    values.push("Web build " + fromClient.webBuild + " (vom Client gemeldet)");
  if (buildNumber(facts?.engineBuild))
    values.push("Engine build " + facts.engineBuild);
  if (catalogRevision(facts?.catalogBuild))
    values.push("Katalogstand (Server): " + facts.catalogBuild);
  if (allowed(publicModes, facts?.mode)) values.push("Modus: " + facts.mode);
  if (allowed(publicSides, facts?.side)) values.push("Seite: " + facts.side);
  if (version(facts?.turn)) values.push("Zug: " + facts.turn);
  if (allowed(publicPhases, facts?.phase)) values.push("Phase: " + facts.phase);
  if (
    typeof context?.matchId === "string" &&
    /^match_[0-9a-f]{16}$/.test(context.matchId)
  )
    values.push("Partie: " + context.matchId);
  if (version(facts?.matchVersion) && version(facts?.stateVersion)) {
    values.push("match version " + facts.matchVersion);
    values.push("state version " + facts.stateVersion);
  } else if (fromClient?.clientMatch) {
    values.push(
      "match version " +
        fromClient.clientMatch.matchVersion +
        " · state version " +
        fromClient.clientMatch.stateVersion +
        " (vom Client gemeldet, nicht an einen Server-Spielstand gebunden)",
    );
  }
  if (allowed(publicActions, facts?.lastPublicAction))
    values.push("Letzte öffentliche Aktion: " + facts.lastPublicAction);
  if (allowed(publicErrorClasses, facts?.errorClass))
    values.push("Fehlerklasse: " + facts.errorClass);
  if (isAiFailureSite(context?.failureSite))
    values.push("Fehlerstelle: " + context.failureSite);
  if (
    isIssueReference(context?.reference) &&
    allowed(privateReportStatuses, context?.privateReportStatus)
  ) {
    values.push(
      "Privater Diagnosebericht (bei Ticketerstellung): " +
        context.privateReportStatus,
    );
  }
  return values;
}

function manualPublicMetadata(
  data: Record<string, unknown>,
): ManualPublicMetadata | undefined {
  const { area, webBuild, stateVersion, matchVersion } = data;
  if (!isIssueArea(area) || (webBuild !== undefined && !buildNumber(webBuild)))
    return;
  const hasMatch = stateVersion !== undefined || matchVersion !== undefined;
  if (hasMatch && !(version(stateVersion) && version(matchVersion))) return;
  return {
    area,
    ...(buildNumber(webBuild) ? { webBuild } : {}),
    ...(version(stateVersion) && version(matchVersion)
      ? { clientMatch: { stateVersion, matchVersion } }
      : {}),
  };
}

function manualInput(data: unknown) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const record = data as Record<string, unknown>;
  const { text, confirmed, kind = "bug" } = record;
  if (
    confirmed !== true ||
    (kind !== "bug" && kind !== "feedback") ||
    typeof text !== "string" ||
    text.trim().length < 10 ||
    text.length > 1600 ||
    /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069@`]|https?:|www\.|(?:token|bearer|password|passwort|invite|reset|cookie)\s*[:= ]|[a-zA-Z0-9_-]{32,}/iu.test(
      text,
    )
  )
    return;
  const metadata = manualPublicMetadata(record);
  if (metadata) return { kind, text: text.trim(), metadata };
}

let resolvedCatalogRevision: string | null | undefined;
function runtimeCatalogRevision(): string | undefined {
  if (resolvedCatalogRevision === undefined) {
    try {
      const testCardsEnabled = testCardsEnabledFromEnvironment(process.env);
      const pool = createRuntimeCardPool({
        excludedSetIds: testCardsEnabled ? [] : [TEST_CARD_SET_ID],
      });
      resolvedCatalogRevision =
        pool.validation.ok && catalogRevision(pool.snapshotHash)
          ? pool.snapshotHash
          : null;
    } catch {
      resolvedCatalogRevision = null;
    }
  }
  return resolvedCatalogRevision ?? undefined;
}

// A claim is durable BEFORE network I/O. A timeout may already have created a
// public issue. Never replay that POST, even following a process restart.
export class IssueReporter {
  private db: DatabaseSync;
  private sending = false;
  private inFlight = new Map<string, Promise<IssueResult>>();
  constructor(
    file: string,
    private build: string,
    private publish: Publish,
    private now = Date.now,
  ) {
    this.db = new DatabaseSync(file);
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS reports (fingerprint TEXT PRIMARY KEY, actor TEXT NOT NULL, created INTEGER NOT NULL, issue INTEGER); CREATE INDEX IF NOT EXISTS by_time ON reports(created)",
    );
  }
  // Only record a constant marker on an uncaught exception. The process must
  // terminate normally. Network I/O is deferred to the next healthy start.
  private markCrash = () => {
    try {
      this.db
        .prepare(
          "INSERT OR REPLACE INTO crash(id,build,occurred) VALUES(1,?,?)",
        )
        .run(this.build, this.now());
    } catch {
      console.error("github_crash_marker_failed");
    }
  };
  monitor() {
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS crash(id INTEGER PRIMARY KEY,build TEXT NOT NULL,occurred INTEGER NOT NULL)",
    );
    process.once("uncaughtExceptionMonitor", this.markCrash);
    const crash = this.db
      .prepare("SELECT build,occurred FROM crash WHERE id=1")
      .get();
    if (crash && typeof crash.build === "string" && /^\d+$/.test(crash.build)) {
      const key = digest(crash.build + ":process_exception");
      void this.submit(key, "auto", {
        title: "NETGRID · process_exception · Build " + crash.build,
        body:
          "Unerwarteter Abbruch des Spielservers. Letzter Abbruch (UTC) " +
          new Date(Number(crash.occurred)).toISOString(),
      });
    }
  }
  close() {
    process.off("uncaughtExceptionMonitor", this.markCrash);
    this.db.close();
  }
  private withRuntimeFacts(context?: IssueContext): IssueContext {
    const catalogBuild = runtimeCatalogRevision();
    return {
      ...context,
      facts: {
        ...context?.facts,
        ...(!buildNumber(context?.facts?.engineBuild) && buildNumber(this.build)
          ? { engineBuild: this.build }
          : {}),
        ...(catalogBuild ? { catalogBuild } : {}),
      },
    };
  }
  /** Public metadata only. No claims, network calls, text, or private capture. */
  preview(
    data: Record<string, unknown>,
    context?: IssueContext,
  ): { lines: string[] } | undefined {
    const metadata = manualPublicMetadata(data);
    if (!metadata || !buildNumber(this.build)) return;
    const verified = this.withRuntimeFacts(context);
    return {
      lines: [
        ...publicDetails(verified, metadata.area, metadata),
        "Server build " + this.build,
      ],
    };
  }
  async manual(
    data: unknown,
    actor: string,
    context?: IssueContext,
  ): Promise<IssueResult> {
    const input = manualInput(data);
    if (!input) return { status: "invalid" };
    const verified = this.withRuntimeFacts(context);
    const key = digest(
      "manual:" +
        input.text.normalize("NFKC").toLowerCase().replace(/\s+/gu, " "),
    );
    return this.submit(
      key,
      digest(actor),
      {
        title:
          (input.kind === "feedback"
            ? "NETGRID · Beta-Feedback · Build "
            : "NETGRID · Spielermeldung · Build ") + this.build,
        body: [
          ...publicDetails(verified, input.metadata.area, input.metadata),
          "",
          ...input.text.split("\n").map((line) => "    " + line),
        ].join("\n"),
      },
      verified,
    );
  }
  /** Resolves with the ticket state. Other error codes are never reported. */
  automatic(
    code: string,
    context?: IssueContext,
  ): Promise<IssueResult> | undefined {
    if (!allowed(failures, code)) return;
    const safeContext = this.withRuntimeFacts({
      ...context,
      facts: {
        ...context?.facts,
        errorClass:
          context?.facts?.errorClass === "ai_engine_action_rejected"
            ? "ai_engine_action_rejected"
            : code,
      },
    });
    const site = isAiFailureSite(context?.failureSite)
      ? ":" + context.failureSite
      : "";
    const key = digest(this.build + ":" + code + site);
    // A retry during delivery belongs to the same ticket.
    const running = this.inFlight.get(key);
    if (running) return running;
    const delivery = this.submit(
      key,
      "auto",
      {
        title: "NETGRID · " + code + " · Build " + this.build,
        body: [
          "Serverseitiger Abbruch bei der Verarbeitung eines Spielschritts.",
          "",
          ...publicDetails(safeContext, "game"),
        ].join("\n"),
      },
      safeContext,
    ).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, delivery);
    return delivery;
  }
  private claim(key: string, actor: string): IssueResult | undefined {
    const now = this.now();
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const previous = this.db
        .prepare("SELECT issue,created FROM reports WHERE fingerprint=?")
        .get(key);
      if (
        previous &&
        (actor === "auto" ||
          previous.issue === null ||
          Number(previous.created) > now - 7 * day)
      ) {
        return previous.issue
          ? { status: "duplicate", number: Number(previous.issue) }
          : { status: "unconfirmed" };
      }
      const budget = this.db
        .prepare(
          "SELECT count(*) AS total,max(created) AS latest,max(CASE WHEN actor=? THEN created END) AS personal FROM reports WHERE created>?",
        )
        .get(actor, now - day)!;
      if (
        this.sending ||
        Number(budget.total) >= 6 ||
        (budget.latest !== null && Number(budget.latest) > now - 60000) ||
        (actor !== "auto" &&
          budget.personal !== null &&
          Number(budget.personal) > now - 600000)
      )
        return { status: "limit" };
      this.db
        .prepare(
          "INSERT OR REPLACE INTO reports(fingerprint,actor,created,issue) VALUES(?,?,?,NULL)",
        )
        .run(key, actor, now);
    } finally {
      this.db.exec("COMMIT");
    }
  }
  private async submit(
    key: string,
    actor: string,
    issue: Draft,
    context?: IssueContext,
  ): Promise<IssueResult> {
    let reserved = false;
    try {
      if (!buildNumber(this.build)) return { status: "invalid" };
      const blocked = this.claim(key, actor);
      if (blocked) return blocked;
      this.sending = reserved = true;
      const reference = isIssueReference(context?.reference)
        ? context.reference
        : createIssueReference();
      const occurredAt = utcTime(context?.facts?.occurredAt)
        ? context.facts.occurredAt
        : new Date(this.now()).toISOString();
      const number = await this.publish({
        ...issue,
        body:
          issue.body +
          "\n\nServer build " +
          this.build +
          " · UTC " +
          occurredAt +
          "\n\nÖffentliche Referenz: " +
          reference,
      });
      if (!Number.isSafeInteger(number) || number < 1)
        throw Error("bad_issue_number");
      this.db
        .prepare("UPDATE reports SET issue=? WHERE fingerprint=?")
        .run(number, key);
      return { status: "published", number };
    } catch {
      console.error("github_issue_unconfirmed");
      return { status: "unconfirmed" };
    } finally {
      if (reserved) this.sending = false;
    }
  }
}

export function githubPublisher(
  installation: string,
  appToken: () => string,
  request = fetch,
): Publish {
  async function post(route: string, auth: string, data: unknown) {
    const res = await request("https://api.github.com/" + route, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      headers: {
        authorization: "Bearer " + auth,
        accept: "application/vnd.github+json",
        "content-type": "application/json",
        "user-agent": "NETGRID-Issues",
      },
      body: JSON.stringify(data),
    });
    if (res.status !== 201) throw Error("github_request_failed");
    return res.json();
  }
  return async (draft) => {
    const access = await post(
      "app/installations/" + installation + "/access_tokens",
      appToken(),
      { repository_ids: [1233333296], permissions: { issues: "write" } },
    );
    if (!access || typeof access.token !== "string" || !access.token)
      throw Error("github_access_denied");
    const issue = await post("repos/" + repo + "/issues", access.token, draft);
    return issue.number;
  };
}

export function configuredIssueReporter(profile: string, env = process.env) {
  const {
    NETGRID_GITHUB_APP_ID: app,
    NETGRID_GITHUB_INSTALLATION_ID: installation,
    NETGRID_GITHUB_KEY_FILE: file,
    NETGRID_DATA_ROOT: root,
  } = env;
  if ([app, installation, file].every((value) => value === undefined)) return;
  const build = SERVER_BUILD_INFO.buildNumber;
  if (
    profile !== "private_internet" ||
    !app ||
    !installation ||
    !/^\d+$/.test(app) ||
    !/^\d+$/.test(installation) ||
    !file ||
    !isAbsolute(file) ||
    !root ||
    !isAbsolute(root) ||
    !build ||
    !/^\d+$/.test(build)
  )
    throw Error("invalid_issue_config");
  const key = createPrivateKey(readFileSync(file));
  if (key.asymmetricKeyType !== "rsa") throw Error("invalid_issue_key_type");
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return new IssueReporter(
    join(root, "runtime", "github-issues.sqlite"),
    build,
    githubPublisher(installation, () => {
      const now = Math.floor(Date.now() / 1000);
      const payload =
        encode({ alg: "RS256", typ: "JWT" }) +
        "." +
        encode({ iat: now - 60, exp: now + 300, iss: app });
      return (
        payload +
        "." +
        sign("RSA-SHA256", Buffer.from(payload), key).toString("base64url")
      );
    }),
  );
}
