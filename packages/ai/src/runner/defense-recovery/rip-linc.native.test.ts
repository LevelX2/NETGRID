import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  quoteCorpPunishRoute,
  replayEvents,
} from "@netgrid/engine";
import {
  type GameState,
  type LegalAction,
  type PlayerAction,
  type Side,
} from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { addCorpCardToHqForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { apply } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  linc,
  lincCorpFixture,
  lincFixture,
} from "../../../../../tests/cards/linc-patchman/fixture";
import {
  fridgeId,
  scorchedId,
  soloId,
} from "../../../../../tests/cards/wasteland/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
const urbanRenewal = 519;

function retain(state: GameState, count: number) {
  for (const id of state.runner.grip.slice(count)) {
    removeFromAllZones(state, id);
    state.runner.heap.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    };
  }
}

function choose(state: GameState, side: Side, fixture: string) {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    profileId: `linc-${fixture}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `linc-${fixture}`,
      cards: (side === "corp"
        ? [soloId, scorchedId, urbanRenewal]
        : [linc, fridgeId]
      ).map((cardId) => ({ cardId, quantity: 1 })),
    },
  });
  const result = chooseAiAction(
    input,
    side === "corp"
      ? {
          quoteCorpPunishRoute: (request) =>
            quoteCorpPunishRoute(state, request),
        }
      : undefined,
  );
  const action = getLegalActions(state, side).find(
    (offer) => offer.actionId === result.actionId,
  );
  expect(action).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { action: action!, result };
}

function execute(
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
) {
  const actual = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!actual.ok) throw Error(actual.error.message);
  expect(
    replayEvents(state, actual.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(actual.state));
  return actual.state;
}

it("chooses a larger lethal Corp packet, not Scorched Earth which leaves exactly one point", () => {
  const f = lincCorpFixture();
  retain(f.corp, 1);
  const lethal = addCorpCardToHqForTest(f.corp, urbanRenewal, "linc-urban");
  const decision = choose(f.corp, "corp", "lethal");
  expect(decision.action).toMatchObject({
    type: "play_operation",
    source: lethal,
  });
  const killed = execute(
    f.corp,
    decision.action,
    decision.result.selectedChoices,
  );
  expect(killed.winner).toBe("corp");
  const smaller = getLegalActions(f.corp, "corp").find(
    (a) => a.type === "play_operation" && a.source === f.earth,
  )!;
  const alternative = execute(f.corp, smaller);
  expect(alternative.winner ?? null).toBeNull();
  expect(
    getPlayerView(alternative, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    automaticDamagePrevention: "1299:meat:3:0:1",
    damageAmount: 1,
  });
});

it("uses exactly one real Fridge counter on the residual point when the alternative flatlines", () => {
  const f = lincCorpFixture({ fridge: true });
  retain(f.corp, 0);
  const offered = apply(
    f.corp,
    "corp",
    (a) => a.type === "play_operation" && a.source === f.earth,
  );
  expect(offered.imminentEvent?.payload.amount).toBe(1);
  const decision = choose(offered, "runner", "prevent residual");
  const ids = decision.result.selectedChoices?.selectedOptionIds;
  expect(
    offered.pendingChoice!.options.find(
      (o) => o.id === (Array.isArray(ids) ? ids[0] : undefined),
    )?.metadata,
  ).toMatchObject({
    optionKind: "prevent_damage",
    sourceCardInstanceId: f.fridgeSource,
    amount: 1,
  });
  const saved = execute(
    offered,
    decision.action,
    decision.result.selectedChoices,
  );
  expect(saved.cardInstances[f.fridgeSource]?.counters?.ablative).toBe(6);
  expect(saved.winner ?? null).toBeNull();
  const pass = offered.pendingChoice!.options.find((o) =>
    o.id === "pass",
  )!;
  const lost = execute(offered, decision.action, {
    choiceId: offered.pendingChoice!.choiceId,
    selectedOptionIds: [pass.id],
  });
  expect(lost.winner).toBe("corp");
});

it("can choose the first legal Linc installation instead of leaving the passive shield unused", () => {
  const f = lincFixture({ installed: false });
  f.runner.runner.tags = 2;
  const decision = choose(f.runner, "runner", "install");
  expect(decision.action).toMatchObject({
    type: "install_card",
    source: f.source,
  });
  const after = execute(
    f.runner,
    decision.action,
    decision.result.selectedChoices,
  );
  expect(after.runner.rig.resources).toContain(f.source);
  expect(after.runner.credits).toBe(f.runner.runner.credits - 2);
  const clear = getLegalActions(f.runner, "runner").find(
    (a) => a.type === "remove_tag" && a.source === "basic_action",
  )!;
  const alternative = execute(f.runner, clear);
  expect(alternative.runner.tags).toBe(1);
  expect(alternative.runner.rig.resources).not.toContain(f.source);
});
