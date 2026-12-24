import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import type { AgentInput } from "../src/adapter.ts";
import type { WorkerResult } from "../src/contracts.ts";
import {
  basicDraft,
  basicProtocol,
  basicSketches,
  elaboratedCards,
} from "../src/basic-design.ts";
import {
  BasicDesignOutput,
  BASIC_OUTPUT_TOOLS,
} from "../src/basic-design-output.ts";
import {
  inputSourceConfiguration,
  materializeInputSource,
} from "../src/sdk-input-source.ts";
import { validateResult } from "../src/validation.ts";
import { protocolFor } from "../src/workflow.ts";

const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
function seal(input: AgentInput) {
  input.task.inputHash = "";
  input.task.inputHash = digest(input);
  return input;
}
function fixture(
  t: TestContext,
  count = 3,
  stage = "perspective",
  cardType: "operation" | "agenda" = "operation",
) {
  const repository = mkdtempSync(path.join(tmpdir(), "netgrid-basic-output-"));
  t.after(() => {
    assert.equal(path.dirname(repository), path.resolve(tmpdir()));
    assert.ok(path.basename(repository).startsWith("netgrid-basic-output-"));
    rmSync(repository, { recursive: true });
  });
  const targets = Array.from({ length: count }, (_, n) => ({
    id: `target-${n}`,
    title: `Ziel ${n}`,
    side: "corp",
    cardType,
    seed: "Idee",
    sourceHash: null,
  }));
  const input = seal({
    task: {
      id: "design-task",
      attempt: 1,
      inputHash: "",
      reviewOf: [],
      roleRevision: "role-v1",
      sourceRevision: "source-v1",
    },
    role: "designer-systems",
    instructions: "Vorschlagsdesign",
    basicDesign: {
      stage,
      sessionId: "order",
      iteration: 2,
      scope: { targets },
      targetIds: targets.map((t) => t.id),
      directives: "Nur Vorschläge",
    },
    referenceCardFacts: [],
  } as unknown as AgentInput);
  const binding = materializeInputSource(repository, input);
  const output = new BasicDesignOutput(binding);
  const cards = targets.map((target, n) => ({
    targetId: target.id,
    side: "corp",
    cardType,
    workingTitle: `Karte ${n}`,
    workingTitleEn: `Card ${n}`,
    nameRationale: "Eine eigene Idee. Der Vorgang erklärt die Auszahlung.",
    effect: "Erhalte zwei Credits.",
    proposedRulesText: "Erhalte 2 Credits.",
    workingValues: "Kosten 0, eine Aktion.",
    function: "Frühe Finanzierung.",
    strengths: "Günstig spielbar.",
    weaknesses: "Kein dauerhafter Ertrag.",
  }));
  return { repository, input, binding, output, cards };
}
function result(
  partsHash: string,
  extra: Record<string, unknown> = {},
): WorkerResult {
  return {
    summary: "Ein vollständiger Vorschlag, noch nicht freigegeben.",
    verdict: "not_evaluated",
    findings: [],
    reviewDecisions: [],
    localizations: null,
    proposal: {
      title: "Grunddesign",
      rationale: "Vorschlag",
      body: JSON.stringify({
        kind: "basic_design_delivery",
        partsHash,
        summary: "Entwurf",
        ...extra,
      }),
    },
    nextStep: "Menschlich ansehen.",
  };
}

test("Upgrade-Autoren erhalten Leittechnik und Zugriffsschutz in den Entwurfsaufträgen", () => {
  for (const kind of ["perspective", "integration"] as const) {
    const instructions = basicProtocol({
      sessionId: "upgrade-design",
      iteration: 1,
      kind,
      targetIds: [],
      draftHash: null,
    });
    assert.match(instructions, /Leittechnik \(control_system\)/);
    assert.match(instructions, /Zugriffsschutz \(access_control\)/);
  }
  assert.match(
    protocolFor("design"),
    /Leittechnik \(control_system\).*Zugriffsschutz \(access_control\)/,
  );
});

test("Agenda-Teilabgaben brauchen eine ausdrückliche Subtypwahl samt Wechselwirkungen", (t) => {
  const { output, cards } = fixture(t, 1, "perspective", "agenda");
  const card = cards[0]!;
  assert.throws(() => output.save({ cards }), {
    code: "BASIC_DESIGN_SUBTYPE_REQUIRED",
  });
  const subtypeDesign = {
    ids: [],
    rationale: "Der Großauftrag bleibt bewusst ohne Subtyp.",
    interactions:
      "Ein Gray-Ops-Rabatt würde die 3/1-Agenda sofort wertbar machen.",
  };
  for (const ids of [["gray_ops", "gray_ops"], ["Gray Ops"]]) {
    assert.throws(
      () =>
        output.save({
          cards: [{ ...card, subtypeDesign: { ...subtypeDesign, ids } }],
        }),
      {
        code: "BASIC_DESIGN_SUBTYPE_INVALID",
      },
    );
  }
  assert.throws(
    () =>
      output.save({
        cards: [
          { ...card, subtypeDesign: { ...subtypeDesign, interactions: " " } },
        ],
      }),
    {
      code: "INVALID_INPUT",
    },
  );
  const status = output.save({ cards: [{ ...card, subtypeDesign }] });
  const receipt = result(status.partsHash);
  const delivery = output.resolve(receipt, JSON.stringify(receipt));
  assert.deepEqual(
    JSON.parse(delivery.result.proposal!.body).cards[0].subtypeDesign,
    subtypeDesign,
  );
});

test("Agenda-Ausarbeitung übernimmt die freigegebene Liste und meldet unerlaubten Subtypwechsel", () => {
  const target = {
    id: "card:probe",
    side: "corp",
    cardType: "agenda",
    title: "Probe",
    seed: "Idee",
    sourceHash: null,
  } as const;
  const sketch = {
    targetId: target.id,
    side: target.side,
    cardType: target.cardType,
    workingTitle: "Probe",
    effect: "Erhalte bei Wertung Credits.",
    workingValues: "Entwicklung 4, 2 Punkte",
    function: "Finanzierung",
    strengths: "Sofortiger Ertrag",
    weaknesses: "Wertungsbedarf",
    subtypeDesign: {
      ids: ["research"],
      rationale: "Erprobung eines Verfahrens.",
      interactions: "Research Bunker vergünstigt die Wertung.",
    },
  };
  const draft = basicDraft(1, "Agenda", basicSketches([sketch], [target]));
  const card = {
    kind: "card",
    slotId: "probe",
    side: "corp",
    cardType: "agenda",
    characteristics: {
      installCost: null,
      rezCost: null,
      playCost: null,
      trashCost: null,
      memoryCost: null,
      advancementRequirement: 4,
      agendaPoints: 2,
      strength: null,
      unique: false,
      subtypes: ["research"],
    },
    texts: {
      de: {
        title: "Probe",
        subtitle: null,
        rulesText: "Erhalte bei Wertung 2 Credits.",
      },
      en: {
        title: "Trial",
        subtitle: null,
        rulesText: "When scored, gain 2 credits.",
      },
    },
    designNotes: "Research Bunker kann die Agenda vergünstigen.",
  };
  assert.equal(elaboratedCards({ cards: [card] }, [target], draft).length, 1);
  const changed = {
    ...card,
    characteristics: { ...card.characteristics, subtypes: [] },
  };
  assert.throws(() => elaboratedCards({ cards: [changed] }, [target], draft), {
    code: "BASIC_DESIGN_SUBTYPE_DRIFT",
  });
  assert.equal(
    elaboratedCards(
      { cards: [changed] },
      [target],
      draft,
      "Ausdrücklich ohne Subtyp.",
    ).length,
    1,
  );
});

test("Teilabgaben überleben den unterbrochenen Turn und die Wiederaufnahme desselben Auftrags", (t) => {
  const f = fixture(t);
  f.output.save({ cards: f.cards.slice(0, 2) });
  const retry = seal(structuredClone(f.input));
  retry.task.attempt = 2;
  retry.task.sourceRevision = "new-runtime-with-identical-input-sources";
  seal(retry);
  const resumed = new BasicDesignOutput(
    materializeInputSource(f.repository, retry),
  );
  assert.equal(resumed.file, f.output.file);
  assert.deepEqual(resumed.status().missingTargetIds, ["target-2"]);
  assert.deepEqual(resumed.status({ targetIds: ["target-0"] }).cards, [
    f.cards[0],
  ]);
  const status = resumed.save({ cards: f.cards.slice(2) });
  assert.deepEqual(status.missingTargetIds, []);
  const envelope = result(status.partsHash);
  const receipt = JSON.stringify(envelope);
  const completed = resumed.resolve(envelope, receipt);
  validateResult(completed.result, true);
  assert.deepEqual(JSON.parse(completed.result.proposal!.body).cards, f.cards);
  assert.equal(completed.evidence.receipt, receipt);
  assert.deepEqual(completed.evidence.cards, f.cards);
  assert.equal(
    JSON.parse(completed.result.proposal!.body).kind,
    "basic_design_perspective",
  );
});

test("falsche, doppelte und unvollständige Teilabgaben verändern vorhandene Arbeit nicht", (t) => {
  const f = fixture(t);
  const status = f.output.save({ cards: [f.cards[0]] });
  const original = readFileSync(f.output.file, "utf8");
  for (const cards of [
    [{ ...f.cards[1], targetId: "foreign-target" }],
    [f.cards[1], f.cards[1]],
    [{ ...f.cards[1], effect: "" }],
  ]) {
    assert.throws(() => f.output.save({ cards }));
    assert.equal(readFileSync(f.output.file, "utf8"), original);
  }
  assert.throws(() => f.output.resolve(result(status.partsHash), "receipt"), {
    code: "BASIC_DESIGN_SCOPE_MISMATCH",
  });
  assert.throws(() => f.output.resolve(result("0".repeat(64)), "receipt"), {
    code: "BASIC_DELIVERY_BINDING",
  });
  const changed = { ...f.cards[0]!, workingTitle: "Überarbeitet" };
  f.output.save({ cards: [changed] });
  assert.deepEqual(f.output.status({ targetIds: [changed.targetId] }).cards, [
    changed,
  ]);
  assert.equal(f.output.status().saved.length, 1);
});

test("geänderte Fachquellen, Rolle oder Direktiven übernehmen keine alten Teilabgaben", (t) => {
  const f = fixture(t);
  f.output.save({ cards: [f.cards[0]] });
  for (const modify of [
    (input: AgentInput) => {
      input.setBrief = {
        title: "Neuer Brief",
        body: "Geänderte Mechanik",
        hash: digest("new-brief"),
        sourcePath: "brief.md",
      };
    },
    (input: AgentInput) => {
      input.task.roleRevision = "role-v2";
    },
    (input: AgentInput) => {
      input.basicDesign!.directives = "Andere Ziele";
    },
  ]) {
    const changed = structuredClone(f.input);
    modify(changed);
    const next = new BasicDesignOutput(
      materializeInputSource(f.repository, seal(changed)),
    );
    assert.notEqual(next.file, f.output.file);
    assert.equal(next.status().saved.length, 0);
  }
  writeFileSync(f.output.file, "broken JSON");
  assert.throws(() => f.output.status(), { code: "BASIC_DELIVERY_INVALID" });
});

test("bei neuen Quellen bleiben frühere eigene Skizzen lesbar und benötigen eine neue aktuelle Abgabe", (t) => {
  const f = fixture(t);
  f.output.save({ cards: f.cards.slice(0, 2) });
  const original = readFileSync(f.output.file, "utf8");
  const updated = structuredClone(f.input);
  updated.task.attempt = 2;
  updated.setBrief = {
    title: "Aktueller Brief",
    body: "Aktuelle Mechanik",
    hash: digest("new"),
    sourcePath: "brief.md",
  };
  const next = new BasicDesignOutput(
    materializeInputSource(f.repository, seal(updated)),
  );
  const state = next.status({ targetIds: ["target-0"] });
  assert.equal(state.saved.length, 0);
  assert.equal(state.previousDrafts.length, 2);
  assert.deepEqual(state.previousCards, [f.cards[0]]);
  assert.throws(() => next.resolve(result(state.partsHash), "receipt"), {
    code: "BASIC_DESIGN_SCOPE_MISMATCH",
  });
  next.save({ cards: [f.cards[0]] });
  assert.equal(next.status().saved.length, 1);
  assert.equal(next.status().previousDrafts.length, 1);
  assert.equal(readFileSync(f.output.file, "utf8"), original);
  const other = structuredClone(updated);
  other.task.id = "another-designer";
  assert.equal(
    new BasicDesignOutput(
      materializeInputSource(f.repository, seal(other)),
    ).status().previousDrafts.length,
    0,
  );
});

test("32 vollständige Vorschläge benötigen nur eine kurze gehashte Abschlussantwort", (t) => {
  const f = fixture(t, 32, "integration");
  for (const card of f.cards)
    card.effect = "Eine ausführliche Effektskizze. ".repeat(200);
  const plan = f.output.status().deliveryPlan;
  assert.deepEqual(plan, {
    cardsPerPart: 4,
    partCount: 8,
    timeLimitMinutes: 120,
  });
  let writtenParts = 0;
  while (f.output.status().missingTargetIds.length) {
    const next = f.output.status().nextTargetIds;
    assert.ok(next.length > 0 && next.length <= 4);
    f.output.save({
      cards: f.cards.filter((card) => next.includes(card.targetId)),
    });
    writtenParts++;
  }
  assert.equal(writtenParts, 8);
  const status = f.output.status();
  const envelope = result(status.partsHash, {
    next: "ready_for_human",
    directives: "",
  });
  const receipt = JSON.stringify(envelope);
  assert.ok(receipt.length < 1000);
  const completed = f.output.resolve(envelope, receipt);
  validateResult(completed.result, true);
  assert.ok(completed.result.proposal!.body.length > 128000);
  const body = JSON.parse(completed.result.proposal!.body);
  assert.equal(body.kind, "basic_design_integration");
  const values = (cards: typeof f.cards) =>
    Object.fromEntries(
      cards.map(({ effect, ...card }) => [
        card.targetId,
        { ...card, effect: digest(effect.trim()) },
      ]),
    );
  assert.equal(body.cards.length, f.cards.length);
  assert.deepEqual(values(body.cards), values(f.cards));
  assert.equal(body.next, "ready_for_human");
  assert.equal(completed.result.verdict, "not_evaluated");
});

test("zu große Abgabeportionen verändern gespeicherte Entwürfe nicht; der nächste Schritt bleibt konkret", (t) => {
  const f = fixture(t, 6);
  f.output.save({ cards: [f.cards[0]] });
  const original = readFileSync(f.output.file, "utf8");
  assert.throws(() => f.output.save({ cards: f.cards.slice(1) }), {
    code: "BASIC_DELIVERY_PART_TOO_LARGE",
  });
  assert.equal(readFileSync(f.output.file, "utf8"), original);
  assert.deepEqual(f.output.status().nextTargetIds, [
    "target-1",
    "target-2",
    "target-3",
    "target-4",
  ]);
  f.output.save({ cards: f.cards.slice(1, 5) });
  assert.deepEqual(f.output.status().nextTargetIds, ["target-5"]);
});

test("echtes stdio-MCP speichert Vorschläge nur bei ausdrücklich aktivierter Grunddesignabgabe", (t) => {
  const f = fixture(t);
  const messages = [
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1" },
      },
    },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "save_design_cards", arguments: { cards: [f.cards[0]] } },
    },
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "design_output_status", arguments: {} },
    },
  ];
  for (const enabled of [false, true]) {
    const config = inputSourceConfiguration(
      f.repository,
      f.binding,
      enabled ? BASIC_OUTPUT_TOOLS : [],
    );
    const server = path.resolve(
      import.meta.dirname,
      "../src/sdk-input-source-server.mjs",
    );
    const run = spawnSync(process.execPath, [server, ...config.args.slice(1)], {
      input: messages.map((m) => JSON.stringify(m)).join("\n") + "\n",
      encoding: "utf8",
      windowsHide: true,
      timeout: 15000,
    });
    assert.equal(run.status, 0, run.stderr);
    const replies = run.stdout
      .trim()
      .split(/\r?\n/)
      .map((line) => JSON.parse(line));
    assert.equal(replies[1].result.tools.length, enabled ? 4 : 2);
    if (enabled) {
      assert.equal(
        replies[1].result.tools.find(
          (tool: { name: string }) => tool.name === "save_design_cards",
        ).inputSchema.properties.cards.maxItems,
        4,
      );
      const saved = JSON.parse(replies[3].result.content[0].text);
      assert.equal(saved.saved.length, 1);
      assert.deepEqual(saved.missingTargetIds, ["target-1", "target-2"]);
      assert.deepEqual(saved.nextTargetIds, ["target-1", "target-2"]);
    } else assert.equal(replies[2].result.isError, true);
  }
});
