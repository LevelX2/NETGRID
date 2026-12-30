import { it, expect } from "vitest";
import { beginCorpObservation } from "../../plans/corp-decision-observation";
import { summarizeAgendaWindows } from "../../simulation/corp-agenda-exposure";
import { withDecisionDerivedCache } from "../../decision-derived-cache";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import {
  compareCorpAgendaInstallWindow,
  type CorpAgendaWindowObserver,
} from "../score/score-agenda-window-comparison";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "./corp-agenda-window-risk";
import {
  compareRouteBranches,
  playVisibleAttack,
  visibleRoute,
} from "./agenda-access-routes.test-support";

for (const program of [274, 701] as const)
  it.each(["active", "direct", "none"] as const)(
    "binds the visible attack " +
      program +
      " to its own entry, access and inventory (%s)",
    (mode) => {
      const installed = mode !== "none";
      const scene = visibleRoute(program, installed);
      const { entry, hq, installs } = compareRouteBranches(scene);
      expect(entry).toMatchObject(
        installed && program === 274
          ? { threat: "terminal", accessServerIds: ["hq"] }
          : { threat: "none", accessServerIds: [] },
      );
      expect(hq?.maximumPoints).toBe(program === 701 && installed ? 4 : 2);
      expect(installs).toHaveLength(program === 274 ? 1 : 2);
      for (const { comparison } of installs) {
        const expected =
          program === 274 ? (installed ? 2 : 0) : installed ? 4 : 2;
        expect(comparison.before).toMatchObject({
          maximumAccessiblePoints: expected,
          conditionalPointExposure: expected,
          terminalAccessPossible: installed,
        });
        expect(comparison.disposition).toBe(
          installed
            ? "comparable_contested_window"
            : "increases_access_exposure",
        );
        expect(comparison.reservedScoreCredits).toBe(3);
        expect(comparison.after.maximumAccessiblePoints).toBe(
          program === 274 ? 2 : 4,
        );
        expect(comparison.after.terminalAccessPossible).toBe(true);
      }
      const actual = playVisibleAttack(scene, program, mode);
      if (mode === "active") expect(actual.points).toBe(8);
      else expect(actual.points).toBe(6);
    },
  );

it.each([
  {
    program: 274,
    installed: true,
    maximum: 2,
    copies: 1,
    entry: "archives",
    depth: 1,
  },
  {
    program: 274,
    installed: false,
    maximum: 0,
    copies: 0,
    entry: null,
    depth: 0,
  },
  {
    program: 701,
    installed: true,
    maximum: 4,
    copies: 2,
    entry: "hq",
    depth: 3,
  },
  {
    program: 701,
    installed: false,
    maximum: 2,
    copies: 2,
    entry: "hq",
    depth: 1,
  },
] as const)(
  "records the actual bounds once per path for $program, installed=$installed",
  ({ program, installed, maximum, copies, entry, depth }) => {
    const scene = visibleRoute(program, installed);
    const { installs } = compareRouteBranches(scene);
    const input = scene.game.input();
    const trace: CorpAgendaWindowObserver = {
      notes: new WeakMap(),
      pairs: [],
      checks: [],
    };
    withDecisionDerivedCache(() => {
      for (const { action, comparison } of installs) {
        expect(
          compareCorpAgendaInstallWindow(input, action, 0, "score", {
            ...trace,
            origins: [trace.checks.length],
            project: action.source!,
          }),
        ).toEqual(comparison);
      }
    });
    expect(trace.pairs).toHaveLength(installs.length);
    for (const [i, pair] of trace.pairs.entries()) {
      if (pair.wait.knowledge !== "known" || pair.install.knowledge !== "known")
        throw Error("missing comparison");
      const { access } = pair.wait;
      expect(access).toMatchObject({ rd: false });
      expect(access!.agendas).toHaveLength(copies);
      expect(
        access!.agendas.every((a) => a.site === "hq" && a.points === 2),
      ).toBe(true);
      const path = entry
        ? {
            preparationClicks: program === 274 ? 0 : 2,
            steps: [
              {
                entry,
                target: "hq",
                depth,
                maximumGain: maximum,
                exposureGain: maximum,
              },
            ],
          }
        : null;
      expect(access!.maximum).toEqual(path);
      expect(access!.exposure).toEqual(path);
      expect(pair.install.access?.agendas).toContainEqual(
        expect.objectContaining({
          source: installs[i]!.action.source,
          site: "r1",
          points: 2,
        }),
      );
    }
    expect(trace.pairs.at(-1)!.wait).toEqual(trace.pairs[0]!.wait);
    const observation = beginCorpObservation(input);
    expect(summarizeAgendaWindows(observation)).toBeNull();
    observation.windowChecks = trace.checks;
    observation.windowPairs = trace.pairs;
    const first = installs[0]!.action;
    compareCorpAgendaInstallWindow(input, first, 0, "safekeeping", {
      ...trace,
      project: first.source!,
      origins: [0],
    });
    expect(trace.pairs).toHaveLength(installs.length + 1);
    const summary = summarizeAgendaWindows(observation)!;
    expect(summary).toMatchObject({
      actions: installs.length,
      identifiedPoints: program === 274 ? 2 : 4,
      rd: false,
      open: false,
      terminal: true,
    });
    expect(summary.agendas.map((a) => a.source).sort()).toEqual(
      installs.map((i) => i.action.source).sort(),
    );
    expect(new Set(summary.agendas.map((a) => a.title)).size).toBe(1);
  },
);

it("distinguishes the point ceiling in HQ from the larger conditional yield in a fort", () => {
  const game = agendaRiskFixture({
    name: "separate-exposure-witnesses",
    agendaCount: 1,
    agendasInHq: 1,
    handIceCount: 1,
    additionalCorpCards: [{ definitionId: 411, zone: "hq" }],
  });
  const agenda = game
    .input()
    .playerView.own.gripOrHq.find((c) => c.definitionId === 406)!;
  game.perform(
    "install_card",
    (a) =>
      a.source === agenda.instanceId && a.payload?.serverId === "new_remote",
  );
  game.perform("end_turn");
  while (game.state.runner.clicks > 1)
    game.perform("gain_credit", () => true, "runner");
  const notes: AgendaRiskNotes = new WeakMap();
  notes.access = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(game.input(), 0, undefined, notes);
  expect(risk).toEqual(assessCorpAgendaWindowRisk(game.input()));
  expect(risk).toMatchObject({
    maximumAccessiblePoints: 3,
    conditionalPointExposure: 2,
  });
  const access = notes.access.get(risk)!;
  expect(access.maximum?.steps).toEqual([
    { entry: "hq", target: "hq", depth: 1, maximumGain: 3, exposureGain: 1 },
  ]);
  expect(access.exposure?.steps).toEqual([
    { entry: "r1", target: "r1", depth: null, maximumGain: 2, exposureGain: 2 },
  ]);
  expect(access.agendas.map((a) => a.points).sort()).toEqual([2, 3]);
});

it("keeps R&D as an unordered pile in the private evidence", () => {
  const game = agendaRiskFixture({
    name: "order-free-access-evidence",
    agendaCount: 2,
    agendasInHq: 0,
    handIceCount: 0,
  });
  game.perform("end_turn");
  const notes: AgendaRiskNotes = new WeakMap();
  notes.access = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(game.input(), 0, undefined, notes);
  expect(risk).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
  });
  const evidence = notes.access.get(risk)!;
  expect(evidence).toMatchObject({
    rd: true,
    agendas: [],
    maximum: {
      steps: [
        { entry: "rd", target: "rd", maximumGain: 2 },
        { entry: "rd", target: "rd", maximumGain: 2 },
      ],
    },
  });
  expect(evidence.exposure!.steps.length).toBe(4);
  expect(JSON.stringify(evidence)).not.toMatch(
    /source|instanceId|definitionId|title|seed/i,
  );
});

it("retains the wait evidence when a second observer reads the same cached decision", () => {
  const scene = visibleRoute(701, true);
  const input = scene.game.input();
  const { installs } = compareRouteBranches(scene);
  withDecisionDerivedCache(() => {
    const waits = installs.map(({ action }) => {
      const trace: CorpAgendaWindowObserver = {
        notes: new WeakMap(),
        pairs: [],
        checks: [],
      };
      compareCorpAgendaInstallWindow(input, action, 0, "score", {
        ...trace,
        origins: [0],
        project: action.source!,
      });
      return trace.pairs[0]!.wait;
    });
    expect(waits[0]).toMatchObject({ access: { agendas: expect.any(Array) } });
    expect(waits[1]).toEqual(waits[0]);
  });
});

it("leaves a previously unobserved wait path missing instead of pricing it again", () => {
  const scene = visibleRoute(274, true);
  const input = scene.game.input();
  const { action } = compareRouteBranches(scene).installs[0]!;
  const trace: CorpAgendaWindowObserver = {
    notes: new WeakMap(),
    pairs: [],
    checks: [],
  };
  withDecisionDerivedCache(() => {
    const plain = compareCorpAgendaInstallWindow(input, action, 0);
    const watched = compareCorpAgendaInstallWindow(input, action, 0, "score", {
      ...trace,
      origins: [0],
      project: action.source!,
    });
    expect(watched).toEqual(plain);
  });
  const observation = beginCorpObservation(input);
  observation.windowChecks = trace.checks;
  observation.windowPairs = trace.pairs;
  expect(summarizeAgendaWindows(observation)).toMatchObject({
    actions: 1,
    open: true,
    terminal: true,
    identifiedPoints: 2,
  });
  expect(trace.pairs[0]).toMatchObject({
    wait: { knowledge: "known", maximum: 2, access: null },
    install: {
      knowledge: "known",
      maximum: 2,
      access: { agendas: expect.any(Array) },
    },
  });
});

it("leaves unpriced risks open and rejects inconsistent private access evidence", () => {
  const scene = visibleRoute(701, true);
  const input = scene.game.input();
  const observation = beginCorpObservation(input);
  const { action } = compareRouteBranches(scene).installs[0]!;
  compareCorpAgendaInstallWindow(input, action, 0, "score", {
    notes: new WeakMap(),
    checks: observation.windowChecks,
    origins: [0],
    pairs: observation.windowPairs,
    project: action.source!,
  });
  const pair = observation.windowPairs[0]!;
  if (pair.wait.knowledge !== "known" || pair.install.knowledge !== "known")
    throw Error("missing comparison");
  const receipt = pair.wait.access!;
  const witness = receipt.maximum!.steps[0]!;
  witness.maximumGain++;
  expect(() => summarizeAgendaWindows(observation)).toThrow(
    "agenda_access_path",
  );
  witness.maximumGain--;
  const copy = receipt.agendas[0]!;
  receipt.agendas.push(copy);
  expect(() => summarizeAgendaWindows(observation)).toThrow(
    "agenda_access_copy",
  );
  receipt.agendas.pop();
  copy.points = 3;
  expect(() => summarizeAgendaWindows(observation)).toThrow(
    "agenda_access_copy",
  );
  const unknown = {
    knowledge: "unknown" as const,
    version: pair.wait.version,
    reason: "missing_central_access_stock",
    obstacle: null,
  };
  observation.windowPairs = [
    {
      ...pair,
      wait: unknown,
      install: {
        ...unknown,
        version: pair.install.version,
        site: pair.install.site,
        source: pair.install.source,
        purpose: pair.install.purpose,
      },
    },
  ];
  expect(summarizeAgendaWindows(observation)).toEqual({
    actions: 1,
    open: true,
    terminal: null,
    rd: false,
    identifiedPoints: null,
    agendas: [],
  });
});
