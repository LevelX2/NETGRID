import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { Codex, type Thread, type ThreadEvent } from "@openai/codex-sdk";
import {
  captureUsageCheckpoint,
  observeSessionUsage,
  observeSdkUsage,
  reconcileFirstAttemptUsage,
} from "../src/execution.ts";
import {
  CodexAdapter,
  WorkerFailure,
  type AgentInput,
} from "../src/adapter.ts";

const start = "2026-11-28T09:00:00.000Z";
const nextTurn = "2026-11-28T09:01:00.000Z";
const rows = (...values: unknown[]) =>
  values.map((value) => JSON.stringify(value)).join("\n") + "\n";
const metadata = (id: string, at = start) => ({
  type: "session_meta",
  timestamp: at,
  payload: {
    id,
    timestamp: at,
    base_instructions: "PRIVATE_BASE_INSTRUCTIONS",
  },
});
const context = (at = start, turnId = randomUUID()) => ({
  type: "turn_context",
  timestamp: at,
  payload: {
    turn_id: turnId,
    model: "fixture-model",
    effort: "high",
    private: "PRIVATE_TURN_CONTEXT",
  },
});
const counter = (
  input: number,
  cached: number,
  output: number,
  at = start,
) => ({
  type: "event_msg",
  timestamp: at,
  payload: {
    type: "token_count",
    info: {
      total_token_usage: {
        input_tokens: input,
        cached_input_tokens: cached,
        output_tokens: output,
        total_tokens: input + output,
        reasoning_output_tokens: Math.min(2, output),
      },
      last_token_usage: {
        input_tokens: 0,
        cached_input_tokens: 0,
        output_tokens: 0,
      },
    },
  },
});
function fixture(t: TestContext) {
  const folder = mkdtempSync(path.join(os.tmpdir(), "netgrid-usage-quality-"));
  const home = path.join(folder, "home");
  const repository = path.join(folder, "repository");
  mkdirSync(path.join(home, "sessions"), { recursive: true });
  mkdirSync(repository);
  t.after(() => {
    assert.equal(path.dirname(path.resolve(folder)), path.resolve(os.tmpdir()));
    rmSync(folder, { recursive: true });
  });
  return {
    home,
    repository,
    write(id: string, ...records: unknown[]) {
      const file = path.join(home, "sessions", `rollout-${id}.jsonl`);
      writeFileSync(file, rows(...records));
      return file;
    },
  };
}

test("SDK-Usage ist nur mit vollständigen expliziten nichtnegativen Zählern vollständig", () => {
  assert.deepEqual(
    observeSdkUsage({
      input_tokens: 12,
      cached_input_tokens: 4,
      output_tokens: 6,
    }),
    {
      usage: { input: 12, cached: 4, output: 6 },
      source: "sdk_turn",
      complete: true,
    },
  );
  for (const invalid of [
    null,
    {},
    { input_tokens: 1, output_tokens: 2 },
    { input_tokens: 1, cached_input_tokens: 2, output_tokens: 1 },
    { input_tokens: -1, cached_input_tokens: 0, output_tokens: 1 },
  ])
    assert.throws(() => observeSdkUsage(invalid), {
      code: "INVALID_SDK_USAGE",
    });
});

test("Erster fehlgeschlagener Turn verwendet nur belegte kumulative Metadaten mit bewiesener Nullbaseline", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  f.write(
    id,
    metadata(id),
    context(),
    {
      type: "response_item",
      payload: {
        text: "PRIVATE_CHAT",
        reasoning: "PRIVATE_REASONING",
        nested: counter(9999, 0, 9999),
      },
    },
    counter(100, 20, 30),
  );
  const observed = reconcileFirstAttemptUsage(id, start, { codexHome: f.home });
  assert.deepEqual(observed, {
    usage: { input: 100, cached: 20, output: 30 },
    source: "session_counters",
    complete: false,
  });
  assert.ok(!JSON.stringify(observed).includes("PRIVATE"));
});

test("Erstversuchsabgleich weist ältere, wiederaufgenommene und geforkte Sitzungen zurück", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  f.write(id, metadata(id), context(), counter(100, 20, 30));
  assert.throws(
    () => reconcileFirstAttemptUsage(id, nextTurn, { codexHome: f.home }),
    { code: "FIRST_ATTEMPT_NOT_PROVEN" },
  );
  f.write(
    id,
    metadata(id),
    context(),
    counter(100, 20, 30),
    context(nextTurn),
    counter(110, 20, 40, nextTurn),
  );
  assert.throws(
    () => reconcileFirstAttemptUsage(id, start, { codexHome: f.home }),
    { code: "FIRST_ATTEMPT_NOT_PROVEN" },
  );
  f.write(
    id,
    {
      ...metadata(id),
      payload: { ...metadata(id).payload, forked_from_id: randomUUID() },
    },
    context(),
    counter(1, 0, 2),
  );
  assert.throws(
    () => reconcileFirstAttemptUsage(id, start, { codexHome: f.home }),
    { code: "FIRST_ATTEMPT_NOT_PROVEN" },
  );
});

test("Resume bucht nur das neue validierte Delta seit Bytecheckpoint und kumulativer Baseline", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  const file = f.write(id, metadata(id), context(), counter(100, 20, 30));
  const checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  appendFileSync(
    file,
    rows(
      context(nextTurn),
      counter(120, 25, 37, nextTurn),
      counter(150, 30, 50, nextTurn),
    ),
  );
  assert.deepEqual(
    observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    {
      usage: { input: 50, cached: 10, output: 20 },
      source: "session_counters",
      complete: false,
    },
  );
});

test("Resume ohne vorige kumulative Zähler erhält keine erfundene Nullbaseline", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  f.write(id, metadata(id), context());
  assert.throws(() => captureUsageCheckpoint(id, { codexHome: f.home }), {
    code: "SESSION_USAGE_BASELINE_MISSING",
  });
});

test("Ein neuerer Turn ohne Tokenmetadaten darf keine ältere kumulative Baseline wiederverwenden", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  f.write(id, metadata(id), context(), counter(100, 20, 30), context(nextTurn));
  assert.throws(() => captureUsageCheckpoint(id, { codexHome: f.home }), {
    code: "SESSION_USAGE_BASELINE_STALE",
  });
});

test("Ohne neue Zähler werden weder frühere Mengen noch eingebettete Gesprächszähler übernommen", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  const file = f.write(id, metadata(id), context(), counter(100, 20, 30));
  const checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  assert.throws(
    () => observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    { code: "SESSION_USAGE_TURN_UNBOUND" },
  );
  appendFileSync(
    file,
    rows(context(nextTurn), {
      type: "response_item",
      payload: {
        nested: counter(150, 30, 50, nextTurn),
        text: "PRIVATE_SPOOF",
      },
    }),
  );
  assert.throws(
    () => observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    { code: "SESSION_USAGE_MISSING" },
  );
});

test("Veraltete neue Datensätze und wiederverwendete Turn-IDs werden nicht diesem Aufruf zugerechnet", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  const turnId = randomUUID();
  let file = f.write(
    id,
    metadata(id),
    context(start, turnId),
    counter(100, 20, 30),
  );
  let checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  appendFileSync(file, rows(context(nextTurn), counter(150, 30, 50, start)));
  assert.throws(
    () => observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    { code: "SESSION_USAGE_STALE" },
  );
  file = f.write(
    id,
    metadata(id),
    context(start, turnId),
    counter(100, 20, 30),
  );
  checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  appendFileSync(
    file,
    rows(context(nextTurn, turnId), counter(150, 30, 50, nextTurn)),
  );
  assert.throws(
    () => observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    { code: "SESSION_USAGE_TURN_UNBOUND" },
  );
  // Same original bound baseline, now with a genuinely new identifier and time.
  file = f.write(id, metadata(id), context(start, turnId), counter(100, 20, 30));
  checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  appendFileSync(file, rows(context(nextTurn, randomUUID()), counter(150, 30, 50, nextTurn)));
  assert.deepEqual(observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }), {
    usage: { input: 50, cached: 10, output: 20 },
    source: "session_counters",
    complete: false,
  });
});

test("Negative Deltas, fehlende Pflichtzähler und cached über input scheitern ohne Privattext", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  for (const [bad, code] of [
    [counter(90, 20, 40, nextTurn), "SESSION_USAGE_COUNTER_RESET"],
    [counter(110, 40, 40, nextTurn), "SESSION_USAGE_COUNTER_RESET"],
    [counter(110, 120, 40, nextTurn), "INVALID_SESSION_USAGE"],
  ] as const) {
    const file = f.write(id, metadata(id), context(), counter(100, 20, 30));
    const checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
    appendFileSync(file, rows(context(nextTurn), bad));
    assert.throws(
      () =>
        observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
      (error) => error instanceof Error &&
        (error as Error & { code?: string }).code === code &&
        !error.message.includes("PRIVATE"),
    );
  }
  const missing = counter(110, 20, 40);
  Reflect.deleteProperty(
    missing.payload.info.total_token_usage,
    "output_tokens",
  );
  f.write(id, metadata(id), context(), missing);
  assert.throws(
    () => reconcileFirstAttemptUsage(id, start, { codexHome: f.home }),
    { code: "INVALID_SESSION_USAGE" },
  );
});

test("Manipulierte Prefixzähler, gekürzte und ersetzte Dateien verletzen die Resume-Bindung", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  let file = f.write(id, metadata(id), context(), counter(100, 20, 30));
  let checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  const altered = readFileSync(file, "utf8")
    .replace('"input_tokens":100', '"input_tokens":101')
    .replace('"total_tokens":130', '"total_tokens":131');
  writeFileSync(
    file,
    altered + rows(context(nextTurn), counter(150, 30, 50, nextTurn)),
  );
  assert.throws(
    () => observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    { code: "SESSION_USAGE_CHECKPOINT_CHANGED" },
  );
  file = f.write(id, metadata(id), context(), counter(100, 20, 30));
  checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  writeFileSync(file, "");
  assert.throws(
    () => observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    { code: "SESSION_READ_CHANGED" },
  );
  file = f.write(id, metadata(id), context(), counter(100, 20, 30));
  checkpoint = captureUsageCheckpoint(id, { codexHome: f.home });
  renameSync(file, file + ".old");
  f.write(
    id,
    metadata(id),
    context(),
    counter(100, 20, 30),
    context(nextTurn),
    counter(150, 30, 50, nextTurn),
  );
  assert.throws(
    () => observeSessionUsage(id, nextTurn, checkpoint, { codexHome: f.home }),
    { code: "SESSION_USAGE_CHECKPOINT_CHANGED" },
  );
});

test("Unvollständige Metadaten und falsche Sitzungsidentität geben keine Parserausschnitte aus", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  let file = f.write(id, metadata(id), context());
  appendFileSync(file, '{"PRIVATE_UNFINISHED');
  assert.throws(
    () => reconcileFirstAttemptUsage(id, start, { codexHome: f.home }),
    (error) => error instanceof Error && !error.message.includes("PRIVATE"),
  );
  f.write(id, metadata(randomUUID()), context(), counter(10, 0, 3));
  assert.throws(
    () => reconcileFirstAttemptUsage(id, start, { codexHome: f.home }),
    { code: "SESSION_USAGE_ID_MISMATCH" },
  );
});

const input = (): AgentInput => {
  const value: AgentInput = {
    inspirationCards: null,
    referenceCardIndex: null,
    referenceCardFacts: null,
    referenceCardSelection: {
      status: "not_configured",
      reason: "Isolierte Usage-Testfixture ohne CardSpec-Quellkorpus.",
    },
    execution: {
      model: "fixture-model",
      reasoningEffort: "high",
      source: "fixture",
    },
    reviewEvidence: null,
    setBrief: {
      title: "Set",
      body: "Brief",
      hash: "brief",
      sourcePath: "brief.md",
    },
    setOverview: [],
    sourceContexts: [],
    task: {
      id: "fixture",
      objective: "Prüfen",
      attempt: 1,
      inputHash: "hash",
      reviewOf: [],
      roleRevision: "fixture-role",
      sourceRevision: "fixture-source",
    },
    feedback: null,
    role: "designer-world",
    instructions: "Prüfen",
    card: null,
    framework: "Rahmen",
    titles: [],
    dependencies: [],
    environment: null,
  };
  value.task.inputHash = "";
  value.task.inputHash = createHash("sha256")
    .update(JSON.stringify(value))
    .digest("hex");
  return value;
};
function homeForAdapter(t: TestContext, home: string) {
  const previous = process.env.CODEX_HOME;
  process.env.CODEX_HOME = home;
  t.after(() => {
    if (previous === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previous;
  });
}
const sdkUsage = {
  input_tokens: 20,
  cached_input_tokens: 5,
  output_tokens: 8,
  cache_write_input_tokens: 0,
  reasoning_output_tokens: 2,
};
function stubThread(events: () => AsyncGenerator<ThreadEvent>): Thread {
  return {
    async runStreamed() {
      return { events: events() };
    },
  } as unknown as Thread;
}
async function failed(adapter: CodexAdapter, session: string | null = null) {
  try {
    await adapter.execute(
      input(),
      session,
      { session: () => {}, activity: () => {} },
      new AbortController().signal,
    );
  } catch (error) {
    assert.ok(error instanceof WorkerFailure);
    return error;
  }
  throw new Error("Expected failed worker");
}

test("Fehler nach SDK-Finalusage erhalten bestätigten Verbrauch und den ursprünglichen JSON-Fehler", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  const invalidJson = "PRIVATE_INVALID_JSON";
  const inputTokens = 47;
  const cachedInputTokens = 11;
  const outputTokens = 19;
  t.mock.method(Codex.prototype, "startThread", () =>
    stubThread(async function* () {
      yield { type: "thread.started", thread_id: id };
      yield {
        type: "item.completed",
        item: {
          id: "answer",
          type: "agent_message",
          text: invalidJson,
        },
      };
      yield {
        type: "turn.completed",
        usage: {
          input_tokens: inputTokens,
          cached_input_tokens: cachedInputTokens,
          output_tokens: outputTokens,
          cache_write_input_tokens: 0,
          reasoning_output_tokens: 3,
        },
      };
    }),
  );
  const error = await failed(new CodexAdapter(f.repository));
  assert.equal(error.code, "INVALID_AGENT_JSON");
  assert.equal(error.status, 502);
  assert.deepEqual(error.observedUsage, {
    usage: {
      input: inputTokens,
      cached: cachedInputTokens,
      output: outputTokens,
    },
    source: "sdk_turn",
    complete: true,
  });
  assert.equal(error.usageDiagnostic, null);
  // Missing execution evidence is secondary; keep the exact private response
  // for the failure handoff, without leaking it in the serialized error.
  assert.equal(error.submission?.response, invalidJson);
  assert.equal(error.submission?.execution, null);
  assert.equal(error.submission?.executionDiagnostic?.code, "SESSION_NOT_FOUND");
  assert.ok(!JSON.stringify(error).includes("PRIVATE"));
});

test("Ein unvollständiger erster SDK-Turn bleibt failed mit separat beobachteten Sitzungstokens", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  t.mock.method(Codex.prototype, "startThread", () =>
    stubThread(async function* () {
      const at = new Date().toISOString();
      f.write(
        id,
        metadata(id, at),
        context(at),
        {
          type: "response_item",
          payload: { text: "PRIVATE_PARTIAL", reasoning: "PRIVATE_REASONING" },
        },
        counter(120, 40, 25, at),
      );
      yield { type: "thread.started", thread_id: id };
      yield {
        type: "error",
        message: "Incomplete response returned, reason: max_output_tokens",
      };
    }),
  );
  const error = await failed(new CodexAdapter(f.repository));
  assert.equal(error.code, "AGENT_STREAM_ERROR");
  assert.equal(
    error.message,
    "Incomplete response returned, reason: max_output_tokens",
  );
  assert.deepEqual(error.observedUsage, {
    usage: { input: 120, cached: 40, output: 25 },
    source: "session_counters",
    complete: false,
  });
  assert.equal(error.usageDiagnostic, null);
  assert.ok(!JSON.stringify(error).includes("PRIVATE"));
});

test("Fehlende neue Sitzungszähler bleiben null mit getrennter Diagnose und ursprünglichem Streamfehler", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  t.mock.method(Codex.prototype, "startThread", () =>
    stubThread(async function* () {
      const at = new Date().toISOString();
      f.write(id, metadata(id, at), context(at), {
        type: "response_item",
        payload: { text: "PRIVATE_WITHOUT_USAGE" },
      });
      yield { type: "thread.started", thread_id: id };
      yield { type: "error", message: "max_output_tokens" };
    }),
  );
  const error = await failed(new CodexAdapter(f.repository));
  assert.equal(error.code, "AGENT_STREAM_ERROR");
  assert.equal(error.observedUsage, null);
  assert.equal(error.usageDiagnostic?.code, "SESSION_USAGE_MISSING");
  assert.ok(!JSON.stringify(error).includes("PRIVATE"));
});

test("Adapter-Resume verwendet die vor dem Aufruf gebundene Baseline statt des gesamten bisherigen Verbrauchs", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  const file = f.write(id, metadata(id), context(), counter(100, 20, 30));
  t.mock.method(Codex.prototype, "resumeThread", () =>
    stubThread(async function* () {
      const at = new Date().toISOString();
      appendFileSync(file, rows(context(at), counter(145, 25, 50, at)));
      yield { type: "error", message: "max_output_tokens" };
    }),
  );
  const error = await failed(new CodexAdapter(f.repository), id);
  assert.equal(error.code, "AGENT_STREAM_ERROR");
  assert.deepEqual(error.observedUsage, {
    usage: { input: 45, cached: 5, output: 20 },
    source: "session_counters",
    complete: false,
  });
});

test("Bestätigte SDK-Usage bleibt auch nach Modellbeobachtungsfehler und späterem Streamfehler erhalten", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  let laterStreamError = false;
  t.mock.method(Codex.prototype, "startThread", () =>
    stubThread(async function* () {
      const at = new Date().toISOString();
      f.write(id, metadata(id, at), {
        ...context(at),
        payload: { model: "different-model", effort: "high" },
      });
      yield { type: "thread.started", thread_id: id };
      yield {
        type: "item.completed",
        item: {
          id: "answer",
          type: "agent_message",
          text: JSON.stringify({
            summary: "Prüfung",
            verdict: "pass",
            findings: [],
            proposal: null,
            nextStep: "Abnahme",
            reviewDecisions: [],
            localizations: null,
          }),
        },
      };
      yield { type: "turn.completed", usage: sdkUsage };
      if (laterStreamError)
        yield { type: "error", message: "late stream error" };
    }),
  );
  for (const [late, code] of [
    [false, "EXECUTION_MISMATCH"],
    [true, "AGENT_STREAM_ERROR"],
  ] as const) {
    laterStreamError = late;
    const error = await failed(new CodexAdapter(f.repository));
    assert.equal(error.code, code);
    assert.deepEqual(error.observedUsage, {
      usage: { input: 20, cached: 5, output: 8 },
      source: "sdk_turn",
      complete: true,
    });
    assert.equal(error.usageDiagnostic, null);
  }
});

test("Adapter startet bei fehlender oder veralteter Resume-Baseline keinen SDK-Turn", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  let calls = 0;
  t.mock.method(Codex.prototype, "resumeThread", () => {
    calls++;
    throw new Error("Unexpected SDK start");
  });
  for (const stale of [false, true]) {
    f.write(
      id,
      metadata(id),
      context(),
      ...(stale ? [counter(100, 20, 30), context(nextTurn)] : []),
    );
    const error = await failed(new CodexAdapter(f.repository), id);
    const code = stale
      ? "SESSION_USAGE_BASELINE_STALE"
      : "SESSION_USAGE_BASELINE_MISSING";
    assert.equal(error.code, code);
    assert.equal(error.observedUsage, null);
    assert.equal(error.usageDiagnostic?.code, code);
  }
  assert.equal(calls, 0);
});

test("Formfehler erhalten die exakte SDK-Antwort samt Ausführungsbeleg für eine gebundene technische Korrektur", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  const raw = " {PRIVATE_INVALID_JSON ";
  t.mock.method(Codex.prototype, "startThread", () =>
    stubThread(async function* () {
      const at = new Date().toISOString();
      f.write(id, metadata(id, at), context(at));
      yield { type: "thread.started", thread_id: id };
      yield {
        type: "item.completed",
        item: { id: "answer", type: "agent_message", text: raw },
      };
      yield { type: "turn.completed", usage: sdkUsage };
    }),
  );
  const error = await failed(new CodexAdapter(f.repository));
  assert.equal(error.code, "INVALID_AGENT_JSON");
  assert.equal(error.submission!.response, raw);
  assert.deepEqual(error.submission!.execution, {
    model: "fixture-model",
    reasoningEffort: "high",
    source: "codex-session-turn-context",
  });
  assert.equal(error.observedUsage!.complete, true);
  assert.ok(
    !JSON.stringify(error).includes("PRIVATE"),
    "Rohe Antwort bleibt aus generischen Fehlerlogs heraus.",
  );
});

test("Technische Korrektur resümiert dieselbe Sitzung mit unverändertem Originalinput und expliziter Diagnose", async (t) => {
  const f = fixture(t);
  homeForAdapter(t, f.home);
  const id = randomUUID();
  const file = f.write(id, metadata(id), context(), counter(20, 5, 8));
  const original = input();
  original.framework = "PRIVATE_BOUND_FRAMEWORK_STAYS_IN_SESSION";
  original.referenceCardIndex = {
    corpusHash: "b".repeat(64),
    index: {
      columns: ["refId", "title", "side", "cardType"],
      rows: [["r_fixture", "PRIVATE_BOUND_REFERENCE_CORPUS", "corp", "ice"]],
    },
  };
  original.task.inputHash = "";
  original.task.inputHash = createHash("sha256")
    .update(JSON.stringify(original))
    .digest("hex");
  const serialized = JSON.stringify(original);
  const answer = {
    summary: "Lokale Prüfung, globale Befunde bleiben offen.",
    verdict: "pass",
    findings: [],
    proposal: null,
    nextStep: "Unabhängig prüfen.",
    reviewDecisions: [],
    localizations: null,
  };
  const repair = {
    correction: 1,
    maxCorrections: 2 as const,
    rejection: {
      submission: 1,
      at: start,
      inputHash: original.task.inputHash,
      sessionId: id,
      response: "PRIVATE_ORIGINAL_REJECTED_RESULT",
      diagnostic: {
        code: "PROJECT_ISSUE_SCOPE",
        message: "Globaler Befund ist im lokalen Review nicht auflösbar.",
      },
      usage: {
        usage: { input: 20, cached: 5, output: 8 },
        source: "sdk_turn" as const,
        complete: true,
      },
      execution: {
        model: "fixture-model",
        reasoningEffort: "high",
        source: "codex-session-turn-context" as const,
      },
      correctionRequested: true,
    },
  };
  let prompt = "";
  let resumes = 0;
  t.mock.method(Codex.prototype, "resumeThread", (session: string) => {
    assert.equal(session, id);
    resumes++;
    return {
      async runStreamed(value: string) {
        prompt = value;
        return {
          events: (async function* (): AsyncGenerator<ThreadEvent> {
            appendFileSync(file, rows(context(new Date().toISOString())));
            yield { type: "thread.started", thread_id: id };
            yield {
              type: "item.completed",
              item: {
                id: "answer",
                type: "agent_message",
                text: JSON.stringify(answer),
              },
            };
            yield { type: "turn.completed", usage: sdkUsage };
          })(),
        };
      },
    } as unknown as Thread;
  });
  const adapter = new CodexAdapter(f.repository);
  const result = await adapter.execute(
    original,
    id,
    { session: () => {}, activity: () => {} },
    new AbortController().signal,
    repair,
  );
  assert.equal(resumes, 1);
  assert.equal(JSON.stringify(original), serialized);
  assert.ok(!prompt.includes(serialized));
  assert.ok(!prompt.includes(original.framework));
  assert.ok(!prompt.includes("PRIVATE_BOUND_REFERENCE_CORPUS"));
  assert.ok(prompt.includes(original.task.inputHash));
  assert.ok(prompt.includes(JSON.stringify({ submissionRepair: repair })));
  assert.match(prompt, /keine zusätzliche Befugnis/);
  assert.equal(result.rawResponse, JSON.stringify(answer));
  assert.deepEqual(result.usage, { input: 20, cached: 5, output: 8 });
  for (const wrong of [
    { ...repair, correction: 3 },
    { ...repair, rejection: { ...repair.rejection, inputHash: "wrong" } },
    { ...repair, rejection: { ...repair.rejection, sessionId: "wrong" } },
  ])
    await assert.rejects(
      () =>
        adapter.execute(
          original,
          id,
          { session: () => {}, activity: () => {} },
          new AbortController().signal,
          wrong,
        ),
      { code: "SUBMISSION_REPAIR_BINDING" },
    );
  assert.equal(resumes, 1);
});
