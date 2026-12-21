import { createHash, createPrivateKey, sign } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import type { ApiIssueArea } from "@netgrid/shared";
import { SERVER_BUILD_INFO } from "./server-build-info";

const repo = "LevelX2/NETGRID";
const day = 86400000;
const digest = (text: string) =>
  createHash("sha256").update(text).digest("hex");
type Failure =
  | "ai_decision_failed"
  | "ai_decision_action_not_legal"
  | "action_exception"
  | "ai_exception";
type Draft = { title: string; body: string };
type Publish = (draft: Draft) => Promise<number>;
type Result =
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

function manualInput(data: unknown) {
  if (!data || typeof data !== "object") return;
  const {
    text,
    confirmed,
    area,
    webBuild,
    stateVersion,
    matchVersion,
    kind = "bug",
  } = data as Record<string, unknown>;
  if (
    confirmed !== true ||
    (kind !== "bug" && kind !== "feedback") ||
    !isIssueArea(area) ||
    typeof text !== "string" ||
    text.trim().length < 10 ||
    text.length > 1600 ||
    /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069@`]|https?:|www\.|(?:token|bearer|password|passwort|invite|reset|cookie)\s*[:= ]|[a-zA-Z0-9_-]{32,}/iu.test(
      text,
    ) ||
    typeof webBuild !== "string" ||
    !/^\d{1,12}$/.test(webBuild)
  )
    return;
  const version = (v: unknown) =>
    typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  const match = stateVersion !== undefined || matchVersion !== undefined;
  if (match && !(version(stateVersion) && version(matchVersion))) return;
  return {
    kind,
    text: text.trim(),
    details:
      "Bereich · " +
      issueAreas[area] +
      " · Web build " +
      webBuild +
      (match
        ? " · match version " +
          matchVersion +
          " · state version " +
          stateVersion
        : ""),
  };
}

// A claim is durable BEFORE network I/O. A timeout may already have created a
// public issue. Never replay that POST, even following a process restart.
export class IssueReporter {
  private db: DatabaseSync;
  private sending = false;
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
  async manual(data: unknown, actor: string): Promise<Result> {
    const input = manualInput(data);
    if (!input) return { status: "invalid" };
    const key = digest(
      "manual:" +
        input.text.normalize("NFKC").toLowerCase().replace(/\s+/gu, " "),
    );
    return this.submit(key, digest(actor), {
      title:
        (input.kind === "feedback"
          ? "NETGRID · Beta-Feedback · Build "
          : "NETGRID · Spielermeldung · Build ") +
        this.build +
        " · " +
        key.slice(0, 8),
      body:
        input.details +
        "\n\n" +
        input.text
          .split("\n")
          .map((line) => "    " + line)
          .join("\n"),
    });
  }
  automatic(code: string) {
    if (
      code !== "ai_decision_failed" &&
      code !== "ai_decision_action_not_legal" &&
      code !== "action_exception" &&
      code !== "ai_exception"
    )
      return;
    const safe: Failure = code;
    void this.submit(digest(this.build + ":" + safe), "auto", {
      title: "NETGRID · " + safe + " · Build " + this.build,
      body:
        "Serverseitiger Abbruch bei der Verarbeitung eines Spielschritts.\n\nFehlerklasse: " +
        safe,
    });
  }
  private claim(key: string, actor: string): Result | undefined {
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
  ): Promise<Result> {
    let reserved = false;
    try {
      const blocked = this.claim(key, actor);
      if (blocked) return blocked;
      this.sending = reserved = true;
      const number = await this.publish({
        ...issue,
        body:
          issue.body +
          "\n\nServer build " +
          this.build +
          " · UTC " +
          new Date(this.now()).toISOString() +
          "\n\n<!-- netgrid:" +
          key.slice(0, 16) +
          " -->",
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
