import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { showRemote } from "./corp-remote-report.mjs";
import { test } from "node:test";
import { reviewDecision } from "./corp-decision-questions.mts";
import { checkProcedures, tally } from "./corp-decision-series.mts";
import { prepare } from "../corp-paired-decks.mts";
import {
  voicemail,
  enter,
  proceed,
  choose,
} from "../../tests/chrysalid-matrix/voicemail/fixture";
import {
  simulateAiGame,
  explainCorpDecisions,
  maestroPlanCompetition,
  type CorpStrategyBatch,
} from "../../packages/ai/src/simulation";
import {
  developmentStart,
  iceOpening,
} from "../../packages/ai/src/simulation/corp-competition.test-support";
import { standardSnapshot } from "../../packages/ai/src/simulation/rd-express.test-support";
import { applyAction } from "../../packages/engine/src/index";
import { putCorpRootInRemote } from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  rezFixture,
  definitionId,
} from "../../tests/maintenance-window/basic-native-batch/fixture";
import {
  apply,
  assertReplay,
  offered,
  fortFixture,
} from "../../tests/maintenance-window/fort-strength-relay/fixture";
import {
  appliedCosts,
  recordCommand,
  decisionControl,
  compareDecisionControls,
} from "./corp-decision-control.mts";

import {
  renderCorpDecisions,
  describeAgendaAccess,
} from "./corp-decision-markdown.mjs";

const dev = {
  ...developmentStart(),
  matchId: "dev01-control-match",
  maxActions: 24,
};
function sample(
  mode: "reference" | "maestro",
  start: Omit<typeof dev, "seed"> & { seed: string },
) {
  function run(details: boolean) {
    const commands: ReturnType<typeof recordCommand>[] = [];
    const measured: { index: number; side: string; ms: number }[] = [];
    const batches: CorpStrategyBatch[] = [];
    const game = simulateAiGame({
      ...start,
      ...(mode === "maestro" ? { corpOrderTrial: maestroPlanCompetition } : {}),
      ...(details ? { corpDecisionDetails: true } : {
        diagnosticDecisionTime(index: number, side: "corp" | "runner", ms: number) {
          measured.push({ index, side, ms });
        },
      }),
      corpStrategyCapture: (b) => batches.push(b),
      diagnosticAppliedActionCapture: (d) => commands.push(recordCommand(d)),
    });
    assert(game.replayOk && !game.errors.length && batches.length === 1);
    assert.equal(commands.length, game.actions);
    assert.equal(measured.length, details ? 0 : game.actions);
    for (const [k, d] of measured.entries()) {
      assert(d.index === k && d.side === commands[k]!.side);
      assert(Number.isFinite(d.ms) && d.ms >= 0);
    }
    return {
      game,
      batch: batches[0]!,
      audit: decisionControl(batches[0]!, commands),
    };
  }
  const base = run(false).audit,
    { batch, game, audit: detailed } = run(true);
  compareDecisionControls(base, detailed);
  assert(game.matchId);
  const windows = explainCorpDecisions(batch);
  const markdown = renderCorpDecisions({
    standard: mode === "reference",
    ...(mode === "maestro" ? { maestro: maestroPlanCompetition } : {}),
    start: game.matchId,
    version: "native",
    actions: game.actions,
    windows,
    audit: detailed,
    termination: game.terminationKind,
  });
  assert.doesNotMatch(markdown, /undefined|NaN|#null/);
  assert.match(markdown, /Angebot · .*Journal · .*Kasse .*Klicks/);
  assert.match(markdown, /Danach · Aktion/);
  checkProcedures(mode === "reference", windows, detailed);
  return { base, detailed, markdown, windows, batch };
}

test("reference control binds costs and the following command as well as plan, executor, route and step", () => {
  const { base, detailed, markdown } = sample("reference", dev);
  assert.match(markdown, /Oldboy entscheidet/);
  assert.match(markdown, /nicht gewählt/);
  assert.match(markdown, /Agendasuche[\s\S]*Agenda bereits in HQ/);
  assert.doesNotMatch(markdown, /Maestro H/);
  const window = detailed.windows.find(
    (w) => w.resolution.kind === "plan" && w.next,
  );
  assert(window && window.executor && window.resolution.kind === "plan");
  for (const change of [
    { executor: "other" },
    { resolution: { ...window.resolution, routeKey: "wrong" } },
    { resolution: { ...window.resolution, stepId: "wrong" } },
    { resolution: { ...window.resolution, planId: "wrong" } },
    { executed: { ...window.executed, version: -1 } },
    { executed: { ...window.executed, selection: "wrong" } },
    { executed: { ...window.executed, site: "wrong" } },
    {
      executed: {
        ...window.executed,
        cost: {
          ...window.executed.cost,
          journal: { ...window.executed.cost.journal, credits: 99 },
        },
      },
    },
    { next: null },
  ]) {
    const changed = structuredClone(detailed);
    Object.assign(
      changed.windows.find((w) => w.index === window.index)!,
      change,
    );
    assert.throws(
      () => compareDecisionControls(base, changed),
      /binding_drift/,
    );
  }
  const different = structuredClone(detailed);
  different.steps[0] = "different";
  assert.throws(
    () => compareDecisionControls(base, different),
    /command_drift:0/,
  );
});

test("the report distinguishes a redirected run from two separate runs", () => {
  const hq = {
    entry: "hq",
    target: "hq",
    depth: 1,
    maximumGain: 2,
    exposureGain: 1,
  };
  const redirected = { ...hq, entry: "archives", maximumGain: 3 };
  const archives = {
    ...redirected,
    target: "archives",
    depth: null,
    maximumGain: 1,
    exposureGain: 1,
  };
  const access = {
    maximum: { preparationClicks: 0, steps: [redirected] },
    exposure: { preparationClicks: 0, steps: [archives, hq] },
    agendas: [],
    rd: false,
  };
  assert.equal(
    describeAgendaAccess(access),
    "Weg zum Maximum Archiv → HQ (Tiefe 1) · Weg zur Exposition Archiv, dann HQ (Tiefe 1)",
  );
  assert.equal(
    describeAgendaAccess({
      ...access,
      exposure: structuredClone(access.maximum),
    }),
    "Weg Archiv → HQ (Tiefe 1)",
  );
  assert.equal(describeAgendaAccess(null), "Weg nicht aufgezeichnet");
});

function fastAdvance(maxActions: number) {
  const seed = "meister-observation-fast-20261226-01";
  return {
    ...dev,
    seed,
    simulationRngSeed: seed + "-rng",
    matchId: "meister-dev-A0-2",
    maxActions,
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_universal_fast_advance"),
      runner: standardSnapshot("standard_runner_bit_denial_lock"),
    },
  };
}

// Native inputs from the two replay-checked control passes at f7d920c020.
// Feed the raw decision windows to today's explanation and report. This
// isolates report coverage from later changes to either bot's strategy.
function reportSample(
  name: "ivory-defense" | "ivory-safekeeping" | "advance-score" | "advance-income"
    | "support-hand" | "support-economy" | "ice-switch",
  mode: "reference" | "maestro",
  start: Omit<typeof dev, "seed"> & { seed: string },
) {
  const file = new URL(`./fixtures/corp-decision/${name}.json.gz`, import.meta.url);
  const { standard, batch, base, detailed }: {
    standard: boolean;
    batch: CorpStrategyBatch;
    base: ReturnType<typeof decisionControl>;
    detailed: ReturnType<typeof decisionControl>;
  } = JSON.parse(gunzipSync(readFileSync(file)).toString("utf8"));
  assert.equal(standard, mode === "reference");
  assert.equal(batch.study.source.seed, start.seed);
  assert.equal(batch.study.source.simulationRngSeed, start.simulationRngSeed);
  assert.equal(detailed.steps.length, start.maxActions);
  compareDecisionControls(base, detailed);
  const windows = explainCorpDecisions(batch);
  assert.equal(windows.length, detailed.windows.length);
  for (const [k, w] of windows.entries()) {
    const command = detailed.windows[k]!.executed;
    assert.equal(w.index, command.index);
    assert.equal(w.version, command.version);
    assert.equal(w.execution.action, command.action);
    assert.equal(w.execution.command, command.type);
  }
  checkProcedures(standard, windows, detailed);
  const markdown = renderCorpDecisions({
    standard,
    ...(!standard ? { maestro: maestroPlanCompetition } : {}),
    start: batch.study.matchId,
    version: "f7d920c020",
    actions: detailed.steps.length,
    windows,
    audit: detailed,
    termination: batch.study.termination,
  });
  assert.doesNotMatch(markdown, /undefined|NaN|#null/);
  assert.match(markdown, /Angebot · .*Journal · .*Kasse .*Klicks/);
  assert.match(markdown, /Danach · Aktion/);
  return { markdown, windows, batch };
}

function ivoryBastion(maxActions: number) {
  const seed = "meister-observation-ivory-20261226-01";
  return {
    ...dev,
    seed,
    simulationRngSeed: seed + "-rng",
    matchId: "meister-dev-A0-1",
    maxActions,
    deckSnapshots: {
      corp: standardSnapshot("standard_corp_ivory_bastion"),
      runner: standardSnapshot("standard_runner_rd_express"),
    },
  };
}

function iceSection(markdown: string, index: number) {
  const section = markdown
    .split("### Aktion " + index + "\n")[1]!
    .split("### Aktion")[0]!;
  assert.match(section, /\*\*Schutz durch ICE\*\*/);
  return section;
}

function checkIceDraw(markdown: string) {
  const first = iceSection(markdown, 3);
  assert.match(first, /Beide Zentralen bleiben im Vergleich/);
  assert.match(
    first,
    /Data Wall 2\.0 #\w+ · Plan HQ · Engine-Los F&E · eingebaut vor F&E/,
  );
  assert.match(first, /\*\*Ausgeführt\*\* · Einbau Data Wall 2\.0 F&E/);
  assert.doesNotMatch(first, /bereits gebundene Befehl/);
  assert.equal(first.match(/\*\*Einbaubeleg\*\*/g)?.length, 1);
}

test("the private report distinguishes an unfunded defense, a rejected preparation and an actual installation", () => {
  const { markdown } = reportSample("ivory-defense", "reference", ivoryBastion(172));
  checkIceDraw(markdown);
  assert.match(markdown, /P3 · Sonstige Dringlichkeit · Agendarisiko nach Angriffen auf HQ/);
  assert.match(markdown, /P2 · Drohende Niederlage · Entscheidender Zugriff auf eine Zentrale droht .*Verteidigung über Wirtschaft/);
  assert.match(
    iceSection(markdown, 3),
    /Braindance Campaign #\w+ · Neues Fort .*Rez 6 · Fehlbetrag 1.*2 zu Zugbeginn, frühestens beim nächsten eigenen Zugbeginn mit aktiver Quelle · Vorrat 12.*Aufbau nicht bestätigt/,
  );
  const five = markdown.split("### Aktion 5\n")[1]!.split("### Aktion")[0]!;
  assert.match(
    five,
    /danach frei 2, zentrale Reserve 2.*ungeschützt · Zeitraum in Zügen 3 → 0 · prognostizierter Ertrag 6 → 0 · Klickwert 1 · netto -7.*Erwarteter Verlust/,
  );
  const sites = markdown.split("### Aktion 26\n")[1]!.split("### Aktion")[0]!;
  assert.equal(
    sites.match(/Braindance Campaign #\w+ · (?:r1|Neues Fort) \| Einbau/g)
      ?.length,
    2,
  );
  const two = iceSection(markdown, 24);
  assert.match(
    two,
    /1 \| Crystal Wall #\w+ HQ \| 200 \| Einbau \| ja \| Schutzziel erfüllt/,
  );
  assert.match(
    two,
    /2 \| Data Wall #\w+ HQ \| 200 \| Einbau \| nein \| keine belegte Schutzverbesserung/,
  );
  assert.match(
    iceSection(markdown, 25),
    /Allgemeiner Schutzweg entfällt · kein eigenständiger Schutzauftrag für ein neues Fort .*Wertung vorbereiten .*Agenda #\w+.*P4 Vorauswahl/,
  );
  assert.match(
    iceSection(markdown, 25),
    /Data Wall #\w+ · Plan Neues Fort · eingebaut vor r1/,
  );
  const bound = markdown.split("### Aktion 57\n")[1]!.split("### Aktion")[0]!;
  assert.match(
    bound,
    /r1 \| – \| Beurteilung offen \| Gewählt · Bisherige Bindung bleibt bestehen/,
  );
  assert.match(
    iceSection(markdown, 79),
    /Wall of Static #\w+ · r1 .*Vorbereitung für das Wertungsfort · Abgelehnt · Angriffsweg am Fort ungeklärt/,
  );
  const tie = iceSection(markdown, 56);
  assert.match(
    tie,
    /Data Wall #\w+ · r1 .*Vorbereitung für das Wertungsfort · Abgelehnt · Angriffsweg am Fort ungeklärt · Rez nach Einbau nicht belegt/,
  );
  assert.match(
    tie,
    /Preis umfasst den Einbau und nur die in der Prognose gewählten Rez/,
  );
  assert.match(tie, /1 \| Data Wall #\w+ HQ \| 400 .*\| 1\/1 \| 0 \| 1/);
  assert.match(tie, /2 \| Wall of Static #\w+ HQ \| 400 .*\| 1\/1 \| 0 \| 1/);
  const mixed = markdown.split("### Aktion 122\n")[1]!.split("### Aktion")[0]!;
  assert.match(
    mixed,
    /Wege 2 · Vor dem Vergleich abgebrochen 0 · Vergleich offen 1 · Vergleich vollständig 1 · Zugelassen 0/,
  );
  assert.match(
    mixed,
    /Superior Net Barriers r2 .*Zugriffsrisiko nach Einbau ungeklärt .*Bei offenem Risikovergleich zurückgestellt/,
  );
  const prep = iceSection(markdown, 170);
  assert.match(
    prep,
    /Rock Is Strong #\w+ · HQ .*Zugriffschance laut Engine bereits null.*Angeboten.*Einbau 2 Credits, danach 1 Credit und 1 Klick · Rez 4, Lücke 3.*P2 Vorauswahl/,
  );
  assert.match(
    prep,
    /Rock Is Strong #\w+ · F&E .*Abgelehnt · Finanzierung dauert zu lange.*Rez 6, Lücke 5/,
  );
  assert.match(
    prep,
    /Rock Is Strong #\w+ · r1 \| Offen .*Rez nach Einbau nicht belegt/,
  );
  assert.match(
    prep,
    /Rock Is Strong #\w+ · r2 .*Anderes Fort im Schutzauftrag/,
  );
  assert.match(
    prep,
    /Plan HQ · eingebaut vor HQ.*erfolgreicher Stopp sind damit nicht belegt/,
  );
  assert.match(prep, /Journal · 1 Klick, 2 Credits\. Kasse 3 → 1/);
});

test("the private report keeps early stops separate from the three safekeeping checks", () => {
  const { markdown, windows } = reportSample("ivory-safekeeping", "maestro", ivoryBastion(238));
  const reserve = windows.find((w) => w.index === 5)!.investments[0]!;
  assert.equal(reserve.check.result, "campaign_consumes_rez_reserve");
  assert.equal(reserve.check.payback, undefined);
  assert.equal(reserve.check.reserveComparison?.unadjustedProjectedNetCredits, -1);
  assert.equal(reserve.check.reserveComparison?.projectedNetCredits, -7);
  assert.equal(reserve.order, null);
  const review = (index: number) =>
    reviewDecision(windows.find(w => w.index === index)!, windows);
  const campaign = review(5).income;
  assert.equal(campaign.campaigns[0]!.gap, 2);
  assert.equal(campaign.campaigns[0]!.netBeforeRisk, -1);
  assert.equal(campaign.payment, null);
  assert.equal(campaign.open, false);
  assert.equal(review(51).fort.routes.filter(r => r.executed).length, 1);
  assert.equal(review(51).fort.installation?.installed,"r1");
  const deferred = review(77).fort.routes.find(r => r.lost)!;
  assert.equal(deferred.assessment?.status, "funding_only");
  assert.equal(deferred.alternatives[0]!.funded, false);
  const held = review(236);
  assert.equal(held.exposure.points, 9);
  assert.equal(held.exposure.comparisons.filter(c => c.wait).length, 3);
  assert.equal(held.score.executedAfterObjection, true);
  assert.equal(held.installs.filter(a => a.executed).length, 1);
  const remote = windows.find((w) => w.index === 77)!;
  const defense = remote.defense!;
  const decision = defense.band.decision!;
  assert(decision.kind === "score");
  const same = (s: string) => s;
  for (const change of [
    { actions: ["other"] },
    { scoreAction: decision.actions[0]! },
  ]) {
    const lines: string[] = [];
    showRemote(
      {
        ...remote,
        defense: {
          ...defense,
          band: { ...defense.band, decision: { ...decision, ...change } },
        },
      },
      lines,
      same,
      same,
      same,
    );
    assert.match(lines.join("\n"), /Fortauftrag 7 .*nicht in der engeren Wahl/);
    assert.doesNotMatch(lines.join("\n"), /Vorauswahl für Wertung/);
  }
  checkIceDraw(markdown);
  const five = markdown.split("### Aktion 5\n")[1]!.split("### Aktion")[0]!;
  assert.match(
    five,
    /Braindance Campaign .*danach frei 0, zentrale Reserve 2.*keine Ertragsprognose belegt.*Rez-Reserve unterschritten · Lücke 2/,
  );
  assert.match(
    iceSection(markdown, 40),
    /1 \| Wall of Static #\w+ F&E \| 400 .*Schutz verbessert \| 1\/1 \| 0 \| 4/,
  );
  assert.match(
    iceSection(markdown, 40),
    /Schutz sein Ziel erreicht und die Reserven gewahrt bleiben.*auch bei genügend Credits/,
  );
  assert.match(
    iceSection(markdown, 52),
    /Fortauftrag 7 .*Wall of Static r1 .*P6 · Nur als Folgeschritt/,
  );
  assert.match(
    iceSection(markdown, 77),
    /Fortauftrag 7 .*Wall of Static r1 .*nicht in der engeren Wahl · Vorauswahl für Wertung P4 vor Verteidigung P6/,
  );
  assert.match(
    iceSection(markdown, 50),
    /Data Wall #\w+ · Neues Fort .*Fortvorbereitung ohne Bindung wegen sofortiger Einnahme/,
  );
  assert.match(
    iceSection(markdown, 51),
    /Schutz am selben Ort für die Wertung · Vorschläge 8/,
  );
  assert.match(iceSection(markdown, 51), /Plan Neues Fort · eingebaut vor r1/);
  const prep = iceSection(markdown, 78);
  assert.match(
    prep,
    /Wall of Static #\w+ · HQ .*Zugriffschance laut Engine bereits null.*Angeboten.*Rez 3, Lücke 3.*P2 Vorauswahl/,
  );
  assert.match(
    prep,
    /Wall of Static #\w+ · F&E .*Angeboten.*Rez 3, Lücke 3.*bei der Auswahl unterlegen/,
  );
  assert.match(
    prep,
    /Wall of Static #\w+ HQ 18, Wall of Static #\w+ F&E 18.*Vorauswahl Wall of Static #\w+ HQ.*Reihenfolge der Aktionskennungen/,
  );
  assert.match(prep, /Plan HQ · eingebaut vor HQ/);
  assert.match(prep, /Journal · 1 Klick, 2 Credits\. Kasse 2 → 0/);
  const finance = iceSection(markdown, 135);
  assert.match(
    finance,
    /F&E .*nur Finanzierung.*Rez-Lücke 3.*Finanzierungsauftrag ohne Einbau/,
  );
  assert.doesNotMatch(finance, /\*\*Einbaubeleg\*\*/);
  const first = markdown.split("### Aktion 3\n")[1]!.split("### Aktion")[0]!;
  assert.match(
    first,
    /Superior Net Barriers Neues Fort .*Ziel in der Vorschau r1 · Abbruch bei der Wertungsfortsetzung · Noch kein Risikovergleich/,
  );
  assert.doesNotMatch(first, /Geprüfte Einbaubefehle/);

  const stopped = markdown
    .split("### Aktion 198\n")[1]!
    .split("### Aktion")[0]!;
  assert.match(
    stopped,
    /Wege 3 · Vor dem Vergleich abgebrochen 3 · Vergleich offen 0 · Vergleich vollständig 0 · Zugelassen 0/,
  );
  assert.equal(
    stopped.match(
      /Abbruch beim Übergang zum Runner .*Vor dem Risikovergleich zurückgestellt/g,
    )?.length,
    3,
  );
  assert.doesNotMatch(stopped, /Nach Risikoprüfung zurückgestellt/);
  assert.match(
    markdown,
    /Risiko beim Warten in HQ ungeklärt .*Bei offenem Risikovergleich zurückgestellt/,
  );
  const section = markdown
    .split("### Aktion 236\n")[1]!
    .split("### Aktion")[0]!;
  assert.match(
    section,
    /\*\*Vorsorgliche Sicherung\*\* · Wege 3 · Vor dem Vergleich abgebrochen 0 · Vergleich offen 0 · Vergleich vollständig 3 · Zugelassen 2/,
  );
  assert.match(
    section,
    /Wertungsfort\*\* · r1 · Kein weiterer Auftrag aus der Fortwahl/,
  );
  assert.match(
    section,
    /r1 \| agenda:c2nx:new_remote \| Für Wertung vorgesehen .*Gewählt · Bisherige Bindung/,
  );
  assert.equal(
    section.match(/Anderes Projekt am selben Ort bevorzugt/g)?.length,
    2,
  );
  assert.equal(
    section.match(/r2 \| agenda:.*Zurückgestellt · Ort bereits gebunden/g)
      ?.length,
    3,
  );
  assert.doesNotMatch(section, /Fortauftrag \d/);
  assert.match(section, /Geprüfte Einbaubefehle 3 · Identifizierte Punkte 9/);
  assert.equal(
    section.match(/Abbruch bei der Wertungsfortsetzung/g)?.length,
    9,
  );
  assert.equal(section.match(/Als Sicherung zugelassen/g)?.length, 2);
  assert.equal(
    section.match(/Rez 0 · Nach Rez 1 · Reserve für Zentralen 0/g)?.length,
    2,
  );
  assert.match(
    section,
    /Tycho Extension r1 .*Höheres Zugriffsrisiko als beim Warten .*Schutzprüfung nicht begonnen .*Nach Risikoprüfung zurückgestellt/,
  );
  for (const [id, title, install] of [
    [1, "Superior Net Barriers", "Max. 6 · Exposition 3 ·"],
    [4, "Tycho Extension", "Max. 5 · Exposition 4 ·"],
    [7, "Corporate Coup", "Max. 7 · Exposition 3,5 ·"],
  ] as const) {
    const row = section
      .split("\n")
      .find((line) =>
        line.startsWith(
          "| Vorschlag " +
            id +
            " · Vorsorgliche Sicherung · Einbau " +
            title +
            " r1 ",
        ),
      );
    assert(row);
    assert.match(row, /\| 0 \| Max\. 7 · Exposition 3,6 ·/);
    assert(row.includes("| " + install));
    assert.equal(row.match(/Runner-Sieg möglich/g)?.length, 2);
  }
  assert.equal(section.match(/\*\*Ausgeführt\*\*/g)?.length, 1);
  assert.match(section, /\*\*Ausgeführt\*\* · Einbau Superior Net Barriers r1/);
});

test("the private report counts a decision once across two agenda offers and a partially open wait", () => {
  const { markdown } = sample("reference", fastAdvance(7));
  assert.match(
    markdown,
    /Entscheidungen mit Vergleich 3 · Runner-Sieg in mindestens einer Lage möglich 3 · unvollständige Angaben 1 · F&E erreichbar 3/,
  );
  assert.equal(
    markdown.match(/Geprüfte Einbaubefehle 2 · Identifizierte Punkte/g)?.length,
    3,
  );
  assert.match(markdown, /Angaben unvollständig/);
  assert.match(markdown, /F&E ohne Kartenidentität/);
  assert.match(markdown, /Weg .*Tiefe 1/);
  assert.match(markdown, /\| Offen \(1\) \| Max\. \d+ · Exposition/);
  assert.match(
    markdown,
    /Bei sofortigem Zugende muss die Corp 1 Karte abwerfen\. Die Wahl ist offen\./,
  );
  assert.match(
    markdown,
    /Vorschlag 1 · Wertung · Einbau Corporate Downsizing Neues Fort .*Ziel in der Vorschau r1/,
  );
  const end = markdown.split("### Aktion 6\n")[1]!;
  assert.equal(end.match(/Gewöhnlicher Einbau jetzt unmöglich/g)?.length, 2);
  assert.match(
    end,
    /Corporate Downsizing #\w+ · Gewöhnlicher Einbau jetzt unmöglich\. Kein Klick/,
  );
  assert.doesNotMatch(end, /Geprüfte Einbaubefehle/);
});

test("the report distinguishes the route that survived from an earlier refusal and an extra offer", () => {
  const { markdown, windows } = reportSample("advance-score", "maestro", fastAdvance(62));
  const review = (index: number) =>
    reviewDecision(windows.find(w => w.index === index)!, windows);
  const score = review(28);
  assert.equal(score.score.executedAfterObjection, true);
  const same = score.installs.find(x => x.executed)!;
  assert.deepEqual(same.selectedBy, [3]);
  assert.equal(same.paths[0]!.first, "increases_access_exposure");
  assert.equal(score.priority.opportunity, false);
  const clash = review(3);
  assert.equal(clash.priority.finding, "already_excluded");
  assert(clash.score.objection && clash.score.open && !clash.score.affected);
  assert.equal(clash.installs[0]!.paths[0]!.wait, "unknown");
  assert.equal(clash.installs[0]!.paths[0]!.install, "known");
  assert.equal(review(4).score.affected, true);
  const two = review(5);
  const counts = tally([two], "exposure");
  assert.equal(counts.opportunities, 1);
  assert.equal(counts.affected, 1);
  assert.equal(counts.atRisk.points, 3);
  assert.equal(counts.atRisk.terminal, 1);
  assert.equal(two.exposure.comparisons.length, 2);
  assert.equal(tally([score], "score").affected, 1);
  assert.equal(tally([score], "score").atRisk.points, 2);
  assert.equal(review(6).score.opportunity, false);
  const section = (index: number) =>
    markdown.split("### Aktion " + index + "\n")[1]!.split("### Aktion")[0]!;
  assert.match(markdown, /Drohende Niederlage · 1 \(1\)/);
  assert.match(markdown, /Auslaufende Frist · 0 \(0\)/);
  assert.match(markdown, /Sonstige Dringlichkeit · 4 \(4\)/);
  assert.match(section(28), /P3 · Sonstige Dringlichkeit · Wertung in diesem Zug möglich/);
  assert.match(section(3), /\*\*Ausgeführt\*\* · Einbau Snowbank HQ/);
  assert.match(
    section(3),
    /Snowbank #\w+ · HQ .*Handplatz durch ICE-Einbau · keine belegte Schutzverbesserung/,
  );
  assert.match(section(3), /Snowbank #\w+ · Plan HQ · eingebaut vor HQ/);
  const setup = section(5);
  assert.match(
    setup,
    /Vorschlag 1 · Einbau Corporate Downsizing.*zurückgestellt.*Zusatzangebot als Weg #\d+ ohne abschließende Bewertung/,
  );
  assert.match(setup, /Offener Vergleich · Weitere Wirkung/);
  assert.match(
    setup,
    /\*\*Ausgeführt\*\* · Einbau Vapor Ops.*Vorbereitung durch Hand für Vorschlag 1/,
  );
  const install = section(28);
  assert.match(
    install,
    /Vorschlag 3 · Einbau Corporate Downsizing r1.*Kein direkter Risikovergleich begonnen/,
  );
  assert.match(
    install,
    /Vorschlag 1 · Wertung · Einbau Corporate Downsizing r1/,
  );
  assert.doesNotMatch(
    install,
    /Vorschlag 3 · Wertung · Einbau Corporate Downsizing r1/,
  );
  assert.match(
    install,
    /Vorschlag 1 · Einbau Corporate Downsizing r1.*Schutz erforderlich.*weiter über Vorschlag 3/,
  );
  assert.match(
    install,
    /Vorschlag 3 · Einbau Corporate Downsizing r1.*2 Klicks und 10 Credits.*Einbau als Weg #0/,
  );
  assert.equal(install.match(/\*\*Ausgeführt\*\*/g)?.length, 1);
  assert.match(
    install,
    /\*\*Ausgeführt\*\* · Einbau Corporate Downsizing r1.*Wertungsweg für Vorschlag 3/,
  );
  assert.doesNotMatch(
    install.split("**Zurückgestellte")[1]!,
    /Wertung · Einbau Corporate Downsizing r1/,
  );
  assert.match(
    section(29),
    /\*\*Ausgeführt\*\* · Operation Management Shake-Up.*Wertungsweg für Vorschlag 2/,
  );
  assert.match(
    section(31),
    /\*\*Ausgeführt\*\* · Agenda werten.*Wertungsweg für Vorschlag 0/,
  );
  const receipt = (index: number) =>
    section(index)
      .match(/\*\*Ausgeführt\*\*.*Agenda #(\S+) · Ziel r1 · Plan `([^`]+)`/)
      ?.slice(1);
  assert.equal(receipt(28)?.length, 2);
  assert.deepEqual(receipt(29), receipt(28));
  assert.deepEqual(receipt(31), receipt(28));
  assert.match(
    section(59),
    /Wertungsfort\*\* · Neues Fort · Unterstützung angefordert/,
  );
  assert.match(
    section(59),
    /Kein Angebot mit passender Bindung an Fort und Auftrag belegt/,
  );
  assert.match(section(59), /Kein legaler ICE-Einbau in dieser Entscheidung/);
  assert.match(section(59), /2 von 2 Schritten bestätigt/);
  assert.match(section(59), /\*\*Ausgeführt\*\* · Grundgeld/);
  assert.match(
    section(59),
    /Accounts Receivable .*5 Credits · 1 Klick \| 4 \| Kasse 5 → 9 .*P4 im Vergleich unterlegen/,
  );
  assert.match(
    section(59),
    /Efficiency Experts .*0 Credits · 1 Klick \| 3 \| Kasse 5 → 8 .*P4 im Vergleich unterlegen/,
  );
  assert.match(
    section(59),
    /Grundgeld .*Restkapazität .*Kasse 5 → 6 .*P6 ausgeführt/,
  );
});

test("standalone income distinguishes a comparison from a priority exclusion", () => {
  const { markdown } = reportSample("advance-income", "reference", fastAdvance(62));
  const section = markdown.split("### Aktion 59\n")[1]!.split("### Aktion")[0]!;
  assert.match(section, /Accounts Receivable .*Kasse 5 → 9 .*P4 ausgeführt/);
  assert.match(
    section,
    /Efficiency Experts .*Kasse 5 → 8 .*P4 im Vergleich unterlegen/,
  );
  assert.match(
    section,
    /Grundgeld .*Restkapazität .*Kasse 5 → 6 .*P6 Andere Priorität/,
  );
});

test("Maestro control binds actual ICE and plan continuations", () => {
  const { base, detailed, markdown } = sample(
    "maestro",
    iceOpening(1, "two_incomes"),
  );
  assert.match(markdown, /ICE-Zielwahl bei zwei Klicks/);
  assert.match(
    markdown,
    /Geplantes Ziel · Neues Fort\. Tatsächlicher Einbau dieses ICE · Neues Fort\. Folge bestätigt/,
  );
  assert.match(markdown, /Aktion 5 · Einbau · r1/);
  const central = sample("maestro", iceOpening(3, "two_incomes"));
  assert.match(
    central.markdown,
    /Geplantes Ziel · HQ\. Tatsächlicher Einbau dieses ICE · HQ\. Folge bestätigt/,
  );
  assert.match(central.markdown, /Aktion 5 · Einbau · F&E/);
  assert.equal(detailed.iceDestinations?.[0]?.execution, "confirmed");
  const journal = central.detailed;
  assert.throws(
    () => checkProcedures(false, central.windows, { ...journal, iceDestinations: [] }),
    /ice_execution/,
  );
  const wrong = structuredClone(journal);
  wrong.iceDestinations![0]!.version++;
  assert.throws(
    () => checkProcedures(false, central.windows, wrong),
    /ice_execution/,
  );
  for (const change of [{ appliedTarget: "rd" }, { next: null }, { target: "rd" }]) {
    const copy = structuredClone(central.windows);
    Object.assign(copy.find(w => w.iceDestination)!.iceDestination!, change);
    assert.throws(() => checkProcedures(false, copy, journal), /ice_execution/);
  }
  for (const corrupt of ["missing_install", "follow_source", "follow_site"]) {
    const copy = structuredClone(central.windows);
    const w = copy.find(w => w.iceDestination)!;
    if (corrupt === "missing_install") {
      w.defense!.installation = null;
      w.iceDestination!.appliedTarget = null;
    } else {
      const expected = w.observation.plannedFollowUps![0]!;
      if (corrupt === "follow_source") expected.source = "wrong";
      else expected.server = "wrong";
    }
    assert.throws(() => checkProcedures(false, copy, journal), /ice_execution/);
  }
  assert.throws(
    () => checkProcedures(true, central.windows, journal),
    /command_binding/,
  );
  assert(detailed.planExecutions?.length);
  for (const key of ["iceDestinations", "planExecutions"] as const) {
    const changed = structuredClone(detailed);
    Object.assign(changed, { [key]: [] });
    assert.throws(
      () => compareDecisionControls(base, changed),
      /continuation_drift/,
    );
  }
});

function diagnosisStart(
  corp: string,
  runner: string,
  seed: string,
  simulationRngSeed: string,
  maxActions: number,
) {
  return {
    ...developmentStart(),
    seed,
    simulationRngSeed,
    maxActions,
    matchId: "diagnosis-" + seed.slice(0, 8),
    deckSnapshots: {
      corp: prepare(corp).snapshot,
      runner: prepare(runner).snapshot,
    },
  };
}

test("unpriced ICE preparation keeps priority and cannot mask a lost comparison", () => {
  const { batch, windows, detailed, markdown } = sample(
    "maestro",
    diagnosisStart(
      "standard_corp_shadoe_tag_bag",
      "standard_classic_runner_prep_economy_pressure_2026_07_01",
      "3d55af8a47ee235e7a71363f277843f892341262d16f8de71121c4eece41e97e",
      "bc923007c6a1e58e7230f9fd2cf2d023699f2c79046bfe5af4250adb8862ef8b",
      17,
    ),
  );
  const w = windows.find((x) => x.index === 16)!;
  assert.equal(w.observation.procedure, "ice_priority");
  assert.equal(w.decision, null);
  assert.equal(w.iceDestination, undefined);
  assert.equal(w.defense?.band.decision?.fundedStop, false);
  assert.match(markdown, /ICE-Zielwahl vorbereitet · kein Zielvergleich/);
  const marker = batch.windows.find((x) => x.index === 16)!.observation!
    .icePriority!;
  assert.equal(marker.action, w.execution.action);
  marker.project = "unrelated";
  assert.throws(() => explainCorpDecisions(batch), /ice_priority/);
  assert.throws(
    () => checkProcedures(false, windows, detailed),
    /ice_priority/,
  );
});

for (const { provider, target, indices, start } of [
  {
    provider: "hand", target: "r1", indices: [65, 79],
    start: diagnosisStart(
      "standard_corp_universal_fast_advance",
      "standard_runner_ice_destruction_runner",
      "c19f3413bb735a3ed44d8f342617c2c26caf2f2da147e2631d643a2af0ad12e5",
      "43e774e29b166ec0e0788bf650d20c312d7b1b4cead8e61c95e35bf96b2232c7",
      80,
    ),
  },
  {
    provider: "economy", target: "r2", indices: [118],
    start: diagnosisStart(
      "standard_proteus_corp_hidden_node_control_2026_05_25",
      "standard_runner_rd_express",
      "4aec59c80332c11c9c7fe1205b50a55e82247ca133785c1a95c3654979acd41a",
      "9e9b659550c8186004782de1bfd10495cea05a66836aff71be8485dee3b3475e",
      119,
    ),
  },
] as const) {
  test(`${provider} support keeps its own install command and its beneficiary's scoring fort`, () => {
    const { batch, windows, markdown } = reportSample(`support-${provider}`, "maestro", start);
    assert(markdown.includes("Wertungsziel " + target));
    for (const index of indices) {
      const w = windows.find((x) => x.index === index)!;
      const o = w.decision!.options.find(
        (x) =>
          x.goal === "score" &&
          x.provider === provider &&
          x.command === "install_card",
      )!;
      assert.equal(o.binding.site, target);
      assert.equal(
        w.observation.legal.find((a) => a.action === o.binding.action)?.site,
        "new_remote",
      );
      for (const field of ["goal", "site", "source", "need"]) {
        const copy = structuredClone(batch);
        const frame = copy.windows.find((x) => x.index === index)!;
        const b = frame.domain!.search.strategicChoice!.bindings[o.index]!;
        const command = frame.observation!.legal.find(
          (a) => a.action === b.action,
        )!;
        if (field === "goal") b.site = "new_remote";
        if (field === "site") command.site = target;
        if (field === "source") command.source = "wrong";
        if (field === "need") b.need = "other";
        assert.throws(() => explainCorpDecisions(copy), /competition_binding/);
      }
    }
  });
}

test("retained ICE service can add its installation after enumerating only a draw", () => {
  const { batch, windows } = sample(
    "reference",
    diagnosisStart(
      "standard_classic_corp_remote_lab_deflection_2026_07_01",
      "standard_runner_rd_express",
      "758e2b85a0fff672d656fbf40931c4ca96d4fa35bb695324f91b51f6238102dd",
      "01fa3e97ad7d95494567e3ae7b61d98f27adfa4c4287ebe5f6c081ec9dd73250",
      102,
    ),
  );
  const defense = windows.find((w) => w.index === 101)!.defense!;
  const route = defense.routes.find((r) =>
    r.orders.some((o) => o.specialized && o.retained),
  )!;
  const order = route.orders.find((o) => o.specialized && o.retained)!;
  assert(order.eligible && !order.materialized && order.heads.length);
  const frame = batch.windows.find((w) => w.index === 101)!;
  const plan = frame.domain!.admission.plans.find((p) =>
    p.specialized.includes(route.command.action),
  )!;
  assert(!plan.enumerated.includes(route.command.action));
  assert(
    plan.enumerated.some((id) =>
      frame.observation!.legal.some(
        (a) => a.action === id && a.type === "draw_card",
      ),
    ),
  );
  plan.specialized = [];
  assert.throws(() => explainCorpDecisions(batch), /ice_admission/);
});

test("an operation can pay a separate discounted ICE cost in the same command", () => {
  const state = rezFixture("Digiconda", 6);
  const a = offered(
    state,
    "corp",
    (a) => a.type === "play_operation" && a.payload?.variableRezValue === 3,
  );
  const after = apply(state, a);
  const receipt = appliedCosts(state, after, a);
  assert.equal(receipt.journal.credits, 0);
  assert.equal(receipt.rez?.status, "paid");
  assert.equal(receipt.rez.credits, 6);
  assert.equal(receipt.after.credits, 0);
  assert.throws(
    () =>
      appliedCosts(state, after, {
        ...a,
        expiresAtStateVersion: state.stateVersion - 1,
      }),
    /cost_binding/,
  );
  assertReplay(state, after);
});

test("ICE payment belongs to the chosen allocation, even with a price on the opening command", () => {
  const { state } = fortFixture([], definitionId("Millipede"));
  const pool = putCorpRootInRemote(state, 657);
  Object.assign(state.cardInstances[pool]!, {
    faceup: true,
    rezzed: true,
    counters: { bit: 5 },
  });
  const start = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const rez = offered(start, "corp", (a) => a.type === "rez_ice");
  const wait = apply(start, rez);
  const quote = appliedCosts(start, wait, rez);
  assert.equal(quote.rez?.status, "pending");
  assert.equal(quote.rez.quote, quote.offered.credits);
  assert.deepEqual(quote.before, quote.after);
  assert.equal(wait.cardInstances[pool]!.counters?.bit, 5);
  const choice = offered(wait, "corp", (a) => a.type === "resolve_choice");
  const result = applyAction(wait, {
    matchId: wait.matchId,
    side: "corp",
    actionId: choice.actionId,
    clientKnownStateVersion: wait.stateVersion,
    selectedChoices: {
      choiceId: wait.pendingChoice!.choiceId,
      selectedOptionIds: [`ice_rez_credit:${pool}`],
      selectedOptionAmounts: [2],
    },
  });
  if (!result.ok) throw Error(result.error.message);
  const receipt = appliedCosts(wait, result.state, choice);
  assert.equal(receipt.rez?.status, "paid");
  assert.equal(receipt.rez.origin, rez.actionId);
  assert.equal(receipt.rez.credits, quote.rez.quote);
  assert.equal(receipt.rez.hosted, 2);
  assert.equal(
    receipt.rez.regular,
    receipt.before.credits - receipt.after.credits,
  );
  assert.equal(result.state.cardInstances[pool]!.counters?.bit, 3);
  assertReplay(state, result.state);
});

test("a paid jack-out binds the extra price only at resolution", () => {
  const { s, ice } = voicemail();
  const encounter = enter(s, ice);
  encounter.run!.jackOutAdditionalCostForRun = 2;
  const wait = choose(proceed(encounter), "pay");
  const a = offered(wait, "runner", (a) => a.type === "resolve_choice");
  const after = choose(wait, "jack_out");
  const receipt = appliedCosts(wait, after, a);
  assert.equal(receipt.offered.credits, 0);
  assert.equal(receipt.journal.credits, 2);
  assert.equal(receipt.before.credits - receipt.after.credits, 2);
  assertReplay(encounter, after);
});

test("H keeps original slots and the real switch even when a draw has no price", () => {
  const { markdown } = reportSample("ice-switch", "maestro", iceOpening(1, true));
  assert.match(
    markdown,
    /Vollständige Bewertung · Wechsel\. Vorauswahl #0 → Auswahl \*\*#2/,
  );
  assert.match(
    markdown,
    /Teilbewertung · Wechsel\. Vorauswahl #1 → Auswahl \*\*#3/,
  );
  assert.match(markdown, /Ohne Wert wegen unbekannter Ziehung · #0/);
  assert.match(markdown, /\| #0 \| .*nicht gewählt.*Ziehen .*\| – \| – \|/);
  assert.match(markdown, /\| \*\*#3\*\* .*\| 18,8 \| 0 \|/);
  assert.match(markdown, /2 von 2 Schritten bestätigt/);
  assert.doesNotMatch(
    markdown,
    /Enthaltung|enthält sich|nach Gleichstandsprüfung/,
  );
});
test("H distinguishes a tie, an open reference and a replanned ICE continuation", () => {
  const { markdown } = sample("maestro", dev);
  assert.match(markdown, /gemeinsame Agendareserve von 3 Credits/);
  assert.match(markdown, /Vorschau #19 · 2 von 2 Schritten bestätigt/);
  assert.match(markdown, /#2, Vorschau #19 · Grundgeld → Einbau/);
  assert.match(markdown, /Vollständige Bewertung · Gleichstand/);
  assert.match(
    markdown,
    /Offener Vergleich · Der ursprünglich gewählte Weg ist offen/,
  );
  const other = sample("maestro", iceOpening(4, "two_incomes"));
  assert.match(other.markdown, /ICE-Zielwahl · Neu geplant/);
  assert.match(other.markdown, /Aktion 5 · Operation/);
});
