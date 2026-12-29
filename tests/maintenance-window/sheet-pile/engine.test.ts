import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import { breakCurrentSubroutine } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  apply,
  choose,
  offer,
  strength,
  assertReplay,
  passCorp,
} from "./fixture";
import { derezInstalledCorpIce } from "../../../packages/engine/src/mechanics/corp-ice-derez";
import { uninstallCorpInstalledCardToHq } from "../../../packages/engine/src/game/state/zone-mutation";
import { addRezzedCorpIceForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";

it("binds the approved CardSpec, Common printing and Studio revision", () => {
  const spec = authoredCardSpecByDefinitionId(703)!;
  expect(spec.identity.title).toBe("Sheet Pile");
  expect(spec.text.localizations?.de?.title).toBe("Spundwand");
  expect(spec.engine.characteristics).toMatchObject({
    subtypes: ["wall"],
    numeric: { rezCost: 4 },
    strength: { kind: "fixed", value: 2 },
  });
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c42",
    collectorNumber: "MW-C42",
    rarity: "common",
  });
  expect(spec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-97ae5a6f-8a98-43b2-bd95-e52cabbc403b:a515b0b59f74344f5bd741cf788e3bdd9f5c742f2dd686a8a03d70fb95269cca",
  });
});

it.each(["use", "decline"])(
  "resolves %s before breaking, rejects stale/wrong-side/repeated choices and replays",
  (option) => {
    const f = fixture();
    const priorStrain = f.state.cardInstances[f.ice]!.counters?.strain ?? 0;
    expect(f.state.pendingChoice?.source).toBe(
      "ice_encounter.optional_strength_counter",
    );
    expect(getLegalActions(f.state, "runner")).toEqual([]);
    const a = offer(f.state, "corp", "resolve_choice");
    const selectedChoices = {
      choiceId: f.state.pendingChoice!.choiceId,
      selectedOptionIds: [option],
    };
    const invocation = {
      matchId: f.state.matchId,
      side: "corp" as const,
      actionId: a.actionId,
      clientKnownStateVersion: f.state.stateVersion,
      selectedChoices,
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
    expect(strength(s)).toBe(
      Math.max(0, 2 - priorStrain + (option === "use" ? 4 : 0)),
    );
    expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(priorStrain);
    expect(s.pendingChoice).toBeUndefined();
    expect(
      applyAction(s, { ...invocation, clientKnownStateVersion: s.stateVersion })
        .ok,
    ).toBe(false);
    s = breakCurrentSubroutine(s, 248, 0);
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.run?.phase).toBe("movement");
    expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(
      priorStrain + (option === "use" ? 1 : 0),
    );
    expect(strength(s, f.ice)).toBe(
      Math.max(0, 2 - priorStrain - (option === "use" ? 1 : 0)),
    );
    expect(s.run?.encounterEndIceCounters).toBeUndefined();
    assertReplay(f.before, s);
  },
);

it("settles once on early run end, reopens on later runs and counts all strain before the strength floor", () => {
  const f = fixture({ strain: 3 });
  f.state.runner.clicks = 10;
  const before = structuredClone(f.state);
  let s = f.state;
  for (let strain = 3; strain <= 6; strain++) {
    if (strain > 3)
      s = apply(
        s,
        offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
      );
    s = choose(s, "use");
    expect(strength(s)).toBe(Math.max(0, 6 - strain));
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(strain);
    s = apply(s, offer(s, "runner", "continue_run"));
    expect(s.run).toBeUndefined();
    expect(s.cardInstances[f.ice]!.counters?.strain).toBe(strain + 1);
    expect(strength(s, f.ice)).toBe(0);
  }
  assertReplay(before, s);
});

it("stacks with Lastregler: strength 10 now, exactly two markers at encounter end", () => {
  const f = fixture({ regulator: true });
  let s = choose(f.state, "use");
  s = apply(
    s,
    offer(s, "corp", "activated_card_ability", (a) => a.source === f.regulator),
  );
  expect(strength(s)).toBe(10);
  expect(s.run?.encounterEndIceCounters).toHaveLength(2);
  expect(getLegalActions(s, "corp").some((a) => a.source === f.regulator)).toBe(
    false,
  );
  s = passCorp(s);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(2);
  expect(strength(s, f.ice)).toBe(0);
  assertReplay(f.before, s);
});

it("opens a fresh decision on a native Vortex re-encounter in the same run", () => {
  const f = fixture({ innerVortex: true });
  let s = choose(f.state, "use");
  const runId = s.run!.runId;
  s = breakCurrentSubroutine(s, 248, 0);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
  s = apply(s, offer(s, "runner", "continue_run"));
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.pendingChoice?.source).toContain("classic_deflector");
  s = choose(s, "server_rd");
  expect(s.run!.runId).toBe(runId);
  expect(s.run!.encounteredIceId).toBe(f.ice);
  expect(s.pendingChoice?.source).toBe(
    "ice_encounter.optional_strength_counter",
  );
  s = choose(s, "use");
  expect(strength(s)).toBe(5);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(2);
  assertReplay(f.before, s);
});

it("retains strain through derez/rez and cancels both records when the target leaves installation", () => {
  const f = fixture();
  let s = choose(f.state, "use");
  s = apply(s, offer(s, "runner", "continue_run"));
  derezInstalledCorpIce(s, f.ice);
  expect(s.cardInstances[f.ice]!.counters?.strain).toBe(1);
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  s = apply(
    s,
    offer(s, "corp", "rez_ice", (a) => a.source === f.ice),
  );
  s = choose(s, "use");
  expect(strength(s)).toBe(5);
  assertReplay(before, s);
  uninstallCorpInstalledCardToHq(s, f.ice);
  expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  expect(s.run!.encounterIceStrengthBonuses).toBeUndefined();
  expect(s.run!.encounterEndIceCounters).toBeUndefined();
  const replacement = addRezzedCorpIceForTest(s, 703, "rd", "replacement");
  expect(s.cardInstances[replacement]!.counters?.strain ?? 0).toBe(0);
});

it("uses the same effect on publicly temporary HQ ICE without rez/install and clears strain on departure", () => {
  const f = fixture({ temporary: true, regulator: true });
  let s = choose(f.state, "use");
  expect(
    getLegalActions(s, "corp").some((action) => action.source === f.regulator),
  ).toBe(false);
  expect(s.cardInstances[f.ice]!.rezzed).toBe(false);
  expect(strength(s)).toBe(6);
  expect(s.run?.encounterEndIceCounters).toHaveLength(1);
  s = apply(s, offer(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.corp.archives).toContain(f.ice);
  expect(s.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  assertReplay(f.before, s);
});
