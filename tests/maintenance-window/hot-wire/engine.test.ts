import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  breakCurrentSubroutine,
  emptyRunnerGripForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  apply,
  choose,
  offer,
  strength,
  assertReplay,
  passCorp,
} from "./fixture";

it("binds the approved bilingual text, characteristics, printing and Studio revision", () => {
  const spec = authoredCardSpecByDefinitionId(1218)!;
  expect({
    de: {
      ...spec.text.localizations!.de,
      subtitle: spec.text.localizations!.de.subtitle ?? null,
    },
    en: {
      title: spec.identity.title,
      subtitle: spec.text.subtitle ?? null,
      rulesText: spec.text.rulesText,
    },
  }).toEqual({
    de: {
      title: "Glühdraht",
      subtitle: null,
      rulesText:
        "Zu Beginn jeder Begegnung mit diesem ICE darfst du ihm für diese Begegnung +3 Stärke geben. Wenn du das tust, lege am Ende dieser Begegnung 1 Verschleißmarker auf dieses ICE.\n\n→ Verursache 2 Netzschaden.\n→ Beende den Run.",
    },
    en: {
      title: "Hot Wire",
      subtitle: null,
      rulesText:
        "At the beginning of each encounter with this ice, you may give it +3 strength for this encounter. If you do, place 1 wear counter on this ice at the end of this encounter.\n\n→ Do 2 net damage.\n→ End the run.",
    },
  });
  expect(Object.keys(spec.text.localizations!)).toEqual(["de"]);
  expect(spec.engine.characteristics).toMatchObject({
    subtypes: ["wall", "ap"],
    numeric: { rezCost: 5 },
    strength: { kind: "fixed", value: 3 },
  });
  expect(spec.printings).toEqual([
    {
      schemaVersion: "printing-spec-v1",
      printingId: "maintenance_window_mw-c59",
      setId: "maintenance-window",
      collectorNumber: "MW-C59",
      rarity: "common",
    },
  ]);
  expect(spec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-7cc1cd69-ee20-40d1-8249-1af17d8d4b6d:b9f11c137c5fae349e4cdbf81e40e16c7548581d4fcf2dccd9b90e61f6da0097",
  });
});

it.each(["use", "decline"])(
  "resolves %s before breaking, rejects invalid choices and settles wear after both broken routines",
  (option) => {
    const f = fixture();
    expect(f.before.corp.credits - f.state.corp.credits).toBe(5);
    expect(f.state.pendingChoice?.source).toBe(
      "ice_encounter.optional_strength_counter",
    );
    expect(getLegalActions(f.state, "runner")).toEqual([]);
    const action = offer(f.state, "corp", "resolve_choice");
    const invocation = {
      matchId: f.state.matchId,
      side: "corp" as const,
      actionId: action.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      selectedChoices: {
        choiceId: f.state.pendingChoice!.choiceId,
        selectedOptionIds: [option],
      },
    };
    expect(applyAction(f.state, { ...invocation, side: "runner" }).ok).toBe(
      false,
    );
    expect(
      applyAction(f.state, {
        ...invocation,
        clientKnownStateVersion: f.state.stateVersion - 1,
      }).ok,
    ).toBe(false);
    let s = choose(f.state, option);
    expect(strength(s)).toBe(option === "use" ? 6 : 3);
    expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
    expect(
      applyAction(s, { ...invocation, clientKnownStateVersion: s.stateVersion })
        .ok,
    ).toBe(false);
    s = breakCurrentSubroutine(s, 248, 0);
    s = breakCurrentSubroutine(s, 248, 1);
    const grip = s.runner.grip.length;
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.runner.grip).toHaveLength(grip);
    expect(s.run?.phase).toBe("movement");
    expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(
      option === "use" ? 1 : 0,
    );
    expect(strength(s, f.ice)).toBe(option === "use" ? 2 : 3);
    expect(s.run?.encounterEndIceCounters).toBeUndefined();
    assertReplay(f.before, s);
  },
);

it.each([0, 1])(
  "breaking subroutine %s leaves only the other effect and still adds wear",
  (broken) => {
    const f = fixture();
    let s = choose(f.state, "use");
    s = breakCurrentSubroutine(s, 248, broken);
    const grip = s.runner.grip.length;
    const randomCounter = s.randomCounter;
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.runner.grip).toHaveLength(grip - (broken === 1 ? 2 : 0));
    if (broken === 0) expect(s.run).toBeUndefined();
    else {
      expect(s.run?.phase).toBe("movement");
      expect(s.randomCounter).toBeGreaterThan(randomCounter);
    }
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(strength(s, f.ice)).toBe(2);
    assertReplay(f.before, s);
  },
);

it.each([
  { strain: 0, regulator: true, boosted: 10, markers: 2, after: 1 },
  { strain: 5, regulator: false, boosted: 1, markers: 6, after: 0 },
])("combines all strength contributions before the floor: %j", (options) => {
  const f = fixture(options);
  let s = choose(f.state, "use");
  if (f.regulator) {
    s = apply(
      s,
      offer(
        s,
        "corp",
        "activated_card_ability",
        (a) => a.source === f.regulator,
      ),
    );
    s = passCorp(s);
  }
  expect(strength(s)).toBe(options.boosted);
  // Both printed routines resolve: damage first, then an early encounter end.
  const grip = s.runner.grip.length;
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.runner.grip).toHaveLength(grip - 2);
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(options.markers);
  expect(strength(s, f.ice)).toBe(options.after);
  assertReplay(f.before, s);
});

it("opens another native choice after Vortex and keeps the previous wear", () => {
  const f = fixture({ innerVortex: true });
  let s = choose(f.state, "use");
  const runId = s.run!.runId;
  s = breakCurrentSubroutine(s, 248, 0);
  s = breakCurrentSubroutine(s, 248, 1);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(strength(s, f.ice)).toBe(2);
  s = apply(s, offer(s, "runner", "continue_run"));
  s = apply(s, offer(s, "runner", "continue_run"));
  s = choose(s, "server_rd");
  expect(s.run!.runId).toBe(runId);
  expect(s.run!.encounteredIceId).toBe(f.ice);
  s = choose(s, "use");
  expect(strength(s)).toBe(5);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(2);
  expect(strength(s, f.ice)).toBe(1);
  assertReplay(f.before, s);
});

it("keeps prevention private and resumes the independent run-end and wear effects", () => {
  const f = fixture({ prevention: true });
  let s = choose(f.state, "use");
  const grip = s.runner.grip.length;
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.pendingChoice?.source).toBe("v120.event_modification.prevent");
  expect(getPlayerView(s, "corp").pendingChoice).toBeUndefined();
  expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  const prevention = s.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "prevent_damage",
  )!;
  s = choose(s, prevention.id);
  expect(s.pendingChoice).toBeUndefined();
  expect(s.runner.grip).toHaveLength(grip - 1);
  expect(s.run?.resolvedSubroutineIndexes).toEqual([0]);
  expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  expect(strength(s)).toBe(6);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.runner.grip).toHaveLength(grip - 1);
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
  expect(strength(s, f.ice)).toBe(2);
  assertReplay(f.before, s);
});

it("ends the game when the first subroutine flatlines the Runner", () => {
  const f = fixture();
  emptyRunnerGripForTest(f.state);
  const before = structuredClone(f.state);
  let s = choose(f.state, "use");
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.winner).toBe("corp");
  expect(s.gameEndReason).toBe("flatline");
  expect(getLegalActions(s, "runner")).toEqual([]);
  assertReplay(before, s);
});

it("uses the same choice on temporary HQ ICE and clears wear on departure", () => {
  const f = fixture({ temporary: true });
  let s = choose(f.state, "use");
  expect(s.cardInstances[f.ice]!.rezzed).toBe(false);
  expect(strength(s)).toBe(6);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.corp.archives).toContain(f.ice);
  expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  assertReplay(f.before, s);
});
