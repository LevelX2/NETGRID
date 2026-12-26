import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";

import {
  apply,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { toSuccess } from "../../../../tests/maintenance-window/identification-please/fixture";
import {
  nativeInput,
  paidCleanupFixture,
} from "../../../../tests/chrysalid-matrix/berlin-city-grid/fixture";
import { chooseCorpAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import {
  corpFortCapacityCleanupSignal,
  fortCapacityCleanupSource,
} from "../corp/hand-management/fort-capacity-cleanup";

it("binds paid cleanup to the current sacrifice and only the permitted target", () => {
  const { state, node, target, source } = paidCleanupFixture();
  const input = nativeInput(state, "corp");
  const choice = input.playerView.pendingChoice!;
  expect(choice.options.map((o) => o.value)).toEqual([node]);
  expect(choice.continuation).toMatchObject({
    family: "corp_fort_capacity_cleanup",
    candidateCardInstanceIds: [target, node],
    paidActivatedAbility: { sourceCardId: source, sourceServerId: "r1" },
  });
  const candidates = buildActionSemanticCandidates(input);
  const signal = corpFortCapacityCleanupSignal(input, candidates);
  if (signal?.phase !== "fort_capacity_cleanup")
    throw Error("missing hand plan");
  expect(signal.fortCapacityCleanupChoice).toEqual({
    actionId: input.legalActions[0]!.actionId,
    choiceId: choice.choiceId,
    stateVersion: state.stateVersion,
    source: choice.source,
    selectedOptionIds: [choice.options[0]!.id],
  });
  const mismatched = structuredClone(input);
  mismatched.eventTail.at(-1)!.publicPayload.sourceCardInstanceId = node;
  expect(corpFortCapacityCleanupSignal(mismatched, candidates)).toBeUndefined();
  const stale = structuredClone(input);
  stale.eventTail.at(-1)!.stateVersionAfter--;
  expect(corpFortCapacityCleanupSignal(stale, candidates)).toBeUndefined();
  const continuation = state.pendingChoice!.continuation;
  if (continuation?.family !== "corp_fort_capacity_cleanup")
    throw Error("missing cleanup");
  const paid = continuation.paidActivatedAbility!;
  const before = getPlayerView(state, "corp");
  for (const context of [before.pendingChoice?.continuation, choice.continuation]) {
    if (context?.family !== "corp_fort_capacity_cleanup")
      throw Error("missing visible cleanup");
    expect(context.candidateCardInstanceIds).not.toBe(continuation.candidateCardInstanceIds);
    expect(context.paidActivatedAbility).toStrictEqual({
      kind: "card_effect_activated",
      sourceCardId: source,
      sourceDefinitionId: paid.sourceDefinitionId,
      sourceServerId: "r1",
      sourceAbilityId: paid.sourceAbilityId,
    });
  }
  // Renumber private progress only. Do not execute this synthetic state.
  const renumbered = structuredClone(state);
  const changed = renumbered.pendingChoice!.continuation;
  if (changed?.family !== "corp_fort_capacity_cleanup")
    throw Error("missing paid cleanup");
  changed.paidActivatedAbility!.nextEffectIndex += 2;
  changed.paidActivatedAbility!.creditGainOrdinal++;
  expect(getPlayerView(renumbered, "corp")).toEqual(before);
  const projected = nativeInput(renumbered, "corp");
  expect(projected.playerView.pendingChoice).toEqual(choice);
  expect(
    corpFortCapacityCleanupSignal(projected, buildActionSemanticCandidates(projected)),
  ).toEqual(signal);
  const foreign = structuredClone(state);
  const binding = foreign.pendingChoice!.continuation;
  if (binding?.family !== "corp_fort_capacity_cleanup")
    throw Error("missing cleanup source");
  binding.candidateCardInstanceIds[0] = source;
  expect(getPlayerView(foreign, "corp").pendingChoice?.continuation).toBeUndefined();
  binding.candidateCardInstanceIds[0] = target;
  binding.paidActivatedAbility!.originalActionPayload.cardId = node;
  expect(getPlayerView(foreign, "corp").pendingChoice?.continuation).toBeUndefined();
  continuation.paidActivatedAbility!.sourceServerId = "r2";
  expect(
    nativeInput(state, "corp").playerView.pendingChoice?.continuation,
  ).toBeUndefined();
});

const NAMATOKI = 573;
const ROCKERBOY = 549;
const AGENDA = 588;
const deck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[NAMATOKI, ROCKERBOY, AGENDA]
      .filter(
        (id) => !DEMO_DECKS.demo_corp_001.cards.some((row) => row.id === id),
      )
      .map((id) => ({ id, quantity: 1 })),
  ],
};

it("binds Runner-triggered Namatoki cleanup to the Corp Hand plan and preserves the agenda", () => {
  resetResidentPlanPortfolioMemory();
  let state = createGameAfterSetup({
    seed: "namatoki-cleanup-native",
    corpDeck: deck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  const fixture = RealEngineFixtureBuilder.forState(state);
  fixture
    .withCorpRemoteRoot("r1", NAMATOKI, 0, { rezzed: true, faceup: true })
    .withCorpRemoteRoot("r1", AGENDA, 2)
    .withCorpRemoteRoot("r1", ROCKERBOY)
    .withRunnerCredits(5);
  state = toSuccess(
    apply(
      toRunnerTurnFromCorpMain(state),
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  );
  state = apply(state, "runner", (a) => a.type === "access_card");
  const trash = getLegalActions(state, "runner").find(
    (a) => a.type === "trash_accessed_card",
  )!;
  const opened = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: trash.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!opened.ok) throw new Error(opened.error.code);
  state = opened.state;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    eventTail: opened.publicEvents,
    ownDeckSnapshot: {
      deckSnapshotId: "namatoki-cleanup-native",
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  expect(input.playerView.pendingChoice?.source).toBe(
    fortCapacityCleanupSource,
  );
  const before = input.playerView.pendingChoice?.options.find(
    (o) => o.card?.definitionId === ROCKERBOY,
  )!;
  const withoutTriggerReceipt = { ...input, eventTail: [] };
  expect(
    corpFortCapacityCleanupSignal(
      withoutTriggerReceipt,
      buildActionSemanticCandidates(withoutTriggerReceipt),
    ),
  ).toBeUndefined();
  const decision = chooseCorpAction(input);
  expect(decision.reasonCode).toBe(
    "plan_first.corp.hand_and_agenda_management",
  );
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([before.id]);
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.actionId === decision.actionId,
    ),
  ).toBe(true);
  if (!decision.actionId || !decision.selectedChoices)
    throw new Error("Missing bound native cleanup command");
  const command = {
    matchId: state.matchId,
    side: "corp" as const,
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices,
  };
  const after = applyAction(state, command);
  const replay = applyAction(state, command);
  expect(after.ok && replay.ok).toBe(true);
  if (!after.ok || !replay.ok)
    throw new Error("Native cleanup did not resolve");
  expect(after.state.corp.archives).toContain(before.value);
  const agenda = input.playerView.pendingChoice?.options.find(
    (o) => o.card?.definitionId === AGENDA,
  )!;
  expect(after.state.corp.servers.find((s) => s.id === "r1")?.root).toContain(
    agenda.value,
  );
  expect(hashState(after.state)).toBe(hashState(replay.state));
});
