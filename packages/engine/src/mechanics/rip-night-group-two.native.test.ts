import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "../index";
import { addCorpCardToHqForTest } from "../test-fixtures/index-test-helpers";
import {
  apply,
  putCorpIceOnServer,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { gladiatorEncounter } from "../../../../tests/cards/gladiator-2-0/fixture";
import { decoder, labyrinth } from "../../../../tests/cards/labyrinth/fixture";
import { contortions } from "../../../../tests/cards/maze-of-contortions/fixture";
import { thorns } from "../../../../tests/cards/maze-of-thorns/fixture";

it("combines Contortions and Thorns in one real run with Icepick and the earlier Labyrinth", () => {
  let middle = "";
  const f = gladiatorEncounter({
    amount: 1,
    credits: 10,
    contest: true,
    definitionId: labyrinth,
    rezCost: 8,
    breakerDefinitionId: decoder,
    outer: { definitionId: contortions, rezCost: 2 },
    caseId: "group-two-three-ice",
    configure(state, server) {
      state.corp.credits += 4;
      addCorpCardToHqForTest(state, thorns, "group-two-thorns");
      middle = putCorpIceOnServer(state, server, thorns);
      const fort = state.corp.servers.find((s) => s.id === server)!;
      fort.ice.splice(1, 0, fort.ice.pop()!);
    },
  });
  const cont = (s: typeof f.encounter) =>
    apply(s, "runner", (a) => a.type === "continue_run");
  const rez = (s: typeof f.encounter, id: string) =>
    apply(s, "corp", (a) => a.type === "rez_ice" && a.source === id);
  expect(f.encounter.run?.encounteredIceId).toBe(f.outerIce);
  const outer = cont(f.encounter);
  expect(outer.run?.runRipBreakCostModifiers?.[0]?.sourceDefinitionId).toBe(
    contortions,
  );
  const thornsEncounter = rez(cont(outer), middle);
  expect(thornsEncounter.run?.encounteredIceId).toBe(middle);
  const inner = rez(cont(cont(thornsEncounter)), f.ice);
  expect(
    inner.run?.runUnbrokenSubroutineDamageSources?.[0]?.sourceDefinitionId,
  ).toBe(thorns);
  expect(
    getPlayerView(inner, "runner").run?.encounteredIce?.effectiveRunQuote
      ?.breakSubroutineAdditionalCostPerSubroutine,
  ).toBe(2);
  let funded = inner;
  for (let i = 0; i < 4; i++)
    funded = apply(
      funded,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
  const cut = (s: typeof funded) =>
    apply(
      s,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
  const first = cut(funded);
  expect(first.runner.credits).toBe(3);
  const complete = cut(first);
  expect(complete.runner.credits).toBe(0);
  const passed = cont(complete);
  expect(passed.runner.grip).toEqual(inner.runner.grip);
  const bad = cont(first);
  expect(bad.run).toBeUndefined();
  expect(bad.runner.grip.length).toBe(inner.runner.grip.length - 1);
  for (const state of [passed, bad])
    expect(
      replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
});
