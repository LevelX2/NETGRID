import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type {
  Card,
  Command,
  Limits,
  Role,
  Run,
  RunDetail,
  Snapshot,
  StudioEvent,
  Task,
  UsageCoverage,
} from "./contracts.ts";
import type { AgentInput, WorkerOutput } from "./adapter.ts";
import { WorkerFailure } from "./adapter.ts";
import { reconcileFirstAttemptUsage, type ObservedUsage } from "./execution.ts";
import { hash, type SourceBundle } from "./sources.ts";
import { buildReviewEvidence } from "./review-evidence.ts";
import {
  ensure,
  StudioError,
  textValue,
  validateResult,
} from "./validation.ts";

type State = {
  previousRuns?: Run[];
  schemaVersion: 2;
  revision: number;
  cards: Card[];
  roles: Role[];
  run: Run | null;
  tasks: Task[];
  chargedAt: number | null;
  sourceRevision: string;
};
type Owner = {
  generation: string;
  pid: number;
  heartbeatAt: string;
  expiresAt: number;
};
const finished = new Set([
  "submitted",
  "accepted",
  "changes_requested",
  "failed",
  "cancelled",
  "stale",
]);
export class StudioStore {
  db: DatabaseSync;
  bundle: SourceBundle;
  now: () => number;
  generation = randomUUID();
  pid: number;
  closed = false;
  constructor(
    file: string,
    bundle: SourceBundle,
    roles: Role[],
    options: {
      now?: () => number;
      pid?: number;
      runtimeRevision?: string;
    } = {},
  ) {
    this.bundle = bundle;
    this.now = options.now ?? Date.now;
    this.pid = options.pid ?? process.pid;
    mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(
      "PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL); CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, type TEXT NOT NULL, taskId TEXT, cardId TEXT, message TEXT NOT NULL); CREATE TABLE IF NOT EXISTS inputs (taskId TEXT NOT NULL, attempt INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(taskId,attempt)); CREATE TABLE IF NOT EXISTS outputs (taskId TEXT NOT NULL, attempt INTEGER NOT NULL, value TEXT NOT NULL, PRIMARY KEY(taskId,attempt)); CREATE TABLE IF NOT EXISTS commands (id TEXT PRIMARY KEY, signature TEXT NOT NULL, revision INTEGER NOT NULL);",
    );
    try {
      this.db.exec("BEGIN IMMEDIATE");
      const previous = this.readMeta<Owner>("owner");
      let previousAlive = false;
      if (previous) {
        try {
          process.kill(previous.pid, 0);
          previousAlive = true;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error;
        }
      }
      ensure(
        !previous || !previousAlive || previous.expiresAt <= this.now(),
        "CONTROLLER_OWNED",
        `Ein Controller besitzt diese Datenbank noch (PID ${previous?.pid}).`,
        409,
      );
      const sourceRevision = hash(
        JSON.stringify({
          manifest: bundle.manifest,
          setBrief: bundle.setBrief.hash,
          runtime: options.runtimeRevision ?? "test-fixture",
        }),
      );
      const saved = this.readMeta<State>("state");
      ensure(
        !saved || saved.schemaVersion === 2,
        "STUDIO_SCHEMA_CHANGED",
        "Studioprototyp verwendet ein neues Datenmodell. Vorherigen Prüfstand sichern und eine frische lokale Datenbank verwenden; keine automatische Migration.",
        409,
      );
      const state = saved ?? {
        schemaVersion: 2,
        revision: 0,
        cards: [],
        roles: [],
        run: null,
        tasks: [],
        chargedAt: null,
        sourceRevision,
      };
      for (const task of state.tasks)
        if (task.status === "running") {
          task.status = "stale";
          task.error = {
            code: "CONTROLLER_INTERRUPTED",
            message:
              "Controller unterbrochen. Ergebnis nicht bestätigt; explizite Wiederholung erforderlich.",
          };
          task.attemptToken = null;
          task.leaseUntil = null;
          task.updatedAt = this.iso();
        }
      state.cards = bundle.cards.map((card) => {
        const previousCard = state.cards.find((c) => c.id === card.id);
        return {
          ...card,
          revision: previousCard
            ? previousCard.revision + (previousCard.hash !== card.hash ? 1 : 0)
            : 1,
        };
      });
      state.roles = roles;
      for (const task of state.tasks)
        if (
          task.runId === state.run?.id &&
          !["cancelled", "failed"].includes(task.status) &&
          (task.sourceRevision !== sourceRevision ||
            roles.find((r) => r.id === task.roleId)?.revision !==
              task.roleRevision ||
            task.inputCardHash !==
              (state.cards.find((c) => c.id === task.cardId)?.hash ?? null))
        ) {
          task.status = "stale";
          task.attemptToken = null;
          task.leaseUntil = null;
          task.updatedAt = this.iso();
          task.error = {
            code: "SOURCE_CHANGED",
            message:
              "Gebundene Entwurfsquellen oder Rollen wurden geändert. Vorliegende Ergebnisse sind keine aktuellen Nachweise.",
          };
        }
      state.sourceRevision = sourceRevision;
      if (state.run?.status === "running") {
        state.run.status = "paused";
        state.run.reason =
          "Nach Unterbrechung pausiert; gespeicherten Stand prüfen und fortsetzen.";
      }
      if (
        state.run?.status === "review_ready" &&
        state.tasks.some(
          (t) => t.runId === state.run!.id && t.status === "stale",
        )
      ) {
        state.run.status = "attention";
        state.run.reason =
          "Quellen geändert; veraltete Aufträge ausdrücklich neu prüfen.";
      }
      state.chargedAt = null;
      state.revision++;
      this.writeMeta("state", state);
      this.writeMeta("sources", bundle);
      this.writeMeta("owner", this.owner());
      this.event(
        "controller.started",
        null,
        "Studio geladen; Eingaben und Rollenrevisionen gebunden.",
      );
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      this.db.close();
      throw error;
    }
  }
  iso(): string {
    return new Date(this.now()).toISOString();
  }
  owner(): Owner {
    return {
      generation: this.generation,
      pid: this.pid,
      heartbeatAt: this.iso(),
      expiresAt: this.now() + 15000,
    };
  }
  readMeta<T>(key: string): T | null {
    const row = this.db
      .prepare("SELECT value FROM meta WHERE key=?")
      .get(key) as { value: string } | undefined;
    return row ? (JSON.parse(row.value) as T) : null;
  }
  writeMeta(key: string, value: unknown): void {
    this.db
      .prepare(
        "INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
      )
      .run(key, JSON.stringify(value));
  }
  usageCoverage(tasks: Task[]): UsageCoverage {
    const activeTasks = tasks.filter(
      (task) => task.status === "running",
    ).length;
    let unmeasuredAttempts = 0;
    let partialAttempts = 0;
    if (tasks.length) {
      const rows = this.db
        .prepare(
          `SELECT i.taskId,i.attempt,o.value FROM inputs i LEFT JOIN outputs o ON o.taskId=i.taskId AND o.attempt=i.attempt WHERE i.taskId IN (${tasks.map(() => "?").join(",")})`,
        )
        .all(...tasks.map((task) => task.id)) as {
        taskId: string;
        attempt: number;
        value: string | null;
      }[];
      for (const row of rows) {
        if (
          tasks.some(
            (task) =>
              task.id === row.taskId &&
              task.attempt === row.attempt &&
              task.status === "running",
          )
        )
          continue;
        const outcome =
          row.value === null
            ? null
            : (JSON.parse(row.value) as {
                status?: string;
                usage?: Task["usage"];
                usageEvidence?: Task["usageEvidence"];
              });
        if (!outcome?.usage) unmeasuredAttempts++;
        else if (
          outcome.status === "failed" &&
          outcome.usageEvidence?.complete !== true
        )
          partialAttempts++;
      }
    }
    return {
      complete:
        activeTasks === 0 && unmeasuredAttempts === 0 && partialAttempts === 0,
      activeTasks,
      unmeasuredAttempts,
      partialAttempts,
    };
  }
  event(
    type: string,
    taskId: string | null,
    message: string,
    cardId: string | null = null,
  ): void {
    this.db
      .prepare(
        "INSERT INTO events(at,type,taskId,cardId,message) VALUES(?,?,?,?,?)",
      )
      .run(this.iso(), type, taskId, cardId, message);
  }
  transaction<T>(operation: (state: State) => T, bump = true): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const owner = this.readMeta<Owner>("owner");
      ensure(
        owner?.generation === this.generation && owner.expiresAt > this.now(),
        "LOST_CONTROLLER_LEASE",
        "Controller-Lease verloren; Mutation verweigert.",
        409,
      );
      const state = this.readMeta<State>("state");
      ensure(state, "STATE_MISSING", "Studiostand fehlt.", 500);
      const before = JSON.stringify(state);
      const lastEvent = (
        this.db.prepare("SELECT MAX(id) AS id FROM events").get() as {
          id: number | null;
        }
      ).id;
      const result = operation(state);
      const nextEvent = (
        this.db.prepare("SELECT MAX(id) AS id FROM events").get() as {
          id: number | null;
        }
      ).id;
      if (bump && (before !== JSON.stringify(state) || lastEvent !== nextEvent))
        state.revision++;
      this.writeMeta("state", state);
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  snapshot(): Snapshot {
    const state = this.readMeta<State>("state");
    const owner = this.readMeta<Owner>("owner");
    ensure(state && owner, "STATE_MISSING", "Studiostand fehlt.", 500);
    const events = this.db
      .prepare("SELECT * FROM events ORDER BY id DESC LIMIT 200")
      .all() as StudioEvent[];
    return {
      usageCoverage: this.usageCoverage(
        state.tasks.filter((task) => task.runId === state.run?.id),
      ),
      previousRuns: state.previousRuns ?? [],
      revision: state.revision,
      serverTime: this.iso(),
      controller: {
        online: owner.expiresAt > this.now(),
        pid: owner.pid,
        generation: owner.generation,
        heartbeatAt: owner.heartbeatAt,
      },
      sourceRepository: this.bundle.repository,
      setBrief: this.bundle.setBrief,
      roles: state.roles.map((role) => ({ ...role, instructions: "" })),
      cards: state.cards.map((card) => {
        const gates = { ...card.gates };
        const current = state.tasks.filter(
          (task) =>
            task.cardId === card.id &&
            task.inputCardHash === card.hash &&
            task.sourceRevision === state.sourceRevision &&
            ["submitted", "accepted"].includes(task.status) &&
            task.result,
        );
        for (const [key, roleId] of [
          ["rules", "rules-editor"],
          ["names", "naming-editor"],
          ["balance", "balance-reviewer"],
        ] as const) {
          const task = current.filter((task) => task.roleId === roleId).at(-1);
          if (task)
            gates[key] =
              `${task.status === "accepted" ? "Review angenommen" : "Review vorgelegt"} · ${task.result!.verdict}${key === "balance" ? " · keine Spielevidence" : ""}`;
        }
        return { ...card, gates };
      }),
      run: state.run,
      tasks: state.tasks.filter((t) => t.runId === state.run?.id),
      events,
      capabilities: [
        {
          id: "reviews",
          name: "Agentenreviews",
          available: true,
          reason: "Codex SDK, strukturierte Ergebnisse, lesende Fachagenten",
        },
        {
          id: "art",
          name: "Neue Illustrationen",
          available: false,
          reason:
            "Bildadapter noch nicht angebunden; bestehende Studie wird nur referenziert.",
        },
        {
          id: "playtests",
          name: "Partien mit neuen Karten",
          available: false,
          reason: "Kandidaten noch nicht in der Engine implementiert.",
        },
        {
          id: "implementation",
          name: "Autonome Codeänderungen",
          available: false,
          reason:
            "Worker prüfen und schlagen vor; Codeänderungen benötigen den experimentellen Umsetzungspfad.",
        },
      ],
    };
  }
  runDetail(id: string): RunDetail {
    const state = this.readMeta<State>("state");
    ensure(state, "STATE_MISSING", "Studiostand fehlt.", 500);
    const run =
      state.run?.id === id
        ? state.run
        : state.previousRuns?.find((candidate) => candidate.id === id);
    ensure(
      run,
      "UNKNOWN_RUN",
      "Für diesen Lauf ist kein gespeicherter Laufdatensatz vorhanden.",
      404,
    );
    const tasks = state.tasks.filter((task) => task.runId === id);
    let firstInput: string | undefined;
    for (const task of tasks) {
      const row = this.db
        .prepare(
          "SELECT value FROM inputs WHERE taskId=? ORDER BY attempt LIMIT 1",
        )
        .get(task.id) as { value: string } | undefined;
      if (row) {
        firstInput = row.value;
        break;
      }
    }
    return {
      usageCoverage: this.usageCoverage(tasks),
      run,
      tasks,
      setBrief: firstInput
        ? (JSON.parse(firstInput) as AgentInput).setBrief
        : null,
    };
  }
  limits(value: unknown): Limits {
    ensure(
      value && typeof value === "object" && !Array.isArray(value),
      "INVALID_LIMITS",
      "Laufgrenzen fehlen.",
    );
    const input = value as Record<string, unknown>;
    for (const [key, min, max] of [
      ["concurrency", 1, 3],
      ["maxTasks", 1, 100],
      ["maxMinutes", 1, 2880],
    ] as const) {
      ensure(
        Number.isInteger(input[key]) &&
          Number(input[key]) >= min &&
          Number(input[key]) <= max,
        "INVALID_LIMITS",
        `${key}: Ganzzahl zwischen ${min} und ${max} erforderlich.`,
      );
    }
    ensure(
      input.tokenBudget === null ||
        (Number.isInteger(input.tokenBudget) && Number(input.tokenBudget) > 0),
      "INVALID_LIMITS",
      "tokenBudget muss null oder eine positive Ganzzahl sein.",
    );
    return input as unknown as Limits;
  }
  command(input: Command): number {
    ensure(
      input && typeof input === "object",
      "INVALID_COMMAND",
      "Befehl fehlt.",
    );
    const key = textValue(input.idempotencyKey, "Befehlskennung", 160);
    const signature = hash(
      JSON.stringify({ command: input.command, payload: input.payload }),
    );
    const previous = this.db
      .prepare("SELECT signature,revision FROM commands WHERE id=?")
      .get(key) as { signature: string; revision: number } | undefined;
    if (previous) {
      ensure(
        previous.signature === signature,
        "IDEMPOTENCY_CONFLICT",
        "Befehlskennung mit anderem Inhalt wiederverwendet.",
        409,
      );
      return previous.revision;
    }
    this.transaction((state) => {
      ensure(
        input.expectedRevision === state.revision,
        "REVISION_CONFLICT",
        "Der Studiostand hat sich geändert. Bitte aktualisieren und den Befehl erneut prüfen.",
        409,
      );
      const p = input.payload;
      ensure(
        p && typeof p === "object" && !Array.isArray(p),
        "INVALID_INPUT",
        "Befehlsdaten fehlen.",
      );
      if (input.command === "create_run") {
        ensure(
          !state.run ||
            ["review_ready", "cancelled"].includes(state.run.status),
          "RUN_NOT_CLOSED",
          "Vor einem neuen Lauf den bisherigen Lauf abschließen oder abbrechen.",
          409,
        );
        if (state.run) {
          state.previousRuns ??= [];
          state.previousRuns.push(state.run);
        }
        state.run = {
          id: randomUUID(),
          name: textValue(p.name, "Laufname", 160),
          status: "ready",
          createdAt: this.iso(),
          startedAt: null,
          activeMs: 0,
          limits: this.limits(p.limits),
          usage: { input: 0, cached: 0, output: 0 },
          reason: null,
        };
        if (
          p.seedCardId !== undefined &&
          p.seedCardId !== null &&
          p.seedCardId !== ""
        ) {
          const id = textValue(p.seedCardId, "Pilotkarte", 80);
          const designers = [
            "designer-systems",
            "designer-experience",
            "designer-world",
          ].map(
            (roleId) =>
              this.enqueue(state, {
                roleId,
                cardId: id,
                objective:
                  "Prüfe diesen bestehenden Kandidaten unabhängig aus deiner Designperspektive. Liefere konkrete Verbesserungen oder begründe seine Eignung.",
              }).id,
          );
          const rules = this.enqueue(state, {
            roleId: "rules-editor",
            cardId: id,
            objective:
              "Prüfe Regelpräzision und die unabhängigen Designbefunde. Benenne eine konkrete nächste Überarbeitung.",
            dependsOn: designers,
          });
          const names = this.enqueue(state, {
            roleId: "naming-editor",
            cardId: id,
            objective:
              "Prüfe Titel, Bedeutung, Motiv und lokale Namenskollisionen. Beurteile die Eignung für den Kartentyp.",
          });
          const lead = this.enqueue(state, {
            roleId: "coordinator",
            cardId: id,
            objective:
              "Führe die vorliegenden Reviews zu einer begründeten Überarbeitungsvorlage zusammen. Weise verbleibende Streitpunkte und fehlende Nachweise aus.",
            dependsOn: [rules.id, names.id],
          });
          const setReview = this.enqueue(state, {
            roleId: "set-reviewer",
            cardId: null,
            objective:
              "Prüfe den gesamten aktuellen Kandidatenpool gegen den Setbrief und die nicht überschriebenen globalen Designvorgaben: Motiv, Ergänzung, Funktionskarten, prägende Deckideen, Raritätsstruktur, Lücken, Dopplungen, Namen und Bildrichtung. Berücksichtige begründete konkrete Setabweichungen; erfinde keine zusätzlichen Quoten. Ordne die neue Einzelkartenarbeit in dieses Gesamtbild ein.",
            dependsOn: [lead.id],
          });
          this.enqueue(state, {
            roleId: "studio-quality",
            cardId: null,
            objective:
              "Prüfe diesen tatsächlichen Ablauf und die gelieferten Quellen der Studioimplementierung. Suche konkrete Fehler oder Verbesserungspotenzial in Übergaben, Revisionen, Monitoring und Aufwand. Liefere priorisierte, belegte Vorschläge.",
            dependsOn: [setReview.id],
          });
        }
        this.event("run.created", null, `Lauf angelegt: ${state.run.name}`);
      } else {
        const run = state.run;
        ensure(run, "NO_RUN", "Zuerst einen Lauf anlegen.", 409);
        if (input.command === "start") {
          ensure(
            ["ready", "paused", "attention"].includes(run.status),
            "RUN_STATE",
            "Lauf kann in diesem Zustand nicht gestartet werden.",
            409,
          );
          ensure(
            state.tasks.some(
              (t) =>
                t.runId === run.id &&
                (t.status === "queued" ||
                  (t.status === "submitted" &&
                    t.roleId !== "review-acceptance")),
            ),
            "NO_QUEUED_TASKS",
            "Keine offenen ausführbaren Aufgaben vorhanden.",
            409,
          );
          this.assertBudget(state);
          run.status = "running";
          run.startedAt ??= this.iso();
          run.reason = null;
          state.chargedAt = this.now();
          this.event(
            "run.started",
            null,
            "Lauf gestartet beziehungsweise fortgesetzt.",
          );
        } else if (input.command === "pause") {
          ensure(
            run.status === "running",
            "RUN_STATE",
            "Nur ein laufender Lauf kann pausiert werden.",
            409,
          );
          this.chargeTime(state);
          run.status = "paused";
          run.reason =
            p.reason === undefined
              ? "Manuell pausiert; aktive Aufträge laufen bis zum Ergebnis aus."
              : textValue(p.reason, "Pausengrund", 6000);
          state.chargedAt = null;
          this.event("run.paused", null, run.reason);
        } else if (input.command === "cancel") {
          this.chargeTime(state);
          run.status = "cancelled";
          run.reason =
            p.reason === undefined
              ? "Manuell abgebrochen."
              : textValue(p.reason, "Abbruchgrund", 6000);
          state.chargedAt = null;
          for (const task of state.tasks.filter(
            (t) =>
              t.runId === run.id && ["queued", "running"].includes(t.status),
          )) {
            task.status = "cancelled";
            task.attemptToken = null;
            task.leaseUntil = null;
            task.updatedAt = this.iso();
          }
          this.event("run.cancelled", null, run.reason);
        } else if (input.command === "enqueue") {
          this.enqueue(state, p);
          if (run.status === "review_ready") run.status = "ready";
        } else if (input.command === "retry") {
          const task = this.findTask(state, p.taskId);
          ensure(
            ["failed", "stale", "changes_requested"].includes(task.status),
            "TASK_STATE",
            "Nur zurückgegebene, fehlgeschlagene oder veraltete Aufgaben können wiederholt werden.",
            409,
          );
          if (
            task.status === "failed" &&
            task.attempt > 0 &&
            task.startedAt !== null
          )
            this.recordFailedOutcome(task);
          ensure(
            !state.tasks.some(
              (t) =>
                t.roleId !== "review-acceptance" &&
                t.dependsOn.includes(task.id) &&
                ["running", "submitted", "accepted"].includes(t.status),
            ),
            "DEPENDENT_RESULT_EXISTS",
            "Abhängige Arbeit zuerst prüfen; Wiederholung würde vorhandene Befunde entwerten.",
            409,
          );
          const newCardHash =
            state.cards.find((c) => c.id === task.cardId)?.hash ?? null;
          const currentRole = state.roles.find((r) => r.id === task.roleId)!;
          const newRoleRevision = currentRole.revision;
          if (
            task.inputCardHash !== newCardHash ||
            task.roleRevision !== newRoleRevision ||
            task.sourceRevision !== state.sourceRevision
          ) {
            task.sessionId = null;
            if (currentRole.execution)
              task.execution = {
                requested: structuredClone(currentRole.execution),
                observed: null,
              };
          }
          task.status = "queued";
          task.error = null;
          task.result = null;
          task.inputCardHash = newCardHash;
          task.sourceRevision = state.sourceRevision;
          task.roleRevision = state.roles.find(
            (r) => r.id === task.roleId,
          )!.revision;
          task.updatedAt = this.iso();
          this.event(
            "task.retry",
            task.id,
            "Explizite Wiederholung eingeplant; vorherige Sitzung und Eingabebindung bleiben nachvollziehbar.",
          );
        } else if (input.command === "reconcile_usage") {
          const task = this.findTask(state, p.taskId);
          ensure(
            task.status === "failed" &&
              task.attempt === 1 &&
              task.sessionId &&
              task.startedAt,
            "USAGE_RECONCILIATION_NOT_ALLOWED",
            "Nur der erste fehlgeschlagene Aufruf mit belegter Sitzung und Startzeit kann abgeglichen werden.",
            409,
          );
          ensure(
            task.usage === null,
            "USAGE_ALREADY_RECORDED",
            "Für diesen Versuch sind bereits Mengen erfasst; keine doppelte Buchung.",
            409,
          );
          const observation = reconcileFirstAttemptUsage(
            task.sessionId,
            task.startedAt,
          );
          this.recordFailedUsage(state, task, observation);
          this.recordFailedOutcome(task);
        } else if (input.command === "review") {
          const task = this.findTask(state, p.taskId);
          ensure(
            ["submitted", "accepted", "changes_requested"].includes(
              task.status,
            ),
            "TASK_STATE",
            "Nur vorgelegte Ergebnisse können angenommen oder zurückgegeben werden.",
            409,
          );
          ensure(
            p.decision === "accept" || p.decision === "changes_requested",
            "INVALID_INPUT",
            "Ungültige Reviewentscheidung.",
          );
          const comment = textValue(p.comment, "Reviewbegründung", 6000);
          task.reviewFeedback = comment;
          task.acceptance = null;
          task.status =
            p.decision === "accept" ? "accepted" : "changes_requested";
          task.updatedAt = this.iso();
          if (p.decision === "changes_requested") {
            const invalidated = new Set([task.id]);
            let changed = true;
            while (changed) {
              changed = false;
              for (const dependent of state.tasks.filter(
                (t) => t.runId === run.id,
              ))
                if (
                  !invalidated.has(dependent.id) &&
                  dependent.dependsOn.some((id) => invalidated.has(id))
                ) {
                  invalidated.add(dependent.id);
                  changed = true;
                }
            }
            for (const dependent of state.tasks)
              if (
                dependent.id !== task.id &&
                dependent.roleId !== "review-acceptance" &&
                invalidated.has(dependent.id) &&
                dependent.status !== "cancelled"
              ) {
                dependent.status = "stale";
                dependent.attemptToken = null;
                dependent.leaseUntil = null;
                dependent.updatedAt = this.iso();
                dependent.error = {
                  code: "DEPENDENCY_REJECTED",
                  message:
                    "Vorausgesetztes Review wurde zurückgegeben; Folgeergebnis neu prüfen.",
                };
              }
            if (run.status === "review_ready") {
              run.status = "attention";
              run.reason = "Review zurückgegeben; Folgeaufträge sind veraltet.";
            }
          }
          this.event(
            "task.review",
            task.id,
            `${task.status === "accepted" ? "Review angenommen" : "Überarbeitung verlangt"}: ${comment}`,
          );
        } else if (input.command === "comment") {
          ensure(
            p.cardId === null || state.cards.some((c) => c.id === p.cardId),
            "UNKNOWN_CARD",
            "Unbekannte Karte.",
          );
          this.event(
            "user.comment",
            null,
            textValue(p.text, "Kommentar", 6000),
            p.cardId as string | null,
          );
        } else throw new StudioError("UNKNOWN_COMMAND", "Unbekannter Befehl.");
      }
      this.db
        .prepare("INSERT INTO commands(id,signature,revision) VALUES(?,?,?)")
        .run(key, signature, state.revision + 1);
    });
    return this.snapshot().revision;
  }
  findTask(state: State, id: unknown): Task {
    const task = state.tasks.find(
      (t) => t.id === id && t.runId === state.run?.id,
    );
    ensure(task, "UNKNOWN_TASK", "Unbekannter Auftrag.");
    return task;
  }
  applyAcceptance(
    state: State,
    reviewer: Task,
    decisions: WorkerOutput["result"]["reviewDecisions"],
  ): void {
    ensure(
      reviewer.roleId === "review-acceptance" && reviewer.reviewOf.length > 0,
      "INVALID_REVIEWER",
      "Abnahmeauftrag besitzt keine gültigen Ziele.",
      422,
    );
    ensure(
      decisions.length === reviewer.reviewOf.length &&
        new Set(decisions.map((d) => d.taskId)).size === decisions.length,
      "INCOMPLETE_REVIEW_DECISIONS",
      "Abnahme muss jedes gebundene Ziel genau einmal entscheiden.",
      422,
    );
    const targets = decisions.map((decision) => {
      ensure(
        reviewer.reviewOf.includes(decision.taskId),
        "UNBOUND_REVIEW_TARGET",
        "Abnahmeziel gehört nicht zum Auftrag.",
        422,
      );
      const target = this.findTask(state, decision.taskId);
      ensure(
        target.id !== reviewer.id &&
          target.roleId !== reviewer.roleId &&
          target.roleId !== "review-acceptance",
        "SELF_REVIEW",
        "Eigene Ergebnisse oder weitere Abnahmeentscheidungen dürfen nicht selbst abgenommen werden.",
        422,
      );
      ensure(
        target.status === "submitted" && target.result,
        "REVIEW_TARGET_CHANGED",
        "Abnahmeziel wurde bereits entschieden oder ist nicht mehr vorgelegt.",
        409,
      );
      ensure(
        decision.inputHash === target.inputHash &&
          target.sourceRevision === reviewer.sourceRevision,
        "REVIEW_HASH_MISMATCH",
        "Abnahme gehört nicht zur aktuellen gebundenen Ergebnisfassung.",
        409,
      );
      ensure(
        reviewer.sessionId &&
          target.sessionId &&
          reviewer.sessionId !== target.sessionId,
        "REVIEW_SESSION_NOT_INDEPENDENT",
        "Autor und Abnahme benötigen unterschiedliche belegte Agentensitzungen.",
        422,
      );
      return { target, decision };
    });
    for (const { target, decision } of targets) {
      if (decision.decision !== "blocked")
        target.reviewFeedback = decision.reason;
      target.acceptance = {
        reviewerTaskId: reviewer.id,
        reviewerRoleId: reviewer.roleId,
        reviewerSessionId: reviewer.sessionId!,
        decision: decision.decision,
        reason: decision.reason,
      };
      target.updatedAt = this.iso();
      if (decision.decision === "accept") target.status = "accepted";
      else if (decision.decision === "blocked") {
        this.chargeTime(state);
        state.chargedAt = null;
        state.run!.status = "attention";
        state.run!.reason = `Unabhängige Abnahme benötigt eine korrigierte Prüfgrundlage: ${decision.reason}`;
        this.event(
          "task.review_blocked",
          target.id,
          state.run!.reason,
          target.cardId,
        );
      } else {
        target.status = "changes_requested";
        const descendants = new Set([target.id]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const t of state.tasks.filter((t) => t.runId === target.runId))
            if (
              t.id !== reviewer.id &&
              !descendants.has(t.id) &&
              t.dependsOn.some((id) => descendants.has(id))
            ) {
              descendants.add(t.id);
              changed = true;
            }
        }
        for (const descendant of state.tasks)
          if (
            descendant.id !== target.id &&
            descendant.id !== reviewer.id &&
            descendant.roleId !== "review-acceptance" &&
            descendants.has(descendant.id) &&
            ["running", "submitted", "accepted"].includes(descendant.status)
          ) {
            descendant.status = "stale";
            descendant.attemptToken = null;
            descendant.leaseUntil = null;
            descendant.updatedAt = this.iso();
            descendant.error = {
              code: "DEPENDENCY_REJECTED",
              message:
                "Eine Voraussetzung wurde mit konkretem Überarbeitungsauftrag zurückgegeben.",
            };
          }
        if (target.attempt < 3) {
          target.status = "queued";
          target.result = null;
          target.attemptToken = null;
          target.leaseUntil = null;
          this.event(
            "task.revision_queued",
            target.id,
            `Unabhängige Rückgabe an ursprünglichen Bearbeiter: ${decision.reason}`,
            target.cardId,
          );
        } else {
          this.chargeTime(state);
          state.chargedAt = null;
          state.run!.status = "attention";
          state.run!.reason = `Nach drei Autorenversuchen weiterhin Überarbeitung nötig: ${decision.reason}`;
          this.event(
            "task.revision_limit",
            target.id,
            state.run!.reason,
            target.cardId,
          );
        }
      }
      this.event(
        "task.independent_review",
        target.id,
        `${decision.decision === "accept" ? "Unabhängig angenommen" : decision.decision === "blocked" ? "Prüfgrundlage unzureichend" : "Überarbeitung verlangt"}: ${decision.reason}`,
        target.cardId,
      );
    }
  }
  enqueue(
    state: State,
    p: Record<string, unknown>,
    automaticAcceptance = false,
  ): Task {
    const run = state.run;
    ensure(run, "NO_RUN", "Lauf fehlt.");
    ensure(
      !["cancelled"].includes(run.status),
      "RUN_STATE",
      "Abgebrochener Lauf kann keine Aufgaben annehmen.",
      409,
    );
    ensure(
      state.tasks.filter((t) => t.runId === run.id).length <
        run.limits.maxTasks,
      "TASK_LIMIT",
      "Auftragsgrenze erreicht.",
      409,
    );
    const role = state.roles.find((r) => r.id === p.roleId);
    ensure(role, "UNKNOWN_ROLE", "Unbekannte Rolle.");
    ensure(
      role.executable,
      "ROLE_NOT_AVAILABLE",
      "Diese Rolle ist im aktuellen Ausführungspfad nicht verfügbar.",
      409,
    );
    ensure(
      role.id !== "review-acceptance" || automaticAcceptance,
      "AUTOMATIC_ROLE",
      "Die unabhängige Review-Abnahme wird für konkrete eingereichte Ergebnisse automatisch beauftragt.",
      409,
    );
    const card =
      p.cardId === null ? null : state.cards.find((c) => c.id === p.cardId);
    ensure(p.cardId === null || card, "UNKNOWN_CARD", "Unbekannte Karte.");
    const dependencies = p.dependsOn ?? [];
    ensure(
      Array.isArray(dependencies) &&
        dependencies.length <= 100 &&
        dependencies.every(
          (id) =>
            typeof id === "string" &&
            state.tasks.some((t) => t.id === id && t.runId === run.id),
        ),
      "INVALID_DEPENDENCIES",
      "Abhängigkeiten müssen bestehende Aufträge desselben Laufs sein.",
    );
    const task: Task = {
      ...(role.execution
        ? {
            execution: {
              requested: structuredClone(role.execution),
              observed: null,
            },
          }
        : {}),
      id: randomUUID(),
      runId: run.id,
      roleId: role.id,
      cardId: card?.id ?? null,
      objective: textValue(p.objective, "Auftrag"),
      status: "queued",
      dependsOn: dependencies as string[],
      reviewOf: automaticAcceptance ? (p.reviewOf as string[]) : [],
      acceptance: null,
      attempt: 0,
      inputHash: "",
      inputCardHash: card?.hash ?? null,
      roleRevision: role.revision,
      sourceRevision: state.sourceRevision,
      attemptToken: null,
      leaseUntil: null,
      sessionId: null,
      createdAt: this.iso(),
      startedAt: null,
      updatedAt: this.iso(),
      lastActivityAt: null,
      result: null,
      error: null,
      reviewFeedback: null,
      usage: null,
    };
    state.tasks.push(task);
    this.event("task.queued", task.id, `${role.id}: ${task.objective}`);
    return task;
  }
  chargeTime(state: State): void {
    if (state.run?.status === "running" && state.chargedAt !== null) {
      state.run.activeMs += Math.max(0, this.now() - state.chargedAt);
      state.chargedAt = this.now();
    }
  }
  assertBudget(state: State): void {
    const run = state.run!;
    if (run.limits.tokenBudget !== null) {
      const coverage = this.usageCoverage(
        state.tasks.filter((task) => task.runId === run.id),
      );
      ensure(
        coverage.unmeasuredAttempts === 0 && coverage.partialAttempts === 0,
        "TOKEN_USAGE_INCOMPLETE",
        "Aufrufversuche sind nicht vollständig vermessen. Ein numerisch begrenzter Lauf kann bis zur Klärung nicht fortgesetzt werden.",
        409,
      );
    }
    ensure(
      run.activeMs < run.limits.maxMinutes * 60000,
      "TIME_LIMIT",
      "Laufzeitgrenze erreicht.",
      409,
    );
    ensure(
      run.limits.tokenBudget === null ||
        run.usage.input + run.usage.output < run.limits.tokenBudget,
      "TOKEN_LIMIT",
      "Gemessene Tokengrenze erreicht; laufende Aufträge können noch Verbrauch melden.",
      409,
    );
  }
  heartbeat(): void {
    this.transaction((state) => {
      this.writeMeta("owner", this.owner());
      this.chargeTime(state);
      for (const task of state.tasks)
        if (task.status === "running")
          task.leaseUntil = new Date(this.now() + 30000).toISOString();
    }, false);
  }
  claim(environment: unknown): { task: Task; input: AgentInput } | null {
    return this.transaction((state) => {
      if (state.run?.status !== "running") return null;
      const tasks = state.tasks.filter((t) => t.runId === state.run!.id);
      const designTasks = tasks.filter(
        (t) =>
          !["studio-quality", "set-reviewer", "review-acceptance"].includes(
            t.roleId,
          ),
      );
      const coversDesign = (review: Task): boolean => {
        const visited = new Set<string>();
        const remaining = [...review.dependsOn];
        while (remaining.length) {
          const id = remaining.pop()!;
          if (visited.has(id)) continue;
          visited.add(id);
          const dependency = tasks.find((t) => t.id === id);
          if (dependency) remaining.push(...dependency.dependsOn);
        }
        return designTasks.every((t) => visited.has(t.id));
      };
      const currentSetReview = tasks.find(
        (t) =>
          t.roleId === "set-reviewer" &&
          t.cardId === null &&
          ["queued", "running", "submitted", "accepted"].includes(t.status) &&
          coversDesign(t),
      );
      if (
        tasks.length &&
        tasks.every((t) =>
          t.roleId === "review-acceptance"
            ? ["submitted", "accepted"].includes(t.status)
            : t.status === "accepted",
        ) &&
        (!designTasks.length || currentSetReview)
      ) {
        this.chargeTime(state);
        state.chargedAt = null;
        state.run.status = "review_ready";
        state.run.reason =
          "Alle Aufträge und die erforderliche aktuelle Setprüfung liegen vor; fachliche Annahme und Folgeauftrag stehen aus.";
        this.event("run.checkpoint", null, state.run.reason);
        return null;
      }
      try {
        this.assertBudget(state);
      } catch (error) {
        state.run.status = "paused";
        state.run.reason = (error as Error).message;
        state.chargedAt = null;
        this.event("run.limit", null, state.run.reason);
        return null;
      }
      if (
        tasks.filter((t) => t.status === "running").length >=
        state.run.limits.concurrency
      )
        return null;
      if (
        designTasks.length > 0 &&
        designTasks.every((t) => t.status === "accepted") &&
        !currentSetReview
      ) {
        if (tasks.length >= state.run.limits.maxTasks) {
          this.chargeTime(state);
          state.chargedAt = null;
          state.run.status = "attention";
          state.run.reason =
            "Die gemeinsame Setprüfung steht aus; die Auftragsgrenze lässt sie nicht zu. Folgeauftrag mit ausreichendem Umfang erforderlich.";
          this.event("run.checkpoint", null, state.run.reason);
          return null;
        }
        tasks.push(
          this.enqueue(state, {
            roleId: "set-reviewer",
            cardId: null,
            objective:
              "Prüfe die Gesamtlinie des Kandidatenpools gegen den Setbrief und die nicht überschriebenen globalen Designvorgaben. Benenne Ergänzung, Lücken, Dopplungen, Funktionskarten, prägende Deckideen und Raritätsstruktur. Prüfe konkrete Setabweichungen an ihrem begründeten Zweck; erfinde keine zusätzlichen Quoten.",
            dependsOn: designTasks.map((t) => t.id),
          }),
        );
      }
      let task = tasks.find(
        (t) =>
          t.status === "queued" &&
          t.dependsOn.every((id) =>
            tasks.some(
              (d) =>
                d.id === id &&
                (d.status === "accepted" ||
                  (t.roleId === "review-acceptance" &&
                    d.status === "submitted")),
            ),
          ),
      );
      if (!task && !tasks.some((t) => t.status === "running")) {
        const pending = tasks
          .filter(
            (t) => t.roleId !== "review-acceptance" && t.status === "submitted",
          )
          .slice(0, 8);
        if (pending.length) {
          if (tasks.length >= state.run.limits.maxTasks) {
            this.chargeTime(state);
            state.chargedAt = null;
            state.run.status = "attention";
            state.run.reason =
              "Unabhängige Review-Abnahme benötigt weitere Auftragskapazität; keine ungeprüfte Annahme.";
            this.event("run.checkpoint", null, state.run.reason);
            return null;
          }
          const cardIds = new Set(pending.map((t) => t.cardId));
          task = this.enqueue(
            state,
            {
              roleId: "review-acceptance",
              cardId: cardIds.size === 1 ? pending[0]!.cardId : null,
              objective:
                "Prüfe die expliziten reviewOf-Ergebnisse unabhängig gegen ihren Auftrag, ihre gebundenen ursprünglichen Inputs in reviewEvidence und ihre Belege. Entscheide pro Ziel accept oder changes_requested mit konkreten Schwächen, Belegen und einem prüfbaren Überarbeitungsziel. Bei fehlender Prüfgrundlage entscheide blocked; das ist kein Autorenfehler. Bestätige nur die Prüfleistung, keine Produktfreigabe.",
              dependsOn: pending.map((t) => t.id),
              reviewOf: pending.map((t) => t.id),
            },
            true,
          );
          tasks.push(task);
        }
      }
      if (!task) {
        if (!tasks.some((t) => t.status === "running")) {
          this.chargeTime(state);
          state.chargedAt = null;
          if (
            tasks.length &&
            tasks.every((t) =>
              t.roleId === "review-acceptance"
                ? ["submitted", "accepted"].includes(t.status)
                : t.status === "accepted",
            )
          ) {
            state.run.status = "review_ready";
            state.run.reason =
              "Alle Aufträge liegen vor; fachliche Annahme und Folgeauftrag stehen aus.";
          } else {
            state.run.status = "attention";
            state.run.reason =
              "Aufträge sind fehlgeschlagen, zurückgegeben oder warten auf nicht erfüllte Abhängigkeiten.";
          }
          this.event("run.checkpoint", null, state.run.reason);
        }
        return null;
      }
      const role = state.roles.find((r) => r.id === task.roleId)!;
      const card = state.cards.find((c) => c.id === task.cardId) ?? null;
      if (
        task.sourceRevision !== state.sourceRevision ||
        task.roleRevision !== role.revision ||
        task.inputCardHash !== (card?.hash ?? null)
      ) {
        task.status = "stale";
        task.error = {
          code: "INPUT_CHANGED",
          message:
            "Karten- oder Rollenfassung seit Auftragserstellung geändert.",
        };
        this.event("task.stale", task.id, task.error.message);
        return null;
      }
      task.attempt++;
      task.attemptToken = randomUUID();
      task.status = "running";
      task.startedAt = this.iso();
      task.updatedAt = this.iso();
      task.lastActivityAt = this.iso();
      task.usage = null;
      delete task.usageEvidence;
      task.usageDiagnostic = null;
      if (task.execution) task.execution.observed = null;
      task.leaseUntil = new Date(this.now() + 30000).toISOString();
      const dependencies = task.dependsOn.map((id) => {
        const dependency = tasks.find((t) => t.id === id)!;
        return {
          id,
          roleId: dependency.roleId,
          objective: dependency.objective,
          roleDescription: state.roles.find((r) => r.id === dependency.roleId)!
            .description,
          inputHash: dependency.inputHash,
          result: dependency.result,
        };
      });
      const input: AgentInput = {
        reviewEvidence: null,
        ...(task.execution ? { execution: task.execution.requested } : {}),
        setBrief: this.bundle.setBrief,
        sourceContexts: [
          ...new Map(
            state.cards.map((c) => [
              c.group,
              { group: c.group, sourcePath: c.sourcePath, body: c.context },
            ]),
          ).values(),
        ],
        setOverview: state.cards.map((c) => ({
          id: c.id,
          title: c.title,
          side: c.side,
          group: c.group,
          body: c.body,
        })),
        task: {
          id: task.id,
          objective: task.objective,
          attempt: task.attempt,
          inputHash: "",
          reviewOf: task.reviewOf,
        },
        feedback: task.reviewFeedback,
        role: role.id,
        instructions: role.instructions,
        card,
        framework: this.bundle.framework,
        titles:
          role.id === "naming-editor"
            ? {
                registry: this.bundle.titles,
                candidates: state.cards.map((c) => ({
                  id: c.id,
                  title: c.title,
                })),
              }
            : null,
        dependencies,
        environment:
          role.id === "studio-quality"
            ? environment
            : {
                sourceManifest: this.bundle.manifest.filter((m) =>
                  m.path.startsWith("docs/"),
                ),
              },
      };
      if (task.roleId === "review-acceptance") {
        try {
          const originals = task.reviewOf.map((id) => {
            const target = this.findTask(state, id);
            const saved = this.db
              .prepare("SELECT value FROM inputs WHERE taskId=? AND attempt=?")
              .get(id, target.attempt) as { value: string } | undefined;
            ensure(
              saved,
              "REVIEW_ORIGINAL_INPUT_MISSING",
              `Abnahmeziel ${id}: gespeicherter Originalinput für Versuch ${target.attempt} fehlt.`,
              409,
            );
            let original: Record<string, unknown>;
            try {
              original = JSON.parse(saved.value) as Record<string, unknown>;
            } catch {
              throw new StudioError(
                "REVIEW_ORIGINAL_INPUT_INVALID_JSON",
                `Abnahmeziel ${id}: gespeicherter Originalinput ist kein gültiges JSON.`,
                409,
              );
            }
            return {
              taskId: id,
              inputHash: target.inputHash,
              input: original,
            };
          });
          const sharedFields = Object.fromEntries(
            Object.entries(input).filter(
              ([field]) => field !== "reviewEvidence",
            ),
          );
          input.reviewEvidence = buildReviewEvidence(sharedFields, originals);
        } catch (error) {
          if (
            !(error instanceof StudioError) ||
            !error.code.startsWith("REVIEW_")
          )
            throw error;
          task.attempt--;
          task.status = "failed";
          task.startedAt = null;
          task.attemptToken = null;
          task.leaseUntil = null;
          task.error = { code: error.code, message: error.message };
          this.holdReview(state, task, error.message);
          this.event(
            "task.input_blocked",
            task.id,
            `${error.code}: ${error.message}`,
          );
          return null;
        }
      }
      task.inputHash = hash(JSON.stringify(input));
      input.task.inputHash = task.inputHash;
      this.db
        .prepare("INSERT INTO inputs(taskId,attempt,value) VALUES(?,?,?)")
        .run(task.id, task.attempt, JSON.stringify(input));
      this.event(
        "task.started",
        task.id,
        `${role.id}: Versuch ${task.attempt} gestartet.`,
      );
      return { task: structuredClone(task), input };
    });
  }
  updateWorker(
    taskId: string,
    token: string,
    kind: "session" | "activity",
    value: string,
  ): void {
    this.transaction((state) => {
      const task = this.findTask(state, taskId);
      ensure(
        task.status === "running" && task.attemptToken === token,
        "STALE_ATTEMPT",
        "Überholter Agentenversuch.",
        409,
      );
      if (kind === "session") task.sessionId = value;
      task.lastActivityAt = this.iso();
      task.updatedAt = this.iso();
      this.event(`task.${kind}`, taskId, value);
    });
  }
  finish(taskId: string, token: string, output: WorkerOutput): void {
    validateResult(output.result);
    this.transaction((state) => {
      const task = this.findTask(state, taskId);
      ensure(
        task.status === "running" && task.attemptToken === token,
        "STALE_ATTEMPT",
        "Verspätetes oder doppeltes Agentenergebnis zurückgewiesen.",
        409,
      );
      const card = state.cards.find((c) => c.id === task.cardId);
      const role = state.roles.find((r) => r.id === task.roleId);
      ensure(
        task.inputCardHash === (card?.hash ?? null) &&
          role?.revision === task.roleRevision,
        "INPUT_CHANGED",
        "Ergebnis gehört zu einer überholten Eingabefassung.",
        409,
      );
      ensure(
        output.usage && typeof output.usage === "object",
        "INVALID_USAGE",
        "Verbrauchsdaten fehlen.",
        422,
      );
      for (const key of ["input", "cached", "output"] as const)
        ensure(
          Number.isSafeInteger(output.usage[key]) && output.usage[key] >= 0,
          "INVALID_USAGE",
          `Verbrauchsdaten ${key} fehlen oder sind ungültig.`,
          422,
        );
      ensure(
        output.usage.cached <= output.usage.input,
        "INVALID_USAGE",
        "Cachetokens überschreiten die Eingabetokens.",
        422,
      );
      if (task.execution) {
        ensure(
          output.execution &&
            output.execution.source === "codex-session-turn-context" &&
            output.execution.model === task.execution.requested.model &&
            output.execution.reasoningEffort ===
              task.execution.requested.reasoningEffort,
          "EXECUTION_MISMATCH",
          "Beobachtetes Modell oder Reasoning stimmt nicht mit dem gebundenen Auftrag überein.",
          422,
        );
        task.execution.observed = structuredClone(output.execution);
      }
      if (task.roleId === "review-acceptance")
        this.applyAcceptance(state, task, output.result.reviewDecisions);
      else
        ensure(
          output.result.reviewDecisions.length === 0,
          "UNAUTHORIZED_REVIEW_DECISION",
          "Fachagenten dürfen keine Abnahmeentscheidungen einschleusen.",
          422,
        );
      task.result = output.result;
      task.usage = output.usage;
      task.usageEvidence = { source: "sdk_turn", complete: true };
      task.status = "submitted";
      task.attemptToken = null;
      task.leaseUntil = null;
      task.updatedAt = this.iso();
      this.db
        .prepare("INSERT INTO outputs(taskId,attempt,value) VALUES(?,?,?)")
        .run(task.id, task.attempt, JSON.stringify(output));
      state.run!.usage.input += output.usage.input;
      state.run!.usage.cached += output.usage.cached;
      state.run!.usage.output += output.usage.output;
      this.event("task.submitted", task.id, output.result.summary);
    });
  }
  fail(taskId: string, token: string, error: unknown): void {
    this.transaction((state) => {
      const task = state.tasks.find((candidate) => candidate.id === taskId);
      ensure(task, "UNKNOWN_TASK", "Unbekannter Auftrag.");
      if (
        task.runId !== state.run?.id ||
        task.status !== "running" ||
        task.attemptToken !== token
      )
        return;
      const message = (error instanceof Error ? error.message : String(error))
        .replace(/Bearer\s+\S+/gi, "Bearer [redigiert]")
        .slice(0, 8000);
      task.error = {
        code: error instanceof StudioError ? error.code : "WORKER_FAILED",
        message,
      };
      task.status = "failed";
      task.attemptToken = null;
      task.leaseUntil = null;
      task.updatedAt = this.iso();
      this.event("task.failed", task.id, `${task.error.code}: ${message}`);
      if (error instanceof WorkerFailure) {
        task.usageDiagnostic = error.usageDiagnostic;
        if (error.observedUsage)
          this.recordFailedUsage(state, task, error.observedUsage);
      }
      this.recordFailedOutcome(task);
      if (task.roleId === "review-acceptance")
        this.holdReview(state, task, message);
    });
  }
  recordFailedUsage(
    state: State,
    task: Task,
    observation: ObservedUsage,
  ): void {
    ensure(
      task.usage === null,
      "USAGE_ALREADY_RECORDED",
      "Für diesen Versuch ist bereits Verbrauch gebucht.",
      409,
    );
    for (const key of ["input", "cached", "output"] as const)
      ensure(
        Number.isSafeInteger(observation.usage[key]) &&
          observation.usage[key] >= 0,
        "INVALID_USAGE",
        `Ungültiger beobachteter Verbrauch: ${key}.`,
        422,
      );
    ensure(
      observation.usage.cached <= observation.usage.input &&
        ["sdk_turn", "session_counters"].includes(observation.source) &&
        (observation.source === "sdk_turn"
          ? observation.complete === true
          : observation.complete === false),
      "INVALID_USAGE",
      "Beobachtete Verbrauchsquelle oder Vollständigkeit ist ungültig.",
      422,
    );
    task.usage = structuredClone(observation.usage);
    task.usageEvidence = {
      source: observation.source,
      complete: observation.complete,
    };
    task.updatedAt = this.iso();
    state.run!.usage.input += observation.usage.input;
    state.run!.usage.cached += observation.usage.cached;
    state.run!.usage.output += observation.usage.output;
    this.event(
      "task.usage_observed",
      task.id,
      `Versuch ${task.attempt}: ${JSON.stringify(observation)}`,
      task.cardId,
    );
  }
  recordFailedOutcome(task: Task): void {
    const row = this.db
      .prepare("SELECT value FROM outputs WHERE taskId=? AND attempt=?")
      .get(task.id, task.attempt) as { value: string } | undefined;
    const value = JSON.stringify({
      status: "failed",
      attempt: task.attempt,
      sessionId: task.sessionId,
      startedAt: task.startedAt,
      inputHash: task.inputHash,
      error: task.error,
      usage: task.usage,
      usageEvidence: task.usageEvidence ?? null,
      usageDiagnostic: task.usageDiagnostic ?? null,
    });
    if (row) {
      ensure(
        (JSON.parse(row.value) as { status?: string }).status === "failed",
        "ATTEMPT_OUTCOME_CONFLICT",
        "Ein bestätigtes Ergebnis darf nicht durch einen Fehlernachweis ersetzt werden.",
        409,
      );
      this.db
        .prepare("UPDATE outputs SET value=? WHERE taskId=? AND attempt=?")
        .run(value, task.id, task.attempt);
    } else
      this.db
        .prepare("INSERT INTO outputs(taskId,attempt,value) VALUES(?,?,?)")
        .run(task.id, task.attempt, value);
  }
  holdReview(state: State, task: Task, reason: string): void {
    this.chargeTime(state);
    state.chargedAt = null;
    if (state.run!.status !== "paused") state.run!.status = "attention";
    state.run!.reason = `Abnahme ${task.id} benötigt eine korrigierte Infrastruktur oder Prüfgrundlage: ${reason}`;
    this.event("run.review_blocked", task.id, state.run!.reason, task.cardId);
  }
  close(): void {
    if (this.closed) return;
    this.transaction(
      () => this.writeMeta("owner", { ...this.owner(), expiresAt: 0 }),
      false,
    );
    this.db.close();
    this.closed = true;
  }
}
