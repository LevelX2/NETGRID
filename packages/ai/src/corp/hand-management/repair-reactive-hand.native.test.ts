import { afterEach, expect, it, vi } from "vitest";
vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  const { legacyCorpDrawDiscardCard, legacyCorpDrawDiscardDefinition } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    cardSpecImplementations: () =>
      actual
        .cardSpecImplementations()
        .map((rule) =>
          legacyCorpDrawDiscardDefinition(rule, rule.cardDefinitionId),
        ),
    cardSpecImplementationById: (id: number) =>
      legacyCorpDrawDiscardDefinition(
        actual.cardSpecImplementationById(id),
        id,
      ),
    engineCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.engineCardByDefinitionId(id), id),
  };
});
vi.mock("@netgrid/cards/planning", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/planning")>();
  const { legacyCorpDrawDiscardCard } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    planningCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.planningCardByDefinitionId(id), id),
  };
});
import { chooseCorpAction } from "../../index";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { getLegalActions } from "@netgrid/engine";
import {
  apply,
  assertReplay,
  corpFixture,
  offer,
  runRemote,
  toRunner,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { emptyRdToFaceupArchives, exactHq, input } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import type { GameState } from "@netgrid/shared";
afterEach(resetResidentPlanPortfolioMemory);
function step(state: GameState) {
  const d = chooseCorpAction(input(state, "corp")),
    debug = d.decisionDebug!.planFirstDecision!;
  expect(d.fallbackUsed).toBe(false);
  expect(d.timeoutUsed).toBe(false);
  expect(debug.selectedPlan?.moduleId, JSON.stringify(debug)).toBe(
    "corp.hand_and_agenda_management",
  );
  expect(debug.route).toMatchObject({
    actionId: d.actionId,
    stepId: debug.selectedStep.stepId,
    planInstanceId: debug.selectedStep.planInstanceId,
  });
  return {
    decision: d,
    action: offer(state, "corp", (a) => a.actionId === d.actionId),
    after: apply(
      state,
      offer(state, "corp", (a) => a.actionId === d.actionId),
      d.selectedChoices,
    ),
  };
}

it("the hand owner keeps passing distinct from zero-card overload on empty HQ", () => {
  const f = corpFixture([674]);
  const source = f.installed[674]![0]!;
  exactHq(f.state, []);
  let state = toRunner(f.state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const before = structuredClone(state);
  const chosen = step(state);
  expect(chosen.decision.selectedChoices?.selectedOptionIds).toEqual([]);
  expect(chosen.after.cardInstances[source]!.maintenance).toBeUndefined();
  expect(chosen.after.corp.hq).toEqual(state.corp.hq);
  expect(chosen.after.corp.rd).toEqual(state.corp.rd);
  assertReplay(before, chosen.after);
});
it("the native hand owner uses the isolated legacy source to refill a thin HQ, then binds its real discard", () => {
  const f = corpFixture([674]),
    source = f.installed[674]![0]!;
  exactHq(f.state, []);
  const before = structuredClone(f.state);
  let s = step(f.state);
  expect(s.action.source).toBe(source);
  expect(s.action.type).toBe("activated_card_ability");
  s = step(s.after);
  expect(s.after.corp.hq).toHaveLength(1);
  expect(s.after.corp.archives).toHaveLength(before.corp.archives.length + 1);
  assertReplay(before, s.after);
});
it("the native hand owner binds the ordered current HQ relocation before access", () => {
  const f = corpFixture([674]);
  const agendas = Object.values(f.state.cardInstances)
    .filter((c) => c.definitionId === 599)
    .slice(0, 2)
    .map((c) => c.instanceId);
  exactHq(f.state, agendas);
  let state = toRunner(f.state),
    before = structuredClone(state);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  const s = step(state);
  const selectedIds = s.decision.selectedChoices?.selectedOptionIds;
  if (!Array.isArray(selectedIds)) throw Error("missing ordered relocation");
  expect(selectedIds).toHaveLength(2);
  const moved = selectedIds.map(
    (id) => state.pendingChoice!.options.find((option) => option.id === id)!.value,
  );
  expect([...moved].sort()).toEqual([...agendas].sort());
  expect(s.after.corp.rd).toEqual([...state.corp.rd.slice(2), ...moved]);
  expect([...s.after.corp.hq].sort()).toEqual([...state.corp.rd.slice(0, 2)].sort());
  expect(s.after.cardInstances[f.installed[674]![0]!]!.maintenance).toBe(true);
  expect(s.after.run?.breach).toBeDefined();
  assertReplay(before, s.after);
});
it("the native hand owner recovers the exact already-trashed node through its real paid access choice", () => {
  const f = corpFixture([675, 674]),
    target = f.installed[674]![0]!;
  exactHq(f.state, []);
  let state = runRemote(toRunner(f.state), target),
    before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "trash_accessed_card"),
  );
  const s = step(state);
  expect(s.decision.selectedChoices?.selectedOptionIds).toEqual(["recover"]);
  expect(s.after.corp.hq).toContain(target);
  expect(s.after.run).toBeUndefined();
  assertReplay(before, s.after);
});
it("the native hand owner uses Cold Storage's real Archives choice to restore an empty draw pile", () => {
  const f = corpFixture([675]),
    source = f.installed[675]![0]!;
  exactHq(f.state, []);
  emptyRdToFaceupArchives(f.state);
  const before = structuredClone(f.state);
  let s = step(f.state);
  expect(s.action.source).toBe(source);
  s = step(s.after);
  expect(s.after.corp.rd).toHaveLength(1);
  assertReplay(before, s.after);
});
it.each([674, 675])(
  "the native hand owner uses actual Overhaul as the cheaper restoration of %s's concrete function",
  (targetDef) => {
    const f = corpFixture([targetDef]),
      target = f.installed[targetDef]![0]!,
      operation = Object.values(f.state.cardInstances).find(
        (c) => c.definitionId === 669,
      )!.instanceId;
    f.state.cardInstances[target]!.maintenance = true;
    exactHq(f.state, [operation]);
    if (targetDef === 675) emptyRdToFaceupArchives(f.state);
    f.state.corp.credits = 0;
    f.state.corp.clicks = 2;
    const before = structuredClone(f.state);
    expect(
      getLegalActions(f.state, "corp").some(
        (a) => a.type === "repair_card" && a.source === target,
      ),
    ).toBe(false);
    let s = step(f.state);
    expect(s.action.type).toBe("play_operation");
    expect(s.action.source).toBe(operation);
    expect(s.action.payload?.targetCardId).toBe(target);
    expect(s.after.cardInstances[target]!.maintenance).toBeUndefined();
    expect(s.after.corp.credits).toBe(0);
    s = step(s.after);
    expect(s.action.source).toBe(target);
    s = step(s.after);
    expect(
      targetDef === 675 ? s.after.corp.rd.length : s.after.corp.hq.length,
    ).toBe(1);
    assertReplay(before, s.after);
  },
);
it("the same hand owner restores the needed installed draw source through the real normal repair when no operation is held", () => {
  const f = corpFixture([674]),
    target = f.installed[674]![0]!;
  f.state.cardInstances[target]!.maintenance = true;
  exactHq(f.state, []);
  f.state.corp.credits = 2;
  f.state.corp.clicks = 2;
  const before = structuredClone(f.state);
  const s = step(f.state);
  expect(s.action.type).toBe("repair_card");
  expect(s.action.source).toBe(target);
  expect(s.after.cardInstances[target]!.maintenance).toBeUndefined();
  assertReplay(before, s.after);
});
