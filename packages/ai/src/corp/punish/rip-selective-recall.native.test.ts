import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  makeStackRecallFixture,
  playSelectiveRecall,
  selectiveRecall,
} from "../../../../../tests/cards/negotiated-exchange/stack-recall-fixture";
import {
  apply,
  applyChoice,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

const rdInterface = 351;
function native(state: GameState, side: Side, branch: string) {
  const deck =
    side === "corp" ? DEMO_DECKS.demo_corp_001 : DEMO_DECKS.demo_runner_001;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `recall-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `recall-${branch}-${side}`,
      cards: [
        ...deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        ...(side === "corp" ? [{ cardId: selectiveRecall, quantity: 1 }] : []),
      ],
    },
  });
  const result = chooseAiAction(input);
  const a = getLegalActions(state, side).find(
    (candidate) => candidate.actionId === result.actionId,
  );
  expect(a).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const debug = result.decisionDebug?.planFirstDecision;
  expect(debug?.stateVersion).toBe(state.stateVersion);
  if (debug?.lane === "engine_window") {
    expect(debug.engineWindowAction?.actionId).toBe(a!.actionId);
    expect(debug.selectedStep.planInstanceId).toBe(
      debug.leafExecutorInstanceId,
    );
  } else {
    expect(debug?.route?.actionId).toBe(a!.actionId);
    expect(debug?.route?.stateVersion).toBe(state.stateVersion);
    expect(debug?.route?.planInstanceId).toBe(debug?.leafExecutorInstanceId);
  }
  const applied = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: a!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(result.selectedChoices
      ? { selectedChoices: result.selectedChoices }
      : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return {
    action: a!,
    state: applied.state,
    selected: result.selectedChoices,
    debug,
  };
}

it("plays against an expensive visible rig and privately chooses the matching definition", () => {
  const f = makeStackRecallFixture({ targetDefinition: rdInterface });
  // This case isolates the pressure action from an unrelated immediate
  // agenda setup, but retains draw, gain-credit and the legal end turn.
  for (const id of f.state.corp.hq.filter((id) => id !== f.source)) {
    f.state.corp.hq = f.state.corp.hq.filter((candidate) => candidate !== id);
    f.state.corp.archives.push(id);
    f.state.cardInstances[id] = {
      ...f.state.cardInstances[id]!,
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "archives" },
    };
  }
  const played = native(f.state, "corp", "use");
  expect(played.action).toMatchObject({
    type: "play_operation",
    source: f.source,
  });
  expect(played.debug?.selectedPlan?.moduleId).toBe("corp.punish_campaign");
  const noSpend = apply(f.state, "corp", (a) => a.type === "gain_credit");
  expect(noSpend.corp.credits).toBeGreaterThan(played.state.corp.credits);
  expect([...noSpend.runner.rig.hardware].sort()).toEqual([...f.installed].sort());
  const selected = native(played.state, "corp", "use");
  expect(selected.selected?.selectedOptionIds).toEqual([
    played.state.pendingChoice!.options.find(o => o.value === rdInterface)!.id,
  ]);
  const altOption = played.state.pendingChoice?.options.find(
    (o) => o.value !== rdInterface,
  )!;
  const alternative = applyChoice(played.state, "corp", altOption.id);
  expect([...alternative.runner.rig.hardware].sort()).toEqual([...f.installed].sort());
  expect(selected.state.runner.rig.hardware).toHaveLength(0);
  expect(selected.state.runner.heap).toEqual(
    expect.arrayContaining(f.stackCopies),
  );
  expect(selected.state.runner.grip).toContain(f.grip);
  expect(
    replayEvents(
      f.state,
      selected.state.eventLog.slice(f.state.eventLog.length),
    ).actualFinalStateHash,
  ).toBe(hashState(selected.state));
});

it("chooses a real Umbrella Policy prevention and saves one installation, but not the private stack copies", () => {
  const f = makeStackRecallFixture({
    targetDefinition: rdInterface,
    protection: true,
  });
  const paid = playSelectiveRecall(f.state, f.source);
  const selected = native(paid, "corp", "shield-target");
  expect(selected.selected?.selectedOptionIds).toEqual([
    paid.pendingChoice!.options.find(o => o.value === rdInterface)!.id,
  ]);
  const protectedWindow = native(selected.state, "runner", "protect");
  const result = native(protectedWindow.state, "runner", "protect");
  expect(result.state.runner.rig.hardware).toHaveLength(1);
  expect(result.state.runner.heap).toEqual(
    expect.arrayContaining([f.shield, ...f.stackCopies]),
  );
  expect(result.state.runner.grip).toContain(f.grip);
  const decline = selected.state.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "allow_trash",
  )!;
  expect(
    applyChoice(selected.state, "runner", decline.id).runner.rig.hardware,
  ).toHaveLength(0);
  expect(
    replayEvents(f.state, result.state.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result.state));
});

it("refuses the otherwise legal operation that would lose at seven Bad Publicity", () => {
  const f = makeStackRecallFixture({
    targetDefinition: rdInterface,
    publicity: 4,
  });
  const chosen = native(f.state, "corp", "refuse");
  expect(chosen.action.source).not.toBe(f.source);
  expect(chosen.state.winner ?? null).toBeNull();
  expect(playSelectiveRecall(f.state, f.source).winner).toBe("runner");
});
