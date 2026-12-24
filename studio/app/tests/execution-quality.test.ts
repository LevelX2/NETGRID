import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { Ajv } from "ajv";
import {
  Codex,
  type Thread,
  type ThreadEvent,
  type ThreadOptions,
} from "@openai/codex-sdk";
import {
  assertExecutionSupported,
  discoverModels,
  executionCheckpoint,
  observeExecution,
  readExecutionDefaults,
} from "../src/execution.ts";
import {
  CodexAdapter,
  WorkerFailure,
  resultSchemaForInput,
  type AgentInput,
} from "../src/adapter.ts";
import { MAX_PROPOSAL_BODY_CHARACTERS } from "../src/contracts.ts";
import { protocolFor, type ProjectAgentContext } from "../src/workflow.ts";
import { hash, loadRoles, roleIds, type SourceBundle } from "../src/sources.ts";
import { StudioStore } from "../src/store.ts";
import {
  resultSchema,
  StudioError,
  validateResult,
} from "../src/validation.ts";
import { buildReviewEvidence } from "../src/review-evidence.ts";

function fixture(t: TestContext) {
  const temporary = mkdtempSync(
    path.join(os.tmpdir(), "netgrid-studio-execution-quality-"),
  );
  const home = path.join(temporary, "codex-home");
  const repository = path.join(temporary, "repository");
  mkdirSync(home);
  mkdirSync(path.join(repository, ".git"), { recursive: true });
  function write(file: string, body: string) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, body, "utf8");
  }
  t.after(() => {
    const resolved = path.resolve(temporary);
    assert.equal(path.dirname(resolved), path.resolve(os.tmpdir()));
    rmSync(resolved, { recursive: true });
  });
  return { temporary, home, repository, write };
}

test("Konfigurierte Defaults berücksichtigen Nutzer, Repository und die nächste Verzeichnisschicht je Feld", (t) => {
  const f = fixture(t);
  const nested = path.join(f.repository, "tools/studio");
  mkdirSync(nested, { recursive: true });
  const user = path.join(f.home, "config.toml");
  const root = path.join(f.repository, ".codex/config.toml");
  const closest = path.join(nested, ".codex/config.toml");
  const userBody =
    'model="user-model"\nmodel_reasoning_effort="high"\nprivate_key="DO_NOT_EXPOSE_THIS_CONFIG_VALUE"\n';
  f.write(user, userBody);
  f.write(root, 'model="project-model"\n');
  f.write(closest, 'model_reasoning_effort="max"\n');
  f.write(
    path.join(f.temporary, ".codex/config.toml"),
    'model="outside-repository"\n',
  );
  const result = readExecutionDefaults(nested, { codexHome: f.home });
  assert.equal(result.model, "project-model");
  assert.equal(result.reasoningEffort, "max");
  assert.ok(result.source.includes(root));
  assert.ok(result.source.includes(closest));
  assert.ok(
    !JSON.stringify(result).includes("DO_NOT_EXPOSE_THIS_CONFIG_VALUE"),
  );
  assert.equal(readFileSync(user, "utf8"), userBody);
});

test("Ein ausdrücklich gewähltes Dateiprofil liegt über Nutzerdefaults und unter Projektwerten", (t) => {
  const f = fixture(t);
  f.write(
    path.join(f.home, "config.toml"),
    'model="user-model"\nmodel_reasoning_effort="low"\n',
  );
  const profile = path.join(f.home, "review.config.toml");
  f.write(profile, 'model="profile-model"\nmodel_reasoning_effort="high"\n');
  f.write(
    path.join(f.repository, ".codex/config.toml"),
    'model="project-model"\n',
  );
  const result = readExecutionDefaults(f.repository, {
    codexHome: f.home,
    profile: "review",
  });
  assert.equal(result.model, "project-model");
  assert.equal(result.reasoningEffort, "high");
  assert.ok(result.source.includes(profile));
  assert.throws(
    () =>
      readExecutionDefaults(f.repository, {
        codexHome: f.home,
        profile: "missing",
      }),
    { code: "EXECUTION_PROFILE_NOT_FOUND" },
  );
  assert.throws(
    () =>
      readExecutionDefaults(f.repository, {
        codexHome: f.home,
        profile: "../auth",
      }),
    { code: "INVALID_EXECUTION_PROFILE" },
  );
});

test("Veraltete oder mehrdeutige Profilkonfiguration wird nicht stillschweigend ignoriert", (t) => {
  const f = fixture(t);
  const user = path.join(f.home, "config.toml");
  f.write(user, 'model="base"\nprofile="review"\n');
  assert.throws(
    () => readExecutionDefaults(f.repository, { codexHome: f.home }),
    { code: "UNSUPPORTED_EXECUTION_PROFILE" },
  );
  f.write(user, '[profiles.review]\nmodel="profile-model"\n');
  assert.throws(
    () => readExecutionDefaults(f.repository, { codexHome: f.home }),
    { code: "UNSUPPORTED_EXECUTION_PROFILE" },
  );
});

test("Fehlende Defaults bleiben explizit null und falsche Werttypen scheitern sichtbar", (t) => {
  const f = fixture(t);
  const empty = readExecutionDefaults(f.repository, { codexHome: f.home });
  assert.equal(empty.model, null);
  assert.equal(empty.reasoningEffort, null);
  assert.ok(empty.source.includes(path.join(f.home, "config.toml")));
  f.write(path.join(f.home, "config.toml"), "model=42\n");
  assert.throws(
    () => readExecutionDefaults(f.repository, { codexHome: f.home }),
    { code: "INVALID_EXECUTION_CONFIG" },
  );
  f.write(path.join(f.home, "config.toml"), 'model_reasoning_effort=""\n');
  assert.throws(
    () => readExecutionDefaults(f.repository, { codexHome: f.home }),
    { code: "INVALID_EXECUTION_CONFIG" },
  );
});

test("Ein TOML-Fehler gibt weder Konfigurationswerte noch Parserausschnitte aus", (t) => {
  const f = fixture(t);
  f.write(
    path.join(f.home, "config.toml"),
    'private_key="PRIVATE_CONFIG_SECRET"\nmodel="unterminated',
  );
  assert.throws(
    () => readExecutionDefaults(f.repository, { codexHome: f.home }),
    (error) =>
      error instanceof StudioError &&
      error.code === "INVALID_EXECUTION_CONFIG" &&
      !error.message.includes("PRIVATE_CONFIG_SECRET"),
  );
});

const modelFixture = (id: string) => ({
  id,
  model: id,
  displayName: `Modell ${id}`,
  supportedReasoningEfforts: [
    { reasoningEffort: "low", description: "Kleine Aufgabe" },
    { reasoningEffort: "high", description: "Vertiefte Prüfung" },
  ],
  defaultReasoningEffort: "low",
  isDefault: id === "first-model",
});
function fakeServer(f: ReturnType<typeof fixture>, mode: string) {
  const entrypoint = path.join(f.temporary, `fake-${mode}.mjs`);
  const trace = path.join(f.temporary, `trace-${mode}.jsonl`);
  const pid = path.join(f.temporary, `pid-${mode}`);
  f.write(
    entrypoint,
    `import {createInterface} from 'node:readline';
import {appendFileSync,writeFileSync} from 'node:fs';
if(process.argv[2]!=='app-server')process.exit(90);
const mode=${JSON.stringify(mode)},trace=${JSON.stringify(trace)};
writeFileSync(${JSON.stringify(pid)},String(process.pid));
let initialized=false,page=0;
if(mode==='timeout')setInterval(()=>{},1000);
const send=value=>process.stdout.write(JSON.stringify(value)+'\\n');
const model=id=>(${modelFixture.toString()})(id);
const rl=createInterface({input:process.stdin});
rl.on('line',line=>{const q=JSON.parse(line);appendFileSync(trace,JSON.stringify(q)+'\\n');
if(mode==='timeout')return;
if(q.method==='initialize'){send({id:q.id,result:{userAgent:'fixture'}});return;}
if(q.method==='initialized'){initialized=true;return;}
if(q.method!=='model/list'||!initialized)process.exit(91);
page++;
if(mode==='rpc-error'){process.stderr.write('PRIVATE_STDERR_SECRET');send({id:q.id,error:{code:-32001,message:'PRIVATE_RPC_SECRET'}});return;}
if(mode==='interaction'){send({id:1000,method:'request/approval',params:{secret:'PRIVATE_INTERACTION'}});return;}
if(mode==='malformed'){process.stdout.write('PRIVATE_MALFORMED_SECRET\\n');return;}
if(mode==='early-exit'){process.exit(17);return;}
if(mode==='missing-cursor'){send({id:q.id,result:{data:[model('first-model')]}});return;}
if(mode==='invalid-model'){send({id:q.id,result:{data:[{...model('first-model'),defaultReasoningEffort:'unsupported'}],nextCursor:null}});return;}
if(mode==='duplicate'){send({id:q.id,result:{data:[model('first-model')],nextCursor:page===1?'second':null}});return;}
if(mode==='cursor-loop'){send({id:q.id,result:{data:[model('page-'+page)],nextCursor:'same-cursor'}});return;}
if(page===1){send({method:'account/updated',params:{}});send({id:q.id,result:{data:[model('first-model')],nextCursor:'opaque-second'}});}
else if(q.params.cursor==='opaque-second')send({id:q.id,result:{data:[model('second-model')],nextCursor:null}});
else process.exit(92);
});
`,
  );
  return { entrypoint, trace, pid };
}

test("Modellabfrage führt ausschließlich den Handshake und paginiertes model/list aus", async (t) => {
  const f = fixture(t);
  const fake = fakeServer(f, "pages");
  const models = await discoverModels({
    entrypoint: fake.entrypoint,
    timeoutMs: 5000,
  });
  assert.deepEqual(models, [
    modelFixture("first-model"),
    modelFixture("second-model"),
  ]);
  const sent = readFileSync(fake.trace, "utf8")
    .trim()
    .split("\n")
    .map(
      (line) =>
        JSON.parse(line) as { method: string; params: Record<string, unknown> },
    );
  assert.deepEqual(
    sent.map((item) => item.method),
    ["initialize", "initialized", "model/list", "model/list"],
  );
  assert.equal(sent[2]?.params.includeHidden, false);
  assert.equal(sent[3]?.params.cursor, "opaque-second");
  assert.throws(() => process.kill(Number(readFileSync(fake.pid, "utf8")), 0), {
    code: "ESRCH",
  });
});

test("RPC- und Protokollfehler liefern strukturierte Diagnosen ohne private Inhalte", async (t) => {
  const f = fixture(t);
  for (const [mode, code] of [
    ["rpc-error", "MODEL_DISCOVERY_RPC_ERROR"],
    ["interaction", "MODEL_DISCOVERY_INTERACTION_REQUIRED"],
    ["malformed", "INVALID_MODEL_PROTOCOL"],
    ["early-exit", "MODEL_DISCOVERY_EXIT"],
  ]) {
    const fake = fakeServer(f, mode!);
    await assert.rejects(
      discoverModels({ entrypoint: fake.entrypoint, timeoutMs: 5000 }),
      (error) =>
        error instanceof StudioError &&
        error.code === code &&
        !error.message.includes("PRIVATE_"),
    );
    assert.throws(
      () => process.kill(Number(readFileSync(fake.pid, "utf8")), 0),
      { code: "ESRCH" },
    );
  }
});

test("Unvollständige, widersprüchliche und wiederholte Modellseiten scheitern fail-closed", async (t) => {
  const f = fixture(t);
  for (const [mode, code] of [
    ["missing-cursor", "INVALID_MODEL_CATALOG"],
    ["invalid-model", "INVALID_MODEL_CATALOG"],
    ["duplicate", "DUPLICATE_MODEL_ID"],
    ["cursor-loop", "MODEL_CURSOR_LOOP"],
  ]) {
    const fake = fakeServer(f, mode!);
    await assert.rejects(
      discoverModels({ entrypoint: fake.entrypoint, timeoutMs: 5000 }),
      { code },
    );
  }
});

test("Ein Timeout beendet auch einen unkooperativen eigenen Abfrageprozess", async (t) => {
  const f = fixture(t);
  const fake = fakeServer(f, "timeout");
  await assert.rejects(
    discoverModels({ entrypoint: fake.entrypoint, timeoutMs: 400 }),
    { code: "MODEL_DISCOVERY_TIMEOUT" },
  );
  assert.ok(existsSync(fake.pid));
  assert.throws(() => process.kill(Number(readFileSync(fake.pid, "utf8")), 0), {
    code: "ESRCH",
  });
});

function sessionFile(
  f: ReturnType<typeof fixture>,
  id: string,
  rows: unknown[],
  suffix = "",
) {
  const file = path.join(
    f.home,
    `sessions/2026/11/28/rollout-2026-11-28T09-00-00-${id}${suffix}.jsonl`,
  );
  f.write(file, `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`);
  return file;
}
const turn = (model: unknown, effort: unknown) => ({
  timestamp: "2026-11-28T09:00:00Z",
  type: "turn_context",
  payload: { model, effort },
});

test("Sitzungsbeobachtung liefert ausschließlich Modell und Effort des letzten wirklichen turn_context", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  sessionFile(f, id, [
    { type: "session_meta", payload: { id, secret: "PRIVATE_SESSION_VALUE" } },
    turn("old-model", "low"),
    {
      type: "response_item",
      payload: { type: "reasoning", text: "PRIVATE_REASONING_VALUE" },
    },
    {
      payload: {
        model: "observed-model",
        effort: "high",
        other: "PRIVATE_CONTEXT_VALUE",
      },
      type: "turn_context",
    },
    {
      type: "response_item",
      payload: {
        nested: turn("spoofed-model", "ultra"),
        text: 'PRIVATE_CHAT_VALUE {"type":"turn_context"}',
      },
    },
  ]);
  assert.deepEqual(observeExecution(id, { codexHome: f.home }), {
    model: "observed-model",
    reasoningEffort: "high",
    source: "codex-session-turn-context",
  });
});

test("Rückwärtslesen erhält Metadaten über Block- und UTF-8-Grenzen hinweg", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  sessionFile(f, id, [
    { type: "response_item", payload: { text: "PRIVATE_BEFORE".repeat(9000) } },
    {
      type: "turn_context",
      payload: {
        model: "large-context-model",
        unrelated: "Ä".repeat(40000),
        effort: "max",
      },
    },
    { type: "response_item", payload: { text: "PRIVATE_AFTER".repeat(9000) } },
  ]);
  assert.deepEqual(observeExecution(id, { codexHome: f.home }), {
    model: "large-context-model",
    reasoningEffort: "max",
    source: "codex-session-turn-context",
  });
});

test("Unvollständige letzte Turnmetadaten werden nicht durch frühere Angaben ersetzt", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  sessionFile(f, id, [
    turn("older-complete", "high"),
    turn("latest-incomplete", null),
  ]);
  assert.throws(() => observeExecution(id, { codexHome: f.home }), {
    code: "SESSION_EXECUTION_INCOMPLETE",
  });
});

test("Nur die exakt bezeichnete Sitzung ist zulässig; fehlende und mehrdeutige Quellen bleiben Fehler", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  sessionFile(f, randomUUID(), [turn("unrelated-private-model", "max")]);
  assert.throws(() => observeExecution(id, { codexHome: f.home }), {
    code: "SESSION_NOT_FOUND",
  });
  sessionFile(f, id, [turn("first-copy", "high")]);
  sessionFile(f, id, [turn("second-copy", "low")], "-duplicate");
  assert.throws(() => observeExecution(id, { codexHome: f.home }), {
    code: "AMBIGUOUS_SESSION",
  });
  assert.throws(() => observeExecution("../auth.json", { codexHome: f.home }), {
    code: "INVALID_SESSION_ID",
  });
});

test("Fehlende Turnmetadaten erlauben weder Modellschätzung noch Gesprächsausgabe", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  sessionFile(f, id, [
    { type: "response_item", payload: { text: "PRIVATE_ONLY_CONVERSATION" } },
  ]);
  assert.throws(
    () => observeExecution(id, { codexHome: f.home }),
    (error) =>
      error instanceof StudioError &&
      error.code === "SESSION_EXECUTION_MISSING" &&
      !error.message.includes("PRIVATE_ONLY_CONVERSATION"),
  );
});

test("Auch beschädigte Sitzungsdaten geben keine privaten Parserausschnitte aus", (t) => {
  const f = fixture(t);
  const id = randomUUID();
  const file = sessionFile(f, id, [turn("observed-model", "high")]);
  f.write(
    file,
    `${readFileSync(file, "utf8")}{"PRIVATE_CONVERSATION_\\x":"PRIVATE_CONTENT"}\n`,
  );
  assert.throws(
    () => observeExecution(id, { codexHome: f.home }),
    (error) =>
      error instanceof StudioError &&
      error.code === "INVALID_SESSION_METADATA" &&
      !error.message.includes("PRIVATE_"),
  );
});

test("Rollenwerte überschreiben Defaults feldweise und geerbte Änderungen verändern ihre Revision", (t) => {
  const f = fixture(t);
  f.write(
    path.join(f.home, "config.toml"),
    'model="inherited-model"\nmodel_reasoning_effort="medium"\n',
  );
  f.write(
    path.join(f.repository, "docs/set-design/studio-contract.md"),
    "Gemeinsamer beauftragter Prüfrahmen.",
  );
  f.write(
    path.join(f.repository, "docs/set-design/knowledge/context.md"),
    "Belegte Quellen vor Vermutungen.",
  );
  for (const id of roleIds) {
    const model = id === "designer-world" ? "" : 'model="explicit-model"\n';
    const effort =
      id === "designer-experience" ? "" : 'model_reasoning_effort="high"\n';
    f.write(
      path.join(f.repository, `.codex/agents/netgrid-set-${id}.toml`),
      `name="netgrid-set-${id}"\ndescription="Prüffunktion"\n${model}${effort}developer_instructions="Gebundener Auftrag."\n`,
    );
    f.write(
      path.join(f.repository, `.agents/skills/netgrid-set-${id}/SKILL.md`),
      "Prüfe nur die konkrete Fachfrage.",
    );
  }
  const first = loadRoles(f.repository, { codexHome: f.home });
  const world = first.find((role) => role.id === "designer-world")!;
  const experience = first.find((role) => role.id === "designer-experience")!;
  assert.equal(world.execution?.model, "inherited-model");
  assert.equal(world.execution?.reasoningEffort, "high");
  assert.equal(experience.execution?.model, "explicit-model");
  assert.equal(experience.execution?.reasoningEffort, "medium");
  assert.ok(world.execution?.source.includes(path.join(f.home, "config.toml")));
  f.write(
    path.join(f.home, "config.toml"),
    'model="changed-inherited-model"\nmodel_reasoning_effort="medium"\n',
  );
  const second = loadRoles(f.repository, { codexHome: f.home });
  assert.notEqual(
    second.find((role) => role.id === world.id)?.revision,
    world.revision,
  );
  assert.equal(
    second.find((role) => role.id === experience.id)?.revision,
    experience.revision,
  );
  const sourceRepository = path.join(f.repository, "current-source-checkout");
  f.write(
    path.join(sourceRepository, "docs/set-design/studio-contract.md"),
    "AKTUELLER GEMEINSAMER VERTRAG.",
  );
  f.write(
    path.join(sourceRepository, "docs/set-design/knowledge/context.md"),
    "AKTUELLE RAHMEN- UND REGELVORGABEN.",
  );
  const current = loadRoles(f.repository, {
    codexHome: f.home,
    sourceRepository,
  });
  assert.ok(
    current.every(
      (role) =>
        role.instructions.includes("AKTUELLER GEMEINSAMER VERTRAG.") &&
        role.instructions.includes("AKTUELLE RAHMEN- UND REGELVORGABEN."),
    ),
  );
  assert.ok(
    current.every(
      (role) =>
        !role.instructions.includes("Gemeinsamer beauftragter Prüfrahmen."),
    ),
  );
});

test("Modell und Effort müssen ausdrücklich gesetzt und gemeinsam im Katalog angeboten sein", () => {
  const catalog = [modelFixture("available-model")];
  assert.doesNotThrow(() =>
    assertExecutionSupported(
      { model: "available-model", reasoningEffort: "high", source: "fixture" },
      catalog,
    ),
  );
  assert.throws(
    () =>
      assertExecutionSupported(
        { model: "missing-model", reasoningEffort: "high", source: "fixture" },
        catalog,
      ),
    { code: "UNSUPPORTED_EXECUTION_MODEL" },
  );
  assert.throws(
    () =>
      assertExecutionSupported(
        {
          model: "available-model",
          reasoningEffort: "ultra",
          source: "fixture",
        },
        catalog,
      ),
    { code: "UNSUPPORTED_EXECUTION_EFFORT" },
  );
  assert.throws(
    () =>
      assertExecutionSupported(
        { model: null, reasoningEffort: null, source: "nicht gesetzt" },
        catalog,
      ),
    { code: "EXECUTION_NOT_CONFIGURED" },
  );
});

const validAgentResult = {
  summary: "Begrenzter Testauftrag abgeschlossen.",
  verdict: "pass",
  findings: [],
  proposal: null,
  nextStep: "Unabhängige Ergebnisprüfung.",
  reviewDecisions: [],
  localizations: null,
};
function agentInput(): AgentInput {
  return boundAgentInput({
    inspirationCards: null,
    referenceCardIndex: null,
    referenceCardFacts: null,
    referenceCardSelection: {
      status: "not_configured",
      reason: "Isolierte SDK-Testfixture ohne CardSpec-Quellkorpus.",
    },
    execution: {
      model: "requested-model",
      reasoningEffort: "high",
      source: "gebundene Testrolle",
    },
    reviewEvidence: null,
    setBrief: {
      title: "Maintenance Window",
      body: "Gemeinsame Setlinie.",
      hash: "brief",
      sourcePath: "docs/brief.md",
    },
    setOverview: [],
    sourceContexts: [],
    task: {
      id: "task-fixture",
      objective: "Begrenzte Fachprüfung",
      attempt: 1,
      inputHash: "fixture-input",
      reviewOf: [],
      roleRevision: "fixture-role",
      sourceRevision: "fixture-source",
    },
    feedback: null,
    role: "designer-systems",
    instructions: "Prüfe den gelieferten Stand.",
    card: null,
    framework: "Testvertrag",
    titles: null,
    dependencies: [],
    environment: null,
  });
}
function boundAgentInput(input: AgentInput): AgentInput {
  const bound = structuredClone(input);
  bound.task.inputHash = "";
  bound.task.inputHash = createHash("sha256")
    .update(JSON.stringify(bound))
    .digest("hex");
  return bound;
}
function fakeThread(
  id: string,
  emitSession = true,
  capturePrompt?: (
    prompt: unknown,
    options?: { outputSchema?: unknown },
  ) => void,
  response: unknown = validAgentResult,
): Thread {
  return {
    async runStreamed(prompt: unknown, options?: { outputSchema?: unknown }) {
      capturePrompt?.(prompt, options);
      return {
        events: (async function* (): AsyncGenerator<ThreadEvent> {
          if (emitSession) yield { type: "thread.started", thread_id: id };
          yield { type: "turn.started" };
          yield {
            type: "item.completed",
            item: {
              id: "answer",
              type: "agent_message",
              text: JSON.stringify(response),
            },
          };
          yield {
            type: "turn.completed",
            usage: {
              input_tokens: 5,
              cached_input_tokens: 0,
              output_tokens: 3,
              cache_write_input_tokens: 0,
              reasoning_output_tokens: 0,
            },
          };
        })(),
      };
    },
  } as unknown as Thread;
}
function temporaryCodexHome(t: TestContext, home: string): void {
  const previous = process.env.CODEX_HOME;
  process.env.CODEX_HOME = home;
  t.after(() => {
    if (previous === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previous;
  });
}

test("Autoren und Fachprüfer erhalten denselben gebundenen Quellenzugriff statt Modell-Decodern", async (t) => {
  const f = fixture(t);
  temporaryCodexHome(t, f.home);
  const schemaBefore = JSON.stringify(resultSchema);
  for (const [role, review, resultEvidence] of [
    ["coordinator", false, false],
    ["rules-editor", false, false],
    ["coordinator", true, false],
    ["rules-editor", true, false],
    ["coordinator", false, true],
    ["rules-editor", true, true],
  ] as const) {
    const input = agentInput();
    input.role = role;
    input.project = {
      taskKind: role === "coordinator" ? "planning" : "review",
      protocol: protocolFor(role === "coordinator" ? "planning" : "review"),
    } as ProjectAgentContext;
    if (review) input.reviewEvidence = { targets: [], objects: {} };
    if (resultEvidence)
      input.dependencies = [
        {
          id: "source",
          resultEvidence: { kind: "exact_stored_worker_result" },
        },
      ];
    // A mention in ordinary prose is not a structured transport block.
    input.feedback =
      "reviewEvidence und resultEvidence sind gegebenenfalls gebundene Quellen.";
    const id = randomUUID();
    sessionFile(f, id, [turn("requested-model", "high")]);
    let prompt = "";
    t.mock.method(Codex.prototype, "startThread", () =>
      fakeThread(id, true, (value) => {
        prompt = String(value);
      }),
    );
    await new CodexAdapter(f.repository).execute(
      boundAgentInput(input),
      null,
      { session: () => {}, activity: () => {} },
      new AbortController().signal,
    );
    assert.ok(prompt.includes("netgrid_bound_input"));
    assert.ok(prompt.includes("describe_input/read_input"));
    assert.ok(prompt.includes("sourceLinkedInput"));
    assert.equal(prompt.includes("kind=text rekonstruiert"), false);
    assert.equal(prompt.includes("sdkInputTransport"), false);
    assert.equal(
      prompt.includes("dependencies[].resultEvidence belegt"),
      resultEvidence,
      role,
    );
  }
  assert.equal(JSON.stringify(resultSchema), schemaBefore);
});

for (const phase of [
  "item.started",
  "item.updated",
  "item.completed",
] as const) {
  test(`SDK-Stream erlaubt nur die beiden gebundenen Quellenwerkzeuge: ${phase}`, async (t) => {
    const f = fixture(t);
    temporaryCodexHome(t, f.home);
    const id = randomUUID();
    sessionFile(f, id, [turn("requested-model", "high")]);
    const ordinary = fakeThread(id);
    t.mock.method(
      Codex.prototype,
      "startThread",
      () =>
        ({
          async runStreamed(prompt: string, options: unknown) {
            const base = await ordinary.runStreamed(prompt, options as never);
            return {
              events: (async function* () {
                for (const tool of ["describe_input", "read_input"])
                  yield {
                    type: phase,
                    item: {
                      id: tool,
                      type: "mcp_tool_call",
                      server: "netgrid_bound_input",
                      tool,
                      arguments: {},
                      status: "completed",
                    },
                  };
                yield* base.events;
              })(),
            };
          },
        }) as unknown as Thread,
    );
    const result = await new CodexAdapter(f.repository).execute(
      agentInput(),
      null,
      { session() {}, activity() {} },
      new AbortController().signal,
    );
    assert.equal(result.result.verdict, "pass");
  });

  test(`SDK-Stream sperrt fremde Werkzeuge schon bei ${phase}`, async (t) => {
    const f = fixture(t);
    temporaryCodexHome(t, f.home);
    for (const item of [
      { type: "mcp_tool_call", server: "external", tool: "read_input" },
      { type: "mcp_tool_call", server: "netgrid_bound_input", tool: "exec" },
      { type: "command_execution" },
      { type: "file_change" },
      { type: "web_search" },
    ]) {
      t.mock.method(
        Codex.prototype,
        "startThread",
        () =>
          ({
            async runStreamed() {
              return {
                events: (async function* () {
                  yield { type: phase, item: { id: "forbidden", ...item } };
                })(),
              };
            },
          }) as unknown as Thread,
      );
      await assert.rejects(
        new CodexAdapter(f.repository).execute(
          agentInput(),
          null,
          { session() {}, activity() {} },
          new AbortController().signal,
        ),
        { code: "UNEXPECTED_TOOL_USE" },
      );
    }
  });
}

test("Drei gepufferte SDK-Quellenstreams lassen den echten 15-Sekunden-Lease rechtzeitig erneuern", async (t) => {
  const f = fixture(t);
  temporaryCodexHome(t, f.home);
  const ids = Array.from({ length: 3 }, () => randomUUID());
  for (const id of ids) sessionFile(f, id, [turn("requested-model", "high")]);
  let clock = Date.parse("2026-11-28T09:00:00Z");
  const source: SourceBundle = {
    repository: f.repository,
    framework: "Isolierte Streamprüfung.",
    setBrief: {
      title: "Streamprüfung",
      body: "Nur technische Liveness.",
      hash: hash("brief"),
      sourcePath: "brief.md",
    },
    authoringSources: [],
    manifest: [],
    titles: [],
    cards: [],
  };
  const store = new StudioStore(
    path.join(f.temporary, "stream.sqlite"),
    source,
    [
      {
        id: "studio-quality",
        name: "Studioqualität",
        description: "Technische Prüfung.",
        instructions: "Prüfe den gelieferten Stand.",
        skillPath: "fixture",
        revision: hash("role"),
        executable: true,
        execution: {
          model: "requested-model",
          reasoningEffort: "high",
          source: "fixture",
        },
      },
    ],
    { now: () => clock },
  );
  const command = (name: string, payload: Record<string, unknown> = {}) =>
    store.command({
      command: name,
      payload,
      idempotencyKey: randomUUID(),
      expectedRevision: store.snapshot().revision,
    } as Parameters<StudioStore["command"]>[0]);
  command("create_run", {
    name: "Gepufferter Quellenstream",
    limits: { concurrency: 3, maxTasks: 10, maxMinutes: 20, tokenBudget: null },
  });
  for (let n = 0; n < 3; n++)
    command("enqueue", {
      roleId: "studio-quality",
      cardId: null,
      objective: `Technische Streamprüfung ${n}.`,
    });
  command("start");
  const claims = Array.from({ length: 3 }, () => store.claim({ sources: [] })!);
  assert.ok(claims.every(Boolean));
  let activities = 0,
    heartbeats = 0,
    pumping = true;
  let heartbeatError: unknown = null;
  let heartbeatDuringBurst = false;
  const perTask = new Map<string, number>();
  let heartbeatHandle: ReturnType<typeof setImmediate>;
  const heartbeat = () => {
    if (!pumping) return;
    try {
      store.heartbeat();
      heartbeats++;
      if (activities > 0 && activities < claims.length * 70)
        heartbeatDuringBurst = true;
    } catch (error) {
      heartbeatError = error;
      return;
    }
    heartbeatHandle = setImmediate(heartbeat);
  };
  heartbeatHandle = setImmediate(heartbeat);
  let sdkStarts = 0;
  t.mock.method(Codex.prototype, "startThread", () => {
    const id = ids[sdkStarts++]!;
    return {
      async runStreamed() {
        return {
          events: (async function* () {
            yield { type: "thread.started", thread_id: id };
            yield { type: "turn.started" };
            // The SDK can already have these events buffered: awaited iterator
            // promises alone do not yield to Node's heartbeat/HTTP event loop.
            for (let n = 0; n < 70; n++)
              yield {
                type: "item.started",
                item: {
                  id: `source-${n}`,
                  type: "mcp_tool_call",
                  server: "netgrid_bound_input",
                  tool: "read_input",
                  arguments: {},
                  status: "in_progress",
                },
              };
            yield {
              type: "item.completed",
              item: {
                id: "answer",
                type: "agent_message",
                text: JSON.stringify(validAgentResult),
              },
            };
            yield {
              type: "turn.completed",
              usage: {
                input_tokens: 5,
                cached_input_tokens: 0,
                output_tokens: 3,
                cache_write_input_tokens: 0,
                reasoning_output_tokens: 0,
              },
            };
          })(),
        };
      },
    } as unknown as Thread;
  });
  try {
    const outputs = await Promise.all(
      claims.map((selected) =>
        new CodexAdapter(f.repository).execute(
          selected.input,
          null,
          {
            session(value) {
              store.updateWorker(
                selected.task.id,
                selected.task.attemptToken!,
                "session",
                value,
              );
            },
            activity(message) {
              if (message === "Aktivität: mcp_tool_call") {
                clock += 100;
                activities++;
                perTask.set(selected.task.id, (perTask.get(selected.task.id) ?? 0) + 1);
              }
              store.updateWorker(
                selected.task.id,
                selected.task.attemptToken!,
                "activity",
                message,
              );
            },
          },
          new AbortController().signal,
        ),
      ),
    );
    assert.ok(outputs.every((output) => output.result.verdict === "pass"));
    for (const selected of claims) {
      assert.equal(perTask.get(selected.task.id), 70);
    }
    assert.equal(activities, claims.length * 70, "Keine Aktivität darf verworfen werden.");
    assert.equal(sdkStarts, claims.length);
    assert.ok(outputs.every((output) =>
      output.usage.input === 5 && output.usage.cached === 0 && output.usage.output === 3));
    assert.equal(heartbeatDuringBurst, true);
    assert.ok(
      heartbeats > 1,
      "Tatsächlich geplanter Heartbeat muss während des Bursts laufen.",
    );
    assert.equal(heartbeatError, null);
    store.heartbeat();
    assert.equal(
      store.readMeta<{ expiresAt: number }>("owner")!.expiresAt - clock,
      15_000,
      "Die fachliche Leasegrenze bleibt unverändert.",
    );
  } finally {
    pumping = false;
    clearImmediate(heartbeatHandle);
    store.close();
  }
});

test("Ein Abbruch stoppt auch einen schon gepufferten SDK-Quellenstream", async (t) => {
  const f = fixture(t);
  temporaryCodexHome(t, f.home);
  const id = randomUUID();
  sessionFile(f, id, [turn("requested-model", "high")]);
  const abort = new AbortController(),
    reason = new Error("Gezielter Streamabbruch");
  let activities = 0;
  t.mock.method(
    Codex.prototype,
    "startThread",
    () =>
      ({
        async runStreamed() {
          return {
            events: (async function* () {
              yield { type: "thread.started", thread_id: id };
              for (let n = 0; n < 200; n++)
                yield {
                  type: "item.started",
                  item: {
                    id: `buffered-${n}`,
                    type: "mcp_tool_call",
                    server: "netgrid_bound_input",
                    tool: "read_input",
                    arguments: {},
                    status: "in_progress",
                  },
                };
            })(),
          };
        },
      }) as unknown as Thread,
  );
  await assert.rejects(
    new CodexAdapter(f.repository).execute(
      agentInput(),
      null,
      {
        session() {},
        activity() {
          if (++activities === 1) abort.abort(reason);
        },
      },
      abort.signal,
    ),
    (error) => {
      const cause = (error as Error).cause as Error;
      return cause?.name === "AbortError" && cause.cause === reason;
    },
  );
  assert.equal(activities, 1);
});

function boundReviewInput(): AgentInput {
  const input = agentInput();
  input.role = "review-acceptance";
  input.task.reviewOf = ["00aed783-3c60-4ae1-88f7-46f39b22087d"];
  const source = agentInput();
  source.task.id = input.task.reviewOf[0]!;
  const original = boundAgentInput(source);
  input.reviewEvidence = buildReviewEvidence({}, [
    {
      taskId: original.task.id,
      inputHash: original.task.inputHash,
      input: original,
    },
  ]);
  return input;
}

test("Vollständige Fachberichte dürfen die frühere Grenze überschreiten; die Anwendung validiert weiterhin begrenzt", () => {
  for (const length of [10001, 40000]) {
    const result = {
      ...validAgentResult,
      summary: "B".repeat(length - 1) + ".",
    };
    assert.equal(validateResult(result), result);
  }
  assert.throws(
    () => validateResult({ ...validAgentResult, summary: "B".repeat(40001) }),
    { code: "INVALID_WORKER_RESULT" },
  );
  assert.throws(() => validateResult({ ...validAgentResult, summary: "" }), {
    code: "INVALID_WORKER_RESULT",
  });
});

test("Das angebotene SDK-Schema begrenzt Berichte nicht während der Generierung und erhält alle übrigen Grenzen", async (t) => {
  const f = fixture(t);
  const id = randomUUID();
  temporaryCodexHome(t, f.home);
  sessionFile(f, id, [turn("requested-model", "high")]);
  let outputSchema: unknown;
  const result = {
    ...validAgentResult,
    summary: "Vollständiger Prüfpunkt. ".repeat(650) + "Abschließendes Urteil.",
  };
  t.mock.method(Codex.prototype, "startThread", () =>
    fakeThread(
      id,
      true,
      (_prompt, options) => {
        outputSchema = options?.outputSchema;
      },
      result,
    ),
  );
  const output = await new CodexAdapter(f.repository).execute(
    agentInput(),
    null,
    { session() {}, activity() {} },
    new AbortController().signal,
  );
  const expected = structuredClone(resultSchema) as Record<string, any>;
  delete expected.properties.summary.maxLength;
  expected.properties.reviewDecisions.maxItems = 0;
  assert.deepEqual(outputSchema, expected);
  assert.equal(resultSchema.properties.summary.maxLength, 40000);
  assert.ok(result.summary.length > 10000);
  assert.equal(output.rawResponse, JSON.stringify(result));
  assert.equal(output.result.summary, result.summary);
});

test("Ein überlanger Bericht wird mit exakten Rohdaten und Verbrauch abgewiesen statt abgeschnitten", async (t) => {
  const f = fixture(t);
  const id = randomUUID();
  temporaryCodexHome(t, f.home);
  sessionFile(f, id, [turn("requested-model", "high")]);
  const result = {
    ...validAgentResult,
    summary: "B".repeat(40000) + ".",
  };
  let offeredSchema: unknown;
  t.mock.method(Codex.prototype, "startThread", () =>
    fakeThread(
      id,
      true,
      (_prompt, options) => {
        offeredSchema = options?.outputSchema;
      },
      result,
    ),
  );
  await assert.rejects(
    new CodexAdapter(f.repository).execute(
      agentInput(),
      null,
      { session() {}, activity() {} },
      new AbortController().signal,
    ),
    (error: unknown) => {
      assert.ok(error instanceof WorkerFailure);
      assert.equal(error.code, "INVALID_WORKER_RESULT");
      assert.equal(error.submission?.response, JSON.stringify(result));
      assert.equal(error.submission?.execution?.model, "requested-model");
      assert.deepEqual(error.observedUsage, {
        usage: { input: 5, cached: 0, output: 3 },
        source: "sdk_turn",
        complete: true,
      });
      return true;
    },
  );
  assert.ok(new Ajv().compile(offeredSchema as object)(result));
});

test("Das echte SDK-Outputschema bindet den Originalclaim und verhindert den beobachteten Einzeichen-Hashfehler", async (t) => {
  const f = fixture(t);
  const id = randomUUID();
  temporaryCodexHome(t, f.home);
  sessionFile(f, id, [turn("requested-model", "high")]);
  const input = boundReviewInput();
  const target = input.reviewEvidence!.targets[0]!;
  const decision = {
    taskId: target.taskId,
    inputHash: target.inputHash,
    decision: "blocked",
    reason: "Die gesonderte fachliche Prüfgrundlage fehlt.",
  };
  const result = { ...validAgentResult, reviewDecisions: [decision] };
  let outputSchema: unknown;
  t.mock.method(Codex.prototype, "startThread", () =>
    fakeThread(
      id,
      true,
      (_prompt, options) => {
        outputSchema = options?.outputSchema;
      },
      result,
    ),
  );
  const output = await new CodexAdapter(f.repository).execute(
    boundAgentInput(input),
    null,
    { session: () => {}, activity: () => {} },
    new AbortController().signal,
  );
  assert.deepEqual(output.result.reviewDecisions, [decision]);
  assert.deepEqual(outputSchema, resultSchemaForInput(input));
  const validate = new Ajv().compile(outputSchema as object);
  for (const choice of ["accept", "changes_requested", "blocked"])
    assert.ok(
      validate({
        ...result,
        reviewDecisions: [{ ...decision, decision: choice }],
      }),
    );
  assert.equal(
    validate({
      ...result,
      reviewDecisions: [
        {
          ...decision,
          inputHash:
            "2fff4cec2661b7eb4bed678e3513ec5c0fd7ced2e93985d3e1e29d8398d29feb",
        },
      ],
    }),
    false,
  );
  assert.equal(validate({ ...result, reviewDecisions: [] }), false);
  assert.equal(
    validate({ ...result, reviewDecisions: [decision, decision] }),
    false,
  );
});

test("Zwei Abnahmeziele erlauben nur ihre exakten Paare, keine gekreuzten oder fremden Bindungen", () => {
  const input = boundReviewInput();
  input.task.reviewOf.push("second-target");
  input.reviewEvidence!.targets.push({
    taskId: "second-target",
    inputHash: "b".repeat(64),
    sources: {},
  });
  const decisions = input.reviewEvidence!.targets.map((target) => ({
    taskId: target.taskId,
    inputHash: target.inputHash,
    decision: "changes_requested",
    reason: "Konkrete fachliche Überarbeitung erforderlich.",
  }));
  const validate = new Ajv().compile(resultSchemaForInput(input));
  assert.ok(validate({ ...validAgentResult, reviewDecisions: decisions }));
  assert.ok(
    validate({
      ...validAgentResult,
      reviewDecisions: [...decisions].reverse(),
    }),
  );
  for (const changed of [
    { ...decisions[0]!, inputHash: decisions[1]!.inputHash },
    { ...decisions[0]!, taskId: "foreign-target" },
    { ...decisions[0]!, inputHash: "c".repeat(64) },
  ])
    assert.equal(
      validate({
        ...validAgentResult,
        reviewDecisions: [changed, decisions[1]],
      }),
      false,
    );
});

test("Unvollständige oder mehrdeutige Claimgrundlagen ergeben kein ungebundenes Abnahmeschema", () => {
  for (const mutate of [
    (input: AgentInput) => (input.reviewEvidence = null),
    (input: AgentInput) => (input.reviewEvidence!.targets = []),
    (input: AgentInput) => input.task.reviewOf.push(input.task.reviewOf[0]!),
    (input: AgentInput) =>
      input.reviewEvidence!.targets.push(input.reviewEvidence!.targets[0]!),
    (input: AgentInput) =>
      (input.reviewEvidence!.targets[0]!.taskId = "foreign-target"),
    (input: AgentInput) => (input.reviewEvidence!.targets[0]!.inputHash = ""),
  ]) {
    const input = boundReviewInput();
    mutate(input);
    assert.throws(() => resultSchemaForInput(input), {
      code: "REVIEW_EVIDENCE_BINDING_INVALID",
    });
  }
});

test("Ohne reviewOf bleibt die Entscheidungsmenge leer und das gemeinsame Basisschema unverändert", () => {
  const before = JSON.stringify(resultSchema);
  const input = agentInput();
  const validate = new Ajv().compile(resultSchemaForInput(input));
  assert.ok(validate(validAgentResult));
  assert.equal(
    validate({
      ...validAgentResult,
      reviewDecisions: [
        {
          taskId: "foreign",
          inputHash: "a".repeat(64),
          decision: "accept",
          reason: "Keine solche Befugnis vorhanden.",
        },
      ],
    }),
    false,
  );
  resultSchemaForInput(boundReviewInput());
  assert.equal(JSON.stringify(resultSchema), before);
});

test("Der echte Adapter setzt die gepinnten SDK-Optionen und liefert nur beobachtete Ausführungsmetadaten", async (t) => {
  const f = fixture(t);
  const id = randomUUID();
  temporaryCodexHome(t, f.home);
  sessionFile(f, id, [turn("requested-model", "high")]);
  let captured: ThreadOptions | undefined;
  t.mock.method(Codex.prototype, "startThread", (options: ThreadOptions) => {
    captured = options;
    return fakeThread(id);
  });
  const sessions: string[] = [];
  const output = await new CodexAdapter(f.repository).execute(
    agentInput(),
    null,
    { session: (value) => sessions.push(value), activity: () => {} },
    new AbortController().signal,
  );
  assert.equal(captured?.model, "requested-model");
  assert.equal(captured?.modelReasoningEffort, "high");
  assert.equal(captured?.sandboxMode, "read-only");
  assert.deepEqual(sessions, [id]);
  assert.deepEqual(output.execution, {
    model: "requested-model",
    reasoningEffort: "high",
    source: "codex-session-turn-context",
  });
});

test("Ein weiterhin zu großer vollständiger Transport scheitert vor jedem bezahlten SDK-Turn", async (t) => {
  const f = fixture(t);
  temporaryCodexHome(t, f.home);
  const input = agentInput();
  input.framework = "V".repeat(1_048_577);
  let sdkTurns = 0;
  t.mock.method(
    Codex.prototype,
    "startThread",
    () =>
      ({
        async runStreamed() {
          sdkTurns++;
          throw Error("Unexpected SDK invocation");
        },
      }) as unknown as Thread,
  );
  await assert.rejects(
    new CodexAdapter(f.repository).execute(
      boundAgentInput(input),
      null,
      { session: () => {}, activity: () => {} },
      new AbortController().signal,
    ),
    { code: "AGENT_INPUT_TOO_LARGE" },
  );
  assert.equal(sdkTurns, 0);
});

test("Echte SDK-Prompts trennen Designerbriefing, vollständige Fachprüfung und knappe unabhängige Abnahme", async (t) => {
  const f = fixture(t);
  temporaryCodexHome(t, f.home);
  const schemaBefore = JSON.stringify(resultSchema);
  for (const [taskKind, role] of [
    ["design", "designer-systems"],
    ["structure", "coordinator"],
    ["planning", "coordinator"],
    ["reserve", "coordinator"],
    ["review", "rules-editor"],
    ["final_review", "set-reviewer"],
    ["acceptance", "review-acceptance"],
    ["review", "review-acceptance"],
  ] as const) {
    const id = randomUUID();
    sessionFile(f, id, [turn("requested-model", "high")]);
    let prompt = "";
    t.mock.method(Codex.prototype, "startThread", () =>
      fakeThread(id, true, (value) => {
        prompt = String(value);
      }),
    );
    const input = agentInput();
    // Automatic acceptance tasks can carry workflow kind "review".
    input.role = role;
    input.project = {
      taskKind,
      protocol: protocolFor(taskKind),
    } as ProjectAgentContext;
    await new CodexAdapter(f.repository).execute(
      boundAgentInput(input),
      null,
      { session: () => {}, activity: () => {} },
      new AbortController().signal,
    );
    const author = ["design", "structure", "planning", "reserve"].includes(
      taskKind,
    );
    assert.equal(
      prompt.includes("Du bearbeitest einen theoretischen Autorenauftrag"),
      author,
      taskKind,
    );
    assert.equal(
      prompt.includes("ausschließlich lesendem Reviewauftrag"),
      !author,
      taskKind,
    );
    assert.ok(
      prompt.includes(
        `proposal.body enthält höchstens ${MAX_PROPOSAL_BODY_CHARACTERS} Zeichen`,
      ),
    );
    assert.ok(
      prompt.includes(
        "keine Dateimutationen, keine externen Nachrichten, keine weiteren Agenten",
      ),
    );
    assert.doesNotMatch(
      prompt,
      /proposal\.body enthält höchstens 12000 Zeichen/,
    );
    assert.match(prompt, /proposal\.body enthält höchstens 24000 Zeichen/);
    assert.ok(!prompt.includes("1200 Wörtern"));
    assert.doesNotMatch(prompt, /kind=text.*UTF-16-Codeeinheiten/);
    assert.ok(!prompt.includes("die konkrete beantwortete Teilfrage"));
    if (author) {
      assert.match(prompt, /summary bietet nur eine knappe Orientierung/);
      assert.match(
        prompt,
        /höchstens 40000 Zeichen; die Obergrenze ist kein Längenziel/,
      );
      assert.match(
        prompt,
        /vollständige Entwurf oder Plan samt fachlicher Designbegründung gehört in das vorgeschriebene proposal\.body-JSON/,
      );
      assert.match(
        prompt,
        /Wiederhole weder Kartentexte noch DesignNotes, Kostenvergleiche oder Planbegründungen/,
      );
      assert.match(
        prompt,
        /Alle beauftragten fachlichen Kriterien müssen im strukturierten Entwurf vollständig beantwortet sein/,
      );
      assert.doesNotMatch(
        prompt,
        /summary enthält den vollständigen auftragsgerechten Bericht/,
      );
    } else if (role === "review-acceptance") {
      assert.match(prompt, /summary enthält eine knappe, vollständige Abnahme/);
      assert.match(prompt, /für jedes explizite reviewOf-Ziel/);
      assert.match(
        prompt,
        /alle verlangten Kriterien und seine vollständigen Belege unabhängig/,
      );
      assert.match(
        prompt,
        /Karten-, Regel- und Kostendossiers nicht als zweiten Vollbericht/,
      );
      assert.match(
        prompt,
        /Einzelentscheidungen gehören weiterhin in reviewDecisions/,
      );
      assert.match(prompt, /Bei einer Beleglücke liefere sichtbar blocked/);
      assert.doesNotMatch(
        prompt,
        /summary enthält den vollständigen auftragsgerechten Bericht/,
      );
      assert.doesNotMatch(
        prompt,
        /summary bietet nur eine knappe Orientierung/,
      );
    } else {
      assert.match(
        prompt,
        /summary enthält den vollständigen auftragsgerechten Bericht mit höchstens 40000 Zeichen/,
      );
      assert.match(
        prompt,
        /Einzelprüfungen aller ausdrücklich beauftragten Targets und Kriterien/,
      );
      assert.match(prompt, /Validierungsobergrenze ist kein Längenziel/);
      assert.match(
        prompt,
        /6000–8000 Zeichen eine Schreiborientierung mit Abschlussreserve/,
      );
      assert.match(
        prompt,
        /keine zusätzliche Obergrenze oder Kriterienreduktion/,
      );
      assert.match(
        prompt,
        /sämtliche Targets, Kriterien und tatsächlich nötigen Gegenfälle/,
      );
      assert.match(
        prompt,
        /vollständig abgeschlossenen Schluss vor der Feldgrenze/,
      );
      assert.doesNotMatch(
        prompt,
        /summary bietet nur eine knappe Orientierung/,
      );
    }
    if (taskKind === "design") {
      assert.match(
        prompt,
        /sämtliche beauftragten Karten mit vollständigen DE\/EN-Kartentexten, Tatbeständen und Quellenbezügen/,
      );
      assert.match(
        prompt,
        /designNotes sind pro Karte ein prägnantes, vollständiges Designerbriefing/,
      );
      assert.match(
        prompt,
        /Funktion im Set, Kostenentscheidung, wichtige Kombination und Gegenspiel, konkrete QuellenIDs sowie offene Punkte/,
      );
      assert.match(
        prompt,
        /keine vorweggenommenen vollständigen Regel-, Balance- oder Implementierungsdossiers/,
      );
      assert.match(
        prompt,
        /niemals durch Abschneiden von Kartentexten oder Weglassen von Targets, Tatbeständen, Kriterien oder nötigen Belegen/,
      );
    } else {
      assert.doesNotMatch(prompt, /designNotes sind pro Karte ein prägnantes/);
    }
    assert.match(prompt, /proposal\.rationale enthält nur eine kurze/);
    assert.match(prompt, /reviewDecisions\[\]\.reason enthält nur die kurze/);
    assert.match(
      prompt,
      /Beide Felder enthalten keinen zusätzlichen Vollbericht/,
    );
    assert.match(
      prompt,
      /ausschließlich das durch project\.protocol vorgeschriebene strukturierte JSON/,
    );
    assert.match(prompt, /niemals durch Abschneiden/);
    assert.match(
      prompt,
      /erforderlichen engeren Zuschnitt und liefere blocked/,
    );
    assert.match(prompt, /Behaupte weder Vollständigkeit noch pass/);
    assert.equal(
      prompt.includes(
        "Ausdrücklich gebundene freie Slots dieses Gerüsts dürfen neu entworfen werden",
      ),
      author,
    );
    assert.equal(
      prompt.includes("neue unfreigegebene Slots sind nicht erlaubt"),
      author,
    );
    if (taskKind === "design")
      assert.ok(
        prompt.includes(
          "Fehlende Kartenfassungen auf freien Slots sind der Gegenstand dieses Entwurfsauftrags",
        ),
      );
  }
  // Building prompts must not mutate the application validation schema.
  assert.equal(JSON.stringify(resultSchema), schemaBefore);
  assert.equal(resultSchema.properties.summary.maxLength, 40000);
  assert.equal(
    resultSchema.properties.proposal.anyOf[1]!.properties!.rationale.maxLength,
    4000,
  );
  assert.equal(
    resultSchema.properties.reviewDecisions.items.properties.reason.maxLength,
    6000,
  );
});

test("Eine Soll-Ist-Abweichung wird nach dem SDK-Turn sichtbar abgewiesen", async (t) => {
  const f = fixture(t);
  const id = randomUUID();
  temporaryCodexHome(t, f.home);
  sessionFile(f, id, [turn("different-model", "max")]);
  t.mock.method(Codex.prototype, "startThread", () => fakeThread(id));
  await assert.rejects(
    new CodexAdapter(f.repository).execute(
      agentInput(),
      null,
      { session: () => {}, activity: () => {} },
      new AbortController().signal,
    ),
    { code: "EXECUTION_MISMATCH" },
  );
});

test("Fehlende Sessionbeobachtung wird nicht aus angeforderten Modellwerten ergänzt", async (t) => {
  const f = fixture(t);
  temporaryCodexHome(t, f.home);
  const id = randomUUID();
  sessionFile(f, randomUUID(), [turn("requested-model", "high")]);
  t.mock.method(Codex.prototype, "startThread", () => fakeThread(id));
  await assert.rejects(
    new CodexAdapter(f.repository).execute(
      agentInput(),
      null,
      { session: () => {}, activity: () => {} },
      new AbortController().signal,
    ),
    { code: "SESSION_NOT_FOUND" },
  );
});

test("Eine fortgesetzte Sitzung erhält dieselben expliziten Optionen und ihren gezielten Beobachtungsnachweis", async (t) => {
  const f = fixture(t);
  const id = randomUUID();
  temporaryCodexHome(t, f.home);
  const file = sessionFile(f, id, [
    {
      type: "session_meta",
      timestamp: "2026-11-28T09:00:00Z",
      payload: { id, timestamp: "2026-11-28T09:00:00Z" },
    },
    turn("requested-model", "high"),
    {
      type: "event_msg",
      timestamp: "2026-11-28T09:00:00Z",
      payload: {
        type: "token_count",
        info: {
          total_token_usage: {
            input_tokens: 5,
            cached_input_tokens: 0,
            output_tokens: 3,
          },
        },
      },
    },
  ]);
  let resumed: { id: string; options: ThreadOptions } | undefined;
  t.mock.method(
    Codex.prototype,
    "resumeThread",
    (session: string, options: ThreadOptions) => {
      resumed = { id: session, options };
      appendFileSync(
        file,
        JSON.stringify(turn("requested-model", "high")) + "\n",
      );
      return fakeThread(id, false);
    },
  );
  const output = await new CodexAdapter(f.repository).execute(
    agentInput(),
    id,
    { session: () => {}, activity: () => {} },
    new AbortController().signal,
  );
  assert.equal(resumed?.id, id);
  assert.equal(resumed?.options.model, "requested-model");
  assert.equal(resumed?.options.modelReasoningEffort, "high");
  assert.equal(output.execution?.source, "codex-session-turn-context");
});

test("Eine wiederaufgenommene Sitzung darf ihren älteren gleichen Kontext nicht als neuen Ausführungsnachweis verwenden", async (t) => {
  const f = fixture(t);
  temporaryCodexHome(t, f.home);
  const id = randomUUID();
  const file = sessionFile(f, id, [
    {
      type: "session_meta",
      timestamp: "2026-11-28T09:00:00Z",
      payload: { id, timestamp: "2026-11-28T09:00:00Z" },
    },
    turn("requested-model", "high"),
    {
      type: "event_msg",
      timestamp: "2026-11-28T09:00:00Z",
      payload: {
        type: "token_count",
        info: {
          total_token_usage: {
            input_tokens: 5,
            cached_input_tokens: 0,
            output_tokens: 3,
          },
        },
      },
    },
  ]);
  const checkpoint = executionCheckpoint(id);
  assert.throws(() => observeExecution(id, { afterByteOffset: checkpoint }), {
    code: "SESSION_EXECUTION_STALE",
  });
  let fresh = false;
  const attempts: string[] = [];
  t.mock.method(Codex.prototype, "resumeThread", (session: string) => {
    attempts.push(session);
    if (fresh) appendFileSync(file, JSON.stringify(turn("requested-model", "high")) + "\n");
    return fakeThread(id, false);
  });
  await assert.rejects(
    new CodexAdapter(f.repository).execute(
      agentInput(),
      id,
      { session: () => {}, activity: () => {} },
      new AbortController().signal,
    ),
    { code: "SESSION_EXECUTION_STALE" },
  );
  assert.deepEqual(attempts, [id]);
  fresh = true;
  const output = await new CodexAdapter(f.repository).execute(
    agentInput(), id, { session: () => {}, activity: () => {} },
    new AbortController().signal,
  );
  assert.deepEqual(attempts, [id, id]);
  assert.deepEqual(output.execution, {
    model: "requested-model",
    reasoningEffort: "high",
    source: "codex-session-turn-context",
  });
  assert.deepEqual(output.usage, { input: 5, cached: 0, output: 3 });
  assert.equal(observeExecution(id, { afterByteOffset: checkpoint }).model, "requested-model");
});
